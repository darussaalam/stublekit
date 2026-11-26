const MULTI_WORD_CORRECTIONS: Array<[RegExp, string]> = [
  [/\btik\s+tok\b/gi, 'TikTok'],
  [/\bstream\s+labs?\b/gi, 'Streamlabs'],
  [/\byou\s+tube\b/gi, 'YouTube'],
  [/\bsub\s+tit(?:le|el)s?\b/gi, 'subtitle'],
  [/\bo\s+b\s+s\b/gi, 'OBS'],
  [/\breal\s+time\b/gi, 'realtime'],
  [/\blive\s+studio\b/gi, 'Live Studio'],
  [/\bauto\s+translate\b/gi, 'Auto-Translate'],
  [/\bauto\s+clear\b/gi, 'Auto-Clear'],
  [/\banti\s+sleep\b/gi, 'Anti-Sleep'],
];

const SINGLE_WORD_CORRECTIONS: Record<string, string> = {
  tiktok: 'TikTok',
  tiktog: 'TikTok',
  obs: 'OBS',
  streamlab: 'Streamlabs',
  streamlabs: 'Streamlabs',
  youtube: 'YouTube',
  subtitel: 'subtitle',
  subtittle: 'subtitle',
  transkip: 'transkrip',
  widnows: 'Windows',
  windwos: 'Windows',
  crome: 'Chrome',
  mic: 'mic',
  mik: 'mic',
};

const VALID_REDUPLICATIONS = new Set([
  'teman',
  'masing',
  'tiba',
  'kata',
  'pelan',
  'benar',
  'bener',
  'sama',
  'lain',
  'apa',
  'siapa',
  'mana',
  'kira',
  'kadang',
  'hati',
  'barang',
  'orang',
  'anak',
  'jalan',
  'lama',
  'cepat',
  'pelan',
  'baik',
  'diam',
  'main',
  'buru',
  'ragu',
  'malu',
  'takut',
  'siap',
]);

export function stabilizeSpeechText(raw: string, autoCorrect: boolean): string[] {
  let text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return [];

  if (autoCorrect) {
    for (const [pattern, replacement] of MULTI_WORD_CORRECTIONS) {
      text = text.replace(pattern, replacement);
    }
  }

  const rawTokens = text.split(' ').filter(Boolean);
  const out: string[] = [];

  for (const token of rawTokens) {
    // Drop isolated punctuation artifacts emitted by STT
    const stripped = token.replace(/^[.,!?;:]+|[.,!?;:]+$/g, '');
    if (!stripped) continue;

    let normalized = stripped;
    if (autoCorrect) {
      const lower = stripped.toLowerCase();
      if (SINGLE_WORD_CORRECTIONS[lower]) {
        normalized = SINGLE_WORD_CORRECTIONS[lower];
      }
    }

    const prev = out[out.length - 1];
    if (prev && prev.toLowerCase() === normalized.toLowerCase()) {
      // Merge valid Indonesian spoken reduplications ("teman teman" -> "teman-teman"),
      // otherwise collapse accidental STT stutter repetition.
      if (autoCorrect && VALID_REDUPLICATIONS.has(normalized.toLowerCase()) && !prev.includes('-')) {
        out[out.length - 1] = `${prev}-${normalized.toLowerCase()}`;
      }
      continue;
    }

    out.push(normalized);
  }

  return out;
}

export function mergeTokensWithoutOverlap(committed: string[], interim: string[]): string[] {
  if (committed.length === 0) return interim;
  if (interim.length === 0) return committed;

  // Check up to 3-word suffix/prefix overlap between committed tail and interim head
  const maxOverlap = Math.min(3, committed.length, interim.length);
  for (let len = maxOverlap; len >= 1; len -= 1) {
    let allMatch = true;
    for (let i = 0; i < len; i += 1) {
      const a = committed[committed.length - len + i].toLowerCase();
      const b = interim[i].toLowerCase();
      if (a !== b) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return [...committed, ...interim.slice(len)];
    }
  }

  return [...committed, ...interim];
}
