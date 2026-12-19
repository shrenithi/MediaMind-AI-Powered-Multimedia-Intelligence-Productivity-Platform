import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Download, FileCheck2, RefreshCw } from 'lucide-react';
import { downloadAuthenticatedExport, meetingService } from '../../services/mediamindApi';
import { PriorityBadge } from '../UiPrimitives';
import { formatTimestamp } from '../../utils/format';

export const ActionItemsTab: React.FC<{ contentId: number; onJumpToTime: (s: number) => void }> = ({
  contentId,
  onJumpToTime,
}) => {
  const queryClient = useQueryClient();

  const { data: meeting } = useQuery({
    queryKey: ['meeting', contentId],
    queryFn: () => meetingService.get(contentId),
    retry: false,
  });

  const { data: actionItems = [] } = useQuery({
    queryKey: ['action-items', contentId],
    queryFn: () => meetingService.actionItems(contentId),
  });

  const handleAnalyze = async () => {
    await meetingService.analyze(contentId);
    queryClient.invalidateQueries({ queryKey: ['meeting', contentId] });
    queryClient.invalidateQueries({ queryKey: ['action-items', contentId] });
  };

  const handleConvert = async (id: number) => {
    await meetingService.convertToTask(id);
    queryClient.invalidateQueries({ queryKey: ['action-items', contentId] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-base">Meeting Minutes, Decisions & Action Items</h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleAnalyze}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Re-run Analysis
          </button>
          {meeting && (
            <button
              type="button"
              onClick={() => downloadAuthenticatedExport(`/exports/contents/${contentId}/meeting.pdf`, `meeting-${contentId}.pdf`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" /> Export MoM PDF
            </button>
          )}
        </div>
      </div>

      {/* Action Items */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold uppercase text-slate-500">Extracted Action Items ({actionItems.length})</h4>
        {actionItems.length === 0 ? (
          <p className="text-sm text-slate-500">No explicit action items detected in this transcript.</p>
        ) : (
          actionItems.map((ai) => (
            <div key={ai.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">{ai.description}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>Assignee: <strong>{ai.assignee}</strong></span>
                  {ai.dueDate && <span>• Due: {ai.dueDate}</span>}
                  {ai.timestampSeconds !== undefined && ai.timestampSeconds !== null && (
                    <button
                      type="button"
                      onClick={() => onJumpToTime(ai.timestampSeconds!)}
                      className="text-brand-600 dark:text-brand-400 font-mono"
                    >
                      [{formatTimestamp(ai.timestampSeconds)}]
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PriorityBadge priority={ai.priority} />
                {ai.convertedTaskId ? (
                  <Link to="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckSquare className="h-3.5 w-3.5" /> Task #{ai.convertedTaskId}
                  </Link>
                ) : (
                  <button type="button" onClick={() => handleConvert(ai.id)} className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                    Create Task
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Decisions & Follow-ups */}
      {meeting && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold uppercase text-slate-500">Decisions Log ({meeting.decisions.length})</h4>
            {meeting.decisions.length === 0 ? (
              <p className="text-xs text-slate-500">No explicit decisions detected.</p>
            ) : (
              meeting.decisions.map((d) => (
                <div key={d.id} className="text-sm flex items-start gap-2">
                  <FileCheck2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{d.description}</span>
                </div>
              ))
            )}
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold uppercase text-slate-500">Follow-Ups & Unresolved Questions</h4>
            {[...meeting.followUps, ...meeting.unresolvedQuestions].length === 0 ? (
              <p className="text-xs text-slate-500">No follow-ups or open questions recorded.</p>
            ) : (
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {meeting.followUps.map((f, i) => <li key={`f-${i}`}>{f}</li>)}
                {meeting.unresolvedQuestions.map((q, i) => <li key={`q-${i}`}>{q}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
