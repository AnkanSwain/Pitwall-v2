import type { ComponentType } from 'react';
import { TrackMapView } from './TrackMapView';
import { RaceOrderView } from './RaceOrderView';

export interface ViewDef {
  id: string;
  label: string;
  Component: ComponentType;
}

/** Adding a view is one entry here — Header's toggle and App's router both read this list. */
export const VIEWS: ViewDef[] = [
  { id: 'track', label: 'Track Map', Component: TrackMapView },
  { id: 'linear', label: 'Race Order', Component: RaceOrderView },
];
