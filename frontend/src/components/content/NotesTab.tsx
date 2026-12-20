import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Download, RefreshCw, Save } from 'lucide-react';
import { downloadAuthenticatedExport, knowledgeService } from '../../services/mediamindApi';

export const NotesTab: React.FC<{ contentId: number }> = ({ contentId }) => {
  const queryClient = useQueryClient();
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes', contentId],
    queryFn: () => knowledgeService.notes(contentId),
  });

  const note = notes[0];

  useEffect(() => {
    if (note) {
      setContentMarkdown(note.contentMarkdown);
      setPersonalNotes(note.personalNotes || '');
    }
  }, [note?.id, note?.updatedAt]);

  const handleSave = async () => {
    if (!note) return;
    setSaving(true);
    try {
      await knowledgeService.updateNote(note.id, { contentMarkdown, personalNotes });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 1800);
      queryClient.invalidateQueries({ queryKey: ['notes', contentId] });
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    setGenerating(true);
    try {
      await knowledgeService.generateNotes(contentId);
      queryClient.invalidateQueries({ queryKey: ['notes', contentId] });
    } finally {
      setGenerating(false);
    }
  };

  const toggleBookmark = async () => {
    if (!note) return;
    await knowledgeService.updateNote(note.id, { bookmarked: !note.bookmarked });
    queryClient.invalidateQueries({ queryKey: ['notes', contentId] });
  };

  if (isLoading) return <p className="text-sm text-slate-500 dark:text-[#A9ABAF]">Loading notes...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {note?.keywords.map((kw) => (
            <span
              key={kw}
              className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#3A5E4E] border border-emerald-200 dark:bg-[#191C1F] dark:text-[#A8CFBB] dark:border-[#2B322E] font-medium"
            >
              #{kw}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} /> Regenerate Notes
          </button>
          {note && (
            <>
              <button
                type="button"
                onClick={toggleBookmark}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${
                  note.bookmarked
                    ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-[#221a15] dark:border-[#D67845] dark:text-[#FFB692]'
                    : 'border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" /> {note.bookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>
              <button
                type="button"
                onClick={() => downloadAuthenticatedExport(`/exports/notes/${note.id}/pdf`, `notes-${note.id}.pdf`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {!note ? (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-[#A9ABAF]">
          Click &ldquo;Regenerate Notes&rdquo; to generate structured study notes.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A9ABAF]">
              Structured Notes (Editable Markdown)
            </label>
            <textarea
              rows={15}
              value={contentMarkdown}
              onChange={(e) => setContentMarkdown(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-sm font-mono leading-relaxed text-slate-900 dark:text-[#E1E2E7]"
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A9ABAF]">
                Personal Notes
              </label>
              <textarea
                rows={8}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="Add your personal annotations, reminders, or questions..."
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-sm text-slate-900 dark:text-[#E1E2E7]"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#3A5E4E] hover:bg-[#497561] text-[#D1FAE5] text-sm font-semibold transition-colors"
            >
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : savedBanner ? 'Saved!' : 'Save Notes'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
