import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Download, FileCheck2, Users } from 'lucide-react';
import { downloadAuthenticatedExport, meetingService } from '../services/mediamindApi';
import { EmptyState, PriorityBadge } from '../components/UiPrimitives';
import { formatRelativeDate, formatTimestamp } from '../utils/format';

export const MeetingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ['meetings'],
    queryFn: meetingService.list,
  });

  const { data: actionItems = [] } = useQuery({
    queryKey: ['all-action-items'],
    queryFn: () => meetingService.actionItems(),
  });

  const convertToTask = async (actionItemId: number) => {
    await meetingService.convertToTask(actionItemId);
    queryClient.invalidateQueries({ queryKey: ['all-action-items'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meeting Intelligence</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Minutes of Meeting, decision logs, follow-ups, and extracted action items grounded in your recordings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadAuthenticatedExport('/exports/action-items.pdf', 'action-items-report.pdf')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium w-fit"
        >
          <Download className="h-4 w-4" /> Action Items Report PDF
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading meetings...</p>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No meeting minutes yet"
          description="Upload a meeting recording or discussion to automatically extract Minutes, Decisions, and Action Items."
          action={<Link to="/upload" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Upload Meeting</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Meeting Minutes & Decisions</h2>
            {meetings.map((m) => (
              <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link to={`/library/${m.contentId}?tab=action-items`} className="font-semibold text-base hover:text-brand-600">
                      {m.meetingTitle}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">{formatRelativeDate(m.meetingDate || m.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedExport(`/exports/contents/${m.contentId}/meeting.pdf`, `meeting-${m.contentId}.pdf`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> MoM PDF
                  </button>
                </div>

                {m.participants.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Participants:</strong> {m.participants.join(', ')}
                  </p>
                )}

                {m.decisions.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Decisions ({m.decisions.length})</p>
                    <ul className="space-y-1">
                      {m.decisions.map((d) => (
                        <li key={d.id} className="text-xs flex items-start gap-2">
                          <FileCheck2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {d.description}
                            {d.timestampSeconds !== undefined && d.timestampSeconds !== null && (
                              <span className="ml-1.5 text-brand-600">[{formatTimestamp(d.timestampSeconds)}]</span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {m.followUps.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Follow-Ups</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {m.followUps.map((f, i) => <li key={i}>{f}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <h2 className="text-base font-semibold">Extracted Action Items ({actionItems.length})</h2>
            <div className="space-y-3">
              {actionItems.map((ai) => (
                <div key={ai.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{ai.description}</p>
                    <PriorityBadge priority={ai.priority} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>Assignee: <strong>{ai.assignee}</strong> • Source: {ai.contentTitle}</span>
                    {ai.convertedTaskId ? (
                      <Link to="/tasks" className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                        <CheckSquare className="h-3.5 w-3.5" /> Linked to Task #{ai.convertedTaskId}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => convertToTask(ai.id)}
                        className="px-2.5 py-1 rounded-lg bg-brand-600 text-white font-medium"
                      >
                        Create Task
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
