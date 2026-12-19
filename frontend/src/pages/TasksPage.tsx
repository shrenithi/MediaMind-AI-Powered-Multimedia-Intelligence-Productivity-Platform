import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Kanban, List, Plus, Search, Trash2 } from 'lucide-react';
import { taskService } from '../services/mediamindApi';
import { EmptyState, PriorityBadge, StatusBadge } from '../components/UiPrimitives';
import { formatRelativeDate } from '../utils/format';
import type { PriorityLevel, TaskItem, TaskStatus } from '../types';

export const TasksPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'list' | 'kanban' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | ''>('');
  const [query, setQuery] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('MEDIUM');
  const [newDueDate, setNewDueDate] = useState('');

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', statusFilter, priorityFilter, query],
    queryFn: () =>
      taskService.list({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        query: query.trim() || undefined,
      }),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await taskService.create({
      title: newTitle.trim(),
      description: newDesc.trim() || undefined,
      priority: newPriority,
      dueDate: newDueDate ? new Date(newDueDate).toISOString() : undefined,
    });
    setNewTitle('');
    setNewDesc('');
    setNewDueDate('');
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
  };

  const changeStatus = async (task: TaskItem, nextStatus: TaskStatus) => {
    await taskService.updateStatus(task.id, nextStatus);
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
  };

  const handleDelete = async (id: number) => {
    await taskService.delete(id);
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
  };

  const columns: { status: TaskStatus; label: string }[] = [
    { status: 'TODO', label: 'To Do' },
    { status: 'IN_PROGRESS', label: 'In Progress' },
    { status: 'COMPLETED', label: 'Completed' },
    { status: 'OVERDUE', label: 'Overdue' },
  ];

  // Calendar grouping by YYYY-MM-DD
  const datedTasks = tasks.filter((t) => Boolean(t.dueDate));
  const groupedByDay = datedTasks.reduce<Record<string, TaskItem[]>>((acc, t) => {
    const day = t.dueDate!.slice(0, 10);
    acc[day] = acc[day] || [];
    acc[day].push(t);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Smart Task & Deadline Manager</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage extracted action items and manual tasks across List, Kanban, and Calendar views.</p>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit">
          <button type="button" onClick={() => setView('list')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${view === 'list' ? 'bg-white dark:bg-slate-900 shadow-sm' : ''}`}>
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button type="button" onClick={() => setView('kanban')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${view === 'kanban' ? 'bg-white dark:bg-slate-900 shadow-sm' : ''}`}>
            <Kanban className="h-3.5 w-3.5" /> Kanban
          </button>
          <button type="button" onClick={() => setView('calendar')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${view === 'calendar' ? 'bg-white dark:bg-slate-900 shadow-sm' : ''}`}>
            <Calendar className="h-3.5 w-3.5" /> Calendar
          </button>
        </div>
      </div>

      {/* Create Task Form */}
      <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium mb-1">Task Title</label>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
            placeholder="Follow up on sprint deliverables..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Priority</label>
          <select value={newPriority} onChange={(e) => setNewPriority(e.target.value as PriorityLevel)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Due Date</label>
          <input type="datetime-local" value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
          <Plus className="h-4 w-4" /> Add Task
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
          <option value="">All Statuses</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="OVERDUE">Overdue</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | '')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
          <option value="">All Priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {/* Views */}
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading tasks...</p>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="No tasks found"
          description="Create a task above or process a meeting recording to auto-extract action items."
        />
      ) : view === 'list' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((t) => (
            <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={t.status === 'COMPLETED'}
                  onChange={() => changeStatus(t, t.status === 'COMPLETED' ? 'TODO' : 'COMPLETED')}
                  className="mt-1 rounded border-slate-300"
                />
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${t.status === 'COMPLETED' ? 'line-through text-slate-400' : ''}`}>{t.title}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                    {t.dueDate && <span>Due: {formatRelativeDate(t.dueDate)}</span>}
                    {t.contentId && (
                      <Link to={`/library/${t.contentId}`} className="text-brand-600 dark:text-brand-400 hover:underline">
                        Source: {t.contentTitle}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PriorityBadge priority={t.priority} />
                <select
                  value={t.status}
                  onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="OVERDUE">Overdue</option>
                </select>
                <button type="button" onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40" aria-label="Delete task">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {columns.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            return (
              <div key={col.status} className="bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider">{col.label}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-slate-800">{colTasks.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2 shadow-sm">
                      <p className="text-sm font-medium">{t.title}</p>
                      <div className="flex items-center justify-between">
                        <PriorityBadge priority={t.priority} />
                        {t.dueDate && <span className="text-[11px] text-slate-500">{formatRelativeDate(t.dueDate)}</span>}
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="OVERDUE">Overdue</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-semibold">Calendar Schedule</h2>
          {Object.keys(groupedByDay).length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No tasks have due dates assigned yet.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(groupedByDay).sort(([a], [b]) => a.localeCompare(b)).map(([day, dayTasks]) => (
                <div key={day} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold uppercase text-brand-600 dark:text-brand-400 mb-2">{day}</p>
                  <div className="space-y-2">
                    {dayTasks.map((t) => (
                      <div key={t.id} className="flex items-center justify-between text-sm">
                        <span>{t.title}</span>
                        <div className="flex items-center gap-2">
                          <PriorityBadge priority={t.priority} />
                          <StatusBadge status={t.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
