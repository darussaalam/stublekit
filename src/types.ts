export type AlignmentMode = 'left' | 'center' | 'right';
export type OverlayPosition = 'bottom' | 'center' | 'top';
export type FontWeightOption = 400 | 500 | 600 | 700 | 800 | 900;

export type AnimationId =
  | 'pop'
  | 'slam'
  | 'slide-up'
  | 'slide-down'
  | 'zoom-burst'
  | 'flip-3d'
  | 'typewriter'
  | 'blur-focus'
  | 'glitch'
  | 'wave'
  | 'swing'
  | 'fade'
  | 'throw-left'
  | 'throw-right'
  | 'jelly-spring'
  | 'tracking-expand'
  | 'spin-pop'
  | 'flash-flicker'
  | 'bounce-drop'
  | 'skew-whip'
  | 'roll-up'
  | 'neon-pulse'
  | 'float-drift'
  | 'squeeze-pop';

export type ExitTransitionId =
  | 'fade-sink'
  | 'blur-dissolve'
  | 'slide-down-out'
  | 'shrink-out'
  | 'zoom-out';

export type StyleId =
  | 'sticker-tilt'
  | 'solid-pill'
  | 'neon-glow'
  | 'hormozi-bold'
  | 'karaoke-fill'
  | 'glass-frosted'
  | 'minimal-bar'
  | 'comic-pop'
  | 'gradient-underline'
  | 'cyber-bracket'
  | 'capcut-strip'
  | 'shadow-3d'
  | 'tape-label'
  | 'glow-whisper';

export type ColorThemeId =
  | 'cyber-lime'
  | 'sunset-blaze'
  | 'electric-cyan'
  | 'hyper-magenta'
  | 'gold-trophy'
  | 'emerald-mint'
  | 'crimson-alert'
  | 'pure-mono';

export interface SubtitleSettings {
  quickPreset: string;
  animation: AnimationId;
  exitTransition: ExitTransitionId;
  style: StyleId;
  align: AlignmentMode;
  maxWords: number;
  maxGroups: number;
  singleLine: boolean;
  fontFamily: string;
  localFont: string;
  fontSize: number;
  fontWeight: FontWeightOption;
  highlightEnabled: boolean;
  capsEnabled: boolean;
  strokeEnabled: boolean;
  overlayPosition: OverlayPosition;
  colorTheme: ColorThemeId;
  textColor: string;
  highlightColor: string;
  boxBgColor: string;
  hollowText: boolean;
  textOpacity: number;
  boxOpacity: number;
  autoClearSeconds: number;
  autoTranslate: boolean;
  autoCorrect: boolean;
  sourceLang: string;
  targetLang: string;
  alphaGrid: boolean;
}

export interface SubtitleWord {
  id: string;
  text: string;
  isFinal: boolean;
}

export interface SubtitlePhraseGroup {
  id: string;
  words: SubtitleWord[];
  translatedText?: string;
}

export interface LiveBroadcastState {
  settings: SubtitleSettings;
  groups: SubtitlePhraseGroup[];
  activeWordIndex: number;
  isExiting?: boolean;
  isLive: boolean;
  isRecording: boolean;
  sequenceId: number;
  updatedAt: number;
}

export interface SrtCue {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
}
