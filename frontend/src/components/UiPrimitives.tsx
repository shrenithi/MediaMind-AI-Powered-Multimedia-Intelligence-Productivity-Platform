import React from 'react';
import type { PriorityLevel, ProcessingStatus, SourceType, TaskStatus } from '../types';

export const StatusBadge: React.FC<{ status: ProcessingStatus | TaskStatus | string }> = ({ status }) => {
  const styles: Record<string, string> = {
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    PROCESSING: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800',
    QUEUED: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    UPLOADED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    FAILED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    TODO: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    IN_PROGRESS: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800',
    OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${styles[status] || styles.UPLOADED}`}>
      {status.replace('_', ' ')}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: PriorityLevel | string }> = ({ priority }) => {
  const styles: Record<string, string> = {
    URGENT: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    HIGH: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${styles[priority] || styles.MEDIUM}`}>
      {priority}
    </span>
  );
};

export const SourceTypeBadge: React.FC<{ sourceType: SourceType }> = ({ sourceType }) => {
  const labels: Record<SourceType, string> = {
    AUDIO: 'Audio',
    VIDEO: 'Video',
    YOUTUBE: 'YouTube',
    MEETING: 'Meeting',
  };
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
      {labels[sourceType]}
    </span>
  );
};

export const SkeletonCard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 ${className}`}>
    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-3" />
    <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded w-1/2 mb-2" />
    <div className="h-3 bg-slate-100 dark:bg-slate-800/70 rounded w-2/3" />
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40">
    <div className="h-12 w-12 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mt-1">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
