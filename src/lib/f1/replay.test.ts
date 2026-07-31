import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Recorder } from './recorder';
import { ReplaySource } from './replaySource';
import type { MessageSource } from './types';

class FakeSource extends EventTarget implements MessageSource {
  connect() {}
  disconnect() {}
  emit(topic: string, value: unknown) {
    this.dispatchEvent(new CustomEvent('topic', { detail: { topic, value } }));
  }
}

describe('Recorder', () => {
  it('buffers topic events with timestamps relative to start()', () => {
    vi.useFakeTimers();
    const source = new FakeSource();
    const recorder = new Recorder();
    recorder.start(source);

    source.emit('DriverList', { '1': {} });
    vi.advanceTimersByTime(1000);
    source.emit('TimingData', { Lines: {} });

    const buffer = recorder.toBuffer();
    expect(buffer.events).toEqual([
      { t: 0, topic: 'DriverList', value: { '1': {} } },
      { t: 1000, topic: 'TimingData', value: { Lines: {} } },
    ]);
    vi.useRealTimers();
  });

  it('stops listening after stop()', () => {
    const source = new FakeSource();
    const recorder = new Recorder();
    recorder.start(source);
    recorder.stop();
    source.emit('DriverList', { '1': {} });
    expect(recorder.toBuffer().events).toEqual([]);
  });
});

describe('ReplaySource', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('replays buffered events at their recorded offsets and then disconnects', () => {
    const replay = new ReplaySource({
      recordedAt: new Date().toISOString(),
      events: [
        { t: 0, topic: 'DriverList', value: 'a' },
        { t: 500, topic: 'TimingData', value: 'b' },
      ],
    });

    const statuses: string[] = [];
    const topics: unknown[] = [];
    replay.addEventListener('status', (e) => statuses.push((e as CustomEvent).detail));
    replay.addEventListener('topic', (e) => topics.push((e as CustomEvent).detail));

    replay.connect();
    expect(statuses).toEqual(['connecting', 'connected']);

    vi.advanceTimersByTime(0);
    expect(topics).toEqual([{ topic: 'DriverList', value: 'a' }]);

    vi.advanceTimersByTime(500);
    expect(topics).toEqual([
      { topic: 'DriverList', value: 'a' },
      { topic: 'TimingData', value: 'b' },
    ]);

    vi.advanceTimersByTime(100);
    expect(statuses).toEqual(['connecting', 'connected', 'disconnected']);
  });

  it('scales playback by speed', () => {
    const replay = new ReplaySource(
      { recordedAt: new Date().toISOString(), events: [{ t: 1000, topic: 'DriverList', value: 'a' }] },
      2,
    );
    const topics: unknown[] = [];
    replay.addEventListener('topic', (e) => topics.push((e as CustomEvent).detail));
    replay.connect();

    vi.advanceTimersByTime(499);
    expect(topics).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(topics).toEqual([{ topic: 'DriverList', value: 'a' }]);
  });

  it('disconnect() clears pending timers so no further topic events fire', () => {
    const replay = new ReplaySource({
      recordedAt: new Date().toISOString(),
      events: [{ t: 1000, topic: 'DriverList', value: 'a' }],
    });
    const topics: unknown[] = [];
    replay.addEventListener('topic', (e) => topics.push((e as CustomEvent).detail));
    replay.connect();
    replay.disconnect();

    vi.advanceTimersByTime(2000);
    expect(topics).toEqual([]);
  });
});
