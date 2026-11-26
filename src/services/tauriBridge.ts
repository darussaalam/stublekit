export interface NativeProcessStats {
  pid: number;
  workingSetMb: number;
  relayPort: number;
  antiSleepNative: boolean;
}

interface GlobalTauriLike {
  core?: {
    invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
  event?: {
    listen: <T = unknown>(
      event: string,
      handler: (ev: { payload: T }) => void
    ) => Promise<() => void>;
  };
}

export const NATIVE_RELAY_ORIGIN = 'http://127.0.0.1:47890';

export function isTauriDesktop(): boolean {
  const win = window as unknown as {
    __TAURI__?: GlobalTauriLike;
    __TAURI_INTERNALS__?: unknown;
  };
  return Boolean(win.__TAURI__?.core?.invoke || win.__TAURI_INTERNALS__);
}

export function getRelayBaseUrl(): string {
  if (isTauriDesktop()) {
    return NATIVE_RELAY_ORIGIN;
  }
  if (window.location.protocol.startsWith('http')) {
    return '';
  }
  return NATIVE_RELAY_ORIGIN;
}

export function isKnownStaticHost(): boolean {
  if (isTauriDesktop()) return false;
  if (window.location.protocol === 'file:') return true;
  const host = window.location.hostname.toLowerCase();
  return (
    host.endsWith('.github.io') ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app')
  );
}

export async function invokeNative<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T | null> {
  const win = window as unknown as { __TAURI__?: GlobalTauriLike };
  const invoke = win.__TAURI__?.core?.invoke;
  if (!invoke) return null;
  try {
    return await invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

export async function listenNativeEvent<T = unknown>(
  eventName: string,
  handler: (payload: T) => void
): Promise<() => void> {
  const win = window as unknown as { __TAURI__?: GlobalTauriLike };
  const listen = win.__TAURI__?.event?.listen;
  if (!listen) return () => {};
  try {
    return await listen<T>(eventName, (ev) => handler(ev.payload));
  } catch {
    return () => {};
  }
}

export async function setNativeAntiSleep(enabled: boolean): Promise<boolean> {
  const res = await invokeNative<boolean>('set_anti_sleep', { enabled });
  return Boolean(res);
}

export async function openNativeOverlayWindow(chromaGreen: boolean): Promise<boolean> {
  const res = await invokeNative<boolean>('open_overlay_window', { chromaGreen });
  return Boolean(res);
}

export async function openExternalUrl(url: string): Promise<boolean> {
  const res = await invokeNative<boolean>('open_external_url', { url });
  return Boolean(res);
}

export async function getNativeProcessStats(): Promise<NativeProcessStats | null> {
  return invokeNative<NativeProcessStats>('get_process_stats');
}

export async function saveNativeRecordingFile(
  filename: string,
  bytesBase64: string
): Promise<string | null> {
  return invokeNative<string>('save_recording_file', { filename, bytesBase64 });
}
