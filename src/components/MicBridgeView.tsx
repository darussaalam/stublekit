import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SOURCE_LANGUAGES } from '../data/presets';
import { CloudRoomRelay, getOverlayRoomId } from '../services/cloudRelay';
import { SYNC_CHANNEL_NAME } from '../services/syncBridge';
import { getRelayBaseUrl, isKnownStaticHost } from '../services/tauriBridge';

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: {
    resultIndex: number;
    results: { length: number; [k: number]: { isFinal: boolean; [j: number]: { transcript: string } } };
  }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function MicBridgeView() {
  const [active, setActive] = useState(false);
  const [sourceLang, setSourceLang] = useState('id-ID');
  const [lastWords, setLastWords] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const roomId = useMemo(() => getOverlayRoomId(), []);
  const cloudRelayRef = useRef<CloudRoomRelay | null>(null);

  const activeRef = useRef(false);
  activeRef.current = active;
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    document.title = 'Stublekit Mic Bridge (Chrome Speech)';
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const relay = new CloudRoomRelay(roomId, 'mic', {});
    cloudRelayRef.current = relay;
    return () => {
      relay.close();
      cloudRelayRef.current = null;
    };
  }, [roomId]);

  const pushMicPayload = useCallback((text: string, isFinal: boolean) => {
    const clean = text.trim();
    if (!clean) return;
    setLastWords(clean);
    cloudRelayRef.current?.publishRemoteMic(clean, isFinal);
    const payload = {
      type: 'remote-mic',
      text: clean,
      isFinal,
      updatedAt: Date.now(),
    };
    try {
      const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
    if (!isKnownStaticHost()) {
      const base = getRelayBaseUrl();
      fetch(`${base}/api/mic-push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
  }, []);

  const stop = useCallback(() => {
    activeRef.current = false;
    setActive(false);
    if (recRef.current) {
      recRef.current.onend = null;
      try {
        recRef.current.stop();
      } catch {}
      recRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    setErrorMsg(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMsg('Buka halaman ini di Google Chrome atau Edge untuk memakai Mic Bridge.');
      return;
    }
    activeRef.current = true;
    setActive(true);

    const launch = () => {
      if (!activeRef.current) return;
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = sourceLang;

      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
          const r = ev.results[i];
          const txt = r[0]?.transcript?.trim() || '';
          if (!txt) continue;
          if (r.isFinal) {
            pushMicPayload(txt, true);
          } else {
            interim = txt;
          }
        }
        if (interim) {
          pushMicPayload(interim, false);
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setErrorMsg('Izin mikrofon diblokir di Chrome.');
          stop();
        }
      };

      rec.onend = () => {
        if (activeRef.current) {
          window.setTimeout(() => {
            if (activeRef.current) launch();
          }, 20);
        }
      };

      recRef.current = rec;
      try {
        rec.start();
      } catch {}
    };

    launch();
  }, [pushMicPayload, sourceLang, stop]);

  return (
    <main className="studio-shell" style={{ maxWidth: '560px', paddingTop: '28px' }}>
      <section className="studio-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="rec-dot" aria-hidden="true" />
            <h1 className="card-title">Stublekit Chrome Mic Bridge</h1>
          </div>
        </div>
        <p className="brand-sub">
          Biarkan tab Chrome ini terbuka di background untuk mengirim transkrip suara gratis ke Stublekit dan overlay OBS/TikTok secara real-time.
        </p>

        <div className="field-group">
          <label htmlFor="bridge-lang" className="field-label">
            Bahasa Suara Mic
          </label>
          <select
            id="bridge-lang"
            className="studio-select"
            value={sourceLang}
            onChange={(ev) => setSourceLang(ev.target.value)}
          >
            {SOURCE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="mic-primary-btn"
          onClick={() => (active ? stop() : start())}
        >
          {active ? 'STOP MIC BRIDGE' : 'MULAI MIC BRIDGE'}
        </button>

        {errorMsg && (
          <div className="mic-error-banner" role="alert">
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="inset-row">
          <span className="field-label">Teks Terakhir Terkirim</span>
          <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {lastWords || 'Menunggu suara...'}
          </span>
        </div>
      </section>
    </main>
  );
}
