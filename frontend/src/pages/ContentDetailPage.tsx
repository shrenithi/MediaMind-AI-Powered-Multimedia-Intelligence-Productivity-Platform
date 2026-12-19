import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw, Star } from 'lucide-react';
import { contentService } from '../services/mediamindApi';
import { tokenStorage } from '../services/api';
import { SourceTypeBadge, StatusBadge } from '../components/UiPrimitives';
import { formatBytes, formatRelativeDate, formatTimestamp } from '../utils/format';
import { TranscriptTab } from '../components/content/TranscriptTab';
import { SummaryTab } from '../components/content/SummaryTab';
import { NotesTab } from '../components/content/NotesTab';
import { AiAssistantTab } from '../components/content/AiAssistantTab';
import { FlashcardsTab, QuizTab } from '../components/content/QuizFlashcardsTabs';
import { ActionItemsTab } from '../components/content/ActionItemsTab';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'summary', label: 'Summary' },
  { id: 'notes', label: 'Notes' },
  { id: 'assistant', label: 'AI Assistant' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'action-items', label: 'Action Items' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const ContentDetailPage: React.FC = () => {
  const { id } = useParams();
  const contentId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as TabId) || 'overview';
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | null>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  const { data: content, isLoading } = useQuery({
    queryKey: ['content', contentId],
    queryFn: () => contentService.get(contentId),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === 'QUEUED' || status === 'PROCESSING' ? 2500 : false;
    },
  });

  useEffect(() => {
    const t = searchParams.get('tab') as TabId | null;
    if (t && TABS.some((x) => x.id === t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  // Load authenticated media stream if local file exists
  useEffect(() => {
    let revokedUrl: string | null = null;
    if (content && content.sourceType !== 'YOUTUBE' && content.originalFilename) {
      const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      const token = tokenStorage.getAccess();
      fetch(`${base}/contents/${content.id}/media`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (blob) {
            revokedUrl = URL.createObjectURL(blob);
            setMediaBlobUrl(revokedUrl);
          }
        })
        .catch(() => {});
    }
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [content?.id, content?.originalFilename]);

  const jumpToTime = (seconds: number) => {
    if (mediaRef.current) {
      mediaRef.current.currentTime = seconds;
      mediaRef.current.play().catch(() => {});
    }
  };

  if (isLoading || !content) {
    return <p className="text-sm text-slate-500">Loading content workspace...</p>;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/library" className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Library
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>
            <SourceTypeBadge sourceType={content.sourceType} />
            <StatusBadge status={content.status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              await contentService.update(content.id, { title: content.title, favorite: !content.favorite });
              queryClient.invalidateQueries({ queryKey: ['content', contentId] });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            <Star className={`h-4 w-4 ${content.favorite ? 'text-amber-500 fill-amber-500' : ''}`} />
            {content.favorite ? 'Favorited' : 'Favorite'}
          </button>

          {content.status === 'FAILED' && (
            <button
              type="button"
              onClick={async () => {
                await contentService.retry(content.id);
                queryClient.invalidateQueries({ queryKey: ['content', contentId] });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry Processing
            </button>
          )}
        </div>
      </div>

      {/* Media player (if local uploaded audio/video) */}
      {mediaBlobUrl && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          {content.sourceType === 'VIDEO' ? (
            <video ref={mediaRef as React.RefObject<HTMLVideoElement>} src={mediaBlobUrl} controls className="w-full max-h-72 rounded-xl bg-black" />
          ) : (
            <audio ref={mediaRef as React.RefObject<HTMLAudioElement>} src={mediaBlobUrl} controls className="w-full" />
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveTab(t.id);
              setSearchParams({ tab: t.id });
            }}
            className={`px-3.5 py-2 rounded-t-xl text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeTab === t.id
                ? 'border-brand-600 text-brand-700 dark:text-brand-300 bg-brand-50/50 dark:bg-brand-950/30'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500">Category</p>
                <p className="text-sm font-semibold mt-0.5">{content.category}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500">Duration</p>
                <p className="text-sm font-semibold mt-0.5">{content.durationSeconds ? formatTimestamp(content.durationSeconds) : '—'}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500">Language</p>
                <p className="text-sm font-semibold mt-0.5 uppercase">{content.language || '—'}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500">File Size / Added</p>
                <p className="text-sm font-semibold mt-0.5">{content.fileSizeBytes ? formatBytes(content.fileSizeBytes) : formatRelativeDate(content.createdAt)}</p>
              </div>
            </div>

            {content.description && (
              <div>
                <h3 className="text-xs font-semibold uppercase text-slate-500 mb-1">Description</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300">{content.description}</p>
              </div>
            )}

            {content.latestJob && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Latest Processing Job: {content.latestJob.currentStage}</span>
                  <span>{content.latestJob.progressPercent}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-brand-600 transition-all" style={{ width: `${content.latestJob.progressPercent}%` }} />
                </div>
                {content.errorMessage && <p className="text-xs text-rose-600">{content.errorMessage}</p>}
              </div>
            )}
          </div>
        )}

        {activeTab === 'transcript' && <TranscriptTab contentId={contentId} onJumpToTime={jumpToTime} />}
        {activeTab === 'summary' && <SummaryTab contentId={contentId} />}
        {activeTab === 'notes' && <NotesTab contentId={contentId} />}
        {activeTab === 'assistant' && <AiAssistantTab contentId={contentId} onJumpToTime={jumpToTime} />}
        {activeTab === 'quiz' && <QuizTab contentId={contentId} />}
        {activeTab === 'flashcards' && <FlashcardsTab contentId={contentId} />}
        {activeTab === 'action-items' && <ActionItemsTab contentId={contentId} onJumpToTime={jumpToTime} />}
      </div>
    </div>
  );
};
