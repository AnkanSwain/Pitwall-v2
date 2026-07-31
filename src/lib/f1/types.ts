export interface Driver {
  driverNumber: string;
  nameAcronym: string;
  fullName: string;
  teamColour: string;
  teamName: string;
  headshotUrl: string;
}

export interface CarPosition {
  x: number;
  y: number;
  status: string;
}

export interface TimingLine {
  position: number;
  gap: string;
  lapTime: string;
  bestTime: string;
  inPit: boolean;
  pitOut: boolean;
}

export interface Stint {
  compound: string;
  laps: number;
}

/** Decoded CarData.z channel snapshot for one driver. Channel numbers match F1's SignalR schema. */
export interface CarTelemetry {
  rpm: number;
  speed: number;
  gear: number;
  throttle: number;
  brake: number;
  drs: number;
}

export type TrackStatusCode = '1' | '2' | '3' | '4' | '5' | '6' | '7';

export interface TrackStatus {
  label: string;
  className: string;
}

export interface RaceControlMessage {
  time: string;
  flag: string;
  message: string;
}

export interface SessionInfo {
  name: string;
}

export interface LapCount {
  current: number;
  total?: number;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

/**
 * Common shape for anything that can feed the store: a live F1Connection or a
 * recorded ReplaySource. Both dispatch 'status' (ConnectionStatus detail) and
 * 'topic' ({topic, value} detail) events.
 */
export interface MessageSource extends EventTarget {
  connect(): void;
  disconnect(): void;
}

/** Topics subscribed on the F1 SignalR stream. */
export const TOPICS = [
  'Heartbeat', 'DriverList', 'Position.z', 'CarData.z',
  'TimingData', 'TimingAppData', 'TrackStatus',
  'RaceControlMessages', 'SessionInfo', 'LapCount',
] as const;

export type Topic = (typeof TOPICS)[number];
