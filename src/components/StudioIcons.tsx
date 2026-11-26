import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function FlameLogoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M16.5 6.2H9.2c-1.7 0-2.9 1-2.9 2.5 0 1.5 1 2.2 2.9 2.6l4 .7c3.1.6 4.7 2 4.7 4.7 0 3-2.5 4.9-6.3 4.9H6.2"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="square"
      />
      <rect x="4" y="19" width="16" height="2.4" fill="currentColor" />
    </svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M10 2.5 16 5v4.6c0 3.7-2.5 6.7-6 7.9-3.5-1.2-6-4.2-6-7.9V5l6-2.5Z" />
      <path d="m7.5 10.2 1.7 1.7 3.4-3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PulseWaveIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <path d="M2.5 10h3l2-5 3 10 2.5-7 1.5 2h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ExternalIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M11.5 3.5h5v5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 3.5 9.5 10.5" strokeLinecap="round" />
      <path d="M14.5 11.5v3a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" strokeLinecap="round" />
    </svg>
  );
}

export function AlphaGridIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
      <rect x="3" y="3" width="6" height="6" rx="1" />
      <rect x="11" y="3" width="6" height="6" rx="1" opacity="0.45" />
      <rect x="3" y="11" width="6" height="6" rx="1" opacity="0.45" />
      <rect x="11" y="11" width="6" height="6" rx="1" />
    </svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <rect x="7" y="2.5" width="6" height="9.5" rx="3" />
      <path d="M4.5 9.8a5.5 5.5 0 0 0 11 0" strokeLinecap="round" />
      <path d="M10 15.3v2.4M7.2 17.7h5.6" strokeLinecap="round" />
    </svg>
  );
}

export function TranslateIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M3.5 5.5h7M7 3.5v2M8.8 5.5c-.5 2.7-2.2 4.8-4.8 6M5.2 8.2c.8 1.2 2 2.2 3.3 2.9" strokeLinecap="round" />
      <path d="m11.5 16.5 3-8 3 8M12.4 14h4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TimerFlameIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <circle cx="10" cy="11" r="6" />
      <path d="M10 8v3.2l2.1 1.4M8 2.8h4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SparkleTestIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <rect x="2.5" y="4" width="15" height="12" rx="1.5" />
      <path d="M8.3 7.3 13 10l-4.7 2.7V7.3Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M4.5 5.5h11M7.5 5.5V3.8h5v1.7M6 5.5l.8 10.5h6.4L14 5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SendPlaneIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <path d="M17 3.5 9.2 11.3M17 3.5l-4.8 13-3-5.2-5.2-3 13-4.8Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <path d="M5 3.5v13M10 3.5v13M15 3.5v13" strokeLinecap="round" />
      <circle cx="5" cy="7.5" r="1.6" fill="currentColor" />
      <circle cx="10" cy="12.5" r="1.6" fill="currentColor" />
      <circle cx="15" cy="6.5" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function ResetIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M4.5 9.5a5.5 5.5 0 1 1 1.4 3.7" strokeLinecap="round" />
      <path d="M4.2 5.8v3.7h3.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AlignLinesIcon({ mode, ...props }: IconProps & { mode: 'left' | 'center' | 'right' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      {mode === 'left' && (
        <>
          <path d="M3.5 5.5h13M3.5 10h9M3.5 14.5h11" strokeLinecap="round" />
        </>
      )}
      {mode === 'center' && (
        <>
          <path d="M3.5 5.5h13M5.5 10h9M4.5 14.5h11" strokeLinecap="round" />
        </>
      )}
      {mode === 'right' && (
        <>
          <path d="M3.5 5.5h13M7.5 10h9M5.5 14.5h11" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function FolderSyncIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M3 6.2a1.7 1.7 0 0 1 1.7-1.7h3l1.4 1.5h6.2A1.7 1.7 0 0 1 17 7.7v6.6a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 14.3V6.2Z" />
      <path d="M8.5 11.2h3.5m-1.5-1.6 1.6 1.6-1.6 1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PaletteIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M10 3a7 7 0 1 0 0 14c1 0 1.6-.6 1.6-1.4 0-.5-.2-.9-.2-1.3 0-.8.6-1.3 1.4-1.3h1.6A2.6 2.6 0 0 0 17 10.4C17 6.3 13.9 3 10 3Z" />
      <circle cx="7" cy="8.5" r="1" fill="currentColor" />
      <circle cx="10" cy="6.5" r="1" fill="currentColor" />
      <circle cx="13" cy="8.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function ObsTvIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <rect x="2.8" y="4" width="14.4" height="10" rx="2" />
      <path d="M7 16.8h6M10 14v2.8" strokeLinecap="round" />
    </svg>
  );
}

export function StreamlabsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M3.5 6.2 9.3 10l-5.8 3.8V6.2Zm7.2 0L16.5 10l-5.8 3.8V6.2Z" />
    </svg>
  );
}

export function ChromaTagIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M10.4 3.2H4.8A1.6 1.6 0 0 0 3.2 4.8v5.6l6.7 6.7a1.7 1.7 0 0 0 2.4 0l4.8-4.8a1.7 1.7 0 0 0 0-2.4l-6.7-6.7Z" />
      <circle cx="6.8" cy="6.8" r="1" fill="currentColor" />
    </svg>
  );
}

export function LinkChainIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M8.5 11.5 11.5 8.5" strokeLinecap="round" />
      <path d="M11 6.3 12.6 4.7a2.6 2.6 0 1 1 3.7 3.7l-1.6 1.6M9 13.7l-1.6 1.6a2.6 2.6 0 0 1-3.7-3.7l1.6-1.6" strokeLinecap="round" />
    </svg>
  );
}
