export interface MapOverlay {
  x: number; // left edge (%)
  y: number; // top edge (%)
  w: number; // width (%)
  h: number; // height (%)
  color: string;
  icon: string;
}

export interface BuildingApi {
  _id: string;
  code: string;
  buildingNumber: string;
  name: string;
  isActive: boolean;
}

export interface ClassroomApi {
  _id: string;
  roomNumber: string;
  name: string;
  floor: number;
  roomType: string;
  capacity: number;
  isAvailable: boolean;
  building?: BuildingApi; // Populated field for global search
}

// Merged type used for rendering: API data + UI overlay
export interface Building extends BuildingApi, MapOverlay {}
