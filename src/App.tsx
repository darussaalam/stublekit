import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MicBridgeView } from './components/MicBridgeView';
import { OverlayView } from './components/OverlayView';
import {
  AlignLinesIcon,
  AlphaGridIcon,
  ChromaTagIcon,
  ExternalIcon,
  FlameLogoIcon,
  FolderSyncIcon,
  LinkChainIcon,
  MicIcon,
  ObsTvIcon,
  PaletteIcon,
  PulseWaveIcon,
  ResetIcon,
  SendPlaneIcon,
  ShieldIcon,
  SlidersIcon,
  SparkleTestIcon,
  StreamlabsIcon,
  TimerFlameIcon,
  TranslateIcon,
  TrashIcon,
} from './components/StudioIcons';
import { StudioModal } from './components/StudioModals';
import { SubtitleRenderer } from './components/SubtitleRenderer';
import {
  ANIMATION_OPTIONS,
  BUILTIN_FONTS,
  COLOR_THEMES,
  DEFAULT_SETTINGS,
  EXIT_TRANSITION_OPTIONS,
  FONT_WEIGHTS,
  QUICK_PRESETS,
  SOURCE_LANGUAGES,
  STYLE_OPTIONS,
  TARGET_LANGUAGES,
  WORD_FLOW_OPTIONS,
} from './data/presets';
import { useSubtitleEngine } from './hooks/useSubtitleEngine';
import {
  getOrCreateStudioRoomId,
  regenerateStudioRoomId,
} from './services/cloudRelay';
import { loadSavedSettings, persistSettings } from './services/syncBridge';
import {
  getNativeProcessStats,
  isTauriDesktop,
  listenNativeEvent,
  NATIVE_RELAY_ORIGIN,
  openExternalUrl,
  openNativeOverlayWindow,
  type NativeProcessStats,
} from './services/tauriBridge';
import type {
  AlignmentMode,
  AnimationId,
  ColorThemeId,
  ExitTransitionId,
  FontWeightOption,
  OverlayPosition,
  StyleId,
  SubtitleSettings,
} from './types';

function isOverlayRoute(): boolean {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path.endsWith('/overlay') ||
    params.get('mode') === 'overlay' ||
    params.get('overlay') === '1'
  );
}

function isMicBridgeRoute(): boolean {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path.endsWith('/mic-bridge') || params.get('micbridge') === '1';
}

export function App() {
  if (isMicBridgeRoute()) {
    return <MicBridgeView />;
  }
  if (isOverlayRoute()) {
    return <OverlayView />;
  }
  return <StudioController />;
}

function StudioController() {
  const [settings, setSettings] = useState<SubtitleSettings>(() =>
    loadSavedSettings(DEFAULT_SETTINGS)
  );
  const [manualInput, setManualInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<
    'obs' | 'streamlabs' | 'tiktok-https' | 'owner-admin' | null
  >(null);
  const [showLangConfig, setShowLangConfig] = useState(false);
  const [localFonts, setLocalFonts] = useState<string[]>([]);
  const desktopNative = useMemo(() => isTauriDesktop(), []);
  const [nativeStats, setNativeStats] = useState<NativeProcessStats | null>(null);
  const [roomId, setRoomId] = useState<string>(() => getOrCreateStudioRoomId());

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const engine = useSubtitleEngine(settings, { roomId });
  const engineRef = useRef(engine);
  engineRef.current = engine;

  useEffect(() => {
    persistSettings(settings);
  }, [settings]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!desktopNative) return;
    let disposed = false;
    const unsubs: Array<() => void> = [];

    void getNativeProcessStats().then((stats) => {
      if (!disposed && stats) setNativeStats(stats);
    });

    void listenNativeEvent('hotkey-toggle-mic', () => {
      engineRef.current.toggleMic();
      showToast('Hotkey F8: Toggle Mic Live');
    }).then((u) => {
      if (disposed) u();
      else unsubs.push(u);
    });

    void listenNativeEvent('hotkey-clear', () => {
      engineRef.current.clearDisplay();
      showToast('Hotkey F9: Layar subtitle dibersihkan');
    }).then((u) => {
      if (disposed) u();
      else unsubs.push(u);
    });

    void listenNativeEvent('hotkey-toggle-rec', () => {
      void engineRef.current.toggleRecording();
      showToast('Hotkey F10: Toggle REC Audio & .SRT');
    }).then((u) => {
      if (disposed) u();
      else unsubs.push(u);
    });

    return () => {
      disposed = true;
      unsubs.forEach((fn) => fn());
    };
  }, [desktopNative, showToast]);

  useEffect(() => {
    if (!desktopNative || activeModal !== 'owner-admin') return;
    let cancelled = false;
    const refresh = () => {
      void getNativeProcessStats().then((stats) => {
        if (!cancelled && stats) setNativeStats(stats);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeModal, desktopNative]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const updateSettings = useCallback(
    (patch: Partial<SubtitleSettings>) => {
      const next = { ...settingsRef.current, ...patch };
      setSettings(next);
      if (
        !engine.isMicActive &&
        (patch.maxWords !== undefined ||
          patch.maxGroups !== undefined ||
          patch.style !== undefined ||
          patch.animation !== undefined ||
          patch.highlightEnabled === true)
      ) {
        engine.rechunkCurrent(next);
      }
    },
    [engine]
  );

  const handleQuickPresetChange = (presetId: string) => {
    const found = QUICK_PRESETS.find((p) => p.id === presetId);
    if (!found) {
      updateSettings({ quickPreset: '' });
      return;
    }
    const next = { ...settings, ...found.patch, quickPreset: presetId };
    setSettings(next);
    engine.rechunkCurrent(next);
    showToast(`Preset "${found.label}" diterapkan.`);
  };

  const handleResetStyle = () => {
    const next: SubtitleSettings = {
      ...settings,
      quickPreset: '',
      animation: DEFAULT_SETTINGS.animation,
      exitTransition: DEFAULT_SETTINGS.exitTransition,
      style: DEFAULT_SETTINGS.style,
      align: DEFAULT_SETTINGS.align,
      maxWords: DEFAULT_SETTINGS.maxWords,
      maxGroups: DEFAULT_SETTINGS.maxGroups,
      singleLine: DEFAULT_SETTINGS.singleLine,
    };
    setSettings(next);
    engine.rechunkCurrent(next);
    showToast('Pengaturan Style, Align & Animasi dikembalikan ke default.');
  };

  const handleColorThemeChange = (themeId: ColorThemeId) => {
    const theme = COLOR_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    updateSettings({
      colorTheme: themeId,
      textColor: theme.textColor,
      highlightColor: theme.highlightColor,
      boxBgColor: theme.boxBgColor,
      quickPreset: '',
    });
  };

  const handleSyncLocalFonts = async () => {
    const win = window as unknown as {
      queryLocalFonts?: () => Promise<Array<{ family: string }>>;
    };
    if (!win.queryLocalFonts) {
      showToast(
        'Browser membatasi API font lokal. Ketik nama font langsung di kolom input (mis. Impact, Komika Axis).'
      );
      return;
    }
    try {
      const fonts = await win.queryLocalFonts();
      const uniqueNames = Array.from(new Set(fonts.map((f) => f.family))).sort((a, b) =>
        a.localeCompare(b)
      );
      setLocalFonts(uniqueNames);
      showToast(
        `${uniqueNames.length} font lokal tersinkron. Pilih dari saran input atau modal Owner Admin.`
      );
    } catch {
      showToast(
        'Izin Local Font ditolak atau dibatalkan. Anda tetap dapat mengetik nama font lokal secara manual.'
      );
    }
  };

  const webPageBase = useMemo(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    if (url.pathname.endsWith('/overlay')) {
      url.pathname = url.pathname.slice(0, -'/overlay'.length) || '/';
    } else if (url.pathname.endsWith('/mic-bridge')) {
      url.pathname = url.pathname.slice(0, -'/mic-bridge'.length) || '/';
    }
    return url.toString();
  }, []);

  const encodedRoom = encodeURIComponent(roomId);

  const overlayUrl = useMemo(
    () =>
      desktopNative
        ? `${NATIVE_RELAY_ORIGIN}/overlay`
        : `${webPageBase}?mode=overlay&room=${encodedRoom}`,
    [desktopNative, encodedRoom, webPageBase]
  );
  const streamlabsUrl = useMemo(
    () =>
      desktopNative
        ? `${NATIVE_RELAY_ORIGIN}/overlay?source=streamlabs`
        : `${webPageBase}?mode=overlay&source=streamlabs&room=${encodedRoom}`,
    [desktopNative, encodedRoom, webPageBase]
  );
  const tiktokGreenUrl = useMemo(
    () =>
      desktopNative
        ? `${NATIVE_RELAY_ORIGIN}/overlay?bg=green`
        : `${webPageBase}?mode=overlay&bg=green&room=${encodedRoom}`,
    [desktopNative, encodedRoom, webPageBase]
  );
  const micBridgeUrl = useMemo(
    () =>
      desktopNative
        ? `${NATIVE_RELAY_ORIGIN}/mic-bridge`
        : `${webPageBase}?micbridge=1&room=${encodedRoom}`,
    [desktopNative, encodedRoom, webPageBase]
  );

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} disalin ke clipboard.`);
    } catch {
      showToast(`Salin URL secara manual dari dialog ${label}.`);
    }
  };

  const handleOpenOverlayTab = () => {
    if (desktopNative) {
      void openNativeOverlayWindow(false).then((ok) => {
        if (!ok) window.open(overlayUrl, 'kinetic_overlay_tab', 'noopener');
      });
      return;
    }
    window.open(overlayUrl, 'kinetic_overlay_tab', 'noopener');
  };

  const handleOpenTikTokGreen = () => {
    if (desktopNative) {
      void openNativeOverlayWindow(true).then((ok) => {
        if (!ok) {
          window.open(
            tiktokGreenUrl,
            'kinetic_tiktok_green',
            'width=1120,height=420,menubar=no,toolbar=no,location=no,status=no'
          );
        }
      });
      showToast('Jendela TikTok Hijau (Chroma Key) dibuka.');
      return;
    }
    window.open(
      tiktokGreenUrl,
      'kinetic_tiktok_green',
      'width=1120,height=420,menubar=no,toolbar=no,location=no,status=no'
    );
    showToast('Jendela TikTok Hijau (Chroma Key) dibuka.');
  };

  const handleOpenMicBridge = () => {
    if (desktopNative) {
      void openExternalUrl(micBridgeUrl);
      showToast('Membuka Chrome Mic Bridge di browser default...');
      return;
    }
    window.open(
      micBridgeUrl,
      'kinetic_mic_bridge',
      'width=560,height=640,menubar=no,toolbar=no,location=no,status=no'
    );
  };

  const currentWordCount = useMemo(() => {
    if (engine.groups.length === 0) return 0;
    return engine.groups[engine.groups.length - 1].words.length;
  }, [engine.groups]);

  const activeAnimShort = useMemo(
    () =>
      ANIMATION_OPTIONS.find((a) => a.id === settings.animation)?.shortTag ||
      settings.animation,
    [settings.animation]
  );

  const activeFontShort = useMemo(() => {
    if (settings.localFont.trim()) return settings.localFont.trim();
    return settings.fontFamily;
  }, [settings.fontFamily, settings.localFont]);

  const sourceShort = useMemo(
    () => SOURCE_LANGUAGES.find((l) => l.code === settings.sourceLang)?.short || 'ID',
    [settings.sourceLang]
  );

  const targetShort = useMemo(() => {
    if (!settings.autoTranslate) return sourceShort;
    return TARGET_LANGUAGES.find((l) => l.code === settings.targetLang)?.short || 'EN';
  }, [settings.autoTranslate, settings.targetLang, sourceShort]);

  const alignHintText =
    settings.align === 'left'
      ? 'Teks rata kiri ke kanan'
      : settings.align === 'right'
        ? 'Teks rata kanan ke kiri'
        : 'Teks melebar simetris dari tengah';

  const isOnAir = engine.isMicActive || engine.isDemoPlaying || currentWordCount > 0;
  const speechSupported = engine.speechStatus !== 'unsupported';

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="brand-wrap">
          <div className="brand-badge-icon">
            <FlameLogoIcon />
          </div>
          <div className="brand-text">
            <div className="brand-title-row">
              <h1 className="brand-title">Stublekit</h1>
              <span className="platform-pill">OBS • STREAMLABS • TIKTOK</span>
            </div>
            <p className="brand-sub">
              Low-Latency Live Caption • Anti-Sleep • Auto-Translate • .SRT Recorder
            </p>
          </div>
        </div>

        <nav className="header-actions" aria-label="Utilitas Studio">
          <button
            type="button"
            className="hdr-pill hdr-pill-admin"
            onClick={() => setActiveModal('owner-admin')}
          >
            <ShieldIcon />
            <span>Owner Admin</span>
          </button>

          <button
            type="button"
            className={`hdr-pill hdr-pill-onair ${isOnAir ? 'is-live' : ''}`}
            onClick={engine.toggleMic}
            title="Toggle Mic Live"
          >
            <PulseWaveIcon />
            <span>{isOnAir ? 'On-Air' : 'Standby'}</span>
          </button>

          <button
            type="button"
            className="hdr-pill hdr-pill-overlay"
            onClick={handleOpenOverlayTab}
          >
            <span>/overlay</span>
            <ExternalIcon />
          </button>
        </nav>
      </header>

      <div className="top-grid">
        <section className="studio-card preview-card" aria-label="Preview Subtitle">
          <div className="card-header">
            <div className="preview-meta-left">
              <div className="card-title-group">
                <SparkleTestIcon className="card-icon" />
                <h2 className="card-title">Preview</h2>
              </div>
              <span className="preview-tag">
                {activeFontShort} • {activeAnimShort} • {settings.align}
              </span>
              <span className="word-count-pill">
                {currentWordCount}/{settings.maxWords}
              </span>
            </div>

            <button
              type="button"
              className={`alpha-btn ${settings.alphaGrid ? 'active' : ''}`}
              onClick={() => updateSettings({ alphaGrid: !settings.alphaGrid })}
              aria-pressed={settings.alphaGrid}
            >
              <AlphaGridIcon />
              <span>Alpha Grid</span>
            </button>
          </div>

          <div
            className={`preview-canvas ${settings.alphaGrid ? 'alpha-on' : 'alpha-off'}`}
          >
            <SubtitleRenderer
              groups={engine.groups}
              activeWordIndex={engine.activeWordIndex}
              settings={settings}
              isExiting={engine.isExiting}
              emptyPrompt='Klik "START MIC" untuk mulai live, "REC" untuk simpan audio & .SRT, atau "Test Animasi" untuk preview.'
            />
          </div>

          <div className="preview-footer">
            <span>
              Align: <strong>{settings.align.toUpperCase()}</strong> • Clear:{' '}
              <strong>{settings.autoClearSeconds.toFixed(1)}s</strong> • Opacity:{' '}
              <strong>{settings.textOpacity}%</strong>
            </span>
            <span>
              Mode:{' '}
              <strong>
                {settings.maxWords} kata ({settings.singleLine ? '1 Baris' : 'Multi-Baris'})
              </strong>
              {!desktopNative && (
                <>
                  {' '}
                  • Cloud:{' '}
                  <strong>
                    {engine.cloudStatus === 'connected'
                      ? engine.overlayConnected
                        ? `${roomId} (OBS Aktif)`
                        : `${roomId} (Siap)`
                      : engine.cloudStatus}
                  </strong>
                </>
              )}
            </span>
          </div>
        </section>

        <section className="studio-card" aria-label="Kontrol Mic Engine">
          <div className="card-header">
            <div className="card-title-group">
              <span className="rec-dot" aria-hidden="true" />
              <h2 className="card-title">MIC ENGINE</h2>
            </div>

            <div className="mic-badges">
              <button
                type="button"
                className={`mini-pill ${engine.antiSleepActive ? 'active-green' : ''}`}
                onClick={() => void engine.toggleAntiSleep()}
                aria-pressed={engine.antiSleepActive}
                title="Jaga layar tetap menyala saat live"
              >
                <ShieldIcon width={12} height={12} />
                <span>Anti-Sleep</span>
              </button>

              <button
                type="button"
                className="mini-pill lang-pill"
                onClick={() => setShowLangConfig((v) => !v)}
                aria-expanded={showLangConfig}
                title="Atur bahasa sumber dan target terjemahan"
              >
                <span>
                  {sourceShort} {'->'} {targetShort}
                </span>
              </button>
            </div>
          </div>

          <div className="mic-action-row">
            <button
              type="button"
              className="mic-primary-btn"
              onClick={engine.toggleMic}
              aria-pressed={engine.isMicActive}
            >
              <MicIcon />
              <span>{engine.isMicActive ? 'STOP MIC' : 'START MIC'}</span>
            </button>

            <button
              type="button"
              className={`rec-btn ${engine.isRecording ? 'is-rec' : ''}`}
              onClick={() => void engine.toggleRecording()}
              aria-pressed={engine.isRecording}
            >
              <span className="rec-dot" aria-hidden="true" />
              <span>
                {engine.isRecording ? `STOP (${engine.recordingSeconds}s)` : 'REC'}
              </span>
            </button>
          </div>

          <div className="mic-status-sub">
            {engine.isMicActive
              ? engine.isVoiceDetected
                ? 'Suara aktif'
                : 'Live'
              : 'Standby'}{' '}
            • {settings.maxWords} kata/layar
          </div>

          {engine.micError && (
            <div className="mic-error-banner" role="alert">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                <span>{engine.micError}</span>
                {desktopNative && (
                  <button
                    type="button"
                    className="btn-subtle"
                    style={{
                      alignSelf: 'flex-start',
                      minHeight: '30px',
                      padding: '4px 10px',
                      fontSize: '0.74rem',
                      flex: 'none',
                    }}
                    onClick={handleOpenMicBridge}
                  >
                    Buka Chrome Mic Bridge
                  </button>
                )}
              </div>
              <button
                type="button"
                className="mic-error-close"
                onClick={engine.clearMicError}
                aria-label="Tutup pesan error mikrofon"
              >
                x
              </button>
            </div>
          )}

          <div className="inset-row">
            <div className="inset-flex">
              <span className="inset-label">
                <TranslateIcon />
                <span>Auto Translate</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoTranslate}
                aria-label="Toggle Auto Translate"
                className={`switch-btn ${settings.autoTranslate ? 'on' : ''}`}
                onClick={() =>
                  updateSettings({ autoTranslate: !settings.autoTranslate })
                }
              >
                <span className="switch-knob" />
              </button>
            </div>

            {(settings.autoTranslate || showLangConfig) && (
              <div className="translate-pickers">
                <select
                  aria-label="Bahasa Sumber Mic"
                  className="studio-select"
                  value={settings.sourceLang}
                  onChange={(ev) => updateSettings({ sourceLang: ev.target.value })}
                >
                  {SOURCE_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      Dari: {lang.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bahasa Target Terjemahan"
                  className="studio-select"
                  value={settings.targetLang}
                  onChange={(ev) => updateSettings({ targetLang: ev.target.value })}
                >
                  {TARGET_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      Ke: {lang.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="inset-row">
            <div className="inset-flex">
              <label htmlFor="autoclear-range" className="inset-label">
                <TimerFlameIcon />
                <span>Auto-Clear</span>
              </label>
              <span className="orange-val">{settings.autoClearSeconds.toFixed(1)}s</span>
            </div>
            <div className="autoclear-bar-track" aria-hidden="true">
              <div
                className="autoclear-bar-fill"
                style={{ width: `${engine.autoClearProgress}%` }}
              />
            </div>
            <input
              id="autoclear-range"
              type="range"
              min={0.5}
              max={5.0}
              step={0.1}
              value={settings.autoClearSeconds}
              onChange={(ev) =>
                updateSettings({ autoClearSeconds: parseFloat(ev.target.value) })
              }
              className="range-input"
            />
          </div>

          <div className="test-btn-row">
            <button
              type="button"
              className="btn-subtle"
              onClick={engine.playTestAnimation}
            >
              <SparkleTestIcon />
              <span>Test Animasi</span>
            </button>
            <button
              type="button"
              className="btn-subtle"
              onClick={engine.clearDisplay}
            >
              <TrashIcon />
              <span>Bersihkan</span>
            </button>
          </div>

          <form
            className="manual-input-row"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (!manualInput.trim()) return;
              engine.sendManualText(manualInput);
              setManualInput('');
            }}
          >
            <input
              type="text"
              className="studio-input"
              placeholder="Ketik teks tes..."
              aria-label="Ketik teks tes subtitle"
              value={manualInput}
              onChange={(ev) => setManualInput(ev.target.value)}
            />
            <button
              type="submit"
              className="send-icon-btn"
              aria-label="Kirim teks tes ke preview dan overlay"
            >
              <SendPlaneIcon />
            </button>
          </form>
        </section>
      </div>

      <div className="bottom-grid">
        <section className="studio-card" aria-label="Style, Align dan Animasi">
          <div className="card-header">
            <div className="card-title-group">
              <SlidersIcon className="card-icon" />
              <h2 className="card-title">STYLE, ALIGN & ANIMASI</h2>
            </div>
            <button
              type="button"
              className="reset-link-btn"
              onClick={handleResetStyle}
            >
              <ResetIcon />
              <span>Reset</span>
            </button>
          </div>

          <div className="field-group">
            <label htmlFor="quick-preset" className="field-label">
              Quick Preset (1-Klik Combo)
            </label>
            <select
              id="quick-preset"
              className="studio-select"
              value={settings.quickPreset}
              onChange={(ev) => handleQuickPresetChange(ev.target.value)}
            >
              <option value="">Pilih Quick Preset...</option>
              {QUICK_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label htmlFor="anim-select" className="field-label">
                Animasi ({ANIMATION_OPTIONS.length})
              </label>
              <select
                id="anim-select"
                className="studio-select"
                value={settings.animation}
                onChange={(ev) =>
                  updateSettings({
                    animation: ev.target.value as AnimationId,
                    quickPreset: '',
                  })
                }
              >
                {ANIMATION_OPTIONS.map((anim) => (
                  <option key={anim.id} value={anim.id}>
                    {anim.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="style-select" className="field-label">
                Gaya ({STYLE_OPTIONS.length})
              </label>
              <select
                id="style-select"
                className="studio-select"
                value={settings.style}
                onChange={(ev) =>
                  updateSettings({
                    style: ev.target.value as StyleId,
                    quickPreset: '',
                  })
                }
              >
                {STYLE_OPTIONS.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="exit-select" className="field-label">
              Transisi Hilang (Smooth Exit)
            </label>
            <select
              id="exit-select"
              className="studio-select"
              value={settings.exitTransition}
              onChange={(ev) =>
                updateSettings({
                  exitTransition: ev.target.value as ExitTransitionId,
                  quickPreset: '',
                })
              }
            >
              {EXIT_TRANSITION_OPTIONS.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <span className="field-label">Arah & Align Teks</span>
              <span className="field-hint">{alignHintText}</span>
            </div>
            <div className="segmented-3" role="group" aria-label="Arah dan Align Teks">
              {(
                [
                  { id: 'left', label: 'Kiri' },
                  { id: 'center', label: 'Tengah' },
                  { id: 'right', label: 'Kanan' },
                ] as { id: AlignmentMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`seg-btn ${settings.align === item.id ? 'active' : ''}`}
                  onClick={() => updateSettings({ align: item.id })}
                  aria-pressed={settings.align === item.id}
                >
                  <AlignLinesIcon mode={item.id} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="word-flow-row">
            <div className="field-group">
              <label htmlFor="word-flow-select" className="field-label">
                Alur Kata (Anti-Paragraf)
              </label>
              <select
                id="word-flow-select"
                className="studio-select"
                value={settings.maxWords}
                onChange={(ev) =>
                  updateSettings({ maxWords: Number(ev.target.value) })
                }
              >
                {WORD_FLOW_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="maks-groups-select" className="field-label">
                Maks
              </label>
              <select
                id="maks-groups-select"
                className="studio-select"
                value={settings.maxGroups}
                onChange={(ev) =>
                  updateSettings({ maxGroups: Number(ev.target.value) })
                }
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </div>

            <button
              type="button"
              className={`seg-btn ${settings.singleLine ? 'active-outline' : ''}`}
              style={{ padding: '0 12px' }}
              onClick={() => updateSettings({ singleLine: !settings.singleLine })}
              aria-pressed={settings.singleLine}
            >
              1 Baris
            </button>
          </div>
        </section>

        <section className="studio-card" aria-label="Font dan Tipografi">
          <div className="card-header">
            <div className="card-title-group">
              <span
                className="card-icon"
                style={{ fontWeight: 900, fontSize: '0.95rem', textAlign: 'center' }}
                aria-hidden="true"
              >
                T
              </span>
              <h2 className="card-title">FONT & TIPOGRAFI</h2>
            </div>

            <button
              type="button"
              className="sync-font-btn"
              onClick={() => void handleSyncLocalFonts()}
            >
              <FolderSyncIcon />
              <span>Sync Font Lokal</span>
            </button>
          </div>

          <div className="field-group">
            <label htmlFor="font-family-select" className="field-label">
              Font Family (12 Bawaan)
            </label>
            <select
              id="font-family-select"
              className="studio-select"
              value={settings.fontFamily}
              onChange={(ev) =>
                updateSettings({
                  fontFamily: ev.target.value,
                  localFont: '',
                  quickPreset: '',
                })
              }
            >
              {BUILTIN_FONTS.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="local-font-input" className="field-label">
              Atau Ketik Nama Font Lokal (Terinstall di Mac/PC)
            </label>
            <input
              id="local-font-input"
              type="text"
              list="synced-local-fonts"
              className="studio-input"
              placeholder="Contoh: Komika Axis, SF Pro, Impact..."
              value={settings.localFont}
              onChange={(ev) => updateSettings({ localFont: ev.target.value })}
            />
            {localFonts.length > 0 && (
              <datalist id="synced-local-fonts">
                {localFonts.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            )}
          </div>

          <div className="size-weight-row">
            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="font-size-range" className="field-label">
                  Ukuran
                </label>
                <span className="orange-val">{settings.fontSize}px</span>
              </div>
              <input
                id="font-size-range"
                type="range"
                min={20}
                max={84}
                step={1}
                value={settings.fontSize}
                onChange={(ev) =>
                  updateSettings({ fontSize: Number(ev.target.value) })
                }
                className="range-input"
              />
            </div>

            <div className="field-group">
              <label htmlFor="font-weight-select" className="field-label">
                Tebal
              </label>
              <select
                id="font-weight-select"
                className="studio-select"
                value={settings.fontWeight}
                onChange={(ev) =>
                  updateSettings({
                    fontWeight: Number(ev.target.value) as FontWeightOption,
                  })
                }
              >
                {FONT_WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="segmented-3" style={{ marginTop: 'auto' }}>
            <button
              type="button"
              className={`seg-btn ${settings.highlightEnabled ? 'active-outline' : ''}`}
              onClick={() =>
                updateSettings({ highlightEnabled: !settings.highlightEnabled })
              }
              aria-pressed={settings.highlightEnabled}
            >
              Highlight
            </button>
            <button
              type="button"
              className={`seg-btn ${settings.capsEnabled ? 'active-outline' : ''}`}
              onClick={() => updateSettings({ capsEnabled: !settings.capsEnabled })}
              aria-pressed={settings.capsEnabled}
            >
              CAPS
            </button>
            <button
              type="button"
              className={`seg-btn ${settings.strokeEnabled ? 'active-outline' : ''}`}
              onClick={() =>
                updateSettings({ strokeEnabled: !settings.strokeEnabled })
              }
              aria-pressed={settings.strokeEnabled}
            >
              Stroke
            </button>
          </div>
        </section>

        <section className="studio-card" aria-label="Warna, Transparan dan Output">
          <div className="card-header">
            <div className="card-title-group">
              <PaletteIcon className="card-icon" />
              <h2 className="card-title">WARNA, TRANSPARAN & OUTPUT</h2>
            </div>

            <select
              aria-label="Posisi Overlay Subtitle"
              className="studio-select"
              style={{ width: 'auto', minHeight: '30px', padding: '3px 9px', fontSize: '0.73rem' }}
              value={settings.overlayPosition}
              onChange={(ev) =>
                updateSettings({ overlayPosition: ev.target.value as OverlayPosition })
              }
            >
              <option value="bottom">Posisi: Bawah</option>
              <option value="center">Posisi: Tengah</option>
              <option value="top">Posisi: Atas</option>
            </select>
          </div>

          <div className="theme-swatch-row">
            <select
              aria-label="Tema Warna Subtitle"
              className="studio-select"
              value={settings.colorTheme}
              onChange={(ev) =>
                handleColorThemeChange(ev.target.value as ColorThemeId)
              }
            >
              {COLOR_THEMES.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.label}
                </option>
              ))}
            </select>

            <div className="swatch-group" aria-label="Kustomisasi Swatch Warna">
              <input
                type="color"
                aria-label="Warna Teks"
                className="swatch-picker"
                value={settings.textColor}
                onChange={(ev) => updateSettings({ textColor: ev.target.value })}
                title="Warna Teks"
              />
              <input
                type="color"
                aria-label="Warna Highlight Aktif"
                className="swatch-picker"
                value={settings.highlightColor}
                onChange={(ev) =>
                  updateSettings({ highlightColor: ev.target.value })
                }
                title="Warna Highlight Aktif"
              />
              <input
                type="color"
                aria-label="Warna Background Box"
                className="swatch-picker"
                value={settings.boxBgColor}
                onChange={(ev) => updateSettings({ boxBgColor: ev.target.value })}
                title="Warna Background Box"
              />
            </div>
          </div>

          <div className="inset-row">
            <div className="inset-flex">
              <span className="inset-label" style={{ fontSize: '0.76rem' }}>
                Teks Transparan (Hollow Outline)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.hollowText}
                aria-label="Toggle Teks Transparan Hollow Outline"
                className={`switch-btn ${settings.hollowText ? 'on' : ''}`}
                onClick={() => updateSettings({ hollowText: !settings.hollowText })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="opacity-grid">
              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="text-opacity-range" className="field-label">
                    Opasitas Teks
                  </label>
                  <span className="orange-val">{settings.textOpacity}%</span>
                </div>
                <input
                  id="text-opacity-range"
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={settings.textOpacity}
                  onChange={(ev) =>
                    updateSettings({ textOpacity: Number(ev.target.value) })
                  }
                  className="range-input"
                />
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="box-opacity-range" className="field-label">
                    Opasitas Box
                  </label>
                  <span className="orange-val">{settings.boxOpacity}%</span>
                </div>
                <input
                  id="box-opacity-range"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.boxOpacity}
                  onChange={(ev) =>
                    updateSettings({ boxOpacity: Number(ev.target.value) })
                  }
                  className="range-input"
                />
              </div>
            </div>
          </div>

          <div className="output-grid">
            <button
              type="button"
              className="out-btn"
              onClick={() => {
                void copyToClipboard(overlayUrl, 'OBS URL');
                setActiveModal('obs');
              }}
            >
              <ObsTvIcon />
              <span>OBS URL</span>
            </button>

            <button
              type="button"
              className="out-btn out-btn-streamlabs"
              onClick={() => {
                void copyToClipboard(streamlabsUrl, 'Streamlabs URL');
                setActiveModal('streamlabs');
              }}
            >
              <StreamlabsIcon />
              <span>Streamlabs</span>
            </button>

            <button
              type="button"
              className="out-btn out-btn-tiktok-green"
              onClick={handleOpenTikTokGreen}
            >
              <ChromaTagIcon />
              <span>TikTok Hijau</span>
            </button>

            <button
              type="button"
              className="out-btn out-btn-tiktok-https"
              onClick={() => {
                void copyToClipboard(overlayUrl, 'TikTok HTTPS URL');
                setActiveModal('tiktok-https');
              }}
            >
              <LinkChainIcon />
              <span>TikTok HTTPS</span>
            </button>
          </div>
        </section>
      </div>

      {toastMsg && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      <StudioModal
        mode={activeModal}
        overlayUrl={activeModal === 'streamlabs' ? streamlabsUrl : overlayUrl}
        onClose={() => setActiveModal(null)}
        onCopyUrl={(url, label) => void copyToClipboard(url, label)}
        settings={settings}
        onImportSettings={(next) => {
          setSettings(next);
          engine.rechunkCurrent(next);
          showToast('Preset berhasil diimpor.');
        }}
        onResetAll={() => {
          setSettings(DEFAULT_SETTINGS);
          engine.rechunkCurrent(DEFAULT_SETTINGS);
          showToast('Semua pengaturan dikembalikan ke default.');
        }}
        lastRecording={engine.lastRecording}
        speechSupported={speechSupported}
        antiSleepActive={engine.antiSleepActive}
        localFonts={localFonts}
        onSelectLocalFont={(fontName) => {
          updateSettings({ localFont: fontName });
          showToast(`Font lokal "${fontName}" diterapkan.`);
        }}
        isTauri={desktopNative}
        nativeStats={nativeStats}
        micBridgeUrl={micBridgeUrl}
        onOpenMicBridge={handleOpenMicBridge}
        roomId={roomId}
        cloudStatus={engine.cloudStatus}
        overlayConnected={engine.overlayConnected}
        onRotateRoomId={() => {
          const next = regenerateStudioRoomId();
          setRoomId(next);
          showToast(`Room ID baru dibuat (${next}). Salin ulang URL Overlay ke OBS.`);
        }}
      />
    </div>
  );
}

export default App;
