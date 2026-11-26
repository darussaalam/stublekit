const translationCache = new Map<string, string>();

function normalizeSourceLang(code: string): string {
  return code.split('-')[0].toLowerCase();
}

export async function translateTextLive(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  const sl = normalizeSourceLang(sourceLang);
  const tl = targetLang.toLowerCase();
  if (sl === tl) return clean;

  const cacheKey = `${sl}:${tl}:${clean}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  try {
    const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sl
    )}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(gtxUrl);
    if (res.ok) {
      const data = (await res.json()) as unknown[][];
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = (data[0] as unknown[])
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join('')
          .trim();
        if (translated) {
          translationCache.set(cacheKey, translated);
          return translated;
        }
      }
    }
  } catch {
    // Fall back to MyMemory below
  }

  try {
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${encodeURIComponent(`${sl}|${tl}`)}`;
    const res = await fetch(mmUrl);
    if (res.ok) {
      const json = (await res.json()) as {
        responseData?: { translatedText?: string };
      };
      const translated = json.responseData?.translatedText?.trim();
      if (translated) {
        translationCache.set(cacheKey, translated);
        return translated;
      }
    }
  } catch {
    // Offline fallback returns original text
  }

  return clean;
}
