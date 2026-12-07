/** What every LiveMap draws: one marker, and a circle around it when the phone's position is rough. */
export interface LiveMapProps {
  lat: number;
  lng: number;
  /** The accuracy, in metres. */
  accuracyM?: number;
  /** The position is old: greyed. */
  stale: boolean;
}
