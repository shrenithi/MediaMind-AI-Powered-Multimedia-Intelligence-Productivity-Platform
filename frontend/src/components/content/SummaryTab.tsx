import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, Quote, RefreshCw, Save, Sparkles } from 'lucide-react';
import { downloadAuthenticatedExport, knowledgeService } from '../../services/mediamindApi';
import type { SummaryType, TranscriptSegment } from '../../types';
import { findTimestampedQuotes } from '../../utils/chapters';
import { formatTimestamp } from '../../utils/format';

const SUMMARY_TYPES: { type: SummaryType; label: string }[] = [
  { type: 'SHORT', label: 'Concise' },
  { type: 'DETAILED', label: 'Detailed' },
  { type: 'BULLET', label: 'Key Bullets' },
  { type: 'EXECUTIVE', label: 'Executive' },
  { type: 'MEETING', label: 'Meeting' },
  { type: 'STUDY', label: 'Study Guide' },
];

interface Props {
  contentId: number;
  segments?: TranscriptSegment[];
  onJumpToTime?: (seconds: number) => void;
}

export const SummaryTab: React.FC<Props> = ({ contentId, segments = [], onJumpToTime }) => {
  const queryClient = useQueryClient();
  const [selectedType, setSelectedType] = useState<SummaryType>('DETAILED');
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data: summaries = [], isLoading } = useQuery({
    queryKey: ['summaries', contentId],
    queryFn: () => knowledgeService.summaries(contentId),
  });

  const active = summaries.find((s) => s.summaryType === selectedType) || summaries[0];
  const shortSummary = summaries.find((s) => s.summaryType === 'SHORT');

  useEffect(() => {
    if (active) {
      setSelectedType(active.summaryType);
      setDraftText(active.contentMarkdown);
      setEditing(false);
    }
  }, [active?.id]);

  const quotes = useMemo(() => {
    if (!active) return [];
    return findTimestampedQuotes(active.mainIdeas || [], segments);
  }, [active?.id, active?.mainIdeas, segments]);

  const handleGenerate = async (type: SummaryType) => {
    setSelectedType(type);
    setGenerating(true);
    try {
      const created = await knowledgeService.generateSummary(contentId, type);
      setDraftText(created.contentMarkdown);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['summaries', contentId] });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!active) return;
    await knowledgeService.updateSummary(active.id, { contentMarkdown: draftText });
    setEditing(false);
    queryClient.invalidateQueries({ queryKey: ['summaries', contentId] });
  };

  const handleCopy = async () => {
    if (!active) return;
    await navigator.clipboard.writeText(active.contentMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isLoading) return <p className="text-sm text-slate-500 dark:text-[#A9ABAF]">Loading summaries...</p>;

  return (
    <div className="space-y-5">
      {/* Format chips + actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Summary styles">
          {SUMMARY_TYPES.map((st) => {
            const exists = summaries.some((s) => s.summaryType === st.type);
            const isSelected = active?.summaryType === st.type || selectedType === st.type;
            return (
              <button
                key={st.type}
                type="button"
                role="tab"
                aria-selected={isSelected}
                disabled={generating}
                onClick={() => {
                  setSelectedType(st.type);
                  const found = summaries.find((s) => s.summaryType === st.type);
                  if (found) {
                    setDraftText(found.contentMarkdown);
                    setEditing(false);
                  } else {
                    handleGenerate(st.type);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                    : exists
                    ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#191C1F] dark:text-[#E1E2E7] dark:border-[#2B322E]'
                    : 'bg-transparent border-dashed border-slate-300 text-slate-500 dark:border-[#2B322E] dark:text-[#A9ABAF] hover:border-[#A8CFBB]'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate(selectedType)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium hover:border-[#3A5E4E] dark:hover:border-[#A8CFBB]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Regenerate'}
          </button>
          {active && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadAuthenticatedExport(`/exports/summaries/${active.id}/pdf`, `summary-${active.id}.pdf`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-xs font-semibold transition-colors"
              >
                <Download className="h-3.5 w-3.5" /> Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {!active ? (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-[#A9ABAF]">
          Select a summary style above to generate a summary from this recording.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Concise Overview callout when Short summary or Main Ideas exist */}
          {(shortSummary || active.mainIdeas.length > 0) && active.summaryType !== 'SHORT' && (
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-[#191C1F] border border-emerald-200 dark:border-[#2B322E]">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#3A5E4E] dark:text-[#A8CFBB] mb-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#D67845]" /> Concise Overview
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-[#E1E2E7]">
                {shortSummary
                  ? shortSummary.contentMarkdown.replace(/^#+\s*Overview\s*/i, '').trim()
                  : active.mainIdeas.slice(0, 2).join(' ')}
              </p>
            </div>
          )}

          {/* Detailed / Active Summary Editor & Reader */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-slate-50/70 dark:bg-[#191C1F] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-base text-slate-900 dark:text-[#E1E2E7]">{active.title}</h3>
              {editing ? (
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#3A5E4E] text-[#D1FAE5] text-xs font-medium"
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDraftText(active.contentMarkdown);
                    setEditing(true);
                  }}
                  className="text-xs text-[#D67845] hover:underline font-medium"
                >
                  Edit Summary
                </button>
              )}
            </div>

            {editing ? (
              <textarea
                rows={10}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-sm font-mono text-slate-900 dark:text-[#E1E2E7]"
              />
            ) : (
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-[#E1E2E7]">
                {active.contentMarkdown}
              </div>
            )}
          </div>

          {/* Key Takeaways & Important Concepts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {active.mainIdeas.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#3A5E4E] dark:text-[#A8CFBB] mb-2">
                  Key Takeaways
                </h4>
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-[#E1E2E7]">
                  {active.mainIdeas.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}

            {active.definitions.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D67845] mb-2">
                  Important Concepts & Definitions
                </h4>
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-[#E1E2E7]">
                  {active.definitions.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}

            {active.keyDecisions.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#3A5E4E] dark:text-[#A8CFBB] mb-2">
                  Key Decisions
                </h4>
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-[#E1E2E7]">
                  {active.keyDecisions.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}

            {(active.examples.length > 0 || active.conclusions.length > 0) && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D67845] mb-2">
                  Examples & Conclusions
                </h4>
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-[#E1E2E7]">
                  {active.examples.map((item, i) => <li key={`ex-${i}`}>{item}</li>)}
                  {active.conclusions.map((item, i) => <li key={`con-${i}`}>{item}</li>)}
                </ul>
              </div>
            )}
          </div>

          {/* Important Quotes with Timestamps */}
          {quotes.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A9ABAF] flex items-center gap-1.5">
                <Quote className="h-3.5 w-3.5 text-[#D67845]" /> Important Quotes & Moments
              </h4>
              <div className="space-y-2">
                {quotes.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-[#22262A] border border-slate-200 dark:border-[#2B322E] flex items-start justify-between gap-3"
                  >
                    <p className="text-sm text-slate-700 dark:text-[#E1E2E7] italic leading-relaxed">
                      &ldquo;{q.text}&rdquo;
                      {q.speakerName && (
                        <span className="not-italic text-xs text-[#3A5E4E] dark:text-[#A8CFBB] ml-2">
                          — {q.speakerName}
                        </span>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => onJumpToTime?.(q.startSeconds)}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-[#111417] border border-slate-300 dark:border-[#2B322E] hover:border-[#A8CFBB] text-xs font-mono text-[#3A5E4E] dark:text-[#A8CFBB] tabular-nums"
                    >
                      {formatTimestamp(q.startSeconds)}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
