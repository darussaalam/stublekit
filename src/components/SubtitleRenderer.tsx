import type { CSSProperties } from 'react';
import { BUILTIN_FONTS } from '../data/presets';
import type { SubtitlePhraseGroup, SubtitleSettings } from '../types';
import { getContrastTextOnHex, hexToRgba } from '../utils/color';

interface SubtitleRendererProps {
  groups: SubtitlePhraseGroup[];
  activeWordIndex: number;
  settings: SubtitleSettings;
  isExiting?: boolean;
  scaleFactor?: number;
  emptyPrompt?: string;
}

const TILT_ANGLES = [-2.1, 1.4, -1.6, 1.8, -1.2, 2.0, -1.8];

function resolveFontFamily(settings: SubtitleSettings): string {
  const trimmedLocal = settings.localFont.trim();
  if (trimmedLocal.length > 0) {
    return `"${trimmedLocal.replace(/"/g, '')}", "Rubik", sans-serif`;
  }
  const found = BUILTIN_FONTS.find((f) => f.id === settings.fontFamily);
  return found ? found.cssFamily : '"Rubik", sans-serif';
}

export function SubtitleRenderer({
  groups,
  activeWordIndex,
  settings,
  isExiting = false,
  scaleFactor = 1,
  emptyPrompt,
}: SubtitleRendererProps) {
  const hasWords = groups.some((g) => g.words.length > 0);

  if (!hasWords) {
    if (!emptyPrompt) return null;
    return (
      <p className="preview-empty-hint">
        {emptyPrompt}
      </p>
    );
  }

  const fontFamily = resolveFontFamily(settings);
  const computedFontSize = Math.round(settings.fontSize * scaleFactor);
  const textAlpha = settings.textOpacity / 100;
  const boxBg = hexToRgba(settings.boxBgColor, settings.boxOpacity);
  const highlightBg = hexToRgba(settings.highlightColor, Math.max(88, settings.boxOpacity));
  const highlightInk = getContrastTextOnHex(settings.highlightColor);

  const alignJustify =
    settings.align === 'left'
      ? 'flex-start'
      : settings.align === 'right'
        ? 'flex-end'
        : 'center';

  const alignItems =
    settings.align === 'left'
      ? 'flex-start'
      : settings.align === 'right'
        ? 'flex-end'
        : 'center';

  const animClass = `anim-${settings.animation}`;
  const isContainerStyle =
    settings.style === 'karaoke-fill' ||
    settings.style === 'glass-frosted' ||
    settings.style === 'minimal-bar' ||
    settings.style === 'gradient-underline' ||
    settings.style === 'tape-label';

  const buildContainerStyle = (): CSSProperties => {
    const base: CSSProperties = {
      display: 'flex',
      flexWrap: settings.singleLine ? 'nowrap' : 'wrap',
      justifyContent: alignJustify,
      alignItems: 'center',
      gap:
        settings.style === 'sticker-tilt' || settings.style === 'comic-pop'
          ? `${Math.max(6, Math.round(computedFontSize * 0.18))}px`
          : settings.style === 'solid-pill' || settings.style === 'neon-glow'
            ? `${Math.max(6, Math.round(computedFontSize * 0.16))}px`
            : `${Math.max(6, Math.round(computedFontSize * 0.22))}px`,
      maxWidth: '100%',
    };

    if (settings.style === 'karaoke-fill') {
      return {
        ...base,
        backgroundColor: boxBg,
        padding: '10px 18px',
        borderRadius: '14px',
        border: '1px solid rgba(255,255,255,0.18)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
      };
    }

    if (settings.style === 'glass-frosted') {
      return {
        ...base,
        backgroundColor: hexToRgba(settings.boxBgColor, Math.min(72, settings.boxOpacity)),
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        padding: '10px 20px',
        borderRadius: '16px',
        border: `1px solid ${hexToRgba(settings.highlightColor, 35)}`,
        boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
      };
    }

    if (settings.style === 'minimal-bar') {
      return {
        ...base,
        backgroundColor: boxBg,
        padding: '8px 18px',
        borderRadius: '8px',
      };
    }

    if (settings.style === 'gradient-underline') {
      return {
        ...base,
        backgroundColor: hexToRgba(settings.boxBgColor, Math.min(65, settings.boxOpacity)),
        padding: '8px 18px 12px',
        borderRadius: '10px',
        borderBottom: `3px solid ${settings.highlightColor}`,
      };
    }

    if (settings.style === 'tape-label') {
      return {
        ...base,
        backgroundColor: hexToRgba(settings.boxBgColor, Math.max(82, settings.boxOpacity)),
        padding: '8px 18px',
        borderRadius: '6px',
        border: '1.5px solid rgba(255,255,255,0.22)',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        transform: 'rotate(-1.2deg)',
      };
    }

    return base;
  };

  const exitClass = isExiting ? `is-exiting-${settings.exitTransition || 'fade-sink'}` : '';

  return (
    <div
      className={`subtitle-stack ${exitClass}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems,
        gap: '10px',
        width: '100%',
        textAlign: settings.align,
      }}
    >
      {groups.map((group, groupIdx) => {
        const isLastGroup = groupIdx === groups.length - 1;
        return (
          <div key={group.id} className="subtitle-group-wrap" style={{ maxWidth: '100%' }}>
            <div style={buildContainerStyle()}>
              {group.words.map((word, wIdx) => {
                const isActive =
                  settings.highlightEnabled &&
                  isLastGroup &&
                  (typeof activeWordIndex === 'number'
                    ? activeWordIndex >= 0 && wIdx === activeWordIndex
                    : wIdx === 0);

                const tiltDeg = TILT_ANGLES[wIdx % TILT_ANGLES.length];
                const displayWord = settings.capsEnabled
                  ? word.text.toUpperCase()
                  : word.text;

                const wordColor = settings.hollowText
                  ? 'transparent'
                  : isActive &&
                      (settings.style === 'sticker-tilt' ||
                        settings.style === 'solid-pill' ||
                        settings.style === 'comic-pop' ||
                        settings.style === 'cyber-bracket' ||
                        settings.style === 'capcut-strip')
                    ? highlightInk
                    : isActive
                      ? settings.highlightColor
                      : settings.textColor;

                const strokeColor = isActive && settings.hollowText
                  ? settings.highlightColor
                  : settings.hollowText
                    ? settings.textColor
                    : '#09090B';

                const strokeWidth = settings.hollowText
                  ? Math.max(1.5, Math.round(computedFontSize * 0.045))
                  : settings.strokeEnabled
                    ? Math.max(1.5, Math.round(computedFontSize * 0.055))
                    : 0;

                const wordStyle: CSSProperties = {
                  fontFamily,
                  fontSize: `${computedFontSize}px`,
                  fontWeight: settings.fontWeight,
                  lineHeight: 1.12,
                  color: wordColor,
                  opacity: textAlpha,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  whiteSpace: 'nowrap',
                  willChange: 'transform, opacity',
                  transition: 'transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 120ms ease, color 100ms ease',
                  ...(strokeWidth > 0
                    ? {
                        WebkitTextStroke: `${strokeWidth}px ${strokeColor}`,
                        paintOrder: 'stroke fill',
                      }
                    : {}),
                };

                if (settings.style === 'sticker-tilt') {
                  Object.assign(wordStyle, {
                    backgroundColor: isActive ? highlightBg : boxBg,
                    padding: '4px 12px',
                    borderRadius: '9px',
                    border: isActive
                      ? `1.5px solid ${settings.highlightColor}`
                      : '1.5px solid rgba(255,255,255,0.72)',
                    boxShadow: isActive
                      ? `0 4px 0 rgba(0,0,0,0.7), 0 0 22px ${hexToRgba(settings.highlightColor, 68)}`
                      : '0 3px 0 rgba(0,0,0,0.65)',
                    transform: isActive
                      ? `rotate(${tiltDeg > 0 ? 1.5 : -2}deg) scale(1.07)`
                      : `rotate(${tiltDeg * 0.45}deg)`,
                  });
                } else if (settings.style === 'solid-pill') {
                  Object.assign(wordStyle, {
                    backgroundColor: isActive ? highlightBg : boxBg,
                    padding: '4px 14px',
                    borderRadius: '999px',
                    border: isActive
                      ? `1.5px solid ${settings.highlightColor}`
                      : '1px solid rgba(255,255,255,0.2)',
                    boxShadow: isActive
                      ? `0 0 18px ${hexToRgba(settings.highlightColor, 52)}`
                      : '0 2px 8px rgba(0,0,0,0.35)',
                    transform: isActive ? 'scale(1.06)' : 'scale(1)',
                  });
                } else if (settings.style === 'neon-glow') {
                  Object.assign(wordStyle, {
                    backgroundColor: boxBg,
                    padding: '4px 13px',
                    borderRadius: '10px',
                    border: isActive
                      ? `2px solid ${settings.highlightColor}`
                      : `1px solid ${hexToRgba(settings.highlightColor, 35)}`,
                    boxShadow: isActive
                      ? `0 0 18px ${hexToRgba(settings.highlightColor, 75)}, inset 0 0 10px ${hexToRgba(settings.highlightColor, 28)}`
                      : `0 0 8px ${hexToRgba(settings.highlightColor, 18)}`,
                    textShadow: isActive
                      ? `0 0 12px ${hexToRgba(settings.highlightColor, 85)}`
                      : 'none',
                  });
                } else if (settings.style === 'hormozi-bold') {
                  Object.assign(wordStyle, {
                    padding: '2px 4px',
                    textShadow: isActive
                      ? `0 4px 0 #000000, 0 0 20px ${hexToRgba(settings.highlightColor, 55)}`
                      : '0 4px 0 #000000, 0 6px 14px rgba(0,0,0,0.85)',
                    transform: isActive ? 'scale(1.12) translateY(-2px)' : 'scale(1)',
                  });
                } else if (settings.style === 'karaoke-fill') {
                  Object.assign(wordStyle, {
                    padding: isActive ? '2px 10px' : '2px 3px',
                    borderRadius: '8px',
                    backgroundColor: isActive
                      ? hexToRgba(settings.highlightColor, 25)
                      : 'transparent',
                    borderBottom: isActive
                      ? `3px solid ${settings.highlightColor}`
                      : '3px solid transparent',
                  });
                } else if (settings.style === 'glass-frosted') {
                  Object.assign(wordStyle, {
                    padding: '2px 6px',
                    borderRadius: '8px',
                    backgroundColor: isActive
                      ? hexToRgba(settings.highlightColor, 22)
                      : 'transparent',
                    textShadow: isActive
                      ? `0 0 12px ${hexToRgba(settings.highlightColor, 50)}`
                      : '0 2px 6px rgba(0,0,0,0.45)',
                  });
                } else if (settings.style === 'minimal-bar') {
                  Object.assign(wordStyle, {
                    padding: '1px 3px',
                    textDecoration: isActive ? 'underline' : 'none',
                    textDecorationColor: settings.highlightColor,
                    textUnderlineOffset: '5px',
                  });
                } else if (settings.style === 'comic-pop') {
                  Object.assign(wordStyle, {
                    backgroundColor: isActive ? highlightBg : boxBg,
                    padding: '4px 12px',
                    borderRadius: '6px',
                    border: '2.5px solid #09090B',
                    boxShadow: isActive
                      ? `4px 4px 0 #09090B, 0 0 16px ${hexToRgba(settings.highlightColor, 55)}`
                      : '3px 3px 0 #09090B',
                    transform: isActive
                      ? `rotate(${tiltDeg > 0 ? 2 : -2}deg) scale(1.08)`
                      : 'rotate(0deg)',
                  });
                } else if (settings.style === 'gradient-underline') {
                  Object.assign(wordStyle, {
                    padding: '2px 8px',
                    borderRadius: '6px',
                    backgroundColor: isActive
                      ? hexToRgba(settings.highlightColor, 22)
                      : 'transparent',
                    transform: isActive ? 'translateY(-3px) scale(1.06)' : 'none',
                  });
                } else if (settings.style === 'cyber-bracket') {
                  Object.assign(wordStyle, {
                    backgroundColor: isActive ? highlightBg : boxBg,
                    padding: '3px 10px',
                    borderRadius: '4px',
                    borderLeft: `3px solid ${settings.highlightColor}`,
                    borderRight: `3px solid ${settings.highlightColor}`,
                    boxShadow: isActive
                      ? `0 0 14px ${hexToRgba(settings.highlightColor, 60)}`
                      : 'none',
                  });
                } else if (settings.style === 'capcut-strip') {
                  Object.assign(wordStyle, {
                    backgroundColor: isActive ? highlightBg : 'transparent',
                    padding: isActive ? '4px 13px' : '4px 5px',
                    borderRadius: '10px',
                    boxShadow: isActive
                      ? `0 4px 16px ${hexToRgba(settings.highlightColor, 58)}`
                      : 'none',
                    textShadow: isActive ? 'none' : '0 3px 8px rgba(0,0,0,0.88)',
                    transform: isActive ? 'scale(1.09) translateY(-2px)' : 'scale(1)',
                  });
                } else if (settings.style === 'shadow-3d') {
                  Object.assign(wordStyle, {
                    padding: '2px 5px',
                    textShadow: isActive
                      ? `3px 3px 0 #09090B, 6px 6px 0 ${hexToRgba(settings.highlightColor, 48)}`
                      : `3px 3px 0 #09090B, 5px 5px 0 rgba(0,0,0,0.55)`,
                    transform: isActive ? 'scale(1.1) translateY(-2px)' : 'scale(1)',
                  });
                } else if (settings.style === 'tape-label') {
                  Object.assign(wordStyle, {
                    padding: '2px 5px',
                    borderRadius: '4px',
                    backgroundColor: isActive
                      ? hexToRgba(settings.highlightColor, 20)
                      : 'transparent',
                    transform: isActive ? 'scale(1.06)' : 'scale(1)',
                  });
                } else if (settings.style === 'glow-whisper') {
                  Object.assign(wordStyle, {
                    padding: '2px 5px',
                    textShadow: isActive
                      ? `0 0 18px ${hexToRgba(settings.highlightColor, 90)}, 0 2px 10px rgba(0,0,0,0.85)`
                      : '0 2px 12px rgba(0,0,0,0.9)',
                    transform: isActive ? 'scale(1.06)' : 'scale(1)',
                  });
                }

                const animationDelay =
                  settings.animation === 'wave' ? `${(wIdx % 6) * 35}ms` : '0ms';

                return (
                  <span
                    key={word.id}
                    className={`subtitle-word-token ${animClass}`}
                    style={{
                      ...wordStyle,
                      animationDelay,
                    }}
                  >
                    {settings.style === 'cyber-bracket' && isActive
                      ? `[ ${displayWord} ]`
                      : displayWord}
                  </span>
                );
              })}
            </div>

            {isContainerStyle && group.translatedText && (
              <div
                className="subtitle-translation-sub"
                style={{
                  fontFamily,
                  fontSize: `${Math.max(14, Math.round(computedFontSize * 0.45))}px`,
                  color: settings.highlightColor,
                  marginTop: '6px',
                  textShadow: '0 2px 6px rgba(0,0,0,0.8)',
                }}
              >
                {group.translatedText}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
