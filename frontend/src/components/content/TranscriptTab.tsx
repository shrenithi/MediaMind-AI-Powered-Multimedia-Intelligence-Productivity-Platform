import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check, Copy, Download, Highlighter, Search } from 'lucide-react';
import { downloadAuthenticatedExport, transcriptService } from '../../services/mediamindApi';
import { formatTimestamp } from '../../utils/format';

interface Props {
  contentId: number;
  activeTimeSeconds?: number;
  onJumpToTime: (seconds: number) => void;
}

export const TranscriptTab: React.FC<Props> = ({ contentId, activeTimeSeconds = -1, onJumpToTime }) => {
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

  if (isLoading) return <p className="text-sm text-slate-500 dark:text-[#A9ABAF]">Loading transcript...</p>;
  if (!transcript) return <p className="text-sm text-slate-500 dark:text-[#A9ABAF]">Transcript is not available yet.</p>;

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
    <div className="space-y-3.5">
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 dark:text-[#A9ABAF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search transcript keywords..."
          aria-label="Search transcript"
          className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-slate-50 dark:bg-[#191C1F] text-sm text-slate-900 dark:text-[#E1E2E7] placeholder:text-slate-400 dark:placeholder:text-[#717974] focus:outline-none focus:border-[#3A5E4E] dark:focus:border-[#A8CFBB]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#A9ABAF]">
        <span>
          {transcript.detectedLanguage?.toUpperCase()} • {transcript.wordCount} words
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium text-slate-700 dark:text-[#E1E2E7]"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.txt`, `transcript-${contentId}.txt`)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium text-slate-700 dark:text-[#E1E2E7]"
          >
            <Download className="h-3 w-3" /> TXT
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.pdf`, `transcript-${contentId}.pdf`)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-xs font-semibold"
          >
            <Download className="h-3 w-3" /> PDF
          </button>
        </div>
      </div>

      {bookmarks.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-[#191C1F] border border-amber-200 dark:border-[#793101] flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-amber-800 dark:text-[#FFB692]">Bookmarks:</span>
          {bookmarks.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => b.timestampSeconds !== undefined && b.timestampSeconds !== null && onJumpToTime(b.timestampSeconds)}
              className="text-[11px] px-2 py-0.5 rounded-full bg-white dark:bg-[#22262A] border border-amber-300 dark:border-[#2B322E] text-slate-700 dark:text-[#A8CFBB] font-mono"
            >
              {b.title}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
        {transcript.segments.map((seg) => {
          const isCurrent =
            activeTimeSeconds >= 0 &&
            activeTimeSeconds >= seg.startSeconds &&
            activeTimeSeconds <= seg.endSeconds + 0.3;

          return (
            <div
              key={seg.id}
              className={`group p-3.5 rounded-xl border transition-colors ${
                seg.highlighted
                  ? 'bg-amber-50/80 border-amber-300 dark:bg-[#221a15] dark:border-[#D67845]'
                  : isCurrent
                  ? 'bg-emerald-50/70 border-[#3A5E4E] dark:bg-[#22262A] dark:border-[#A8CFBB]'
                  : 'bg-slate-50/60 border-slate-200 dark:bg-[#191C1F] dark:border-[#2B322E]'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#3A5E4E] dark:text-[#A8CFBB] truncate">
                      {seg.speakerName || 'Transcript'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToTime(seg.startSeconds)}
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums border transition-colors ${
                        isCurrent
                          ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                          : 'bg-white dark:bg-[#22262A] text-slate-600 dark:text-[#A9ABAF] border-slate-200 dark:border-[#2B322E] hover:text-[#3A5E4E] dark:hover:text-[#A8CFBB]'
                      }`}
                    >
                      {formatTimestamp(seg.startSeconds)}
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-[#E1E2E7]">
                    {seg.text}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100 shrink-0 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggleHighlight(seg.id)}
                    className={`p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-[#2E3134] ${
                      seg.highlighted ? 'text-[#D67845]' : 'text-slate-400 dark:text-[#717974]'
                    }`}
                    title="Highlight segment"
                  >
                    <Highlighter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBookmark(seg.id, seg.startSeconds, seg.text)}
                    className="p-1 rounded-lg text-slate-400 dark:text-[#717974] hover:text-[#3A5E4E] dark:hover:text-[#A8CFBB] hover:bg-slate-200 dark:hover:bg-[#2E3134]"
                    title="Bookmark timestamp"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
