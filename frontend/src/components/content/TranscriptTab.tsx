import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check, Copy, Download, Highlighter, Search } from 'lucide-react';
import { downloadAuthenticatedExport, transcriptService } from '../../services/mediamindApi';
import { formatTimestamp } from '../../utils/format';

interface Props {
  contentId: number;
  onJumpToTime: (seconds: number) => void;
}

export const TranscriptTab: React.FC<Props> = ({ contentId, onJumpToTime }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const { data: transcript, isLoading } = useQuery({
    queryKey: ['transcript', contentId, search],
    queryFn: () => transcriptService.get(contentId, search.trim() || undefined),
  });

  const { data: bookmarks = [] } = useQuery({
    queryKey: ['bookmarks', contentId],
    queryFn: () => transcriptService.bookmarks(contentId),
  });

  if (isLoading) return <p className="text-sm text-slate-500">Loading transcript...</p>;
  if (!transcript) return <p className="text-sm text-slate-500">Transcript is not available yet.</p>;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(transcript.fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleHighlight = async (segmentId: number) => {
    await transcriptService.toggleHighlight(segmentId);
    queryClient.invalidateQueries({ queryKey: ['transcript', contentId] });
  };

  const handleAddBookmark = async (segmentId: number, startSeconds: number, text: string) => {
    await transcriptService.createBookmark(contentId, {
      segmentId,
      timestampSeconds: startSeconds,
      title: `Bookmark @ ${formatTimestamp(startSeconds)}`,
      noteText: text.slice(0, 140),
    });
    queryClient.invalidateQueries({ queryKey: ['bookmarks', contentId] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search within transcript..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">
            {transcript.detectedLanguage?.toUpperCase()} • {transcript.wordCount} words • {transcript.provider}
          </span>
          <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.txt`, `transcript-${contentId}.txt`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" /> TXT
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.pdf`, `transcript-${contentId}.pdf`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      {bookmarks.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">Bookmarks:</span>
          {bookmarks.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => b.timestampSeconds !== undefined && b.timestampSeconds !== null && onJumpToTime(b.timestampSeconds)}
              className="text-xs px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700"
            >
              {b.title}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
        {transcript.segments.map((seg) => (
          <div
            key={seg.id}
            className={`group p-3.5 rounded-xl border transition-colors ${
              seg.highlighted
                ? 'bg-amber-50/80 border-amber-300 dark:bg-amber-950/30 dark:border-amber-700'
                : 'bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onJumpToTime(seg.startSeconds)}
                  className="shrink-0 mt-0.5 px-2 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 text-xs font-mono font-medium hover:bg-brand-100"
                >
                  {formatTimestamp(seg.startSeconds)}
                </button>
                <div className="text-sm leading-relaxed">
                  {seg.speakerName && <span className="font-semibold text-brand-700 dark:text-brand-300 mr-1.5">{seg.speakerName}:</span>}
                  <span>{seg.text}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleHighlight(seg.id)}
                  className={`p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 ${seg.highlighted ? 'text-amber-600' : 'text-slate-400'}`}
                  title="Highlight segment"
                >
                  <Highlighter className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBookmark(seg.id, seg.startSeconds, seg.text)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-200 dark:hover:bg-slate-800"
                  title="Bookmark timestamp"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
