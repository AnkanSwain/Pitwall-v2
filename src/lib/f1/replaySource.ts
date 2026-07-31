import type { RecordingBuffer } from './recorder';
import type { ConnectionStatus, MessageSource, Topic } from './types';

/**
 * Replays a recorded buffer through the same 'status'/'topic' event interface
 * as F1Connection, so it's a drop-in MessageSource for the store — testing and
 * demoing the UI doesn't require waiting for a live F1 session.
 */
export class ReplaySource extends EventTarget implements MessageSource {
  private buffer: RecordingBuffer;
  private speed: number;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(buffer: RecordingBuffer, speed = 1) {
    super();
    this.buffer = buffer;
    this.speed = speed;
  }

  private setStatus(status: ConnectionStatus) {
    this.dispatchEvent(new CustomEvent<ConnectionStatus>('status', { detail: status }));
  }

  private emitTopic(topic: Topic, value: unknown) {
    this.dispatchEvent(new CustomEvent('topic', { detail: { topic, value } }));
  }

  connect(): void {
    this.setStatus('connecting');
    this.setStatus('connected');

    for (const event of this.buffer.events) {
      const timer = setTimeout(() => this.emitTopic(event.topic, event.value), event.t / this.speed);
      this.timers.push(timer);
    }

    const lastT = this.buffer.events.at(-1)?.t ?? 0;
    const endTimer = setTimeout(() => this.setStatus('disconnected'), (lastT + 100) / this.speed);
    this.timers.push(endTimer);
  }

  disconnect(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
    this.setStatus('disconnected');
  }
}
