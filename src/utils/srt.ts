import type { SrtCue } from '../types';

export function formatSrtTime(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const hours = Math.floor(clamped / 3600000);
  const minutes = Math.floor((clamped % 3600000) / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export function buildSrtContent(cues: SrtCue[]): string {
  if (cues.length === 0) {
    return '1\n00:00:00,000 --> 00:00:02,000\n(Belum ada transkrip terekam)\n';
  }
  return cues
    .map((cue, i) => {
      const start = formatSrtTime(cue.startMs);
      const end = formatSrtTime(Math.max(cue.startMs + 450, cue.endMs));
      return `${i + 1}\n${start} --> ${end}\n${cue.text.trim()}`;
    })
    .join('\n\n')
    .concat('\n');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function timestampSlug(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
