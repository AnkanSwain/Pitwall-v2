import { describe, expect, it } from 'vitest';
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
} from './processors';

describe('processDriverList', () => {
  it('maps raw driver entries and preserves prior values when fields are missing', () => {
    const first = processDriverList({}, {
      '1': { Tla: 'VER', FullName: 'Max Verstappen', TeamColour: '3671C6', TeamName: 'Red Bull' },
    });
    expect(first['1']).toEqual({
      driverNumber: '1',
      nameAcronym: 'VER',
      fullName: 'Max Verstappen',
      teamColour: '3671C6',
      teamName: 'Red Bull',
      headshotUrl: '',
    });

    const second = processDriverList(first, { '1': {} });
    expect(second['1'].nameAcronym).toBe('VER');
  });
});

describe('processTimingData', () => {
  it('parses position, gap and pit flags, keeping prior values as fallback', () => {
    const result = processTimingData({}, {
      Lines: { '1': { Position: '1', GapToLeader: '', InPit: false, PitOut: true } },
    });
    expect(result['1']).toMatchObject({ position: 1, gap: '', inPit: false, pitOut: true });

    const updated = processTimingData(result, { Lines: { '1': { Position: '2' } } });
    expect(updated['1'].pitOut).toBe(true); // preserved
    expect(updated['1'].position).toBe(2);
  });
});

describe('processTimingAppData', () => {
  it('reads the last stint and normalises UNKNOWN compound to prior value', () => {
    const result = processTimingAppData({}, {
      Lines: { '44': { Stints: [{ Compound: 'SOFT', TotalLaps: 5 }, { Compound: 'MEDIUM', TotalLaps: 2 }] } },
    });
    expect(result['44']).toEqual({ compound: 'M', laps: 2 });

    const withUnknown = processTimingAppData(result, {
      Lines: { '44': { Stints: [{ Compound: 'UNKNOWN', TotalLaps: 3 }] } },
    });
    expect(withUnknown['44'].compound).toBe('M');
    expect(withUnknown['44'].laps).toBe(3);
  });
});

describe('processPositions', () => {
  it('extracts entries from the nested Position.z shape and skips missing coordinates', () => {
    const result = processPositions({}, {
      Position: [{ Entries: { '1': { X: 100, Y: 200, Status: 'OnTrack' }, '2': { X: null, Y: null } } }],
    });
    expect(result['1']).toEqual({ x: 100, y: 200, status: 'OnTrack' });
    expect(result['2']).toBeUndefined();
  });

  it('accepts a flat Entries shape too', () => {
    const result = processPositions({}, { Entries: { '5': { X: 1, Y: 2 } } });
    expect(result['5']).toEqual({ x: 1, y: 2, status: 'OnTrack' });
  });
});

describe('processCarData', () => {
  it('decodes the last sampled entry channels per driver', () => {
    const result = processCarData({}, {
      Entries: [
        { Cars: { '1': { Channels: { '0': 1000, '2': 50 } } } },
        { Cars: { '1': { Channels: { '0': 11000, '2': 310, '3': 8, '4': 100, '5': 0, '45': 1 } } } },
      ],
    });
    expect(result['1']).toEqual({ rpm: 11000, speed: 310, gear: 8, throttle: 100, brake: 0, drs: 1 });
  });
});

describe('processTrackStatus', () => {
  it('maps known status codes and falls back to Unknown', () => {
    expect(processTrackStatus({ Status: '4' })).toEqual({ label: 'Safety Car', className: 'status-sc' });
    expect(processTrackStatus({ Status: '99' })).toEqual({ label: 'Unknown', className: 'status-green' });
  });
});

describe('processRaceControl', () => {
  it('returns only the most recent message', () => {
    const msg = processRaceControl({
      Messages: [
        { Utc: '2026-07-31T12:00:00', Flag: 'GREEN', Message: 'old' },
        { Utc: '2026-07-31T12:01:02.500', Flag: 'YELLOW', Message: 'DOUBLE YELLOW FLAG' },
      ],
    });
    expect(msg).toEqual({ time: '12:01:02', flag: 'YELLOW', message: 'DOUBLE YELLOW FLAG' });
  });

  it('returns null when there are no messages', () => {
    expect(processRaceControl({ Messages: [] })).toBeNull();
  });
});

describe('processSessionInfo', () => {
  it('returns null when no name is present', () => {
    expect(processSessionInfo({})).toBeNull();
  });

  it('reads Name or Meeting.Name', () => {
    expect(processSessionInfo({ Name: 'Race' })).toEqual({ name: 'Race' });
    expect(processSessionInfo({ Meeting: { Name: 'British GP' } })).toEqual({ name: 'British GP' });
  });
});

describe('processLapCount', () => {
  it('returns null when CurrentLap is missing', () => {
    expect(processLapCount({})).toBeNull();
  });

  it('reads current and total laps', () => {
    expect(processLapCount({ CurrentLap: 12, TotalLaps: 52 })).toEqual({ current: 12, total: 52 });
  });
});
