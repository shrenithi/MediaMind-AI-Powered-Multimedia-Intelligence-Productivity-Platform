import type { NoteItem, Transcript, TranscriptSegment } from '../types';

export interface SmartChapter {
  index: number;
  title: string;
  description: string;
  startSeconds: number;
  endSeconds: number;
  segmentCount: number;
}

export interface TimestampedQuote {
  text: string;
  startSeconds: number;
  speakerName?: string;
}

/**
 * Derives timestamped chapters directly from real transcript segments and extracted note topics.
 * Never fabricates chapters when transcript segments are unavailable.
 */
export function buildSmartChapters(
  transcript?: Transcript | null,
  notes?: NoteItem[]
): SmartChapter[] {
  const segments = transcript?.segments ?? [];
  if (segments.length === 0) return [];

  const topics = notes?.[0]?.topics ?? [];
  const targetChapters = Math.min(
    6,
    Math.max(1, segments.length <= 3 ? 1 : Math.ceil(segments.length / 4))
  );
  const chunkSize = Math.ceil(segments.length / targetChapters);

  const chapters: SmartChapter[] = [];
  for (let i = 0; i < targetChapters; i++) {
    const slice = segments.slice(i * chunkSize, (i + 1) * chunkSize);
    if (slice.length === 0) continue;

    const first = slice[0];
    const last = slice[slice.length - 1];
    const combined = slice.map((s) => s.text.trim()).join(' ');
    const topicHint = topics[i];
    const fallbackTitle = first.text
      .trim()
      .replace(/[.!?]+$/, '')
      .split(/\s+/)
      .slice(0, 7)
      .join(' ');

    const title = topicHint
      ? topicHint
      : fallbackTitle.length >= 6
      ? fallbackTitle
      : `Section ${i + 1}`;

    const description =
      combined.length > 165 ? `${combined.slice(0, 162).trim()}...` : combined;

    chapters.push({
      index: chapters.length,
      title,
      description,
      startSeconds: first.startSeconds,
      endSeconds: last.endSeconds,
      segmentCount: slice.length,
    });
  }

  return chapters;
}

/**
 * Matches important extracted sentences/takeaways back to actual transcript segments for timestamps.
 */
export function findTimestampedQuotes(
  highlights: string[],
  segments: TranscriptSegment[]
): TimestampedQuote[] {
  if (!segments.length) return [];

  const results: TimestampedQuote[] = [];
  const usedSegments = new Set<number>();

  for (const sentence of highlights) {
    if (!sentence.trim()) continue;
    const probeWords = sentence
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 5);

    const matched = segments.find((seg) => {
      if (usedSegments.has(seg.id)) return false;
      const segLower = seg.text.toLowerCase();
      if (segLower.includes(sentence.slice(0, 28).toLowerCase())) return true;
      const hits = probeWords.filter((w) => segLower.includes(w)).length;
      return hits >= Math.min(2, Math.max(1, probeWords.length));
    });

    if (matched) {
      usedSegments.add(matched.id);
      results.push({
        text: matched.text,
        startSeconds: matched.startSeconds,
        speakerName: matched.speakerName,
      });
    }
    if (results.length >= 4) break;
  }

  // Fallback to highlighted segments or representative transcript segments if none matched directly
  if (results.length === 0) {
    const highlighted = segments.filter((s) => s.highlighted).slice(0, 3);
    const pool = highlighted.length > 0 ? highlighted : segments.slice(0, Math.min(3, segments.length));
    for (const seg of pool) {
      results.push({
        text: seg.text,
        startSeconds: seg.startSeconds,
        speakerName: seg.speakerName,
      });
    }
  }

  return results;
}
