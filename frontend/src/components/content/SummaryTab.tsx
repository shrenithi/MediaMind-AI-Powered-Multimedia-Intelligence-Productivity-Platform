import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, RefreshCw, Save } from 'lucide-react';
import { downloadAuthenticatedExport, knowledgeService } from '../../services/mediamindApi';
import type { SummaryType } from '../../types';

const SUMMARY_TYPES: { type: SummaryType; label: string }[] = [
  { type: 'SHORT', label: 'Short' },
  { type: 'DETAILED', label: 'Detailed' },
  { type: 'BULLET', label: 'Bullet Points' },
  { type: 'EXECUTIVE', label: 'Executive' },
  { type: 'MEETING', label: 'Meeting' },
  { type: 'STUDY', label: 'Study Guide' },
];

export const SummaryTab: React.FC<{ contentId: number }> = ({ contentId }) => {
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

  useEffect(() => {
    if (active) {
      setSelectedType(active.summaryType);
      setDraftText(active.contentMarkdown);
      setEditing(false);
    }
  }, [active?.id]);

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

  if (isLoading) return <p className="text-sm text-slate-500">Loading summaries...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SUMMARY_TYPES.map((st) => {
            const exists = summaries.some((s) => s.summaryType === st.type);
            const isSelected = active?.summaryType === st.type || selectedType === st.type;
            return (
              <button
                key={st.type}
                type="button"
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
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-600'
                    : exists
                    ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                    : 'bg-slate-50 dark:bg-slate-950 border-dashed border-slate-300 dark:border-slate-700 text-slate-500'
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Regenerate'}
          </button>
          {active && (
            <>
              <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
              <button
                type="button"
                onClick={() => downloadAuthenticatedExport(`/exports/summaries/${active.id}/pdf`, `summary-${active.id}.pdf`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" /> Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {!active ? (
        <div className="py-10 text-center text-sm text-slate-500">
          Select a summary style above to generate a summary from this recording.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">{active.title}</h3>
              {editing ? (
                <button type="button" onClick={handleSave} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium">
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
              ) : (
                <button type="button" onClick={() => { setDraftText(active.contentMarkdown); setEditing(true); }} className="text-xs text-brand-600 dark:text-brand-400 font-medium hover:underline">
                  Edit Summary
                </button>
              )}
            </div>

            {editing ? (
              <textarea
                rows={10}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            ) : (
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {active.contentMarkdown}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {active.mainIdeas.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Main Ideas</h4>
                <ul className="list-disc pl-4 space-y-1 text-sm">
                  {active.mainIdeas.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
            {active.keyDecisions.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Key Decisions</h4>
                <ul className="list-disc pl-4 space-y-1 text-sm">
                  {active.keyDecisions.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
            {active.definitions.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Important Definitions</h4>
                <ul className="list-disc pl-4 space-y-1 text-sm">
                  {active.definitions.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
            {active.examples.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Examples Discussed</h4>
                <ul className="list-disc pl-4 space-y-1 text-sm">
                  {active.examples.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
