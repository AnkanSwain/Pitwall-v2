import { create } from 'zustand';
import { F1Connection, type TopicEventDetail } from '../lib/f1/connection';
import { fetchOpenF1TrackOutline } from '../lib/f1/openf1';
import {
  processCarData,
  processDriverList,
  processLapCount,
  processPositions,
  processRaceControl,
  processSessionInfo,
  processTimingAppData,
  processTimingData,
  processTrackStatus,
} from '../lib/f1/processors';
import type { RecordingBuffer } from '../lib/f1/recorder';
import { ReplaySource } from '../lib/f1/replaySource';
import type {
  CarPosition,
  CarTelemetry,
  ConnectionStatus,
  Driver,
  LapCount,
  MessageSource,
  RaceControlMessage,
  SessionInfo,
  Stint,
  TimingLine,
  Topic,
  TrackStatus,
} from '../lib/f1/types';

interface PositionBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const EMPTY_BOUNDS: PositionBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
const MAX_TRACK_POINTS = 50000;
const TRACK_POINT_TRIM = 5000;
const TRACK_POINT_SAMPLE_RATE = 0.1;

interface F1State {
  drivers: Record<string, Driver>;
  positions: Record<string, CarPosition>;
  timing: Record<string, TimingLine>;
  stints: Record<string, Stint>;
  telemetry: Record<string, CarTelemetry>;
  trackStatus: TrackStatus;
  raceControlMessages: RaceControlMessage[];
  sessionInfo: SessionInfo | null;
  lapCount: LapCount | null;
  connectionStatus: ConnectionStatus;
  trackPoints: [number, number][];
  positionBounds: PositionBounds;

  source: MessageSource | null;
  /** Connect to the live F1 stream via the Cloudflare Worker proxy. */
  connect: (workerUrl: string) => void;
  /** Replay a recorded buffer through the same pipeline — no live session needed. */
  loadReplay: (buffer: RecordingBuffer, speed?: number) => void;
  disconnect: () => void;
}

function updateBounds(bounds: PositionBounds, x: number, y: number): PositionBounds {
  return {
    minX: Math.min(bounds.minX, x),
    maxX: Math.max(bounds.maxX, x),
    minY: Math.min(bounds.minY, y),
    maxY: Math.max(bounds.maxY, y),
  };
}

export const useF1Store = create<F1State>((set, get) => {
  function handleTopic({ topic, value }: TopicEventDetail) {
    switch (topic as Topic) {
      case 'DriverList':
        set((s) => ({ drivers: processDriverList(s.drivers, value) }));
        break;
      case 'TimingData':
        set((s) => ({ timing: processTimingData(s.timing, value) }));
        break;
      case 'TimingAppData':
        set((s) => ({ stints: processTimingAppData(s.stints, value) }));
        break;
      case 'TrackStatus':
        set({ trackStatus: processTrackStatus(value) });
        break;
      case 'RaceControlMessages': {
        const msg = processRaceControl(value);
        if (msg) set((s) => ({ raceControlMessages: [msg, ...s.raceControlMessages].slice(0, 50) }));
        break;
      }
      case 'SessionInfo': {
        const info = processSessionInfo(value);
        if (info) set({ sessionInfo: info });
        break;
      }
      case 'LapCount': {
        const lap = processLapCount(value);
        if (lap) set({ lapCount: lap });
        break;
      }
      case 'Position.z': {
        set((s) => {
          const positions = processPositions(s.positions, value);
          let bounds = s.positionBounds;
          let trackPoints = s.trackPoints;
          for (const pos of Object.values(positions)) {
            bounds = updateBounds(bounds, pos.x, pos.y);
          }
          const newlyAdded: [number, number][] = [];
          for (const pos of Object.values(positions)) {
            if (Math.random() < TRACK_POINT_SAMPLE_RATE) newlyAdded.push([pos.x, pos.y]);
          }
          if (newlyAdded.length) {
            trackPoints = [...trackPoints, ...newlyAdded];
            if (trackPoints.length > MAX_TRACK_POINTS) trackPoints = trackPoints.slice(TRACK_POINT_TRIM);
          }
          return { positions, positionBounds: bounds, trackPoints };
        });
        break;
      }
      case 'CarData.z':
        set((s) => ({ telemetry: processCarData(s.telemetry, value) }));
        break;
    }
  }

  /** Wires status/topic events for any MessageSource (live or replayed) into the store. */
  function wireSource(source: MessageSource, { fetchTrackOutline }: { fetchTrackOutline: boolean }) {
    if (get().source) return;
    source.addEventListener('status', (e) => {
      const status = (e as CustomEvent<ConnectionStatus>).detail;
      set({ connectionStatus: status });
      if (status === 'connected' && fetchTrackOutline) {
        fetchOpenF1TrackOutline().then((points) => {
          if (points.length === 0) return;
          set((s) => {
            let bounds = s.positionBounds;
            for (const [x, y] of points) bounds = updateBounds(bounds, x, y);
            return { trackPoints: [...s.trackPoints, ...points], positionBounds: bounds };
          });
        });
      }
      if (status === 'disconnected' || status === 'error') set({ source: null });
    });
    source.addEventListener('topic', (e) => handleTopic((e as CustomEvent<TopicEventDetail>).detail));
    set({ source });
    source.connect();
  }

  return {
    drivers: {},
    positions: {},
    timing: {},
    stints: {},
    telemetry: {},
    trackStatus: { label: 'All Clear', className: 'status-green' },
    raceControlMessages: [],
    sessionInfo: null,
    lapCount: null,
    connectionStatus: 'disconnected',
    trackPoints: [],
    positionBounds: EMPTY_BOUNDS,

    source: null,

    connect(workerUrl: string) {
      wireSource(new F1Connection(workerUrl), { fetchTrackOutline: true });
    },

    loadReplay(buffer: RecordingBuffer, speed = 1) {
      wireSource(new ReplaySource(buffer, speed), { fetchTrackOutline: false });
    },

    disconnect() {
      get().source?.disconnect();
      set({ source: null, connectionStatus: 'disconnected' });
    },
  };
});
