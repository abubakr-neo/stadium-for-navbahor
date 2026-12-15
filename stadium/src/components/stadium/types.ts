export type CameraLevel = "OVERVIEW" | "TRIBUNE" | "SECTOR" | "ROW" | "SEAT_VIEW";

export interface StadiumMatchInfo {
  id: string;
  title: string;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  status: string;
  priceMultiplier: number;
  isPrototypeSchedule: boolean;
}

export interface TribuneItem {
  id: string;
  code: "WEST" | "EAST" | "NORTH" | "SOUTH" | string;
  name: string;
  description: string;
  hasRoof: boolean;
  color: string;
  cameraPosX: number;
  cameraPosY: number;
  cameraPosZ: number;
  cameraTargetX: number;
  cameraTargetY: number;
  cameraTargetZ: number;
}

export interface SectorItem {
  id: string;
  code: string;
  name: string;
  tribuneId: string;
  tier: string;
  basePrice: number;
  effectivePrice: number;
  isActive: boolean;
  sortOrder: number;
  startAngle: number;
  endAngle: number;
  cameraPosX: number;
  cameraPosY: number;
  cameraPosZ: number;
  cameraTargetX: number;
  cameraTargetY: number;
  cameraTargetZ: number;
}

export interface RowItem {
  id: string;
  sectorId: string;
  rowNumber: number;
  label: string;
  elevationY: number;
  radiusOffset: number;
  cameraPosX: number;
  cameraPosY: number;
  cameraPosZ: number;
  cameraTargetX: number;
  cameraTargetY: number;
  cameraTargetZ: number;
}

export interface SeatItem {
  id: string;
  sectorId: string;
  rowId: string;
  seatNumber: number;
  label: string;
  posX: number;
  posY: number;
  posZ: number;
  rotY: number;
  masterStatus: "AVAILABLE" | "UNAVAILABLE";
  matchStatus: "AVAILABLE" | "BOOKED" | "UNAVAILABLE";
  /** NONE | PENDING (unpaid hold) | CONFIRMED (paid / active ticket) */
  ticketState: "NONE" | "PENDING" | "CONFIRMED";
  /** true only when a spectator must be drawn in this seat for the selected match */
  hasSpectator: boolean;
}

export interface StadiumPayload {
  match: StadiumMatchInfo | null;
  tribunes: TribuneItem[];
  sectors: SectorItem[];
  rows: RowItem[];
  seats: SeatItem[];
}
