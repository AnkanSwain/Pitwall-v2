import { decompress } from './decompress';
import { TOPICS, type ConnectionStatus, type MessageSource, type Topic } from './types';

export interface TopicEventDetail {
  topic: Topic;
  value: unknown;
}

/**
 * Negotiates + opens the WebSocket to the F1 SignalR stream (via the Cloudflare
 * Worker proxy) and emits decoded topic events. DOM-free so it can drive either
 * the live UI or a recorder — see recorder.ts / replaySource.ts, which emit the
 * same 'topic'/'status' events from a recorded buffer instead of a live socket.
 */
export class F1Connection extends EventTarget implements MessageSource {
  private ws: WebSocket | null = null;
  private workerUrl: string;

  constructor(workerUrl: string) {
    super();
    this.workerUrl = workerUrl;
  }

  private setStatus(status: ConnectionStatus) {
    this.dispatchEvent(new CustomEvent<ConnectionStatus>('status', { detail: status }));
  }

  async connect(): Promise<void> {
    this.setStatus('connecting');
    try {
      const hub = encodeURIComponent(JSON.stringify([{ name: 'Streaming' }]));
      const negotiateUrl = `${this.workerUrl}/signalr/negotiate?connectionData=${hub}&clientProtocol=1.5`;
      const res = await fetch(negotiateUrl);
      const data = await res.json();
      const token = encodeURIComponent(data.ConnectionToken);
      const cookie = encodeURIComponent(data._f1Cookie || '');
      const wsBase = this.workerUrl.replace(/^https?/, 'wss').replace(/^http/, 'ws');
      const wsUrl = `${wsBase}/signalr/connect?clientProtocol=1.5&transport=webSockets&connectionToken=${token}&connectionData=${hub}&f1cookie=${cookie}`;

      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ H: 'Streaming', M: 'Subscribe', A: [TOPICS], I: 1 }));
      };
      ws.onmessage = (event) => void this.handleMessage(event.data);
      ws.onerror = () => this.setStatus('error');
      ws.onclose = () => this.setStatus('disconnected');
    } catch {
      this.setStatus('error');
    }
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.setStatus('disconnected');
  }

  private emitTopic(topic: Topic, value: unknown) {
    this.dispatchEvent(new CustomEvent<TopicEventDetail>('topic', { detail: { topic, value } }));
  }

  private async decodeIfCompressed(topic: Topic, value: unknown): Promise<unknown> {
    if ((topic === 'Position.z' || topic === 'CarData.z') && typeof value === 'string') {
      return decompress(value);
    }
    return value;
  }

  private async handleMessage(raw: string): Promise<void> {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (Object.keys(data).length === 0) return; // keepalive ping

    // Initial snapshot — arrives once after Subscribe.
    const snapshot = data.R as Record<string, unknown> | undefined;
    if (snapshot) {
      this.setStatus('connected');
      for (const [topic, value] of Object.entries(snapshot)) {
        const decoded = await this.decodeIfCompressed(topic as Topic, value);
        if (decoded != null) this.emitTopic(topic as Topic, decoded);
      }
    }

    // Incremental updates.
    const updates = data.M as Array<{ H: string; M: string; A: [Topic, unknown] }> | undefined;
    if (Array.isArray(updates)) {
      for (const msg of updates) {
        if (msg.H?.toLowerCase() !== 'streaming' || msg.M !== 'feed') continue;
        const [topic, value] = msg.A;
        const decoded = await this.decodeIfCompressed(topic, value);
        if (decoded != null) this.emitTopic(topic, decoded);
      }
    }
  }
}
