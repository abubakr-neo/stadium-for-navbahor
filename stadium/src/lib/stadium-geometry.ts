export type TribuneCode = "WEST" | "EAST" | "NORTH" | "SOUTH";

export interface StadiumSpec {
  name: string;
  localName: string;
  city: string;
  officialCapacityApprox: number;
  prototypeSeatCount: number;
  pitchLengthMeters: number;
  pitchWidthMeters: number;
  fieldAreaLengthMeters: number;
  fieldAreaWidthMeters: number;
  trackArcCenterX: number;
  trackInnerRadius: number;
  trackOuterRadius: number;
  bowlInnerOffset: number;
  baseElevationY: number;
  rowRiseY: number;
  rowDepth: number;
}

export const STADIUM_SPEC: StadiumSpec = {
  name: "Navbahor Central Stadium",
  localName: "Navbahor Markaziy Stadioni",
  city: "Namangan, Uzbekistan",
  officialCapacityApprox: 21913,
  prototypeSeatCount: 2864,
  pitchLengthMeters: 105,
  pitchWidthMeters: 68,
  fieldAreaLengthMeters: 112,
  fieldAreaWidthMeters: 72,
  trackArcCenterX: 44,
  trackInnerRadius: 38,
  trackOuterRadius: 47,
  bowlInnerOffset: 50.5,
  baseElevationY: 2.3,
  rowRiseY: 0.58,
  rowDepth: 1.05,
};

export const AERIAL_OVERVIEW_CAMERA = {
  position: [0, 166, 134] as [number, number, number],
  target: [0, 0, 0] as [number, number, number],
};

export interface TribuneBlueprint {
  code: TribuneCode;
  name: string;
  description: string;
  hasRoof: boolean;
  color: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  sectors: SectorBlueprint[];
}

export interface SectorBlueprint {
  code: string;
  name: string;
  tier: "VIP" | "PREMIUM" | "STANDARD" | "FAN";
  basePrice: number;
  sortOrder: number;
  numRows: number;
  seatsPerRow: number;
  startParam: number; // x-coord for straight stands, angle (rad) for curved stands
  endParam: number;
}

export const TRIBUNE_BLUEPRINTS: TribuneBlueprint[] = [
  {
    code: "WEST",
    name: "West Main VIP Stand",
    description:
      "Covered main grandstand featuring VIP boxes, press & media tribune, and midfield sightlines directly above the player dugouts.",
    hasRoof: true,
    color: "#FACC15",
    cameraPos: [0, 34, 24],
    cameraTarget: [0, 5.5, -56],
    sectors: [
      {
        code: "W-PREM-1",
        name: "Sector W1 (West Premium Left)",
        tier: "PREMIUM",
        basePrice: 95000,
        sortOrder: 1,
        numRows: 10,
        seatsPerRow: 18,
        startParam: -42,
        endParam: -22,
      },
      {
        code: "W-VIP-2",
        name: "Sector W2 (Central VIP Left)",
        tier: "VIP",
        basePrice: 180000,
        sortOrder: 2,
        numRows: 10,
        seatsPerRow: 18,
        startParam: -20,
        endParam: -1,
      },
      {
        code: "W-VIP-3",
        name: "Sector W3 (Central VIP Right)",
        tier: "VIP",
        basePrice: 180000,
        sortOrder: 3,
        numRows: 10,
        seatsPerRow: 18,
        startParam: 1,
        endParam: 20,
      },
      {
        code: "W-PREM-4",
        name: "Sector W4 (West Premium Right)",
        tier: "PREMIUM",
        basePrice: 95000,
        sortOrder: 4,
        numRows: 10,
        seatsPerRow: 18,
        startParam: 22,
        endParam: 42,
      },
    ],
  },
  {
    code: "EAST",
    name: "East Tribune",
    description:
      "Open-air sunlit opposite grandstand offering wide tactical pitch views for families and home supporters.",
    hasRoof: false,
    color: "#38BDF8",
    cameraPos: [0, 36, -24],
    cameraTarget: [0, 6, 57],
    sectors: [
      {
        code: "E-1",
        name: "Sector E1 (East Corner North)",
        tier: "STANDARD",
        basePrice: 55000,
        sortOrder: 5,
        numRows: 12,
        seatsPerRow: 18,
        startParam: 42,
        endParam: 22,
      },
      {
        code: "E-2",
        name: "Sector E2 (East Central)",
        tier: "PREMIUM",
        basePrice: 75000,
        sortOrder: 6,
        numRows: 12,
        seatsPerRow: 18,
        startParam: 20,
        endParam: 1,
      },
      {
        code: "E-3",
        name: "Sector E3 (East Central)",
        tier: "PREMIUM",
        basePrice: 75000,
        sortOrder: 7,
        numRows: 12,
        seatsPerRow: 18,
        startParam: -1,
        endParam: -20,
      },
      {
        code: "E-4",
        name: "Sector E4 (East Corner South)",
        tier: "STANDARD",
        basePrice: 55000,
        sortOrder: 8,
        numRows: 12,
        seatsPerRow: 18,
        startParam: -22,
        endParam: -42,
      },
    ],
  },
  {
    code: "NORTH",
    name: "North Fan Tribune (Lochinlar)",
    description:
      "Curved north goal-end bowl famous for passionate Navbahor ultras, chants, and direct behind-goal perspective.",
    hasRoof: false,
    color: "#10B981",
    cameraPos: [18, 36, 0],
    cameraTarget: [-98, 5.5, 0],
    sectors: [
      {
        code: "N-1",
        name: "Sector N1 (North-East Curve)",
        tier: "FAN",
        basePrice: 40000,
        sortOrder: 9,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 0.54,
        endParam: Math.PI * 0.76,
      },
      {
        code: "N-2",
        name: "Sector N2 (Behind North Goal L)",
        tier: "FAN",
        basePrice: 35000,
        sortOrder: 10,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 0.78,
        endParam: Math.PI * 0.99,
      },
      {
        code: "N-3",
        name: "Sector N3 (Behind North Goal R)",
        tier: "FAN",
        basePrice: 35000,
        sortOrder: 11,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 1.01,
        endParam: Math.PI * 1.22,
      },
      {
        code: "N-4",
        name: "Sector N4 (North-West Curve)",
        tier: "FAN",
        basePrice: 40000,
        sortOrder: 12,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 1.24,
        endParam: Math.PI * 1.46,
      },
    ],
  },
  {
    code: "SOUTH",
    name: "South Tribune",
    description:
      "Curved south goal-end stand welcoming away supporters and general admission spectators.",
    hasRoof: false,
    color: "#A855F7",
    cameraPos: [-18, 36, 0],
    cameraTarget: [98, 5.5, 0],
    sectors: [
      {
        code: "S-1",
        name: "Sector S1 (South-West Curve)",
        tier: "STANDARD",
        basePrice: 45000,
        sortOrder: 13,
        numRows: 10,
        seatsPerRow: 16,
        startParam: -Math.PI * 0.46,
        endParam: -Math.PI * 0.24,
      },
      {
        code: "S-2",
        name: "Sector S2 (Behind South Goal L)",
        tier: "FAN",
        basePrice: 35000,
        sortOrder: 14,
        numRows: 10,
        seatsPerRow: 16,
        startParam: -Math.PI * 0.22,
        endParam: -Math.PI * 0.01,
      },
      {
        code: "S-3",
        name: "Sector S3 (Behind South Goal R)",
        tier: "FAN",
        basePrice: 35000,
        sortOrder: 15,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 0.01,
        endParam: Math.PI * 0.22,
      },
      {
        code: "S-4",
        name: "Sector S4 (South-East Curve)",
        tier: "STANDARD",
        basePrice: 45000,
        sortOrder: 16,
        numRows: 10,
        seatsPerRow: 16,
        startParam: Math.PI * 0.24,
        endParam: Math.PI * 0.46,
      },
    ],
  },
];

export interface GeneratedSeatCoord {
  seatNumber: number;
  posX: number;
  posY: number;
  posZ: number;
  rotY: number;
}

export interface GeneratedRowCoord {
  rowNumber: number;
  label: string;
  elevationY: number;
  radiusOffset: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  seats: GeneratedSeatCoord[];
}

export interface GeneratedSectorLayout {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  rows: GeneratedRowCoord[];
}

export function computePointAndInwardNormal(
  tribuneCode: TribuneCode,
  param: number,
  offsetFromCenterline: number
): { x: number; z: number; nx: number; nz: number } {
  if (tribuneCode === "WEST") {
    return {
      x: param,
      z: -offsetFromCenterline,
      nx: 0,
      nz: 1,
    };
  }
  if (tribuneCode === "EAST") {
    return {
      x: param,
      z: offsetFromCenterline,
      nx: 0,
      nz: -1,
    };
  }
  if (tribuneCode === "NORTH") {
    const cx = -STADIUM_SPEC.trackArcCenterX;
    const cosA = Math.cos(param);
    const sinA = Math.sin(param);
    return {
      x: cx + offsetFromCenterline * cosA,
      z: offsetFromCenterline * sinA,
      nx: -cosA,
      nz: -sinA,
    };
  }
  // SOUTH
  const cx = STADIUM_SPEC.trackArcCenterX;
  const cosA = Math.cos(param);
  const sinA = Math.sin(param);
  return {
    x: cx + offsetFromCenterline * cosA,
    z: offsetFromCenterline * sinA,
    nx: -cosA,
    nz: -sinA,
  };
}

export function generateSectorGeometry(
  tribuneCode: TribuneCode,
  sector: SectorBlueprint
): GeneratedSectorLayout {
  const rows: GeneratedRowCoord[] = [];
  const midParam = (sector.startParam + sector.endParam) / 2;

  for (let r = 0; r < sector.numRows; r++) {
    const rowNumber = r + 1;
    const offset = STADIUM_SPEC.bowlInnerOffset + r * STADIUM_SPEC.rowDepth;
    const elevationY = STADIUM_SPEC.baseElevationY + r * STADIUM_SPEC.rowRiseY;

    const midPoint = computePointAndInwardNormal(tribuneCode, midParam, offset);
    const rowCamDist = 13.5;
    const rowCamPos: [number, number, number] = [
      Number((midPoint.x + midPoint.nx * rowCamDist).toFixed(2)),
      Number((elevationY + 5.2).toFixed(2)),
      Number((midPoint.z + midPoint.nz * rowCamDist).toFixed(2)),
    ];
    const rowCamTarget: [number, number, number] = [
      Number(midPoint.x.toFixed(2)),
      Number((elevationY + 0.4).toFixed(2)),
      Number(midPoint.z.toFixed(2)),
    ];

    const seats: GeneratedSeatCoord[] = [];
    for (let s = 0; s < sector.seatsPerRow; s++) {
      const t = sector.seatsPerRow === 1 ? 0.5 : s / (sector.seatsPerRow - 1);
      const param = sector.startParam + t * (sector.endParam - sector.startParam);
      const pt = computePointAndInwardNormal(tribuneCode, param, offset);
      // Face toward pitch center (0, 0)
      const rotY = Math.atan2(-pt.x, -pt.z);

      seats.push({
        seatNumber: s + 1,
        posX: Number(pt.x.toFixed(3)),
        posY: Number(elevationY.toFixed(3)),
        posZ: Number(pt.z.toFixed(3)),
        rotY: Number(rotY.toFixed(4)),
      });
    }

    rows.push({
      rowNumber,
      label: `Row ${rowNumber}`,
      elevationY: Number(elevationY.toFixed(3)),
      radiusOffset: Number(offset.toFixed(3)),
      cameraPos: rowCamPos,
      cameraTarget: rowCamTarget,
      seats,
    });
  }

  const midRowOffset =
    STADIUM_SPEC.bowlInnerOffset + ((sector.numRows - 1) / 2) * STADIUM_SPEC.rowDepth;
  const midRowY =
    STADIUM_SPEC.baseElevationY + ((sector.numRows - 1) / 2) * STADIUM_SPEC.rowRiseY;
  const sectorCenter = computePointAndInwardNormal(tribuneCode, midParam, midRowOffset);
  const sectorCamDist = 29;

  return {
    cameraPos: [
      Number((sectorCenter.x + sectorCenter.nx * sectorCamDist).toFixed(2)),
      Number((midRowY + 13).toFixed(2)),
      Number((sectorCenter.z + sectorCenter.nz * sectorCamDist).toFixed(2)),
    ],
    cameraTarget: [
      Number(sectorCenter.x.toFixed(2)),
      Number(midRowY.toFixed(2)),
      Number(sectorCenter.z.toFixed(2)),
    ],
    rows,
  };
}

export interface SeatPerspectiveMetrics {
  eyePosition: [number, number, number];
  lookTarget: [number, number, number];
  distanceToPitchCenterMeters: number;
  distanceToNearestGoalMeters: number;
  distanceToTouchlineMeters: number;
  viewingAngleDeg: number;
  nearestGoalSide: "North Goal" | "South Goal";
  sightlineSummary: string;
}

export const BOWL_ROWS = 12;
export const UPPER_BOWL_ROWS = 10;
export const UPPER_TIER_INNER_OFFSET = 65.8;
export const UPPER_TIER_BASE_Y = 10.2;
export const UPPER_TIER_ROW_RISE_Y = 0.64;
export const SEATED_EYE_HEIGHT = 1.22; // metres above the tread: a seated adult's eye level

export function computeSeatPerspective(
  posX: number,
  posY: number,
  posZ: number,
  tribuneCode: string,
  hasRoof: boolean,
  rotY: number = Math.atan2(-posX, -posZ)
): SeatPerspectiveMetrics {
  const eyeY = posY + SEATED_EYE_HEIGHT;
  // Head sits slightly forward of the backrest, over the cushion
  const eyeX = posX - Math.sin(rotY) * 0.02;
  const eyeZ = posZ - Math.cos(rotY) * 0.02;
  const distCenter = Math.hypot(posX, posZ);

  const northGoalDist = Math.hypot(posX - -52.5, posZ);
  const southGoalDist = Math.hypot(posX - 52.5, posZ);
  const nearestGoalDist = Math.min(northGoalDist, southGoalDist);
  const nearestGoalSide = northGoalDist <= southGoalDist ? "North Goal" : "South Goal";

  const dxTouch = Math.max(0, Math.abs(posX) - 52.5);
  const dzTouch = Math.max(0, Math.abs(posZ) - 34);
  const distTouchline = Math.hypot(dxTouch, dzTouch);

  // Viewing angle relative to pitch longitudinal axis (0° = behind goal, 90° = midfield touchline)
  const angleRad = Math.atan2(Math.abs(posZ), Math.abs(posX));
  const viewingAngleDeg = Math.round((angleRad * 180) / Math.PI);

  // Look at the middle of the pitch, slightly biased so the nearest goal stays in frame
  const lookX = posX * -0.12;
  const lookZ = posZ * -0.1;

  let sightlineSummary = "Unobstructed Open-Air Bowl Sightline";
  if (tribuneCode === "WEST" && hasRoof) {
    sightlineSummary =
      Math.abs(posX) < 22
        ? "Covered VIP Canopy • Elevated Midfield Sightline"
        : "Covered West Stand • Diagonal Attacking View";
  } else if (tribuneCode === "EAST") {
    sightlineSummary =
      Math.abs(posX) < 22
        ? "Open-Air Midfield • Full Tactical Panorama"
        : "Open-Air East Stand • Wide Corner Perspective";
  } else if (tribuneCode === "NORTH") {
    sightlineSummary = "Behind North Goal • Ultra Fan End Atmosphere";
  } else if (tribuneCode === "SOUTH") {
    sightlineSummary = "Behind South Goal • Direct Goalmouth Line";
  }

  return {
    eyePosition: [Number(eyeX.toFixed(3)), Number(eyeY.toFixed(3)), Number(eyeZ.toFixed(3))],
    lookTarget: [Number(lookX.toFixed(2)), 0.6, Number(lookZ.toFixed(2))],
    distanceToPitchCenterMeters: Math.round(distCenter),
    distanceToNearestGoalMeters: Math.round(nearestGoalDist),
    distanceToTouchlineMeters: Math.round(distTouchline),
    viewingAngleDeg,
    nearestGoalSide,
    sightlineSummary,
  };
}
