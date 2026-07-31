import type {
  CarPosition,
  CarTelemetry,
  Driver,
  LapCount,
  RaceControlMessage,
  SessionInfo,
  Stint,
  TimingLine,
  TrackStatus,
} from './types';

/**
 * Pure data-processing functions: (current slice, raw SignalR payload) -> new slice.
 * No DOM access, no mutation of inputs — safe to unit test and safe to feed from
 * either a live F1Connection or a recorded ReplaySource.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

export function processDriverList(current: Record<string, Driver>, data: Raw): Record<string, Driver> {
  const next = { ...current };
  for (const [num, info] of Object.entries<Raw>(data)) {
    if (typeof info !== 'object' || info === null) continue;
    const existing = next[num];
    next[num] = {
      driverNumber: num,
      nameAcronym: info.Tla || existing?.nameAcronym || num,
      fullName: info.FullName || existing?.fullName || num,
      teamColour: info.TeamColour || existing?.teamColour || '888888',
      teamName: info.TeamName || existing?.teamName || '',
      headshotUrl: info.HeadshotUrl || existing?.headshotUrl || '',
    };
  }
  return next;
}

export function processTimingData(current: Record<string, TimingLine>, data: Raw): Record<string, TimingLine> {
  const lines = data?.Lines || data;
  const next = { ...current };
  for (const [num, info] of Object.entries<Raw>(lines)) {
    if (typeof info !== 'object' || info === null) continue;
    const existing = next[num];
    next[num] = {
      position: parseInt(info.Position) || existing?.position || 99,
      gap: info.GapToLeader || existing?.gap || '',
      lapTime: info.LastLapTime?.Value || existing?.lapTime || '',
      bestTime: info.BestLapTime?.Value || existing?.bestTime || '',
      inPit: info.InPit ?? existing?.inPit ?? false,
      pitOut: info.PitOut ?? existing?.pitOut ?? false,
    };
  }
  return next;
}

export function processTimingAppData(current: Record<string, Stint>, data: Raw): Record<string, Stint> {
  const lines = data?.Lines || data;
  const next = { ...current };
  for (const [num, info] of Object.entries<Raw>(lines)) {
    if (typeof info !== 'object' || info === null) continue;
    const stints = info.Stints;
    if (!stints) continue;
    const lastStint = Array.isArray(stints) ? stints[stints.length - 1] : Object.values<Raw>(stints).pop();
    if (!lastStint) continue;
    const existing = next[num];
    const raw = lastStint.Compound || '';
    next[num] = {
      compound: raw === 'UNKNOWN' || raw === '' ? existing?.compound || '-' : raw[0],
      laps: lastStint.TotalLaps || existing?.laps || 0,
    };
  }
  return next;
}

export function processPositions(current: Record<string, CarPosition>, data: Raw): Record<string, CarPosition> {
  const entries = data?.Position?.[0]?.Entries ?? data?.Entries ?? data;
  if (!entries || typeof entries !== 'object') return current;
  const next = { ...current };
  for (const [num, entry] of Object.entries<Raw>(entries)) {
    if (entry.X == null || entry.Y == null) continue;
    next[num] = { x: entry.X, y: entry.Y, status: entry.Status || 'OnTrack' };
  }
  return next;
}

/**
 * CarData.z channels, per F1's SignalR schema: 0=RPM, 2=Speed, 3=nGear, 4=Throttle, 5=Brake, 45=DRS.
 * Takes the last sampled entry per driver (matches how position snapshots are handled).
 */
export function processCarData(current: Record<string, CarTelemetry>, data: Raw): Record<string, CarTelemetry> {
  const entries = data?.Entries;
  if (!Array.isArray(entries) || entries.length === 0) return current;
  const cars = entries[entries.length - 1]?.Cars;
  if (!cars || typeof cars !== 'object') return current;
  const next = { ...current };
  for (const [num, car] of Object.entries<Raw>(cars)) {
    const ch = car?.Channels;
    if (!ch) continue;
    next[num] = {
      rpm: ch['0'] ?? 0,
      speed: ch['2'] ?? 0,
      gear: ch['3'] ?? 0,
      throttle: ch['4'] ?? 0,
      brake: ch['5'] ?? 0,
      drs: ch['45'] ?? 0,
    };
  }
  return next;
}

const TRACK_STATUS_MAP: Record<string, TrackStatus> = {
  '1': { label: 'All Clear', className: 'status-green' },
  '2': { label: 'Yellow Flag', className: 'status-yellow' },
  '3': { label: 'Flag', className: 'status-yellow' },
  '4': { label: 'Safety Car', className: 'status-sc' },
  '5': { label: 'Red Flag', className: 'status-red' },
  '6': { label: 'Virt. Safety Car', className: 'status-vsc' },
  '7': { label: 'Virt. Safety Car', className: 'status-vsc' },
};

export function processTrackStatus(data: Raw): TrackStatus {
  return TRACK_STATUS_MAP[data?.Status] || { label: 'Unknown', className: 'status-green' };
}

export function processRaceControl(data: Raw): RaceControlMessage | null {
  const messages = data?.Messages || (Array.isArray(data) ? data : Object.values<Raw>(data ?? {}));
  if (!Array.isArray(messages)) return null;
  const recent = messages[messages.length - 1];
  if (!recent?.Message) return null;
  return {
    time: recent.Utc?.split('T')[1]?.split('.')[0] || '',
    flag: recent.Flag || '',
    message: recent.Message,
  };
}

export function processSessionInfo(data: Raw): SessionInfo | null {
  const name = data?.Name || data?.Meeting?.Name || '';
  return name ? { name } : null;
}

export function processLapCount(data: Raw): LapCount | null {
  const current = data?.CurrentLap;
  if (current == null) return null;
  return { current, total: data?.TotalLaps };
}
