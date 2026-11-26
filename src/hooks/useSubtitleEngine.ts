import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_SENTENCES } from '../data/presets';
import type { CloudRelayStatus, RemoteMicMessage } from '../services/cloudRelay';
import {
  probeRelayBackend,
  StudioSyncBridge,
  SYNC_CHANNEL_NAME,
} from '../services/syncBridge';
import {
  getRelayBaseUrl,
  isTauriDesktop,
  listenNativeEvent,
  saveNativeRecordingFile,
  setNativeAntiSleep,
} from '../services/tauriBridge';
import { translateTextLive } from '../services/translate';
import type {
  LiveBroadcastState,
  SrtCue,
  SubtitlePhraseGroup,
  SubtitleSettings,
  SubtitleWord,
} from '../types';
import { buildSrtContent, downloadBlob, timestampSlug } from '../utils/srt';
import { mergeTokensWithoutOverlap, stabilizeSpeechText } from '../utils/textStabilizer';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives?: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export interface SessionRecordingArchive {
  srtText: string;
  cueCount: number;
  audioBlob: Blob | null;
  savedDirHint?: string | null;
  createdAt: string;
}

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function splitIntoChunks(
  tokens: string[],
  maxWords: number,
  maxGroups: number,
  seqPrefix: string,
  allFinal: boolean
): SubtitlePhraseGroup[] {
  if (tokens.length === 0) return [];
  const safeMaxWords = Math.max(1, maxWords);
  const safeMaxGroups = Math.max(1, maxGroups);

  const chunks: string[][] = [];
  for (let i = 0; i < tokens.length; i += safeMaxWords) {
    chunks.push(tokens.slice(i, i + safeMaxWords));
  }

  const visibleChunks = chunks.slice(-safeMaxGroups);
  const startGroupIdx = Math.max(0, chunks.length - visibleChunks.length);

  return visibleChunks.map((chunk, idx) => {
    const absGroupIdx = startGroupIdx + idx;
    const words: SubtitleWord[] = chunk.map((text, wIdx) => ({
      id: `${seqPrefix}-${absGroupIdx}-${wIdx}`,
      text,
      isFinal: allFinal,
    }));
    return {
      id: `${seqPrefix}-g-${absGroupIdx}`,
      words,
    };
  });
}

export function useSubtitleEngine(
  settings: SubtitleSettings,
  options: { roomId?: string } = {}
) {
  const roomId = options.roomId || '';
  const [groups, setGroups] = useState<SubtitlePhraseGroup[]>([]);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);
  const [isExiting, setIsExiting] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [isVoiceDetected, setIsVoiceDetected] = useState(false);
  const [isBridgeConnected, setIsBridgeConnected] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudRelayStatus>('idle');
  const [overlayConnected, setOverlayConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [antiSleepActive, setAntiSleepActive] = useState(false);
  const [autoClearProgress, setAutoClearProgress] = useState(0);
  const [hasActiveTimer, setHasActiveTimer] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speechStatus, setSpeechStatus] = useState<'idle' | 'listening' | 'unsupported' | 'error'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [lastRecording, setLastRecording] = useState<SessionRecordingArchive | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isMicActiveRef = useRef(false);
  isMicActiveRef.current = isMicActive;

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bridgeRef = useRef<StudioSyncBridge | null>(null);
  const remoteMicHandlerRef = useRef<(mic: RemoteMicMessage) => void>(() => {});
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const lastActivityMsRef = useRef<number>(0);
  const exitTimerRef = useRef<number | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const sweepTimersRef = useRef<number[]>([]);
  const sequenceRef = useRef(0);
  const phraseEpochRef = useRef(0);

  const committedWordsRef = useRef<string[]>([]);
  const lastRawResultIdxRef = useRef<number>(0);
  const lastRawTokenCountRef = useRef<number>(0);
  const mutedBaselineRef = useRef<{ index: number; tokenCount: number }>({
    index: 0,
    tokenCount: 0,
  });

  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const srtCuesRef = useRef<SrtCue[]>([]);
  const activeCueStartRef = useRef<number | null>(null);
  const activeCueTextRef = useRef<string>('');
  const translateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOverlayConnected(false);
    bridgeRef.current = new StudioSyncBridge({
      role: 'studio',
      roomId,
      onCloudStatus: setCloudStatus,
      onRemoteMic: (mic) => remoteMicHandlerRef.current(mic),
      onOverlayJoined: () => setOverlayConnected(true),
    });
    if (!getSpeechConstructor()) {
      setSpeechStatus('unsupported');
    }
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      for (const t of demoTimersRef.current) {
        window.clearTimeout(t);
      }
      for (const t of sweepTimersRef.current) {
        window.clearTimeout(t);
      }
      bridgeRef.current?.close();
    };
  }, [roomId]);

  const broadcastNow = useCallback(
    (nextGroups: SubtitlePhraseGroup[], nextActiveIdx: number, exiting: boolean) => {
      sequenceRef.current += 1;
      const payload: LiveBroadcastState = {
        settings: settingsRef.current,
        groups: nextGroups,
        activeWordIndex: nextActiveIdx,
        isExiting: exiting,
        isLive: isMicActiveRef.current,
        isRecording: isRecordingRef.current,
        sequenceId: sequenceRef.current,
        updatedAt: Date.now(),
      };
      bridgeRef.current?.publish(payload);
    },
    []
  );

  useEffect(() => {
    broadcastNow(groups, activeWordIndex, isExiting);
  }, [settings, isMicActive, isRecording, groups, activeWordIndex, isExiting, broadcastNow]);

  const flushActiveCueToSrt = useCallback(() => {
    if (!isRecordingRef.current) return;
    const text = activeCueTextRef.current.trim();
    if (!text || activeCueStartRef.current === null) return;
    const nowOffset = Math.max(0, Date.now() - recordStartMsRef.current);
    srtCuesRef.current.push({
      index: srtCuesRef.current.length + 1,
      startMs: activeCueStartRef.current,
      endMs: Math.max(activeCueStartRef.current + 650, nowOffset),
      text,
    });
    activeCueStartRef.current = null;
    activeCueTextRef.current = '';
  }, []);

  const clearSweepTimers = useCallback(() => {
    for (const t of sweepTimersRef.current) {
      window.clearTimeout(t);
    }
    sweepTimersRef.current = [];
  }, []);

  const cancelPendingExit = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    setIsExiting(false);
  }, []);

  const runHighlightSweep = useCallback(
    (
      chunked: SubtitlePhraseGroup[],
      startIdx: number,
      endIdx: number,
      stepMs: number
    ) => {
      clearSweepTimers();
      const clampedStart = Math.max(0, Math.min(startIdx, endIdx));
      setGroups(chunked);
      setActiveWordIndex(clampedStart);
      lastActivityMsRef.current = performance.now();
      setHasActiveTimer(true);
      setAutoClearProgress(100);
      broadcastNow(chunked, clampedStart, false);

      for (let idx = clampedStart + 1; idx <= endIdx; idx += 1) {
        const delay = (idx - clampedStart) * stepMs;
        const timer = window.setTimeout(() => {
          setActiveWordIndex(idx);
          lastActivityMsRef.current = performance.now();
          setHasActiveTimer(true);
          setAutoClearProgress(100);
          broadcastNow(chunked, idx, false);
        }, delay);
        sweepTimersRef.current.push(timer);
      }
    },
    [broadcastNow, clearSweepTimers]
  );

  const triggerSmoothClear = useCallback(
    (muteCurrentSpeechBuffer: boolean) => {
      clearSweepTimers();
      flushActiveCueToSrt();
      committedWordsRef.current = [];
      phraseEpochRef.current += 1;
      lastActivityMsRef.current = 0;
      setHasActiveTimer(false);
      setAutoClearProgress(0);

      if (muteCurrentSpeechBuffer) {
        mutedBaselineRef.current = {
          index: lastRawResultIdxRef.current,
          tokenCount: lastRawTokenCountRef.current,
        };
      }

      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }

      setGroups((current) => {
        if (current.length === 0) return current;
        setIsExiting(true);
        broadcastNow(current, -1, true);
        exitTimerRef.current = window.setTimeout(() => {
          exitTimerRef.current = null;
          setIsExiting(false);
          setGroups([]);
          setActiveWordIndex(-1);
          broadcastNow([], -1, false);
        }, 200);
        return current;
      });
    },
    [broadcastNow, clearSweepTimers, flushActiveCueToSrt]
  );

  const clearDisplay = useCallback(() => {
    for (const t of demoTimersRef.current) {
      window.clearTimeout(t);
    }
    demoTimersRef.current = [];
    clearSweepTimers();
    setIsDemoPlaying(false);
    triggerSmoothClear(true);
  }, [clearSweepTimers, triggerSmoothClear]);

  const applyPhraseTokens = useCallback(
    (tokens: string[], isFinal: boolean) => {
      const cfg = settingsRef.current;
      if (tokens.length === 0) return;

      clearSweepTimers();
      cancelPendingExit();

      const chunked = splitIntoChunks(
        tokens,
        cfg.maxWords,
        cfg.maxGroups,
        `e${phraseEpochRef.current}`,
        isFinal
      );
      const lastGroup = chunked[chunked.length - 1];
      const lastIdx = lastGroup ? lastGroup.words.length - 1 : -1;

      setGroups(chunked);
      setActiveWordIndex(lastIdx);
      lastActivityMsRef.current = performance.now();
      setHasActiveTimer(true);
      setAutoClearProgress(100);
      broadcastNow(chunked, lastIdx, false);

      if (isRecordingRef.current) {
        const joined = tokens.join(' ');
        if (activeCueStartRef.current === null) {
          activeCueStartRef.current = Math.max(0, Date.now() - recordStartMsRef.current);
        }
        activeCueTextRef.current = joined;
        if (isFinal) {
          flushActiveCueToSrt();
        }
      }

      if (cfg.autoTranslate && lastGroup) {
        const sourceSentence = lastGroup.words.map((w) => w.text).join(' ');
        if (translateTimerRef.current) {
          window.clearTimeout(translateTimerRef.current);
        }
        const delay = isFinal ? 30 : 180;
        translateTimerRef.current = window.setTimeout(async () => {
          const translated = await translateTextLive(
            sourceSentence,
            cfg.sourceLang,
            cfg.targetLang
          );
          if (!translated) return;
          const translatedTokens = translated.split(/\s+/).filter(Boolean);
          const translatedGroups = splitIntoChunks(
            translatedTokens,
            cfg.maxWords,
            cfg.maxGroups,
            `tr${phraseEpochRef.current}`,
            isFinal
          );
          if (translatedGroups.length > 0) {
            const trLast = translatedGroups[translatedGroups.length - 1];
            const trIdx = trLast.words.length - 1;
            setGroups(translatedGroups);
            setActiveWordIndex(trIdx);
            broadcastNow(translatedGroups, trIdx, false);
          }
        }, delay);
      }
    },
    [broadcastNow, cancelPendingExit, clearSweepTimers, flushActiveCueToSrt]
  );

  // Zero-Idle-CPU Auto-Clear countdown: only ticks at 20Hz while a subtitle is actually visible
  useEffect(() => {
    if (!hasActiveTimer) return;
    const interval = window.setInterval(() => {
      if (lastActivityMsRef.current <= 0) return;
      const elapsedSec = (performance.now() - lastActivityMsRef.current) / 1000;
      const limitSec = Math.max(0.5, settingsRef.current.autoClearSeconds);
      const remainingPct = Math.max(0, Math.min(100, (1 - elapsedSec / limitSec) * 100));
      setAutoClearProgress(remainingPct);

      if (elapsedSec >= limitSec) {
        triggerSmoothClear(true);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [hasActiveTimer, triggerSmoothClear]);

  // Listen to Chrome Mic Bridge payloads (via BroadcastChannel or Tauri native relay)
  useEffect(() => {
    const handleBridgeText = (rawText: string, isFinal: boolean) => {
      const cfg = settingsRef.current;
      const pageSize = Math.max(1, cfg.maxWords);
      const maxVisibleCapacity = pageSize * Math.max(1, cfg.maxGroups);
      setIsBridgeConnected(true);
      setIsVoiceDetected(!isFinal);

      const cleanTokens = stabilizeSpeechText(rawText, cfg.autoCorrect);
      if (cleanTokens.length === 0) return;

      if (isFinal) {
        committedWordsRef.current = mergeTokensWithoutOverlap(
          committedWordsRef.current,
          cleanTokens
        );
        applyPhraseTokens(committedWordsRef.current, true);
        if (committedWordsRef.current.length >= maxVisibleCapacity) {
          const keepPages = Math.max(0, cfg.maxGroups - 1);
          const remainder = committedWordsRef.current.length % pageSize;
          const keepCount = keepPages * pageSize + remainder;
          committedWordsRef.current =
            keepCount > 0 ? committedWordsRef.current.slice(-keepCount) : [];
          if (remainder === 0) {
            phraseEpochRef.current += 1;
          }
        }
      } else {
        const combined = mergeTokensWithoutOverlap(committedWordsRef.current, cleanTokens);
        applyPhraseTokens(combined, false);
      }
    };

    remoteMicHandlerRef.current = (mic) => {
      handleBridgeText(mic.text, Boolean(mic.isFinal));
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.onmessage = (ev: MessageEvent<{ type?: string; text?: string; isFinal?: boolean }>) => {
        if (ev.data?.type === 'remote-mic' && ev.data.text) {
          handleBridgeText(ev.data.text, Boolean(ev.data.isFinal));
        }
      };
    }

    let unlistenNative = () => {};
    void listenNativeEvent<{ text: string; isFinal: boolean }>('kinetic-remote-mic', (payload) => {
      if (payload?.text) {
        handleBridgeText(payload.text, Boolean(payload.isFinal));
      }
    }).then((fn) => {
      unlistenNative = fn;
    });

    // Subscribe to SSE mic-bridge events only when a local/Node relay backend exists
    let es: EventSource | null = null;
    let disposed = false;
    if (!isTauriDesktop() && typeof EventSource !== 'undefined') {
      void probeRelayBackend().then((ok) => {
        if (!ok || disposed) return;
        const base = getRelayBaseUrl();
        try {
          es = new EventSource(`${base}/api/events`);
          es.onmessage = (ev) => {
            try {
              const parsed = JSON.parse(ev.data) as {
                remoteMic?: { text: string; isFinal: boolean; updatedAt: number };
              };
              if (parsed.remoteMic?.text) {
                handleBridgeText(parsed.remoteMic.text, parsed.remoteMic.isFinal);
              }
            } catch {}
          };
        } catch {}
      });
    }

    return () => {
      disposed = true;
      bc?.close();
      es?.close();
      unlistenNative();
    };
  }, [applyPhraseTokens]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setRecordingSeconds(Math.floor((Date.now() - recordStartMsRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  const requestWakeLock = useCallback(async () => {
    if (isTauriDesktop()) {
      const ok = await setNativeAntiSleep(true);
      setAntiSleepActive(ok);
      if (ok) return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;
    try {
      wakeLockRef.current = await nav.wakeLock.request('screen');
      setAntiSleepActive(true);
    } catch {
      setAntiSleepActive(false);
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (isTauriDesktop()) {
      await setNativeAntiSleep(false);
    }
    try {
      await wakeLockRef.current?.release();
    } catch {
    } finally {
      wakeLockRef.current = null;
      setAntiSleepActive(false);
    }
  }, []);

  const toggleAntiSleep = useCallback(async () => {
    if (antiSleepActive) {
      await releaseWakeLock();
    } else {
      await requestWakeLock();
    }
  }, [antiSleepActive, releaseWakeLock, requestWakeLock]);

  const stopMic = useCallback(async () => {
    isMicActiveRef.current = false;
    setIsMicActive(false);
    setIsVoiceDetected(false);
    setSpeechStatus(getSpeechConstructor() ? 'idle' : 'unsupported');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    committedWordsRef.current = [];
    mutedBaselineRef.current = { index: 0, tokenCount: 0 };
    await releaseWakeLock();
  }, [releaseWakeLock]);

  const startMic = useCallback(async () => {
    setMicError(null);
    const SpeechCtor = getSpeechConstructor();
    if (!SpeechCtor) {
      setSpeechStatus('unsupported');
      setMicError(
        'Engine Web Speech tidak tersedia di runtime ini. Klik tombol "Chrome Mic Bridge" untuk transkrip suara gratis lewat Chrome, atau gunakan "Test Animasi".'
      );
      return;
    }

    for (const t of demoTimersRef.current) window.clearTimeout(t);
    demoTimersRef.current = [];
    setIsDemoPlaying(false);

    phraseEpochRef.current += 1;
    committedWordsRef.current = [];
    isMicActiveRef.current = true;
    setIsMicActive(true);
    setSpeechStatus('listening');
    void requestWakeLock();

    const createAndStart = () => {
      if (!isMicActiveRef.current) return;
      const rec = new SpeechCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.lang = settingsRef.current.sourceLang;

      committedWordsRef.current = [];
      lastRawResultIdxRef.current = 0;
      lastRawTokenCountRef.current = 0;
      mutedBaselineRef.current = { index: 0, tokenCount: 0 };

      rec.onsoundstart = () => setIsVoiceDetected(true);
      rec.onspeechstart = () => setIsVoiceDetected(true);
      rec.onspeechend = () => setIsVoiceDetected(false);

      rec.onresult = (event) => {
        const cfg = settingsRef.current;
        const pageSize = Math.max(1, cfg.maxWords);
        const maxVisibleCapacity = pageSize * Math.max(1, cfg.maxGroups);

        let latestInterimTokens: string[] = [];
        let hasFinalUpdate = false;

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const rawTranscript = result[0]?.transcript || '';
          const rawTokens = rawTranscript.trim().split(/\s+/).filter(Boolean);

          lastRawResultIdxRef.current = i;
          lastRawTokenCountRef.current = rawTokens.length;

          let effectiveRawTokens = rawTokens;
          const muted = mutedBaselineRef.current;
          if (i < muted.index) {
            effectiveRawTokens = [];
          } else if (i === muted.index && muted.tokenCount > 0) {
            effectiveRawTokens =
              rawTokens.length > muted.tokenCount ? rawTokens.slice(muted.tokenCount) : [];
          }

          if (result.isFinal) {
            if (i <= muted.index) {
              mutedBaselineRef.current = { index: i + 1, tokenCount: 0 };
            }
            if (effectiveRawTokens.length === 0) continue;
            const cleanFinal = stabilizeSpeechText(
              effectiveRawTokens.join(' '),
              cfg.autoCorrect
            );
            if (cleanFinal.length > 0) {
              committedWordsRef.current = mergeTokensWithoutOverlap(
                committedWordsRef.current,
                cleanFinal
              );
              hasFinalUpdate = true;
            }
          } else if (effectiveRawTokens.length > 0) {
            latestInterimTokens = stabilizeSpeechText(
              effectiveRawTokens.join(' '),
              cfg.autoCorrect
            );
          }
        }

        if (hasFinalUpdate && committedWordsRef.current.length > 0 && latestInterimTokens.length === 0) {
          applyPhraseTokens(committedWordsRef.current, true);

          if (committedWordsRef.current.length >= maxVisibleCapacity) {
            const keepPages = Math.max(0, cfg.maxGroups - 1);
            const remainder = committedWordsRef.current.length % pageSize;
            const keepCount = keepPages * pageSize + remainder;
            committedWordsRef.current =
              keepCount > 0 ? committedWordsRef.current.slice(-keepCount) : [];
            if (remainder === 0) {
              phraseEpochRef.current += 1;
            }
          }
          return;
        }

        if (latestInterimTokens.length > 0) {
          const combined = mergeTokensWithoutOverlap(
            committedWordsRef.current,
            latestInterimTokens
          );
          if (combined.length > 0) {
            applyPhraseTokens(combined, false);
          }
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setMicError(
            'Akses mikrofon diblokir atau Speech API tidak didukung browser ini. Gunakan Google Chrome atau Chrome Mic Bridge.'
          );
          setSpeechStatus('error');
          void stopMic();
        } else if (ev.error === 'audio-capture') {
          setMicError('Tidak ada perangkat mikrofon aktif terdeteksi.');
          setSpeechStatus('error');
          void stopMic();
        } else if (ev.error === 'network') {
          setMicError(
            'Layanan Web Speech tidak tersedia di runtime ini. Gunakan Chrome atau Chrome Mic Bridge.'
          );
          setSpeechStatus('error');
          void stopMic();
        }
      };

      rec.onend = () => {
        setIsVoiceDetected(false);
        if (isMicActiveRef.current) {
          window.setTimeout(() => {
            if (isMicActiveRef.current) createAndStart();
          }, 15);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {}
    };

    createAndStart();
  }, [applyPhraseTokens, requestWakeLock, stopMic]);

  useEffect(() => {
    if (!isMicActiveRef.current || !recognitionRef.current) return;
    const restart = async () => {
      await stopMic();
      await startMic();
    };
    void restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.sourceLang]);

  const toggleMic = useCallback(() => {
    if (isMicActiveRef.current) {
      void stopMic();
    } else {
      void startMic();
    }
  }, [startMic, stopMic]);

  const toggleRecording = useCallback(async () => {
    if (isRecordingRef.current) {
      flushActiveCueToSrt();
      isRecordingRef.current = false;
      setIsRecording(false);

      const srtText = buildSrtContent(srtCuesRef.current);
      const slug = timestampSlug();
      const srtBlob = new Blob([srtText], { type: 'text/plain;charset=utf-8' });

      let savedPath: string | null = null;
      if (isTauriDesktop()) {
        const b64 = await blobToBase64(srtBlob);
        savedPath = await saveNativeRecordingFile(`kinetic-${slug}.srt`, b64);
      }
      if (!savedPath) {
        downloadBlob(srtBlob, `kinetic-${slug}.srt`);
      }

      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = async () => {
          const audioBlob =
            audioChunksRef.current.length > 0
              ? new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
              : null;
          if (audioBlob) {
            let savedAudio: string | null = null;
            if (isTauriDesktop()) {
              const ab64 = await blobToBase64(audioBlob);
              savedAudio = await saveNativeRecordingFile(`kinetic-${slug}.webm`, ab64);
            }
            if (!savedAudio) {
              downloadBlob(audioBlob, `kinetic-${slug}.webm`);
            }
          }
          setLastRecording({
            srtText,
            cueCount: srtCuesRef.current.length,
            audioBlob,
            savedDirHint: savedPath,
            createdAt: new Date().toLocaleTimeString('id-ID'),
          });
          mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecorderRef.current = null;
        };
        recorder.stop();
      } else {
        setLastRecording({
          srtText,
          cueCount: srtCuesRef.current.length,
          audioBlob: null,
          savedDirHint: savedPath,
          createdAt: new Date().toLocaleTimeString('id-ID'),
        });
      }
      return;
    }

    srtCuesRef.current = [];
    audioChunksRef.current = [];
    activeCueStartRef.current = null;
    activeCueTextRef.current = '';
    recordStartMsRef.current = Date.now();
    isRecordingRef.current = true;
    setIsRecording(true);

    try {
      if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start(500);
        mediaRecorderRef.current = recorder;
      }
    } catch {
      setMicError('Rekam audio mic dilewati karena izin mic belum aktif; file .SRT tetap direkam.');
    }
  }, [flushActiveCueToSrt]);

  const scheduleSentenceHighlightWalk = useCallback(
    (sentences: string[][], stepMs: number, gapMs: number, isDemoRun: boolean) => {
      for (const t of demoTimersRef.current) window.clearTimeout(t);
      demoTimersRef.current = [];
      clearSweepTimers();
      cancelPendingExit();
      committedWordsRef.current = [];

      const cfg = settingsRef.current;
      const safeMaxWords = Math.max(1, cfg.maxWords);
      const safeMaxGroups = Math.max(1, cfg.maxGroups);

      let offsetMs = 0;
      sentences.forEach((sentenceWords, sIdx) => {
        if (sentenceWords.length === 0) return;
        phraseEpochRef.current += 1;
        const epochTag = `e${phraseEpochRef.current}`;
        const pageCount = Math.ceil(sentenceWords.length / safeMaxWords);

        for (let pageIdx = 0; pageIdx < pageCount; pageIdx += 1) {
          const endToken = Math.min(sentenceWords.length, (pageIdx + 1) * safeMaxWords);
          const pageStart = pageIdx * safeMaxWords;
          const pageWordsLen = endToken - pageStart;
          const tokensForPage = sentenceWords.slice(0, endToken);

          for (let wIdx = 0; wIdx < pageWordsLen; wIdx += 1) {
            const isLastWordOverall =
              sIdx === sentences.length - 1 &&
              pageIdx === pageCount - 1 &&
              wIdx === pageWordsLen - 1;
            const stepDelay = offsetMs;
            const timer = window.setTimeout(() => {
              const chunked = splitIntoChunks(
                tokensForPage,
                safeMaxWords,
                safeMaxGroups,
                epochTag,
                true
              );
              setGroups(chunked);
              setActiveWordIndex(wIdx);
              lastActivityMsRef.current = performance.now();
              setHasActiveTimer(true);
              setAutoClearProgress(100);
              broadcastNow(chunked, wIdx, false);
              if (isDemoRun && isLastWordOverall) {
                setIsDemoPlaying(false);
              }
            }, stepDelay);
            demoTimersRef.current.push(timer);
            offsetMs += stepMs;
          }
        }
        offsetMs += gapMs;
      });
    },
    [broadcastNow, cancelPendingExit, clearSweepTimers]
  );

  const playTestAnimation = useCallback(() => {
    setIsDemoPlaying(true);
    scheduleSentenceHighlightWalk(DEMO_SENTENCES, 210, 420, true);
  }, [scheduleSentenceHighlightWalk]);

  const sendManualText = useCallback(
    (rawText: string) => {
      const tokens = stabilizeSpeechText(rawText, settingsRef.current.autoCorrect);
      if (tokens.length === 0) return;
      setIsDemoPlaying(false);
      scheduleSentenceHighlightWalk([tokens], 185, 0, false);
    },
    [scheduleSentenceHighlightWalk]
  );

  const rechunkCurrent = useCallback(
    (nextSettings: SubtitleSettings) => {
      const allWords = groupsRef.current.flatMap((g) => g.words.map((w) => w.text));
      if (allWords.length === 0) return;
      const updated = splitIntoChunks(
        allWords,
        nextSettings.maxWords,
        nextSettings.maxGroups,
        `e${phraseEpochRef.current}`,
        true
      );
      const last = updated[updated.length - 1];
      if (!last || last.words.length === 0) {
        setGroups(updated);
        setActiveWordIndex(-1);
        return;
      }
      runHighlightSweep(updated, 0, last.words.length - 1, 165);
    },
    [runHighlightSweep]
  );

  return {
    groups,
    activeWordIndex,
    isExiting,
    isMicActive,
    isVoiceDetected,
    isBridgeConnected,
    cloudStatus,
    overlayConnected,
    isRecording,
    isDemoPlaying,
    antiSleepActive,
    autoClearProgress,
    micError,
    speechStatus,
    recordingSeconds,
    lastRecording,
    clearMicError: () => setMicError(null),
    toggleMic,
    toggleRecording,
    toggleAntiSleep,
    playTestAnimation,
    sendManualText,
    clearDisplay,
    rechunkCurrent,
  };
}
