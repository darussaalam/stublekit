import { useEffect } from 'react';
import type { SessionRecordingArchive } from '../hooks/useSubtitleEngine';
import type { CloudRelayStatus } from '../services/cloudRelay';
import type { NativeProcessStats } from '../services/tauriBridge';
import type { SubtitleSettings } from '../types';
import { downloadBlob } from '../utils/srt';

interface OutputGuideModalProps {
  mode: 'obs' | 'streamlabs' | 'tiktok-https' | 'owner-admin' | null;
  overlayUrl: string;
  onClose: () => void;
  onCopyUrl: (url: string, label: string) => void;
  settings: SubtitleSettings;
  onImportSettings: (next: SubtitleSettings) => void;
  onResetAll: () => void;
  lastRecording: SessionRecordingArchive | null;
  speechSupported: boolean;
  antiSleepActive: boolean;
  localFonts: string[];
  onSelectLocalFont: (fontName: string) => void;
  isTauri?: boolean;
  nativeStats?: NativeProcessStats | null;
  micBridgeUrl?: string;
  onOpenMicBridge?: () => void;
  roomId?: string;
  cloudStatus?: CloudRelayStatus;
  overlayConnected?: boolean;
  onRotateRoomId?: () => void;
}

export function StudioModal({
  mode,
  overlayUrl,
  onClose,
  onCopyUrl,
  settings,
  onImportSettings,
  onResetAll,
  lastRecording,
  speechSupported,
  antiSleepActive,
  localFonts,
  onSelectLocalFont,
  isTauri = false,
  nativeStats = null,
  micBridgeUrl = '',
  onOpenMicBridge,
  roomId = '',
  cloudStatus = 'idle',
  overlayConnected = false,
  onRotateRoomId,
}: OutputGuideModalProps) {
  useEffect(() => {
    if (!mode) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const isHttps = window.location.protocol === 'https:';
  const relayLabel =
    cloudStatus === 'connected'
      ? overlayConnected
        ? 'Cloud Terhubung • OBS / Overlay Aktif'
        : 'Cloud Terhubung • Siap Menerima OBS'
      : cloudStatus === 'connecting' || cloudStatus === 'reconnecting'
        ? 'Menghubungkan Cloud Relay...'
        : 'Standby';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-modal-title"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="studio-modal-title" className="modal-title">
            {mode === 'obs' && 'Integrasi OBS Studio Browser Source'}
            {mode === 'streamlabs' && 'Integrasi Streamlabs Desktop'}
            {mode === 'tiktok-https' && 'TikTok LIVE Studio HTTPS Overlay'}
            {mode === 'owner-admin' && 'Owner Admin & Diagnostik Stublekit'}
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            Tutup
          </button>
        </div>

        {(mode === 'obs' || mode === 'streamlabs') && (
          <div className="modal-body">
            <p className="modal-desc">
              URL overlay Stublekit sudah dilengkapi Room ID agar sinkron otomatis antara Chrome dan{' '}
              {mode === 'obs' ? 'OBS Studio' : 'Streamlabs'} dengan background transparan penuh.
            </p>
            <div className="modal-url-row">
              <input
                type="text"
                readOnly
                value={overlayUrl}
                aria-label="Overlay Browser Source URL"
                className="studio-input mono-text"
              />
              <button
                type="button"
                className="btn-accent"
                onClick={() => onCopyUrl(overlayUrl, 'Overlay URL')}
              >
                Salin URL
              </button>
            </div>
            {roomId && (
              <div className="modal-code-box">
                <div className="inset-flex">
                  <span className="modal-code-label">
                    Status: {relayLabel} (Room: {roomId})
                  </span>
                  {onRotateRoomId && (
                    <button
                      type="button"
                      className="btn-subtle"
                      style={{ minHeight: '30px', padding: '3px 10px' }}
                      onClick={onRotateRoomId}
                    >
                      Ganti Room ID
                    </button>
                  )}
                </div>
              </div>
            )}
            <ul className="modal-steps">
              <li>1. Klik Add Source lalu pilih Browser Source.</li>
              <li>2. Tempel URL di atas, atur Width 1920 dan Height 1080.</li>
              <li>3. Nonaktifkan "Shutdown source when not visible" dan coba klik Test Animasi / bicara ke mic di Chrome.</li>
              <li>4. Alternatif tercepat bebas firewall: pakai tombol TikTok Hijau (Window Capture + Chroma Key).</li>
            </ul>
          </div>
        )}

        {mode === 'tiktok-https' && (
          <div className="modal-body">
            <p className="modal-desc">
              TikTok LIVE Studio mewajibkan tautan <strong>HTTPS</strong> untuk sumber Website/Link.{' '}
              {isHttps
                ? 'Halaman ini sudah berjalan lewat HTTPS dan siap langsung ditempel.'
                : 'Saat berjalan di localhost HTTP, gunakan tunnel HTTPS atau tombol TikTok Hijau (Window Capture + Chroma Key).'}
            </p>
            <div className="modal-url-row">
              <input
                type="text"
                readOnly
                value={overlayUrl}
                aria-label="TikTok Overlay URL"
                className="studio-input mono-text"
              />
              <button
                type="button"
                className="btn-accent"
                onClick={() => onCopyUrl(overlayUrl, 'TikTok Overlay URL')}
              >
                Salin URL
              </button>
            </div>
            {roomId && (
              <div className="modal-code-box">
                <div className="modal-code-label">
                  Status Cloud Relay: {relayLabel} (Room: {roomId})
                </div>
              </div>
            )}
            <div className="modal-code-box">
              <div className="modal-code-label">Perintah tunnel HTTPS cepat (jika dibutuhkan di lokal):</div>
              <code>npx cloudflared tunnel --url {window.location.origin}</code>
            </div>
          </div>
        )}

        {mode === 'owner-admin' && (
          <div className="modal-body">
            <div className="diag-grid">
              <div className="diag-item">
                <span className="diag-label">Speech Engine</span>
                <span className="diag-val">
                  {speechSupported ? 'Web Speech API Siap' : 'Gunakan Chrome Mic Bridge'}
                </span>
              </div>
              <div className="diag-item">
                <span className="diag-label">Anti-Sleep WakeLock</span>
                <span className="diag-val">{antiSleepActive ? 'Aktif Terkunci' : 'Standby'}</span>
              </div>
              <div className="diag-item">
                <span className="diag-label">
                  {isTauri ? 'Runtime Desktop' : 'Relay Sinkronisasi'}
                </span>
                <span className="diag-val">
                  {nativeStats
                    ? `${nativeStats.workingSetMb.toFixed(1)} MB (Port ${nativeStats.relayPort})`
                    : isTauri
                      ? 'Tauri v2 Native (Port 47890)'
                      : cloudStatus === 'connected'
                        ? `Cloud Online (${roomId})`
                        : `Broadcast + Cloud (${cloudStatus})`}
                </span>
              </div>
            </div>

            {isTauri && (
              <div className="inset-row">
                <div className="inset-flex">
                  <span className="inset-label" style={{ fontSize: '0.78rem' }}>
                    Hotkey Global Desktop &amp; Mic Bridge
                  </span>
                  {onOpenMicBridge && (
                    <button
                      type="button"
                      className="btn-subtle"
                      style={{ minHeight: '30px', padding: '4px 10px', flex: 'none' }}
                      onClick={onOpenMicBridge}
                    >
                      Buka Chrome Mic Bridge
                    </button>
                  )}
                </div>
                <span className="field-hint">
                  Hotkey aktif walau OBS/Game fullscreen: F8 = Start/Stop Mic, F9 = Bersihkan, F10 = REC Audio &amp; .SRT.
                  {micBridgeUrl ? ` Endpoint bridge: ${micBridgeUrl}` : ''}
                </span>
              </div>
            )}

            <div className="inset-row">
              <div className="inset-flex">
                <span className="inset-label" style={{ fontSize: '0.78rem' }}>
                  Koreksi &amp; Stabilizer Teks Otomatis
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoCorrect}
                  aria-label="Toggle Koreksi Teks Otomatis"
                  className={`switch-btn ${settings.autoCorrect ? 'on' : ''}`}
                  onClick={() =>
                    onImportSettings({ ...settings, autoCorrect: !settings.autoCorrect })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>
              <span className="field-hint">
                Menghapus kata berulang akibat jeda mic, merapikan istilah broadcast, dan menjaga animasi tetap stabil.
              </span>
            </div>

            {lastRecording && (
              <div className="modal-code-box">
                <div className="modal-code-label">
                  Rekaman Terakhir ({lastRecording.createdAt}, {lastRecording.cueCount} baris SRT)
                </div>
                {lastRecording.savedDirHint && (
                  <div className="field-hint" style={{ marginBottom: '6px' }}>
                    Arsip native tersimpan di: {lastRecording.savedDirHint}
                  </div>
                )}
                <div className="modal-action-row">
                  <button
                    type="button"
                    className="btn-subtle"
                    onClick={() =>
                      downloadBlob(
                        new Blob([lastRecording.srtText], { type: 'text/plain;charset=utf-8' }),
                        'stublekit-session-last.srt'
                      )
                    }
                  >
                    Unduh Ulang .SRT
                  </button>
                  {lastRecording.audioBlob && (
                    <button
                      type="button"
                      className="btn-subtle"
                      onClick={() =>
                        downloadBlob(lastRecording.audioBlob!, 'stublekit-session-last.webm')
                      }
                    >
                      Unduh Ulang Audio
                    </button>
                  )}
                </div>
              </div>
            )}

            {localFonts.length > 0 && (
              <div className="modal-code-box">
                <div className="modal-code-label">
                  Font Lokal Tersinkron ({localFonts.length} terdeteksi, klik untuk pakai):
                </div>
                <div className="local-font-chips">
                  {localFonts.slice(0, 24).map((font) => (
                    <button
                      key={font}
                      type="button"
                      className="chip-btn"
                      onClick={() => {
                        onSelectLocalFont(font);
                        onClose();
                      }}
                    >
                      {font}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-action-row">
              <button
                type="button"
                className="btn-subtle"
                onClick={() => {
                  const json = JSON.stringify(settings, null, 2);
                  downloadBlob(
                    new Blob([json], { type: 'application/json' }),
                    'stublekit-preset.json'
                  );
                }}
              >
                Ekspor Preset JSON
              </button>
              <label className="btn-subtle file-label">
                Impor Preset JSON
                <input
                  type="file"
                  accept="application/json"
                  className="sr-only"
                  onChange={async (ev) => {
                    const file = ev.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      const parsed = JSON.parse(text) as Partial<SubtitleSettings>;
                      onImportSettings({ ...settings, ...parsed });
                      onClose();
                    } catch {
                      // Ignore malformed preset upload
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => {
                  onResetAll();
                  onClose();
                }}
              >
                Reset Semua ke Default
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
