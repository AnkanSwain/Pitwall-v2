import type { TopicEventDetail } from './connection';
import type { MessageSource, Topic } from './types';

export interface RecordedEvent {
  /** Milliseconds since recording started. */
  t: number;
  topic: Topic;
  value: unknown;
}

export interface RecordingBuffer {
  recordedAt: string;
  events: RecordedEvent[];
}

/**
 * Taps a live MessageSource's 'topic' events and buffers them with relative
 * timestamps, so a session can be exported and replayed later via ReplaySource
 * without needing a live F1 session to test or demo against.
 */
export class Recorder {
  private events: RecordedEvent[] = [];
  private startTime = 0;
  private source: MessageSource | null = null;

  private onTopic = (e: Event) => {
    const { topic, value } = (e as CustomEvent<TopicEventDetail>).detail;
    this.events.push({ t: performance.now() - this.startTime, topic, value });
  };

  start(source: MessageSource): void {
    this.stop();
    this.source = source;
    this.startTime = performance.now();
    this.events = [];
    source.addEventListener('topic', this.onTopic);
  }

  stop(): void {
    this.source?.removeEventListener('topic', this.onTopic);
    this.source = null;
  }

  toBuffer(): RecordingBuffer {
    return { recordedAt: new Date().toISOString(), events: this.events };
  }
}
