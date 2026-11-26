import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS } from '../data/presets';
import { type CloudRelayStatus, getOverlayRoomId } from '../services/cloudRelay';
import {
  loadSavedLiveState,
  loadSavedSettings,
  probeRelayBackend,
  StudioSyncBridge,
} from '../services/syncBridge';
import { getRelayBaseUrl } from '../services/tauriBridge';
import type { LiveBroadcastState, SubtitlePhraseGroup, SubtitleSettings } from '../types';
import { SubtitleRenderer } from './SubtitleRenderer';

export function OverlayView() {
  const params = new URLSearchParams(window.location.search);
  const initialBg =
    params.get('bg') === 'green'
      ? 'green'
      : params.get('bg') === 'dark'
        ? 'dark'
        : 'transparent';

  const roomId = useMemo(() => getOverlayRoomId(), []);
  const [cloudStatus, setCloudStatus] = useState<CloudRelayStatus>('idle');
  const [bgMode, setBgMode] = useState<'transparent' | 'green' | 'dark'>(initialBg);
  const [settings, setSettings] = useState<SubtitleSettings>(() => {
    const saved = loadSavedLiveState();
    return saved?.settings || loadSavedSettings(DEFAULT_SETTINGS);
  });
  const [groups, setGroups] = useState<SubtitlePhraseGroup[]>(() => {
    const saved = loadSavedLiveState();
    return saved?.groups || [];
  });
  const [activeWordIndex, setActiveWordIndex] = useState<number>(() => {
    const saved = loadSavedLiveState();
    return saved?.activeWordIndex ?? -1;
  });
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    document.title = 'Stublekit - Live Overlay';
    document.body.classList.add('overlay-body-mode');
    return () => {
      document.body.classList.remove('overlay-body-mode');
    };
  }, []);

  useEffect(() => {
    const bridge = new StudioSyncBridge({
      role: 'overlay',
      roomId,
      onCloudStatus: setCloudStatus,
    });
    const applyState = (incoming: LiveBroadcastState) => {
      setSettings(incoming.settings);
      setGroups(incoming.groups);
      setActiveWordIndex(incoming.activeWordIndex);
      setIsExiting(Boolean(incoming.isExiting));
    };

    const unsubscribe = bridge.subscribe((state) => {
      applyState(state);
    });

    // Hydrate from local relay server only when backend relay is actually running
    void probeRelayBackend().then((ok) => {
      if (!ok) return;
      const relayBase = getRelayBaseUrl();
      fetch(`${relayBase}/api/sync`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res: { data?: LiveBroadcastState | null } | null) => {
          if (res?.data) applyState(res.data);
        })
        .catch(() => {});
    });

    return () => {
      unsubscribe();
      bridge.close();
    };
  }, [roomId]);

  const justifyPos =
    settings.overlayPosition === 'top'
      ? 'flex-start'
      : settings.overlayPosition === 'center'
        ? 'center'
        : 'flex-end';

  const bgStyle =
    bgMode === 'green'
      ? '#00FF00'
      : bgMode === 'dark'
        ? '#0B0C10'
        : 'transparent';

  return (
    <main
      className="overlay-viewport"
      style={{
        backgroundColor: bgStyle,
        justifyContent: justifyPos,
      }}
    >
      <div className="overlay-hover-controls" role="toolbar" aria-label="Kontrol Overlay">
        <button
          type="button"
          className={`overlay-ctrl-btn ${bgMode === 'transparent' ? 'active' : ''}`}
          onClick={() => setBgMode('transparent')}
        >
          Transparan
        </button>
        <button
          type="button"
          className={`overlay-ctrl-btn ${bgMode === 'green' ? 'active' : ''}`}
          onClick={() => setBgMode('green')}
        >
          Hijau Chroma
        </button>
        <button
          type="button"
          className={`overlay-ctrl-btn ${bgMode === 'dark' ? 'active' : ''}`}
          onClick={() => setBgMode('dark')}
        >
          Gelap
        </button>
        {roomId && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0 8px',
              fontSize: '0.7rem',
              fontWeight: 800,
              color: '#111113',
              background: cloudStatus === 'connected' ? '#a3e635' : '#fde047',
              border: '1.5px solid #111113',
              borderRadius: '3px',
            }}
          >
            {cloudStatus === 'connected' ? `Cloud: ${roomId}` : `Sync: ${cloudStatus}`}
          </span>
        )}
      </div>

      <div className="overlay-stage">
        <SubtitleRenderer
          groups={groups}
          activeWordIndex={activeWordIndex}
          settings={settings}
          isExiting={isExiting}
          scaleFactor={1.15}
        />
      </div>
    </main>
  );
}
