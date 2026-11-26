import type { LiveBroadcastState } from '../types';

const STORAGE_ROOM_KEY = 'stublekit_room_id_v1';
const CLOUD_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export type CloudRelayStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export interface RemoteMicMessage {
  text: string;
  isFinal: boolean;
  updatedAt: number;
}

function generateShortRoomId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `sbk-${suffix}`;
}

export function isValidRoomId(candidate: string | null | undefined): candidate is string {
  return Boolean(candidate && /^[a-zA-Z0-9_-]{4,36}$/.test(candidate));
}

export function getOrCreateStudioRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (isValidRoomId(urlRoom)) {
    try {
      localStorage.setItem(STORAGE_ROOM_KEY, urlRoom);
    } catch {
      // Ignore storage write error
    }
    return urlRoom;
  }

  try {
    const saved = localStorage.getItem(STORAGE_ROOM_KEY);
    if (isValidRoomId(saved)) {
      return saved;
    }
    const created = generateShortRoomId();
    localStorage.setItem(STORAGE_ROOM_KEY, created);
    return created;
  } catch {
    return generateShortRoomId();
  }
}

export function regenerateStudioRoomId(): string {
  const next = generateShortRoomId();
  try {
    localStorage.setItem(STORAGE_ROOM_KEY, next);
  } catch {
    // Ignore storage write error
  }
  return next;
}

export function getOverlayRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (isValidRoomId(urlRoom)) {
    return urlRoom;
  }
  try {
    const saved = localStorage.getItem(STORAGE_ROOM_KEY);
    if (isValidRoomId(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access error
  }
  return '';
}

function encodeMqttString(str: string): Uint8Array {
  const utf8 = textEncoder.encode(str);
  const out = new Uint8Array(2 + utf8.length);
  out[0] = (utf8.length >> 8) & 0xff;
  out[1] = utf8.length & 0xff;
  out.set(utf8, 2);
  return out;
}

function encodeRemainingLength(len: number): Uint8Array {
  const bytes: number[] = [];
  let value = len;
  do {
    let digit = value % 128;
    value = Math.floor(value / 128);
    if (value > 0) digit |= 0x80;
    bytes.push(digit);
  } while (value > 0);
  return new Uint8Array(bytes);
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function buildConnectPacket(clientId: string): Uint8Array {
  // MQTT 3.1.1 header, Clean Session = 1, KeepAlive = 25s
  const varHeader = new Uint8Array([0x00, 0x04, 77, 81, 84, 84, 0x04, 0x02, 0x00, 0x19]);
  const payload = encodeMqttString(clientId);
  const remLen = encodeRemainingLength(varHeader.length + payload.length);
  return concatBytes([new Uint8Array([0x10]), remLen, varHeader, payload]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array {
  const varHeader = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const payload = concatBytes([encodeMqttString(topic), new Uint8Array([0x00])]);
  const remLen = encodeRemainingLength(varHeader.length + payload.length);
  return concatBytes([new Uint8Array([0x82]), remLen, varHeader, payload]);
}

function buildPublishPacket(topic: string, message: string, retain: boolean): Uint8Array {
  const body = concatBytes([encodeMqttString(topic), textEncoder.encode(message)]);
  const headerByte = retain ? 0x31 : 0x30;
  return concatBytes([new Uint8Array([headerByte]), encodeRemainingLength(body.length), body]);
}

export interface CloudRelayHandlers {
  onStatusChange?: (status: CloudRelayStatus) => void;
  onState?: (state: LiveBroadcastState) => void;
  onRemoteMic?: (mic: RemoteMicMessage) => void;
  onOverlayPresence?: () => void;
}

export class CloudRoomRelay {
  private readonly roomId: string;
  private readonly role: 'studio' | 'overlay' | 'mic';
  private readonly handlers: CloudRelayHandlers;
  private ws: WebSocket | null = null;
  private rxBuf: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  private brokerIndex = 0;
  private reconnectDelay = 1200;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private throttleTimer: number | null = null;
  private latestState: LiveBroadcastState | null = null;
  private lastPublishAt = 0;
  private closed = false;
  private connected = false;

  constructor(roomId: string, role: 'studio' | 'overlay' | 'mic', handlers: CloudRelayHandlers) {
    this.roomId = roomId;
    this.role = role;
    this.handlers = handlers;
    this.connect();
  }

  private get stateTopic(): string {
    return `stublekit/v1/rooms/${this.roomId}/state`;
  }

  private get micTopic(): string {
    return `stublekit/v1/rooms/${this.roomId}/mic`;
  }

  private get presenceTopic(): string {
    return `stublekit/v1/rooms/${this.roomId}/presence`;
  }

  private setStatus(status: CloudRelayStatus): void {
    this.handlers.onStatusChange?.(status);
  }

  private connect(): void {
    if (this.closed || !this.roomId) return;
    this.connected = false;
    this.rxBuf = new Uint8Array(0);
    this.setStatus(this.reconnectDelay > 1200 ? 'reconnecting' : 'connecting');

    const brokerUrl = CLOUD_BROKERS[this.brokerIndex % CLOUD_BROKERS.length];
    let socket: WebSocket;
    try {
      socket = new WebSocket(brokerUrl, 'mqtt');
      socket.binaryType = 'arraybuffer';
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;
    const clientId = `sbk_${this.role}_${Math.random().toString(36).slice(2, 10)}`;

    const connectTimeout = window.setTimeout(() => {
      if (!this.connected && this.ws === socket) {
        try {
          socket.close();
        } catch {
          // Ignore close error
        }
      }
    }, 6500);

    socket.onopen = () => {
      if (this.closed || this.ws !== socket) return;
      try {
        socket.send(buildConnectPacket(clientId));
      } catch {
        this.scheduleReconnect();
      }
    };

    socket.onmessage = (ev) => {
      if (this.closed || this.ws !== socket || !(ev.data instanceof ArrayBuffer)) return;
      const incoming = new Uint8Array(ev.data);
      this.rxBuf = concatBytes([this.rxBuf, incoming]);
      this.drainPackets(connectTimeout);
    };

    socket.onerror = () => {
      // Handle cleanly on onclose
    };

    socket.onclose = () => {
      window.clearTimeout(connectTimeout);
      if (this.ws !== socket) return;
      this.ws = null;
      this.connected = false;
      this.stopPing();
      if (!this.closed) {
        this.brokerIndex = (this.brokerIndex + 1) % CLOUD_BROKERS.length;
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return;
    this.setStatus('reconnecting');
    const waitMs = this.reconnectDelay;
    this.reconnectDelay = Math.min(6000, Math.round(this.reconnectDelay * 1.5));
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, waitMs);
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN && this.connected) {
        try {
          this.ws.send(new Uint8Array([0xc0, 0x00]));
        } catch {
          // Will reconnect on close
        }
      }
    }, 20000);
  }

  private stopPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private drainPackets(connectTimeout: number): void {
    while (this.rxBuf.length >= 2) {
      let pos = 1;
      let mult = 1;
      let remLen = 0;
      let encodedComplete = false;

      while (pos < this.rxBuf.length && pos <= 4) {
        const byte = this.rxBuf[pos++];
        remLen += (byte & 0x7f) * mult;
        mult *= 128;
        if ((byte & 0x80) === 0) {
          encodedComplete = true;
          break;
        }
      }

      if (!encodedComplete) return;
      const totalLen = pos + remLen;
      if (this.rxBuf.length < totalLen) return;

      const fixedHeader = this.rxBuf[0];
      const body = this.rxBuf.subarray(pos, totalLen);
      this.rxBuf = this.rxBuf.subarray(totalLen);

      const pktType = fixedHeader & 0xf0;
      if (pktType === 0x20 && body.length >= 2 && body[1] === 0x00) {
        window.clearTimeout(connectTimeout);
        this.connected = true;
        this.reconnectDelay = 1200;
        this.setStatus('connected');
        this.startPing();
        this.onBrokerConnected();
      } else if (pktType === 0x30) {
        this.handleIncomingPublish(fixedHeader, body);
      }
    }
  }

  private onBrokerConnected(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    if (this.role === 'studio') {
      this.ws.send(buildSubscribePacket(1, this.micTopic));
      this.ws.send(buildSubscribePacket(2, this.presenceTopic));
      if (this.latestState) {
        this.sendRawPublish(this.stateTopic, JSON.stringify(this.latestState), true);
      }
    } else if (this.role === 'overlay') {
      this.ws.send(buildSubscribePacket(1, this.stateTopic));
      this.sendRawPublish(this.presenceTopic, JSON.stringify({ role: 'overlay', at: Date.now() }), false);
    }
  }

  private handleIncomingPublish(fixedHeader: number, body: Uint8Array): void {
    if (body.length < 2) return;
    const topicLen = (body[0] << 8) | body[1];
    if (body.length < 2 + topicLen) return;

    const topic = textDecoder.decode(body.subarray(2, 2 + topicLen));
    const qos = (fixedHeader & 0x06) >> 1;
    const msgStart = 2 + topicLen + (qos > 0 ? 2 : 0);
    if (body.length < msgStart) return;

    const payloadText = textDecoder.decode(body.subarray(msgStart));
    try {
      const parsed = JSON.parse(payloadText);
      if (topic === this.stateTopic && parsed?.settings) {
        this.handlers.onState?.(parsed as LiveBroadcastState);
      } else if (topic === this.micTopic && typeof parsed?.text === 'string') {
        this.handlers.onRemoteMic?.(parsed as RemoteMicMessage);
      } else if (topic === this.presenceTopic && parsed?.role === 'overlay') {
        this.handlers.onOverlayPresence?.();
      }
    } catch {
      // Ignore malformed JSON payloads
    }
  }

  private sendRawPublish(topic: string, jsonText: string, retain: boolean): void {
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(buildPublishPacket(topic, jsonText, retain));
    } catch {
      // Reconnect handled by socket events
    }
  }

  publishState(state: LiveBroadcastState): void {
    this.latestState = state;
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return;

    const now = Date.now();
    const elapsed = now - this.lastPublishAt;
    if (elapsed >= 45) {
      this.flushState();
    } else if (this.throttleTimer === null) {
      this.throttleTimer = window.setTimeout(() => {
        this.throttleTimer = null;
        this.flushState();
      }, 45 - elapsed);
    }
  }

  forceRepublishCurrent(): void {
    if (this.latestState && this.connected) {
      this.sendRawPublish(this.stateTopic, JSON.stringify(this.latestState), true);
    }
  }

  private flushState(): void {
    if (!this.latestState || !this.connected) return;
    this.lastPublishAt = Date.now();
    this.sendRawPublish(this.stateTopic, JSON.stringify(this.latestState), true);
  }

  publishRemoteMic(text: string, isFinal: boolean): void {
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return;
    this.sendRawPublish(
      this.micTopic,
      JSON.stringify({ text, isFinal, updatedAt: Date.now() }),
      false
    );
  }

  close(): void {
    this.closed = true;
    this.connected = false;
    this.stopPing();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.throttleTimer !== null) {
      window.clearTimeout(this.throttleTimer);
      this.throttleTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.setStatus('idle');
  }
}
