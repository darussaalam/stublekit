import type {
  AnimationId,
  ColorThemeId,
  ExitTransitionId,
  FontWeightOption,
  StyleId,
  SubtitleSettings,
} from '../types';

export interface AnimationOption {
  id: AnimationId;
  label: string;
  shortTag: string;
}

export interface StyleOption {
  id: StyleId;
  label: string;
  description: string;
}

export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
}

export interface ColorThemeOption {
  id: ColorThemeId;
  label: string;
  textColor: string;
  highlightColor: string;
  boxBgColor: string;
}

export interface WordFlowOption {
  value: number;
  label: string;
}

export interface QuickPresetOption {
  id: string;
  label: string;
  patch: Partial<SubtitleSettings>;
}

export interface LanguageOption {
  code: string;
  short: string;
  label: string;
}

export const ANIMATION_OPTIONS: AnimationOption[] = [
  { id: 'pop', label: 'Pop & Bounce (Spring)', shortTag: 'pop' },
  { id: 'slam', label: 'Elastic Stamp (Slam)', shortTag: 'slam' },
  { id: 'slide-up', label: 'Slide Up Kinetic', shortTag: 'slide-up' },
  { id: 'slide-down', label: 'Slide Down Drop', shortTag: 'slide-down' },
  { id: 'zoom-burst', label: 'Zoom Burst In', shortTag: 'zoom' },
  { id: 'flip-3d', label: 'Flip 3D Tilt', shortTag: 'flip-3d' },
  { id: 'typewriter', label: 'Typewriter Snap', shortTag: 'type' },
  { id: 'blur-focus', label: 'Blur Focus Reveal', shortTag: 'blur' },
  { id: 'glitch', label: 'Glitch Jitter', shortTag: 'glitch' },
  { id: 'wave', label: 'Wave Float', shortTag: 'wave' },
  { id: 'swing', label: 'Swing Pendulum', shortTag: 'swing' },
  { id: 'fade', label: 'Fade Smooth', shortTag: 'fade' },
  { id: 'throw-left', label: 'CapCut: Throw In Left', shortTag: 'throw-l' },
  { id: 'throw-right', label: 'CapCut: Throw In Right', shortTag: 'throw-r' },
  { id: 'jelly-spring', label: 'CapCut: Jelly Spring', shortTag: 'jelly' },
  { id: 'tracking-expand', label: 'CapCut: Tracking Expand', shortTag: 'expand' },
  { id: 'spin-pop', label: 'CapCut: Spin Pop In', shortTag: 'spin' },
  { id: 'flash-flicker', label: 'CapCut: Flash Flicker', shortTag: 'flash' },
  { id: 'bounce-drop', label: 'CapCut: Gravity Bounce', shortTag: 'bounce' },
  { id: 'skew-whip', label: 'CapCut: Skew Whip Slide', shortTag: 'whip' },
  { id: 'roll-up', label: 'CapCut: 3D Roll Up', shortTag: 'roll' },
  { id: 'neon-pulse', label: 'CapCut: Neon Bloom', shortTag: 'bloom' },
  { id: 'float-drift', label: 'CapCut: Soft Float Drift', shortTag: 'drift' },
  { id: 'squeeze-pop', label: 'CapCut: Squeeze Pop', shortTag: 'squeeze' },
];

export const EXIT_TRANSITION_OPTIONS: { id: ExitTransitionId; label: string }[] = [
  { id: 'fade-sink', label: 'Halus: Fade & Sink' },
  { id: 'blur-dissolve', label: 'CapCut: Blur Dissolve' },
  { id: 'slide-down-out', label: 'CapCut: Glide Down Out' },
  { id: 'shrink-out', label: 'CapCut: Shrink Elastic Out' },
  { id: 'zoom-out', label: 'CapCut: Zoom Dissolve' },
];

export const STYLE_OPTIONS: StyleOption[] = [
  {
    id: 'sticker-tilt',
    label: 'Sticker Box Miring',
    description: 'Kotak stiker gelap miring dengan kata aktif menyala',
  },
  {
    id: 'solid-pill',
    label: 'Solid Pill Box',
    description: 'Kapsul solid rapi per kata dengan highlight penuh',
  },
  {
    id: 'neon-glow',
    label: 'Neon Glow Box',
    description: 'Bingkai neon menyala di setiap kata dan kata aktif',
  },
  {
    id: 'hormozi-bold',
    label: 'Hormozi Bold',
    description: 'Teks besar tanpa kotak dengan bayangan kontras tinggi',
  },
  {
    id: 'karaoke-fill',
    label: 'Karaoke Fill',
    description: 'Satu bar menyatu dengan sorotan kata karaoke',
  },
  {
    id: 'glass-frosted',
    label: 'Glassmorphism Frosted',
    description: 'Panel kaca buram tipis di belakang frasa aktif',
  },
  {
    id: 'minimal-bar',
    label: 'Minimal Subtitle',
    description: 'Bar gelap klasik broadcast untuk podcast dan diskusi',
  },
  {
    id: 'comic-pop',
    label: 'Comic Pop Sticker',
    description: 'Outline tebal dengan bayangan komik keras',
  },
  {
    id: 'gradient-underline',
    label: 'Gradient Highlight Bar',
    description: 'Garis aksen bawah dengan kata aktif mengambang',
  },
  {
    id: 'cyber-bracket',
    label: 'Cyber Bracket HUD',
    description: 'Kurung siku taktis bergaya HUD gaming',
  },
  {
    id: 'capcut-strip',
    label: 'CapCut Highlight Strip',
    description: 'Teks bersih dengan sorotan kapsul hanya pada kata aktif',
  },
  {
    id: 'shadow-3d',
    label: 'Dual-Tone Shadow 3D',
    description: 'Bayangan lapis 3D tebal dengan warna aksen ganda',
  },
  {
    id: 'tape-label',
    label: 'TikTok Tape Label',
    description: 'Label pita miring matte dengan kontras tajam per baris',
  },
  {
    id: 'glow-whisper',
    label: 'Glow Whisper Cinematic',
    description: 'Teks halus tanpa kotak dengan pendaran fokus lembut',
  },
];

export const BUILTIN_FONTS: FontOption[] = [
  { id: 'Rubik', label: 'Rubik - Geometric', cssFamily: '"Rubik", sans-serif' },
  { id: 'Montserrat', label: 'Montserrat - Modern Bold', cssFamily: '"Montserrat", sans-serif' },
  { id: 'Anton', label: 'Anton - Viral Impact', cssFamily: '"Anton", sans-serif' },
  { id: 'Bangers', label: 'Bangers - Comic Display', cssFamily: '"Bangers", cursive' },
  { id: 'Bebas Neue', label: 'Bebas Neue - Condensed Tall', cssFamily: '"Bebas Neue", sans-serif' },
  { id: 'Poppins', label: 'Poppins - Rounded Clean', cssFamily: '"Poppins", sans-serif' },
  { id: 'Fredoka', label: 'Fredoka - Playful Bubble', cssFamily: '"Fredoka", sans-serif' },
  { id: 'Oswald', label: 'Oswald - Tall Headline', cssFamily: '"Oswald", sans-serif' },
  { id: 'Space Grotesk', label: 'Space Grotesk - Tech Geometric', cssFamily: '"Space Grotesk", sans-serif' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans - Editorial', cssFamily: '"Plus Jakarta Sans", sans-serif' },
  { id: 'Inter', label: 'Inter - Clean UI', cssFamily: '"Inter", sans-serif' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono - Cyber Mono', cssFamily: '"JetBrains Mono", monospace' },
];

export const FONT_WEIGHTS: { value: FontWeightOption; label: string }[] = [
  { value: 400, label: '400 Regular' },
  { value: 500, label: '500 Medium' },
  { value: 600, label: '600 SemiBold' },
  { value: 700, label: '700 Bold' },
  { value: 800, label: '800 Extra' },
  { value: 900, label: '900 Black' },
];

export const WORD_FLOW_OPTIONS: WordFlowOption[] = [
  { value: 1, label: 'Fokus 1 Kata (1 Kata)' },
  { value: 3, label: 'Frasa Pendek (3 Kata)' },
  { value: 5, label: 'Frasa Ringkas (5 Kata)' },
  { value: 7, label: 'Frasa Sedang (7 Kata)' },
  { value: 10, label: 'Kalimat Penuh (10 Kata)' },
  { value: 14, label: 'Kalimat Panjang (14 Kata)' },
];

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'cyber-lime',
    label: 'Cyber Lime',
    textColor: '#FFFFFF',
    highlightColor: '#A3E635',
    boxBgColor: '#181920',
  },
  {
    id: 'sunset-blaze',
    label: 'Sunset Blaze',
    textColor: '#FFFFFF',
    highlightColor: '#F97316',
    boxBgColor: '#1A1614',
  },
  {
    id: 'electric-cyan',
    label: 'Electric Cyan',
    textColor: '#FFFFFF',
    highlightColor: '#22D3EE',
    boxBgColor: '#0F172A',
  },
  {
    id: 'hyper-magenta',
    label: 'Hyper Magenta',
    textColor: '#FFFFFF',
    highlightColor: '#E879F9',
    boxBgColor: '#1F1228',
  },
  {
    id: 'gold-trophy',
    label: 'Gold Trophy',
    textColor: '#FFFFFF',
    highlightColor: '#FACC15',
    boxBgColor: '#1A1710',
  },
  {
    id: 'emerald-mint',
    label: 'Emerald Mint',
    textColor: '#FFFFFF',
    highlightColor: '#34D399',
    boxBgColor: '#0E1B16',
  },
  {
    id: 'crimson-alert',
    label: 'Crimson Alert',
    textColor: '#FFFFFF',
    highlightColor: '#EF4444',
    boxBgColor: '#1D1113',
  },
  {
    id: 'pure-mono',
    label: 'Pure Monochrome',
    textColor: '#FFFFFF',
    highlightColor: '#E4E4E7',
    boxBgColor: '#09090B',
  },
];

export const QUICK_PRESETS: QuickPresetOption[] = [
  {
    id: 'viral-sticker-default',
    label: 'Sticker Cyber Lime (Default Studio)',
    patch: {
      animation: 'pop',
      style: 'sticker-tilt',
      fontFamily: 'Rubik',
      localFont: '',
      fontSize: 44,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'cyber-lime',
      textColor: '#FFFFFF',
      highlightColor: '#A3E635',
      boxBgColor: '#181920',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 85,
      maxWords: 7,
      singleLine: false,
    },
  },
  {
    id: 'hormozi-viral',
    label: 'Hormozi Viral Shorts (Impact Gold)',
    patch: {
      animation: 'slam',
      style: 'hormozi-bold',
      fontFamily: 'Montserrat',
      localFont: '',
      fontSize: 52,
      fontWeight: 900,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: true,
      colorTheme: 'gold-trophy',
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      boxBgColor: '#1A1710',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 90,
      maxWords: 3,
      singleLine: false,
    },
  },
  {
    id: 'tiktok-neon-pop',
    label: 'TikTok Neon Pop (Electric Cyan)',
    patch: {
      animation: 'zoom-burst',
      style: 'neon-glow',
      fontFamily: 'Poppins',
      localFont: '',
      fontSize: 44,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'electric-cyan',
      textColor: '#FFFFFF',
      highlightColor: '#22D3EE',
      boxBgColor: '#0F172A',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 82,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'podcast-clean',
    label: 'Podcast Clean Broadcast',
    patch: {
      animation: 'fade',
      style: 'minimal-bar',
      fontFamily: 'Inter',
      localFont: '',
      fontSize: 34,
      fontWeight: 600,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'sunset-blaze',
      textColor: '#FFFFFF',
      highlightColor: '#F97316',
      boxBgColor: '#141519',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 85,
      maxWords: 10,
      singleLine: false,
    },
  },
  {
    id: 'gaming-esports-hud',
    label: 'Gaming Esports HUD (Cyber Mono)',
    patch: {
      animation: 'glitch',
      style: 'cyber-bracket',
      fontFamily: 'JetBrains Mono',
      localFont: '',
      fontSize: 38,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: false,
      colorTheme: 'cyber-lime',
      textColor: '#FFFFFF',
      highlightColor: '#A3E635',
      boxBgColor: '#111418',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 88,
      maxWords: 5,
      singleLine: true,
    },
  },
  {
    id: 'comic-pop-meme',
    label: 'Comic Pop Meme (Bangers)',
    patch: {
      animation: 'swing',
      style: 'comic-pop',
      fontFamily: 'Bangers',
      localFont: '',
      fontSize: 54,
      fontWeight: 700,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: true,
      colorTheme: 'gold-trophy',
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      boxBgColor: '#1C1917',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 95,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'karaoke-live-flow',
    label: 'Karaoke Live Flow (Magenta)',
    patch: {
      animation: 'wave',
      style: 'karaoke-fill',
      fontFamily: 'Fredoka',
      localFont: '',
      fontSize: 44,
      fontWeight: 700,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'hyper-magenta',
      textColor: '#FFFFFF',
      highlightColor: '#E879F9',
      boxBgColor: '#1F1228',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 85,
      maxWords: 7,
      singleLine: false,
    },
  },
  {
    id: 'hollow-cinematic',
    label: 'Hollow Outline Cinematic',
    patch: {
      animation: 'blur-focus',
      style: 'hormozi-bold',
      fontFamily: 'Bebas Neue',
      localFont: '',
      fontSize: 58,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: true,
      colorTheme: 'pure-mono',
      textColor: '#FFFFFF',
      highlightColor: '#E4E4E7',
      boxBgColor: '#09090B',
      hollowText: true,
      textOpacity: 100,
      boxOpacity: 75,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'glass-interview',
    label: 'Glass Frosted Interview',
    patch: {
      animation: 'slide-up',
      style: 'glass-frosted',
      fontFamily: 'Plus Jakarta Sans',
      localFont: '',
      fontSize: 38,
      fontWeight: 700,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'emerald-mint',
      textColor: '#FFFFFF',
      highlightColor: '#34D399',
      boxBgColor: '#0E1B16',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 70,
      maxWords: 7,
      singleLine: false,
    },
  },
  {
    id: 'action-impact-red',
    label: 'Action Impact Bold (Crimson)',
    patch: {
      animation: 'slam',
      exitTransition: 'shrink-out',
      style: 'solid-pill',
      fontFamily: 'Anton',
      localFont: '',
      fontSize: 48,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: false,
      colorTheme: 'crimson-alert',
      textColor: '#FFFFFF',
      highlightColor: '#EF4444',
      boxBgColor: '#1D1113',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 92,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'capcut-strip-jelly',
    label: 'CapCut Strip Jelly (Shorts)',
    patch: {
      animation: 'jelly-spring',
      exitTransition: 'fade-sink',
      style: 'capcut-strip',
      fontFamily: 'Montserrat',
      localFont: '',
      fontSize: 48,
      fontWeight: 900,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: true,
      colorTheme: 'cyber-lime',
      textColor: '#FFFFFF',
      highlightColor: '#A3E635',
      boxBgColor: '#181920',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 92,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'capcut-shadow-3d',
    label: 'CapCut 3D Pop Shadow (Whip)',
    patch: {
      animation: 'skew-whip',
      exitTransition: 'slide-down-out',
      style: 'shadow-3d',
      fontFamily: 'Rubik',
      localFont: '',
      fontSize: 50,
      fontWeight: 900,
      highlightEnabled: true,
      capsEnabled: true,
      strokeEnabled: true,
      colorTheme: 'electric-cyan',
      textColor: '#FFFFFF',
      highlightColor: '#22D3EE',
      boxBgColor: '#0F172A',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 90,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'tiktok-tape-throw',
    label: 'TikTok Tape Label (Throw)',
    patch: {
      animation: 'throw-left',
      exitTransition: 'shrink-out',
      style: 'tape-label',
      fontFamily: 'Poppins',
      localFont: '',
      fontSize: 42,
      fontWeight: 800,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'sunset-blaze',
      textColor: '#FFFFFF',
      highlightColor: '#F97316',
      boxBgColor: '#1A1614',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 92,
      maxWords: 5,
      singleLine: false,
    },
  },
  {
    id: 'cinematic-glow-whisper',
    label: 'Cinematic Glow Whisper (Blur)',
    patch: {
      animation: 'float-drift',
      exitTransition: 'blur-dissolve',
      style: 'glow-whisper',
      fontFamily: 'Space Grotesk',
      localFont: '',
      fontSize: 40,
      fontWeight: 700,
      highlightEnabled: true,
      capsEnabled: false,
      strokeEnabled: false,
      colorTheme: 'gold-trophy',
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      boxBgColor: '#1A1710',
      hollowText: false,
      textOpacity: 100,
      boxOpacity: 80,
      maxWords: 7,
      singleLine: false,
    },
  },
];

export const SOURCE_LANGUAGES: LanguageOption[] = [
  { code: 'id-ID', short: 'ID', label: 'Indonesia (id-ID)' },
  { code: 'en-US', short: 'EN', label: 'English (en-US)' },
  { code: 'ms-MY', short: 'MS', label: 'Melayu (ms-MY)' },
  { code: 'ja-JP', short: 'JA', label: 'Japanese (ja-JP)' },
  { code: 'ko-KR', short: 'KO', label: 'Korean (ko-KR)' },
];

export const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'en', short: 'EN', label: 'English (EN)' },
  { code: 'id', short: 'ID', label: 'Indonesia (ID)' },
  { code: 'ja', short: 'JA', label: 'Japanese (JA)' },
  { code: 'ko', short: 'KO', label: 'Korean (KO)' },
  { code: 'zh-CN', short: 'ZH', label: 'Mandarin (ZH)' },
  { code: 'ar', short: 'AR', label: 'Arabic (AR)' },
  { code: 'es', short: 'ES', label: 'Spanish (ES)' },
];

export const DEFAULT_SETTINGS: SubtitleSettings = {
  quickPreset: '',
  animation: 'pop',
  exitTransition: 'fade-sink',
  style: 'sticker-tilt',
  align: 'center',
  maxWords: 7,
  maxGroups: 1,
  singleLine: false,
  fontFamily: 'Rubik',
  localFont: '',
  fontSize: 44,
  fontWeight: 800,
  highlightEnabled: true,
  capsEnabled: false,
  strokeEnabled: false,
  overlayPosition: 'bottom',
  colorTheme: 'cyber-lime',
  textColor: '#FFFFFF',
  highlightColor: '#A3E635',
  boxBgColor: '#181920',
  hollowText: false,
  textOpacity: 100,
  boxOpacity: 85,
  autoClearSeconds: 1.5,
  autoTranslate: false,
  autoCorrect: true,
  sourceLang: 'id-ID',
  targetLang: 'en',
  alphaGrid: true,
};

export const DEMO_SENTENCES = [
  ['eh', 'Barangnya', 'sudah', 'jadi', 'ini', 'adalah', 'Auto'],
  ['subtitle', 'atau', 'auto', 'transkrip', 'yang', 'real', 'time'],
  ['untuk', 'OBS', 'Streamlabs', 'dan', 'TikTok', 'Live', 'Studio'],
  ['kalian', 'bisa', 'atur', 'animasi', 'gaya', 'dan', 'warna'],
];
