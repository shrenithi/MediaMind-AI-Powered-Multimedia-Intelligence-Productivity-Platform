import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  FolderPlus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { contentService } from '../services/mediamindApi';
import { EmptyState, SkeletonCard, SourceTypeBadge, StatusBadge } from '../components/UiPrimitives';
import { formatRelativeDate, formatTimestamp } from '../utils/format';
import type { ProcessingStatus, SourceType } from '../types';

export const LibraryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [sourceType, setSourceType] = useState<SourceType | ''>('');
  const [status, setStatus] = useState<ProcessingStatus | ''>('');
  const [folderId, setFolderId] = useState<number | undefined>();
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [newFolderName, setNewFolderName] = useState('');

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: contentService.folders,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['contents', query, sourceType, status, folderId, onlyFavorites, showArchived, page],
    queryFn: () =>
      contentService.list({
        query: query.trim() || undefined,
        sourceType: sourceType || undefined,
        status: status || undefined,
        folderId,
        favorite: onlyFavorites || undefined,
        archived: showArchived,
        page,
        size: 12,
      }),
  });

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await contentService.createFolder({ name: newFolderName.trim() });
    setNewFolderName('');
    queryClient.invalidateQueries({ queryKey: ['folders'] });
  };

  const toggleFavorite = async (id: number, title: string, current: boolean) => {
    await contentService.update(id, { title, favorite: !current });
    queryClient.invalidateQueries({ queryKey: ['contents'] });
  };

  const toggleArchive = async (id: number, title: string, current: boolean) => {
    await contentService.update(id, { title, archived: !current });
    queryClient.invalidateQueries({ queryKey: ['contents'] });
  };

  const handleDelete = async (id: number) => {
    await contentService.delete(id);
    queryClient.invalidateQueries({ queryKey: ['contents'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Content Library</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Browse, organize, favorite, and inspect all processed recordings.</p>
        </div>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold w-fit"
        >
          <Upload className="h-4 w-4" /> Upload Content
        </Link>
      </div>

      {/* Filters & Folders */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }}
              placeholder="Search by title or description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <select
            value={sourceType}
            onChange={(e) => { setSourceType(e.target.value as SourceType | ''); setPage(0); }}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Sources</option>
            <option value="AUDIO">Audio</option>
            <option value="VIDEO">Video</option>
            <option value="YOUTUBE">YouTube</option>
            <option value="MEETING">Meeting</option>
          </select>

          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value as ProcessingStatus | ''); setPage(0); }}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="PROCESSING">Processing</option>
            <option value="QUEUED">Queued</option>
            <option value="FAILED">Failed</option>
          </select>

          <button
            type="button"
            onClick={() => { setOnlyFavorites((v) => !v); setPage(0); }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium ${
              onlyFavorites
                ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            <Star className="h-4 w-4" /> Favorites
          </button>

          <button
            type="button"
            onClick={() => { setShowArchived((v) => !v); setPage(0); }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium ${
              showArchived
                ? 'bg-slate-200 border-slate-400 dark:bg-slate-800 dark:border-slate-600'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            <Archive className="h-4 w-4" /> Archived
          </button>
        </div>

        {/* Folder pills & quick create */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => { setFolderId(undefined); setPage(0); }}
            className={`px-3 py-1 rounded-lg text-xs font-medium ${
              !folderId ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All Folders
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => { setFolderId(f.id); setPage(0); }}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${
                folderId === f.id ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.name}
            </button>
          ))}
          <form onSubmit={handleCreateFolder} className="inline-flex items-center gap-1.5 ml-auto">
            <input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="New folder..."
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs w-32"
            />
            <button type="submit" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium">
              <FolderPlus className="h-3.5 w-3.5" /> Add
            </button>
          </form>
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !data?.items.length ? (
        <EmptyState
          icon={<Upload className="h-6 w-6" />}
          title="No matching recordings"
          description="Try clearing filters or upload a new audio, video, meeting, or YouTube source."
          action={<Link to="/upload" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Upload Recording</Link>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 hover:border-brand-300 dark:hover:border-brand-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/library/${item.id}`} className="font-semibold text-base hover:text-brand-600 dark:hover:text-brand-400 line-clamp-2">
                      {item.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id, item.title, item.favorite)}
                      className={`p-1 rounded-lg ${item.favorite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
                      aria-label="Toggle favorite"
                    >
                      <Star className="h-4 w-4" fill={item.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <SourceTypeBadge sourceType={item.sourceType} />
                    <StatusBadge status={item.status} />
                    {item.durationSeconds ? (
                      <span className="text-xs text-slate-500">{formatTimestamp(item.durationSeconds)}</span>
                    ) : null}
                  </div>

                  {item.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.description}</p>
                  )}

                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.tags.map((t) => (
                        <span key={t.id} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          #{t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>{formatRelativeDate(item.createdAt)}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleArchive(item.id, item.title, item.archived)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={item.archived ? 'Unarchive' : 'Archive'}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      to={`/library/${item.id}`}
                      className="ml-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-medium hover:bg-brand-100"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500">Page {page + 1} of {data.totalPages}</span>
              <button
                type="button"
                disabled={data.last}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
