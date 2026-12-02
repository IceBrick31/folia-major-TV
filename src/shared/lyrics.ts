import type { LyricLine, LyricWord } from './types';

export interface ActiveLyricState {
  activeLineIndex: number;
  activeWordIndex: number;
  wordProgress: number; // 0..1 within current word
}

/**
 * Formats seconds into mm:ss with zero-padding for tabular timecodes.
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Splits a lyric sentence into character/token units and assigns smooth word-by-word timing
 * when explicit YRC timestamps are not embedded.
 */
export function buildWordTimings(text: string, startTime: number, endTime: number): LyricWord[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Tokenize CJK characters individually while keeping Latin words together with trailing space
  const tokens: string[] = [];
  const regex = /([\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]|[A-Za-z0-9'’-]+\s*|[^\sA-Za-z0-9\u4e00-\u9fff]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(trimmed)) !== null) {
    tokens.push(match[0]);
  }
  if (tokens.length === 0) return [{ text: trimmed, startTime, endTime }];

  const safeDuration = Math.max(0.6, endTime - startTime);
  const step = safeDuration / tokens.length;

  return tokens.map((token, idx) => ({
    text: token,
    startTime: Number((startTime + idx * step).toFixed(3)),
    endTime: Number((startTime + (idx + 1) * step).toFixed(3)),
  }));
}

/**
 * Parses standard LRC text into structured LyricLine objects with automatic word timings.
 */
export function parseLrc(lrcContent: string, totalDurationSec = 240): LyricLine[] {
  const lines = lrcContent.split(/\r?\n/);
  const rawEntries: { time: number; text: string }[] = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const matches = [...rawLine.matchAll(timeTagRegex)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(timeTagRegex, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const minutes = Number(m[1]);
      const seconds = Number(m[2]);
      const fractionRaw = m[3] ?? '0';
      const fraction =
        fractionRaw.length === 3
          ? Number(fractionRaw) / 1000
          : fractionRaw.length === 2
            ? Number(fractionRaw) / 100
            : Number(fractionRaw) / 10;
      const time = Number((minutes * 60 + seconds + fraction).toFixed(3));
      rawEntries.push({ time, text });
    }
  }

  rawEntries.sort((a, b) => a.time - b.time);

  return rawEntries.map((entry, idx) => {
    const nextTime = idx < rawEntries.length - 1 ? rawEntries[idx + 1].time : totalDurationSec;
    const endTime = Math.min(nextTime, entry.time + 7.5);
    return {
      time: entry.time,
      text: entry.text,
      words: buildWordTimings(entry.text, entry.time, endTime),
    };
  });
}

/**
 * Computes active lyric line index, active word index, and smooth progress ratio [0, 1]
 * for Apple Music-style word-by-word glowing lyrics.
 */
export function getActiveLyricState(lines: LyricLine[], currentTime: number): ActiveLyricState {
  if (lines.length === 0) {
    return { activeLineIndex: -1, activeWordIndex: -1, wordProgress: 0 };
  }

  let activeLineIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (currentTime >= lines[i].time) {
      activeLineIndex = i;
    } else {
      break;
    }
  }

  if (activeLineIndex === -1) {
    return { activeLineIndex: -1, activeWordIndex: -1, wordProgress: 0 };
  }

  const line = lines[activeLineIndex];
  if (!line.words || line.words.length === 0) {
    return { activeLineIndex, activeWordIndex: -1, wordProgress: 1 };
  }

  let activeWordIndex = 0;
  for (let w = 0; w < line.words.length; w++) {
    if (currentTime >= line.words[w].startTime) {
      activeWordIndex = w;
    } else {
      break;
    }
  }

  const word = line.words[activeWordIndex];
  const span = Math.max(0.05, word.endTime - word.startTime);
  const wordProgress = Math.max(0, Math.min(1, (currentTime - word.startTime) / span));

  return { activeLineIndex, activeWordIndex, wordProgress };
}

/**
 * Computes Apple Music / Folia-Major progressive depth-of-field blur (px) for inactive lyric lines.
 * Always returns 0 in low-spec TV mode to keep 60fps on Android 5.0+ hardware.
 */
export function calculateLineDepthBlur(
  distanceFromActive: number,
  performanceMode: 'high' | 'low'
): number {
  if (performanceMode === 'low') return 0;
  const dist = Math.abs(distanceFromActive);
  if (dist === 0) return 0;
  return Math.min(3.2, Number((0.75 + (dist - 1) * 0.7).toFixed(2)));
}

function parseTtmlTimestamp(raw: string): number {
  const cleaned = raw.trim();
  if (/^\d+(\.\d+)?s$/.test(cleaned)) {
    return parseFloat(cleaned.slice(0, -1));
  }
  const parts = cleaned.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

/**
 * Parses either Apple Music TTML timed lyrics XML (<p begin="..." end="..."> with optional <span> word timings)
 * or standard .lrc files into word-by-word LyricLine objects.
 */
export function parseTtmlOrLrc(content: string, totalDurationSec = 240): LyricLine[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  if (trimmed.includes('<tt') || trimmed.includes('<p ')) {
    const pRegex = /<p\b[^>]*begin=["']([^"']+)["'][^>]*end=["']([^"']+)["'][^>]*>([\s\S]*?)<\/p>/gi;
    const spanRegex = /<span\b[^>]*begin=["']([^"']+)["'][^>]*end=["']([^"']+)["'][^>]*>([\s\S]*?)<\/span>/gi;
    const results: LyricLine[] = [];
    let match: RegExpExecArray | null;

    while ((match = pRegex.exec(trimmed)) !== null) {
      const startTime = parseTtmlTimestamp(match[1]);
      const endTime = parseTtmlTimestamp(match[2]);
      const inner = match[3];
      const words: LyricWord[] = [];
      let spanMatch: RegExpExecArray | null;
      spanRegex.lastIndex = 0;

      while ((spanMatch = spanRegex.exec(inner)) !== null) {
        const tokenText = spanMatch[3].replace(/<[^>]+>/g, '');
        if (!tokenText) continue;
        words.push({
          text: tokenText,
          startTime: parseTtmlTimestamp(spanMatch[1]),
          endTime: parseTtmlTimestamp(spanMatch[2]),
        });
      }

      const plainText = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (!plainText) continue;

      results.push({
        time: startTime,
        text: plainText,
        words: words.length > 0 ? words : buildWordTimings(plainText, startTime, endTime),
      });
    }

    if (results.length > 0) {
      results.sort((a, b) => a.time - b.time);
      return results;
    }
  }

  return parseLrc(trimmed, totalDurationSec);
}
