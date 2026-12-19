import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileAudio,
  FileText,
  Sparkles,
  Upload,
} from 'lucide-react';
import { dashboardService } from '../services/mediamindApi';
import { EmptyState, PriorityBadge, SkeletonCard, SourceTypeBadge, StatusBadge } from '../components/UiPrimitives';
import { formatRelativeDate } from '../utils/format';

const CHART_COLORS = ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b'];

export const DashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: dashboardService.overview,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  const { stats } = data;
  const statCards = [
    { label: 'Total Uploaded Files', value: stats.totalFiles, icon: FileAudio, color: 'text-brand-600 bg-brand-50 dark:bg-brand-950/50 dark:text-brand-400' },
    { label: 'Processed Recordings', value: stats.processedRecordings, icon: Sparkles, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-400' },
    { label: 'Generated Summaries', value: stats.generatedSummaries, icon: FileText, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-400' },
    { label: 'Completed Tasks', value: stats.completedTasks, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400' },
    { label: 'Pending Tasks', value: stats.pendingTasks, icon: Clock, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400' },
    { label: 'Upcoming Deadlines (7d)', value: stats.upcomingDeadlines, icon: CalendarClock, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workspace Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Real-time overview of your recordings, summaries, study activity, and tasks.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/study"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            <BookOpen className="h-4 w-4 text-brand-600 dark:text-brand-400" /> AI Study Hub
          </Link>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Upload className="h-4 w-4" /> Quick Upload
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</p>
              <p className="text-3xl font-bold mt-1.5">{value}</p>
            </div>
            <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Weekly Activity & Study Momentum</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Uploads, completed tasks, and quiz sessions over the last 7 days</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="uploads" name="Uploads" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="tasksCompleted" name="Tasks Done" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="studySessions" name="Quizzes" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold">Content Distribution</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">By media source type</p>
          {stats.totalFiles === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-400">
              Upload content to view distribution
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.contentTypeDistribution.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={4}
                  >
                    {data.contentTypeDistribution.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Recently Processed Content</h2>
            <Link to="/library" className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">View library</Link>
          </div>
          {data.recentContent.length === 0 ? (
            <EmptyState
              icon={<Upload className="h-6 w-6" />}
              title="No recordings yet"
              description="Upload an audio/video file or paste a YouTube URL to generate transcripts, summaries, and action items."
              action={<Link to="/upload" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Upload First Recording</Link>}
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentContent.map((item) => (
                <Link
                  key={item.id}
                  to={`/library/${item.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-700 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <SourceTypeBadge sourceType={item.sourceType} />
                      <span className="text-xs text-slate-500">{formatRelativeDate(item.createdAt)}</span>
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Upcoming Tasks & Deadlines</h2>
            <Link to="/tasks" className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">Manage tasks</Link>
          </div>
          {data.upcomingTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="No open tasks"
              description="Tasks extracted from meeting action items or created manually will appear here."
              action={<Link to="/tasks" className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">Create Task</Link>}
            />
          ) : (
            <div className="space-y-2.5">
              {data.upcomingTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{t.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.dueDate ? `Due ${formatRelativeDate(t.dueDate)}` : 'No due date'}
                      {t.contentTitle ? ` • ${t.contentTitle}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Summaries & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold mb-3">Recent Summaries</h2>
          {data.recentSummaries.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Summaries will appear once a recording finishes processing.</p>
          ) : (
            <div className="space-y-2">
              {data.recentSummaries.map((s) => (
                <Link
                  key={s.id}
                  to={`/library/${s.contentId}?tab=summary`}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.title}</p>
                    <p className="text-xs text-slate-500 truncate">{s.contentTitle}</p>
                  </div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 shrink-0">
                    {s.summaryType}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold mb-3">Recent Processing Activity</h2>
          {data.recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No processing jobs recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentActivities.map((act) => (
                <Link
                  key={act.id}
                  to={`/library/${act.contentId}`}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{act.contentTitle}</p>
                    <p className="text-xs text-slate-500 truncate">{act.stage || 'Processing'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-slate-500">{act.progressPercent}%</span>
                    <StatusBadge status={act.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
