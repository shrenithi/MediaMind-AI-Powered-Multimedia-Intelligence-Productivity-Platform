import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChevronDown,
  Download,
  FileText,
  ListChecks,
  MessageSquare,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  contentService,
  downloadAuthenticatedExport,
  knowledgeService,
  transcriptService,
} from '../services/mediamindApi';
import { tokenStorage } from '../services/api';
import { SourceTypeBadge, StatusBadge } from '../components/UiPrimitives';
import { formatBytes, formatRelativeDate, formatTimestamp } from '../utils/format';
import { buildSmartChapters } from '../utils/chapters';
import {
  MediaStudioPlayer,
  type MediaStudioPlayerHandle,
} from '../components/content/MediaStudioPlayer';
import { TranscriptTab } from '../components/content/TranscriptTab';
import { SummaryTab } from '../components/content/SummaryTab';
import { NotesTab } from '../components/content/NotesTab';
import { AiAssistantTab } from '../components/content/AiAssistantTab';
import { FlashcardsTab, QuizTab } from '../components/content/QuizFlashcardsTabs';
import { ActionItemsTab } from '../components/content/ActionItemsTab';
import { isYoutubeBlockedError, YoutubeFallbackPanel } from '../components/YoutubeFallbackPanel';
import { ChaptersPanel } from '../components/content/ChaptersPanel';

const PRIMARY_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'summary', label: 'Summary' },
  { id: 'chapters', label: 'Chapters', mobileOnly: true },
  { id: 'transcript', label: 'Transcript', mobileOnly: true },
  { id: 'notes', label: 'Notes' },
  { id: 'assistant', label: 'Ask AI', mobileOnly: true },
  { id: 'quiz', label: 'Quiz' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'action-items', label: 'Action Items' },
] as const;

type PrimaryTabId = (typeof PRIMARY_TABS)[number]['id'];
type CompanionTabId = 'chapters' | 'transcript' | 'assistant';

export const ContentDetailPage: React.FC = () => {
  const { id } = useParams();
  const contentId = Number(id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const playerRef = useRef<MediaStudioPlayerHandle | null>(null);
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | null>(null);
  const [activeTimeSeconds, setActiveTimeSeconds] = useState(0);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const rawTab = searchParams.get('tab') as PrimaryTabId | null;
  const isCompanionOnly = (t: PrimaryTabId | null): t is CompanionTabId =>
    t === 'chapters' || t === 'transcript' || t === 'assistant';

  const [activeTab, setActiveTab] = useState<PrimaryTabId>(
    rawTab && PRIMARY_TABS.some((t) => t.id === rawTab) ? rawTab : 'summary'
  );
  const [companionTab, setCompanionTab] = useState<CompanionTabId>(
    isCompanionOnly(rawTab) ? rawTab : 'chapters'
  );

  const { data: content, isLoading } = useQuery({
    queryKey: ['content', contentId],
    queryFn: () => contentService.get(contentId),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === 'QUEUED' || status === 'PROCESSING' ? 2500 : false;
    },
  });

  const { data: transcript } = useQuery({
    queryKey: ['transcript', contentId, ''],
    queryFn: () => transcriptService.get(contentId),
    enabled: content?.status === 'COMPLETED',
    retry: false,
  });

  const { data: summaries = [] } = useQuery({
    queryKey: ['summaries', contentId],
    queryFn: () => knowledgeService.summaries(contentId),
    enabled: content?.status === 'COMPLETED',
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['notes', contentId],
    queryFn: () => knowledgeService.notes(contentId),
    enabled: content?.status === 'COMPLETED',
  });

  const chapters = useMemo(
    () => buildSmartChapters(transcript, notes),
    [transcript, notes]
  );

  useEffect(() => {
    const t = searchParams.get('tab') as PrimaryTabId | null;
    if (t && PRIMARY_TABS.some((x) => x.id === t)) {
      setActiveTab(t);
      if (t === 'transcript' || t === 'assistant' || t === 'chapters') {
        setCompanionTab(t);
      }
    }
    const tsParam = searchParams.get('t');
    if (tsParam) {
      const sec = Number(tsParam);
      if (!Number.isNaN(sec) && sec >= 0) {
        setActiveTimeSeconds(sec);
        setTimeout(() => playerRef.current?.seekTo(sec), 250);
      }
    }
  }, [searchParams]);

  // Load authenticated media stream if local uploaded audio/video file exists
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
    setActiveTimeSeconds(seconds);
    playerRef.current?.seekTo(seconds);
  };

  const handleCopyShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  if (isLoading || !content) {
    return (
      <div className="rounded-3xl bg-white dark:bg-[#0B0E11] border border-slate-200 dark:border-[#2B322E] p-10 text-center text-sm text-slate-500 dark:text-[#A9ABAF]">
        Loading MediaMind Studio workspace...
      </div>
    );
  }

  const latestSummary = summaries[0];
  const latestNote = notes[0];

  return (
    <div className="relative rounded-3xl bg-slate-50 dark:bg-[#0B0E11] text-slate-900 dark:text-[#E1E2E7] border border-slate-200 dark:border-[#2B322E] overflow-hidden shadow-sm">
      {/* Subtle Ambient Top Glow in Dark Studio */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden dark:block absolute inset-x-0 top-0 h-72 opacity-20"
        style={{ background: 'radial-gradient(ellipse at top, #3A5E4E 0%, #111417 55%, transparent 78%)' }}
      />

      {/* 1. Studio Header */}
      <header className="relative z-20 border-b border-slate-200 dark:border-[#2B322E] bg-white/95 dark:bg-[#080A0C]/95 backdrop-blur px-4 sm:px-6 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* MediaMind Waveform Logo */}
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8CFBB] rounded-lg"
            >
              <svg width="34" height="22" viewBox="0 0 88 56" fill="none" aria-hidden="true">
                <rect x="4" y="22" width="4" height="12" rx="2" fill="#739987" />
                <rect x="11" y="15" width="4" height="26" rx="2" fill="#A8CFBB" />
                <rect x="18" y="20" width="4" height="16" rx="2" fill="#739987" />
                <path d="M27 46V12C27 8.5 31.2 6.8 33.7 9.3L44 19.6L54.3 9.3C56.8 6.8 61 8.5 61 12V46" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M44 19.6L54.3 9.3C56.8 6.8 61 8.5 61 12V46" stroke="#739987" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M38 25.5C38 24.3 39.3 23.6 40.3 24.2L50.8 30.2C51.8 30.8 51.8 32.2 50.8 32.8L40.3 38.8C39.3 39.4 38 38.7 38 37.5V25.5Z" fill="#D67845" />
                <rect x="66" y="20" width="4" height="16" rx="2" fill="#739987" />
                <rect x="73" y="15" width="4" height="26" rx="2" fill="#A8CFBB" />
                <rect x="80" y="22" width="4" height="12" rx="2" fill="#739987" />
              </svg>
              <span className="font-bold text-sm tracking-tight">
                Media<span className="text-[#3A5E4E] dark:text-[#A8CFBB]">Mind</span>
              </span>
            </Link>

            <span className="text-slate-300 dark:text-[#2B322E]" aria-hidden="true">/</span>

            <Link
              to="/library"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-[#A9ABAF] hover:text-[#3A5E4E] dark:hover:text-[#A8CFBB] shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Library
            </Link>

            <span className="hidden sm:inline text-slate-300 dark:text-[#2B322E]" aria-hidden="true">/</span>

            <span className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-[#A9ABAF] truncate max-w-xs">
              {content.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await contentService.update(content.id, { title: content.title, favorite: !content.favorite });
                queryClient.invalidateQueries({ queryKey: ['content', contentId] });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium hover:border-[#3A5E4E] dark:hover:border-[#A8CFBB] transition-colors"
            >
              <Star className={`h-3.5 w-3.5 ${content.favorite ? 'text-[#D67845] fill-[#D67845]' : ''}`} />
              {content.favorite ? 'Favorited' : 'Favorite'}
            </button>

            {content.status === 'FAILED' && !isYoutubeBlockedError(content) && (
              <button
                type="button"
                onClick={async () => {
                  await contentService.retry(content.id);
                  queryClient.invalidateQueries({ queryKey: ['content', contentId] });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D67845] text-[#111417] text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            )}

            {/* Export Options Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium hover:border-[#3A5E4E] dark:hover:border-[#A8CFBB]"
              >
                <Download className="h-3.5 w-3.5" /> Export <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E] shadow-xl p-1.5 z-30 text-xs">
                  {transcript && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.txt`, `transcript-${contentId}.txt`);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#22262A]"
                      >
                        Transcript (.TXT)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          downloadAuthenticatedExport(`/exports/contents/${contentId}/transcript.pdf`, `transcript-${contentId}.pdf`);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#22262A]"
                      >
                        Transcript (.PDF)
                      </button>
                    </>
                  )}
                  {latestSummary && (
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        downloadAuthenticatedExport(`/exports/summaries/${latestSummary.id}/pdf`, `summary-${latestSummary.id}.pdf`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#22262A]"
                    >
                      Summary (.PDF)
                    </button>
                  )}
                  {latestNote && (
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        downloadAuthenticatedExport(`/exports/notes/${latestNote.id}/pdf`, `notes-${latestNote.id}.pdf`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#22262A]"
                    >
                      Smart Notes (.PDF)
                    </button>
                  )}
                  {content.status === 'COMPLETED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        downloadAuthenticatedExport(`/exports/contents/${contentId}/meeting.pdf`, `meeting-${contentId}.pdf`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#22262A]"
                    >
                      Meeting Minutes (.PDF)
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-xs font-semibold transition-colors"
            >
              <Share2 className="h-3.5 w-3.5" /> {copiedShare ? 'Link Copied' : 'Share Playbook'}
            </button>
          </div>
        </div>
      </header>

      {/* Main 12-Column Studio Workspace */}
      <div className="relative z-10 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Cinematic Video Player & Primary Insights */}
        <section className="lg:col-span-7 flex flex-col gap-5 min-w-0">
          {/* 2. Video / Media Studio Player + Title Card */}
          <div className="rounded-2xl bg-white dark:bg-[#111417] border border-slate-200 dark:border-[#2B322E] overflow-hidden">
            <MediaStudioPlayer
              ref={playerRef}
              content={content}
              mediaBlobUrl={mediaBlobUrl}
              chapters={chapters}
              activeTimeSeconds={activeTimeSeconds}
              onTimeUpdate={setActiveTimeSeconds}
            />

            <div className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <SourceTypeBadge sourceType={content.sourceType} />
                <StatusBadge status={content.status} />
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E] text-slate-600 dark:text-[#A9ABAF]">
                  {content.category}
                </span>
                {chapters.length > 0 && (
                  <span className="text-xs text-slate-500 dark:text-[#A9ABAF] tabular-nums">
                    {chapters.length} smart chapters • {transcript?.wordCount ?? 0} words
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E1E2E7]">
                {content.title}
              </h1>

              {content.description && (
                <p className="text-sm text-slate-600 dark:text-[#A9ABAF] leading-relaxed">
                  {content.description}
                </p>
              )}
            </div>
          </div>

          {/* 3. AI Insights & Study Tools Tabbed Panel */}
          <div className="rounded-2xl bg-white dark:bg-[#111417] border border-slate-200 dark:border-[#2B322E] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#2B322E] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#D67845]" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#E1E2E7]">AI Insights & Workspace</h2>
              </div>

              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="AI Insights tabs">
                {PRIMARY_TABS.map((t) => {
                  const isMobileOnly = 'mobileOnly' in t && t.mobileOnly;
                  const isSelected = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => {
                        setActiveTab(t.id);
                        setSearchParams({ tab: t.id });
                        if (t.id === 'chapters' || t.id === 'transcript' || t.id === 'assistant') {
                          setCompanionTab(t.id);
                        }
                      }}
                      className={`${isMobileOnly ? 'lg:hidden' : ''} px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:text-slate-900 dark:bg-[#191C1F] dark:text-[#A9ABAF] dark:border-[#2B322E] dark:hover:text-[#E1E2E7]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]">
                    <p className="text-xs text-slate-500 dark:text-[#A9ABAF]">Category</p>
                    <p className="text-sm font-semibold mt-0.5">{content.category}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]">
                    <p className="text-xs text-slate-500 dark:text-[#A9ABAF]">Duration</p>
                    <p className="text-sm font-semibold mt-0.5 tabular-nums">
                      {content.durationSeconds ? formatTimestamp(content.durationSeconds) : '—'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]">
                    <p className="text-xs text-slate-500 dark:text-[#A9ABAF]">Language</p>
                    <p className="text-sm font-semibold mt-0.5 uppercase">{content.language || '—'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]">
                    <p className="text-xs text-slate-500 dark:text-[#A9ABAF]">File Size / Added</p>
                    <p className="text-sm font-semibold mt-0.5">
                      {content.fileSizeBytes ? formatBytes(content.fileSizeBytes) : formatRelativeDate(content.createdAt)}
                    </p>
                  </div>
                </div>

                {content.sourceUrl && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E] text-xs">
                    <span className="text-slate-500 dark:text-[#A9ABAF] mr-2">Source URL:</span>
                    <a href={content.sourceUrl} target="_blank" rel="noreferrer" className="text-[#3A5E4E] dark:text-[#A8CFBB] hover:underline break-all">
                      {content.sourceUrl}
                    </a>
                  </div>
                )}

                {content.latestJob && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Latest Processing Job: {content.latestJob.currentStage}</span>
                      <span className="font-mono">{content.latestJob.progressPercent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#2E3134] overflow-hidden">
                      <div
                        className="h-full bg-[#D67845] transition-all"
                        style={{ width: `${content.latestJob.progressPercent}%` }}
                      />
                    </div>
                    {content.errorMessage && <p className="text-xs text-rose-500">{content.errorMessage}</p>}
                    {isYoutubeBlockedError(content) && (
                      <YoutubeFallbackPanel
                        variant="card"
                        onSubmitTranscript={async (text) => {
                          await contentService.retry(content.id, text);
                          queryClient.invalidateQueries({ queryKey: ['content', contentId] });
                        }}
                        onSwitchToUpload={() => navigate('/upload')}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'summary' && (
              <SummaryTab
                contentId={contentId}
                segments={transcript?.segments || []}
                onJumpToTime={jumpToTime}
              />
            )}
            {(isCompanionOnly(activeTab)) && (
              <>
                <div className="lg:hidden">
                  {activeTab === 'chapters' && (
                    <ChaptersPanel
                      chapters={chapters}
                      activeTimeSeconds={activeTimeSeconds}
                      onJumpToTime={jumpToTime}
                    />
                  )}
                  {activeTab === 'transcript' && (
                    <TranscriptTab
                      contentId={contentId}
                      activeTimeSeconds={activeTimeSeconds}
                      onJumpToTime={jumpToTime}
                    />
                  )}
                  {activeTab === 'assistant' && <AiAssistantTab contentId={contentId} onJumpToTime={jumpToTime} />}
                </div>
                <div className="hidden lg:block">
                  <SummaryTab
                    contentId={contentId}
                    segments={transcript?.segments || []}
                    onJumpToTime={jumpToTime}
                  />
                </div>
              </>
            )}
            {activeTab === 'notes' && <NotesTab contentId={contentId} />}
            {activeTab === 'quiz' && <QuizTab contentId={contentId} />}
            {activeTab === 'flashcards' && <FlashcardsTab contentId={contentId} />}
            {activeTab === 'action-items' && <ActionItemsTab contentId={contentId} onJumpToTime={jumpToTime} />}
          </div>
        </section>

        {/* Right Column: Sticky Companion Panel (Chapters, Transcript, Ask AI) */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col gap-4 rounded-2xl bg-white dark:bg-[#111417] border border-slate-200 dark:border-[#2B322E] p-5 lg:sticky lg:top-20">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]" role="tablist" aria-label="Companion workspace">
            <button
              type="button"
              role="tab"
              aria-selected={companionTab === 'chapters'}
              onClick={() => setCompanionTab('chapters')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full text-xs font-medium border transition-colors ${
                companionTab === 'chapters'
                  ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                  : 'text-slate-600 dark:text-[#A9ABAF] border-transparent hover:text-slate-900 dark:hover:text-[#E1E2E7]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Chapters ({chapters.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={companionTab === 'transcript'}
              onClick={() => setCompanionTab('transcript')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full text-xs font-medium border transition-colors ${
                companionTab === 'transcript'
                  ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                  : 'text-slate-600 dark:text-[#A9ABAF] border-transparent hover:text-slate-900 dark:hover:text-[#E1E2E7]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Transcript
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={companionTab === 'assistant'}
              onClick={() => setCompanionTab('assistant')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full text-xs font-medium border transition-colors ${
                companionTab === 'assistant'
                  ? 'bg-[#3A5E4E] text-[#D1FAE5] border-[#A8CFBB]'
                  : 'text-slate-600 dark:text-[#A9ABAF] border-transparent hover:text-slate-900 dark:hover:text-[#E1E2E7]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Ask AI
            </button>
          </div>

          {companionTab === 'chapters' && (
            <ChaptersPanel
              chapters={chapters}
              activeTimeSeconds={activeTimeSeconds}
              onJumpToTime={jumpToTime}
            />
          )}
          {companionTab === 'transcript' && (
            <TranscriptTab
              contentId={contentId}
              activeTimeSeconds={activeTimeSeconds}
              onJumpToTime={jumpToTime}
            />
          )}
          {companionTab === 'assistant' && (
            <AiAssistantTab contentId={contentId} onJumpToTime={jumpToTime} />
          )}
        </aside>
      </div>
    </div>
  );
};
