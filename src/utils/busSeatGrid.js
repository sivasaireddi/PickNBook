/**
 * Shared SRDV bus seat classification and coordinate normalization helpers.
 *
 * Converts SRDV landscape matrices (ColumnNo = front->back, RowNo = driver->door)
 * into clean mobile portrait deck coordinates:
 * - laneIndex (horizontal X across coach width): mirrored RowNo descending so Driver side
 *   sits on the right (top-right steering wheel) and Door side sits on the left.
 * - trackIndex (vertical Y front->back): collision-free track units along ColumnNo.
 *
 * Also populates legacy field aliases (gridRow=laneIndex, gridCol=trackIndex,
 * normalizedRow=trackIndex, normalizedColumn=laneIndex, aisleAfterGridRow) for backward compatibility.
 */

export const SEAT_KIND = {
  SEATER: "seater",
  SLEEPER: "sleeper",
  VERTICAL_SLEEPER: "vertical-sleeper",
  EXIT: "exit",
};

const EXIT_NAME_REGEX = /EXIT/i;
const EMERGENCY_EXIT_REGEX = /BK_EXIT|BACK.*EXIT|EMERGENCY/i;

const toFiniteInt = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num) : fallback;
};

/**
 * Classifies an SRDV seat object into kind and portrait spans without confusing
 * Semi-Sleepers ("3") with Sleepers ("2") or Horizontal Sleepers with Vertical Sleepers.
 */
export const classifySeatGeometry = (seat = {}) => {
  const seatCode = String(seat.seatCode ?? seat.SeatName ?? seat.seatName ?? "").trim();
  const rawSeatType = String(seat.SeatType ?? seat.seatType ?? "");
  const seatTypeUpper = rawSeatType.trim().toUpperCase();

  const isExit = Boolean(seat.isExit) || EXIT_NAME_REGEX.test(seatCode);
  if (isExit) {
    const exitType =
      seat.exitType ||
      (EMERGENCY_EXIT_REGEX.test(seatCode) ? "BACK_EXIT" : "ROOF_EXIT");
    const exitLabel =
      exitType === "BACK_EXIT" ? "Emergency Exit" : "Roof Exit";
    return {
      seatKind: SEAT_KIND.EXIT,
      seatType: "Exit",
      isExit: true,
      exitType,
      exitLabel,
      isSleeper: false,
      isVerticalSleeper: false,
      trackSpan: 1,
      laneSpan: 1,
    };
  }

  const isSemiSleeper =
    seatTypeUpper === "3" ||
    seatTypeUpper.includes("SEMI");
  const isExplicitVertical =
    seatTypeUpper.includes("VERTICAL") || Boolean(seat.isVerticalSleeper);

  const numWidth = toFiniteInt(seat.Width ?? seat.width, 1) || 1;
  const numLength =
    toFiniteInt(seat.Length ?? seat.length ?? seat.Height ?? seat.height, 1) || 1;
  const isDoubleBerth =
    String(seat.DoubleBirth ?? seat.doubleBirth ?? "").toLowerCase() === "true" ||
    seat.DoubleBirth === true;

  const hasSleeperKeyword =
    seatTypeUpper === "2" ||
    seatTypeUpper.includes("SLEEPER") ||
    seatTypeUpper === "SL" ||
    seatTypeUpper.includes(" SL") ||
    seatTypeUpper.includes("BERTH");

  const isSleeper =
    !isSemiSleeper &&
    (hasSleeperKeyword ||
      isExplicitVertical ||
      isDoubleBerth ||
      numWidth > 1 ||
      numLength > 1 ||
      Boolean(seat.isSleeper));

  const isVerticalSleeper = isSleeper && isExplicitVertical;

  let seatKind = SEAT_KIND.SEATER;
  let seatType = isSemiSleeper ? "Semi-Sleeper" : "Seater";
  if (isVerticalSleeper) {
    seatKind = SEAT_KIND.VERTICAL_SLEEPER;
    seatType = "Vertical Sleeper";
  } else if (isSleeper) {
    seatKind = SEAT_KIND.SLEEPER;
    seatType = "Horizontal Sleeper";
  }

  return {
    seatKind,
    seatType,
    isExit: false,
    exitType: seat.exitType ?? null,
    exitLabel: null,
    isSleeper,
    isVerticalSleeper,
    // Portrait spans: longitudinal sleepers take 2 vertical tracks; vertical sleepers take 2 horizontal lanes
    trackSpan: isSleeper && !isVerticalSleeper ? 2 : 1,
    laneSpan: isVerticalSleeper ? 2 : 1,
  };
};

/**
 * Normalizes a single deck's array of seats (passenger seats + exits) into collision-free
 * portrait coordinates while preserving 2+2, 2+1, rear 5-bench, and mixed layouts.
 */
export const normalizeDeckSeats = (deckSeats = [], deckName = "LOWER") => {
  if (!Array.isArray(deckSeats) || deckSeats.length === 0) {
    return {
      seats: [],
      exits: [],
      allItems: [],
      meta: {
        deck: deckName,
        totalLanes: 0,
        totalTracks: 0,
        aisleAfterLanes: [],
        centerAisleLane: null,
        hasSleepers: false,
        hasSeaters: false,
      },
    };
  }

  const enriched = deckSeats.map((seat) => {
    const geom = classifySeatGeometry(seat);
    const rawRow = toFiniteInt(seat.rawRow ?? seat.row ?? seat.RowNo, 0);
    const rawCol = toFiniteInt(seat.rawCol ?? seat.column ?? seat.ColumnNo, 0);
    return {
      ...seat,
      ...geom,
      deck: deckName.toLowerCase(),
      rawRow,
      rawCol,
    };
  });

  const passengerItems = enriched.filter((item) => !item.isExit);
  const laneSourceItems = passengerItems.length > 0 ? passengerItems : enriched;

  // 1. Horizontal lanes across coach width from passenger seats (so exits don't add phantom passenger columns)
  const uniqueRawRowsDesc = Array.from(
    new Set(laneSourceItems.map((item) => item.rawRow)),
  ).sort((a, b) => b - a);

  const rawRowToLane = new Map();
  uniqueRawRowsDesc.forEach((rawRow, idx) => {
    rawRowToLane.set(rawRow, idx);
  });

  const aisleAfterLanes = [];
  for (let i = 0; i < uniqueRawRowsDesc.length - 1; i += 1) {
    if (uniqueRawRowsDesc[i] - uniqueRawRowsDesc[i + 1] > 1) {
      aisleAfterLanes.push(i);
    }
  }

  const totalLanes = uniqueRawRowsDesc.length;

  const resolveItemLanePlacement = (item) => {
    if (rawRowToLane.has(item.rawRow)) {
      const baseLane = rawRowToLane.get(item.rawRow);
      const laneIndex =
        item.laneSpan > 1 ? Math.max(0, baseLane - (item.laneSpan - 1)) : baseLane;
      return {
        laneIndex,
        inAisleAfterLane: null,
        exitPlacement: "grid",
      };
    }

    // Exit (or special marker) outside passenger RowNo set: check if it falls between two rows (in aisle)
    for (let i = 0; i < uniqueRawRowsDesc.length - 1; i += 1) {
      if (item.rawRow < uniqueRawRowsDesc[i] && item.rawRow > uniqueRawRowsDesc[i + 1]) {
        return {
          laneIndex: i,
          inAisleAfterLane: i,
          exitPlacement: "aisle",
        };
      }
    }

    // Clamped edge fallback
    const isLeftEdge =
      uniqueRawRowsDesc.length > 0 && item.rawRow > uniqueRawRowsDesc[0];
    return {
      laneIndex: isLeftEdge ? 0 : Math.max(0, totalLanes - 1),
      inAisleAfterLane: null,
      exitPlacement: isLeftEdge ? "left-edge" : "right-edge",
    };
  };

  const withLane = enriched.map((item) => {
    const placement = resolveItemLanePlacement(item);
    return {
      ...item,
      ...placement,
    };
  });

  // Detect 5-lane 2+2 bus with a center aisle lane used only at rear bench (seat 43) / roof exit
  const lanePassengerCounts = new Array(totalLanes).fill(0);
  withLane.forEach((item) => {
    if (!item.isExit) {
      lanePassengerCounts[item.laneIndex] =
        (lanePassengerCounts[item.laneIndex] || 0) + 1;
    }
  });

  let centerAisleLane = null;
  if (totalLanes === 5 && aisleAfterLanes.length === 0) {
    const middleCount = lanePassengerCounts[2] || 0;
    const outerMin = Math.min(
      lanePassengerCounts[0] || 0,
      lanePassengerCounts[1] || 0,
      lanePassengerCounts[3] || 0,
      lanePassengerCounts[4] || 0,
    );
    if (middleCount <= 1 && outerMin >= 3) {
      centerAisleLane = 2;
    }
  }

  // 2. Longitudinal tracks along coach length (ColumnNo ascending, front -> back)
  const passengerColSource = passengerItems.length > 0 ? passengerItems : withLane;
  const passengerColNums = Array.from(
    new Set(passengerColSource.map((item) => item.rawCol)),
  ).sort((a, b) => a - b);
  const maxPassengerRawCol =
    passengerColNums.length > 0 ? passengerColNums[passengerColNums.length - 1] : 0;
  const minPassengerRawCol = passengerColNums.length > 0 ? passengerColNums[0] : 0;

  // Include intermediate exit columns inside [minPassengerRawCol, maxPassengerRawCol] (e.g. Roof Exit before rear bench)
  const trackCols = Array.from(
    new Set(
      withLane
        .filter(
          (item) =>
            !item.isExit ||
            (item.rawCol >= minPassengerRawCol && item.rawCol <= maxPassengerRawCol),
        )
        .map((item) => item.rawCol),
    ),
  ).sort((a, b) => a - b);

  let minColStep = Infinity;
  for (let i = 0; i < passengerColNums.length - 1; i += 1) {
    const diff = passengerColNums[i + 1] - passengerColNums[i];
    if (diff > 0 && diff < minColStep) {
      minColStep = diff;
    }
  }
  if (!Number.isFinite(minColStep)) {
    minColStep = 1;
  }

  const laneOccupiedUntil = new Array(Math.max(1, totalLanes)).fill(0);
  const colToStartTrack = new Map();
  let prevStartTrack = 0;
  let prevMaxSpan = 1;

  trackCols.forEach((rawCol, k) => {
    const itemsAtCol = withLane.filter((item) => item.rawCol === rawCol);
    const colPassengers = itemsAtCol.filter((item) => !item.isExit);
    const itemsForBounds = colPassengers.length > 0 ? colPassengers : itemsAtCol;

    let startTrack = 0;
    if (k > 0) {
      const delta = rawCol - trackCols[k - 1];

      let requiredByLane = 0;
      itemsForBounds.forEach((item) => {
        if (item.exitPlacement === "aisle") return;
        for (
          let l = item.laneIndex;
          l < Math.min(totalLanes, item.laneIndex + item.laneSpan);
          l += 1
        ) {
          requiredByLane = Math.max(requiredByLane, laneOccupiedUntil[l] || 0);
        }
      });

      let desiredAdvance = 1;
      if (minColStep === 1) {
        if (delta === 1) {
          desiredAdvance = 1;
        } else if (delta === 2) {
          desiredAdvance = 2;
        } else {
          desiredAdvance = prevMaxSpan + 1;
        }
      } else {
        desiredAdvance = delta <= minColStep ? prevMaxSpan : prevMaxSpan + 1;
      }

      startTrack = Math.max(prevStartTrack + desiredAdvance, requiredByLane);
    }

    colToStartTrack.set(rawCol, startTrack);

    let maxSpanAtCol = 1;
    itemsAtCol.forEach((item) => {
      if (item.exitPlacement === "aisle") return;
      maxSpanAtCol = Math.max(maxSpanAtCol, item.trackSpan);
      const endTrack = startTrack + item.trackSpan;
      for (
        let l = item.laneIndex;
        l < Math.min(totalLanes, item.laneIndex + item.laneSpan);
        l += 1
      ) {
        laneOccupiedUntil[l] = Math.max(laneOccupiedUntil[l] || 0, endTrack);
      }
    });

    prevStartTrack = startTrack;
    prevMaxSpan = maxSpanAtCol;
  });

  const totalTracks = Math.max(1, ...laneOccupiedUntil);
  const firstAisleAfterLane = aisleAfterLanes.length > 0 ? aisleAfterLanes[0] : -1;

  const normalizedSeats = [];
  const normalizedExits = [];
  let hasSleepers = false;
  let hasSeaters = false;

  const finalizedItems = withLane.map((item) => {
    let trackIndex = colToStartTrack.get(item.rawCol);
    let isRearExit = false;

    if (trackIndex === undefined) {
      if (item.rawCol > maxPassengerRawCol) {
        trackIndex = totalTracks;
        isRearExit = true;
      } else {
        trackIndex = 0;
      }
    }

    const side =
      firstAisleAfterLane !== -1
        ? item.laneIndex <= firstAisleAfterLane
          ? "left"
          : "right"
        : item.laneIndex < totalLanes / 2
          ? "left"
          : "right";

    const finalized = {
      ...item,
      row: item.rawRow,
      column: item.rawCol,
      laneIndex: item.laneIndex,
      trackIndex,
      laneSpan: item.laneSpan,
      trackSpan: item.trackSpan,
      isRearExit,
      side,
      // Legacy field aliases kept aligned with SeaterSleeper2Plus1Standard & consumers
      gridRow: item.laneIndex,
      gridCol: trackIndex,
      normalizedRow: trackIndex,
      normalizedColumn: item.laneIndex,
      aisleAfterGridRow: firstAisleAfterLane,
    };

    if (finalized.isExit) {
      normalizedExits.push(finalized);
    } else {
      if (finalized.isSleeper) hasSleepers = true;
      else hasSeaters = true;
      normalizedSeats.push(finalized);
    }

    return finalized;
  });

  return {
    seats: normalizedSeats,
    exits: normalizedExits,
    allItems: finalizedItems,
    meta: {
      deck: deckName,
      totalLanes,
      totalTracks,
      aisleAfterLanes,
      aisleAfterGridRow: firstAisleAfterLane,
      centerAisleLane,
      hasSleepers,
      hasSeaters,
    },
  };
};
