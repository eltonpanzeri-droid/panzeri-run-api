import { RoutePoint } from './route';

export interface TerrainMapProps {
  points: RoutePoint[];
  drawn: RoutePoint[];
  marker: { lat: number; lon: number; frame?: number; flip?: boolean } | null;
  camera: { lat: number; lon: number; heading: number } | null;
  height: number;
  lineColor: string;
}
