import type { LiveBroadcastState, SubtitleSettings } from '../types';
import { getRelayBaseUrl, isKnownStaticHost, isTauriDesktop } from './tauriBridge';

export const SYNC_CHANNEL_NAME = 'stublekit-sync-v1';
const STORAGE_STATE_KEY = 'stublekit_live_state_v1';
const STORAGE_SETTINGS_KEY = 'stublekit_settings_v1';

let relaySupportedCache: boolean | null = isTauriDesktop()
  ? true
  : isKnownStaticHost()
    ? false
    : null;

export async function probeRelayBackend(): Promise<boolean> {
  if (relaySupportedCache !== null) return relaySupportedCache;
  try {
    const res = await fetch(`${getRelayBaseUrl()}/api/sync`, { method: 'GET' });
    const ct = res.headers.get('content-type') || '';
    relaySupportedCache = res.ok && ct.includes('application/json');
  } catch {
    relaySupportedCache = false;
  }
  return relaySupportedCache;
}

export function loadSavedSettings(fallback: SubtitleSettings): SubtitleSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SubtitleSettings>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function persistSettings(settings: SubtitleSettings): void {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedLiveState(): LiveBroadcastState | null {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LiveBroadcastState;
  } catch {
    return null;
  }
}

export class StudioSyncBridge {
  private channel: BroadcastChannel | null = null;
  private lastRelayPost = 0;
  private pendingRelayTimer: number | null = null;
  private pendingPayload: LiveBroadcastState | null = null;

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    }
    void probeRelayBackend();
  }

  publish(state: LiveBroadcastState): void {
    if (this.channel) {
      try {
        this.channel.postMessage(state);
      } catch {
        // Channel might be closed during unmount
      }
    }

    try {
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }

    if (relaySupportedCache !== true) return;

    const now = Date.now();
    this.pendingPayload = state;
    if (now - this.lastRelayPost >= 28) {
      this.flushRelay();
    } else if (this.pendingRelayTimer === null) {
      this.pendingRelayTimer = window.setTimeout(() => {
        this.pendingRelayTimer = null;
        this.flushRelay();
      }, 28);
    }
  }

  private flushRelay(): void {
    if (!this.pendingPayload || relaySupportedCache !== true) return;
    const payload = this.pendingPayload;
    this.lastRelayPost = Date.now();
    const base = getRelayBaseUrl();
    fetch(`${base}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) relaySupportedCache = false;
      })
      .catch(() => {
        // Ignore if offline or static host without relay
      });
  }

  subscribe(
    onState: (state: LiveBroadcastState, transport: 'broadcast' | 'storage' | 'sse') => void
  ): () => void {
    let lastTimestamp = 0;
    let disposed = false;

    const emitIfNewer = (
      candidate: LiveBroadcastState | null | undefined,
      transport: 'broadcast' | 'storage' | 'sse'
    ) => {
      if (!candidate || !candidate.settings) return;
      if (candidate.updatedAt >= lastTimestamp) {
        lastTimestamp = candidate.updatedAt;
        onState(candidate, transport);
      }
    };

    const handleChannelMessage = (ev: MessageEvent<LiveBroadcastState>) => {
      if (ev.data?.settings) {
        emitIfNewer(ev.data, 'broadcast');
      }
    };
    this.channel?.addEventListener('message', handleChannelMessage);

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_STATE_KEY && ev.newValue) {
        try {
          emitIfNewer(JSON.parse(ev.newValue) as LiveBroadcastState, 'storage');
        } catch {
          // Ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    let eventSource: EventSource | null = null;
    void probeRelayBackend().then((ok) => {
      if (!ok || disposed || typeof EventSource === 'undefined') return;
      const base = getRelayBaseUrl();
      try {
        eventSource = new EventSource(`${base}/api/events`);
        eventSource.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(ev.data) as { data?: LiveBroadcastState | null };
            if (parsed.data) {
              emitIfNewer(parsed.data, 'sse');
            }
          } catch {
            // Ignore malformed SSE payload
          }
        };
      } catch {
        // Ignore EventSource init errors
      }
    });

    return () => {
      disposed = true;
      this.channel?.removeEventListener('message', handleChannelMessage);
      window.removeEventListener('storage', handleStorage);
      eventSource?.close();
    };
  }

  close(): void {
    if (this.pendingRelayTimer !== null) {
      clearTimeout(this.pendingRelayTimer);
    }
    this.channel?.close();
    this.channel = null;
  }
}
