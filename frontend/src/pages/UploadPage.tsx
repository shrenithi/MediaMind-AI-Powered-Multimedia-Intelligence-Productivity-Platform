import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileAudio,
  FileVideo,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { contentService } from '../services/mediamindApi';
import { getApiErrorMessage } from '../services/api';
import { isYoutubeBlockedError, YoutubeFallbackPanel } from '../components/YoutubeFallbackPanel';
import type { ContentCategory, ContentItem, SourceType } from '../types';

const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.mp4', '.mov', '.webm'];
const MAX_SIZE_BYTES = 250 * 1024 * 1024;
const WAVEFORM_WEIGHTS = [
  28, 48, 36, 74, 58, 92, 64, 42, 85, 96, 70, 50, 88, 62,
  38, 78, 94, 68, 45, 82, 56, 90, 60, 40, 72, 46, 34, 24,
];

const PIPELINE_STAGES = [
  { id: 'uploading', label: 'Uploading', description: 'Securing media source' },
  { id: 'transcribing', label: 'Transcribing', description: 'Whisper speech-to-text' },
  { id: 'summarizing', label: 'Summarizing', description: 'Synthesizing key ideas' },
  { id: 'extracting', label: 'Extracting Insights', description: 'Notes, decisions & tasks' },
] as const;

function resolveActiveStageIndex(
  submitting: boolean,
  createdItem: ContentItem | null
): number {
  if (submitting) return 0;
  if (!createdItem) return -1;
  if (createdItem.status === 'COMPLETED') return 4;
  const pct = createdItem.latestJob?.progressPercent ?? 0;
  if (pct < 15) return 0;
  if (pct < 55) return 1;
  if (pct < 70) return 2;
  return 3;
}

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'file' | 'youtube'>('file');
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('AUDIO');
  const [category, setCategory] = useState<ContentCategory>('LECTURE');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [fallbackTranscript, setFallbackTranscript] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdItem, setCreatedItem] = useState<ContentItem | null>(null);

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: contentService.folders,
  });

  // Poll created item until COMPLETED or FAILED
  useEffect(() => {
    if (!createdItem || createdItem.status === 'COMPLETED' || createdItem.status === 'FAILED') {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const latest = await contentService.get(createdItem.id);
        setCreatedItem(latest);
      } catch {
        // ignore transient polling error
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [createdItem]);

  const validateAndPickFile = (picked: File) => {
    setError('');
    const lower = picked.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setError(`Unsupported file format. Supported: ${ALLOWED_EXTENSIONS.join(', ').toUpperCase()}`);
      return;
    }
    if (picked.size > MAX_SIZE_BYTES) {
      setError('File exceeds maximum allowed size of 250 MB.');
      return;
    }
    setFile(picked);
    if (!title.trim()) {
      setTitle(picked.name.replace(/\.[^.]+$/, ''));
    }
    if (lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm')) {
      setSourceType('VIDEO');
    } else {
      setSourceType('AUDIO');
    }
  };

  const handlePasteUrl = async () => {
    setError('');
    try {
      const text = await navigator.clipboard.readText();
      if (text) setYoutubeUrl(text.trim());
    } catch {
      setError('Clipboard access unavailable. Paste the URL directly into the input field.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);

    if (mode === 'file') {
      if (!file) {
        setError('Please select or drop an audio/video file.');
        return;
      }
      setSubmitting(true);
      setUploadProgress(0);
      setCreatedItem(null);
      try {
        const form = new FormData();
        form.append('file', file);
        form.append('title', title.trim() || file.name);
        form.append('sourceType', sourceType);
        form.append('category', category);
        if (description.trim()) form.append('description', description.trim());
        if (folderId) form.append('folderId', folderId);
        tags.forEach((t) => form.append('tags', t));

        const res = await contentService.upload(form, setUploadProgress);
        setCreatedItem(res);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to upload file.'));
      } finally {
        setSubmitting(false);
      }
    } else {
      const trimmedUrl = youtubeUrl.trim();
      if (!trimmedUrl) {
        setError('Please enter a valid YouTube URL.');
        return;
      }
      try {
        const parsed = new URL(trimmedUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          setError('YouTube URL must start with http:// or https://.');
          return;
        }
      } catch {
        setError('Please enter a valid YouTube URL.');
        return;
      }

      setSubmitting(true);
      setCreatedItem(null);
      try {
        const res = await contentService.submitYoutube({
          title: title.trim() || 'YouTube Video',
          sourceUrl: trimmedUrl,
          category,
          description: description.trim() || undefined,
          folderId: folderId ? Number(folderId) : undefined,
          tags,
          fallbackTranscriptText: fallbackTranscript.trim() || undefined,
        });
        setCreatedItem(res);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to submit YouTube link.'));
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleRetry = async (transcriptOverride?: string) => {
    if (!createdItem) return;
    setError('');
    const effectiveFallback = (transcriptOverride ?? fallbackTranscript).trim() || undefined;
    if (transcriptOverride !== undefined) {
      setFallbackTranscript(transcriptOverride);
    }
    try {
      const res = await contentService.retry(createdItem.id, effectiveFallback);
      setCreatedItem(res);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Retry failed.');
      setError(msg);
      throw new Error(msg);
    }
  };

  const activeStageIdx = useMemo(
    () => resolveActiveStageIndex(submitting, createdItem),
    [submitting, createdItem]
  );

  const isProcessingActive =
    submitting ||
    createdItem?.status === 'QUEUED' ||
    createdItem?.status === 'PROCESSING' ||
    createdItem?.status === 'UPLOADED';

  const overallPercent = submitting
    ? uploadProgress
    : createdItem?.status === 'COMPLETED'
    ? 100
    : createdItem?.latestJob?.progressPercent ?? 10;

  return (
    <section
      aria-label="MediaMind Upload Studio"
      className="relative overflow-hidden rounded-3xl bg-[#0b0d0e] text-[#f3f5f4] border border-[#1f2624] shadow-2xl min-h-[calc(100vh-7.5rem)] flex flex-col justify-between px-4 py-8 sm:px-8 sm:py-10"
    >
      {/* Subtle atmospheric charcoal & muted forest radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(47,77,64,0.22),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(224,138,86,0.08),transparent_55%)]"
      />

      {/* Flowing dual-line background waveform SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 right-0 top-[44%] -translate-y-1/2 w-[108%] -ml-[4%] h-44 opacity-55 animate-studio-ribbon"
      >
        <defs>
          <linearGradient id="mmWaveForest" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#263d33" stopOpacity="0" />
            <stop offset="30%" stopColor="#4f7a67" stopOpacity="0.85" />
            <stop offset="70%" stopColor="#6fa38c" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#263d33" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mmWaveTerracotta" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8a4f30" stopOpacity="0" />
            <stop offset="48%" stopColor="#e08a56" stopOpacity="0.55" />
            <stop offset="85%" stopColor="#4f7a67" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#263d33" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,120 C240,55 480,175 720,110 C960,45 1200,165 1440,105"
          fill="none"
          stroke="url(#mmWaveForest)"
          strokeWidth="1.6"
        />
        <path
          d="M0,135 C280,180 540,65 820,128 C1080,185 1260,72 1440,118"
          fill="none"
          stroke="url(#mmWaveTerracotta)"
          strokeWidth="1.1"
        />
      </svg>

      {/* Main Centered Studio Column */}
      <div className="relative z-10 max-w-3xl w-full mx-auto my-auto space-y-7">
        {/* Top Studio Pill & Hero Typography */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121716] border border-[#24332c] text-xs font-medium text-[#b5c9bf]">
            <span className="h-2 w-2 rounded-full bg-[#e08a56] shadow-[0_0_8px_#e08a56]" />
            MediaMind Studio Engine
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-[#f4f6f5]">
            Turn every recording
            <br className="hidden sm:block" /> into knowledge.
          </h1>

          <p className="text-sm sm:text-base text-[#98a6a0] max-w-xl mx-auto leading-relaxed">
            Drop any audio, video, meeting recording, or YouTube URL to extract timestamped transcripts,
            summaries, smart notes, and actionable insights.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Upload source mode"
            className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#121617] border border-[#232b29]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'file'}
              onClick={() => {
                setMode('file');
                setError('');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                mode === 'file'
                  ? 'bg-[#1c2622] text-[#f3f5f4] border border-[#354c42] shadow-sm'
                  : 'text-[#8e9b95] hover:text-[#d5deda] border border-transparent'
              }`}
            >
              <FileAudio className="h-4 w-4 text-[#6fa38c]" /> Audio / Video File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'youtube'}
              onClick={() => {
                setMode('youtube');
                setError('');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                mode === 'youtube'
                  ? 'bg-[#1c2622] text-[#f3f5f4] border border-[#354c42] shadow-sm'
                  : 'text-[#8e9b95] hover:text-[#d5deda] border border-transparent'
              }`}
            >
              <Link2 className="h-4 w-4 text-[#e08a56]" /> YouTube Link
            </button>
          </div>
        </div>

        {/* Validation / Error Alert */}
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-[#241312] border border-[#6e2f2a] text-sm text-[#f7b4ad] flex items-center gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#f07b6e]" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Studio Input & Upload Deck */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'youtube' ? (
            <div className="rounded-2xl bg-[#121617]/95 border border-[#26312d] focus-within:border-[#4f7a67] p-2 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex items-center gap-3 flex-1 px-3 py-1.5 min-w-0">
                  <Link2 className="h-4 w-4 text-[#6fa38c] shrink-0" />
                  <input
                    type="url"
                    required
                    aria-label="YouTube Video URL"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="Paste a YouTube video link (https://www.youtube.com/watch?v=...)"
                    className="w-full bg-transparent text-sm text-[#f3f5f4] placeholder:text-[#6e7b75] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 justify-end px-1 sm:px-0">
                  <button
                    type="button"
                    onClick={handlePasteUrl}
                    title="Paste URL from clipboard"
                    aria-label="Paste URL from clipboard"
                    className="p-2.5 rounded-xl bg-[#181e1d] hover:bg-[#202927] border border-[#27322e] text-[#9fb0a8] hover:text-[#f3f5f4] transition-colors"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#e08a56] hover:bg-[#ea9866] disabled:opacity-60 text-[#0b0d0e] text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                    {submitting ? 'Processing...' : 'Generate Insights'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.[0]) validateAndPickFile(e.dataTransfer.files[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-7 transition-all shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] ${
                dragActive
                  ? 'border-[#6fa38c] bg-[#15211c]'
                  : 'border-[#28332f] bg-[#121617]/95 hover:border-[#3e574c]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="h-12 w-12 shrink-0 rounded-2xl bg-[#18221e] border border-[#2b3f36] text-[#6fa38c] flex items-center justify-center">
                    {file && sourceType === 'VIDEO' ? (
                      <FileVideo className="h-5 w-5" />
                    ) : (
                      <UploadCloud className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#f3f5f4] truncate">
                      {file
                        ? `Selected: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`
                        : 'Drag and drop your media file here'}
                    </p>
                    <p className="text-xs text-[#88958f] mt-1">
                      MP3, WAV, M4A, OGG, MP4, MOV, WebM • Up to 250 MB
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {file && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      aria-label="Clear selected file"
                      className="p-2.5 rounded-xl bg-[#181e1d] hover:bg-[#222b28] border border-[#27322e] text-[#98a6a0]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  <label className="inline-flex items-center px-3.5 py-2.5 rounded-xl bg-[#19211f] hover:bg-[#222d2a] border border-[#2c3a35] text-xs font-semibold text-[#dce6e1] cursor-pointer transition-colors">
                    Browse Files
                    <input
                      type="file"
                      accept=".mp3,.wav,.m4a,.ogg,.mp4,.mov,.webm"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) validateAndPickFile(e.target.files[0]);
                      }}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#e08a56] hover:bg-[#ea9866] disabled:opacity-60 text-[#0b0d0e] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {submitting ? 'Uploading...' : 'Upload & Process'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Compact Studio Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-5">
              <input
                type="text"
                aria-label="Content Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={mode === 'youtube' ? 'Title (optional — defaults to YouTube Video)' : 'Content title (e.g., Architecture Sync)'}
                className="w-full px-3.5 py-2 rounded-xl bg-[#121617] border border-[#232c29] focus:border-[#4f7a67] text-xs sm:text-sm text-[#eef2f0] placeholder:text-[#6b7872] focus:outline-none"
              />
            </div>

            <div className={mode === 'file' ? 'sm:col-span-3' : 'sm:col-span-4'}>
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ContentCategory)}
                className="w-full px-3 py-2 rounded-xl bg-[#121617] border border-[#232c29] focus:border-[#4f7a67] text-xs sm:text-sm text-[#dce4e0] focus:outline-none"
              >
                <option value="LECTURE">Classroom Lecture</option>
                <option value="MEETING">Project / Team Meeting</option>
                <option value="INTERVIEW">Interview</option>
                <option value="TRAINING">Training Session</option>
                <option value="PODCAST">Podcast</option>
                <option value="RESEARCH">Research</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            {mode === 'file' && (
              <div className="sm:col-span-2">
                <select
                  aria-label="Recording Type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as SourceType)}
                  className="w-full px-3 py-2 rounded-xl bg-[#121617] border border-[#232c29] focus:border-[#4f7a67] text-xs sm:text-sm text-[#dce4e0] focus:outline-none"
                >
                  <option value="AUDIO">Audio</option>
                  <option value="VIDEO">Video</option>
                  <option value="MEETING">Meeting</option>
                </select>
              </div>
            )}

            <div className={mode === 'file' ? 'sm:col-span-2' : 'sm:col-span-3'}>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                aria-expanded={showAdvanced}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#121617] hover:bg-[#171d1b] border border-[#232c29] text-xs font-medium text-[#9fb0a8]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#6fa38c]" />
                Options
                {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Expandable Advanced Studio Options */}
          {showAdvanced && (
            <div className="rounded-2xl bg-[#111516] border border-[#222b28] p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94a39c] mb-1">Folder (Optional)</label>
                  <select
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0c0f10] border border-[#252e2b] text-xs text-[#e3eae7]"
                  >
                    <option value="">No folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a39c] mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="architecture, sprint-4, lecture"
                    className="w-full px-3 py-2 rounded-xl bg-[#0c0f10] border border-[#252e2b] text-xs text-[#e3eae7] placeholder:text-[#5d6964]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a39c] mb-1">Description / Context (Optional)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Context, agenda, or study goal..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0c0f10] border border-[#252e2b] text-xs text-[#e3eae7] placeholder:text-[#5d6964]"
                />
              </div>

              {mode === 'youtube' && (
                <div>
                  <label className="block text-xs font-medium text-[#94a39c] mb-1">
                    Manual Transcript Fallback (SRT, VTT, or plain text if YouTube captions are unavailable)
                  </label>
                  <textarea
                    rows={3}
                    value={fallbackTranscript}
                    onChange={(e) => setFallbackTranscript(e.target.value)}
                    placeholder="Paste captions or transcript text here as an optional fallback..."
                    className="w-full px-3 py-2 rounded-xl bg-[#0c0f10] border border-[#252e2b] text-xs text-[#e3eae7] placeholder:text-[#5d6964]"
                  />
                </div>
              )}
            </div>
          )}
        </form>

        {/* Live Studio Waveform & 4-Stage Processing Pipeline */}
        <div className="rounded-2xl bg-[#101415]/95 border border-[#202926] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-label="Audio waveform visualization"
                role="img"
                className="flex items-center gap-[3px] h-8 px-2.5 rounded-xl bg-[#0b0e0e] border border-[#1f2925]"
              >
                {WAVEFORM_WEIGHTS.map((weight, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: `${Math.max(20, weight)}%`,
                      animationDelay: `${(idx % 7) * 0.14}s`,
                    }}
                    className={`w-[2.5px] rounded-full transition-colors ${
                      createdItem?.status === 'FAILED'
                        ? 'bg-[#e06d62]'
                        : createdItem?.status === 'COMPLETED'
                        ? 'bg-[#5c947b]'
                        : isProcessingActive
                        ? 'bg-[#e08a56] animate-studio-bar'
                        : 'bg-[#365346] opacity-75'
                    }`}
                  />
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#e6ece9] truncate">
                  {submitting
                    ? `Uploading media (${uploadProgress}%)...`
                    : createdItem
                    ? `${createdItem.title} — ${createdItem.latestJob?.currentStage || createdItem.status}`
                    : 'Studio Pipeline Ready'}
                </p>
                <p className="text-[11px] text-[#7f8e87]">
                  {createdItem?.status === 'COMPLETED'
                    ? 'Transcript, summary, notes, flashcards, and action items are ready.'
                    : createdItem?.status === 'FAILED'
                    ? 'Processing encountered an error. You can retry below.'
                    : 'Real-time Whisper transcription & insight synthesis'}
                </p>
              </div>
            </div>

            {(submitting || createdItem) && (
              <span
                className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border w-fit ${
                  createdItem?.status === 'COMPLETED'
                    ? 'bg-[#152820] border-[#2e5946] text-[#83c4a6]'
                    : createdItem?.status === 'FAILED'
                    ? 'bg-[#2a1514] border-[#6b2f2b] text-[#f39e96]'
                    : 'bg-[#211914] border-[#593a27] text-[#eab089]'
                }`}
              >
                {createdItem?.status || 'UPLOADING'} • {overallPercent}%
              </span>
            )}
          </div>

          {/* Smooth Progress Bar */}
          {(submitting || createdItem) && (
            <div className="h-1.5 rounded-full bg-[#19201e] overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  createdItem?.status === 'FAILED'
                    ? 'bg-[#df6b5f]'
                    : createdItem?.status === 'COMPLETED'
                    ? 'bg-[#5d997e]'
                    : 'bg-[#e08a56]'
                }`}
                style={{ width: `${Math.max(4, overallPercent)}%` }}
              />
            </div>
          )}

          {/* 4 Processing Stages */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isDone = activeStageIdx > idx;
              const isCurrent = activeStageIdx === idx && createdItem?.status !== 'FAILED';
              const isFailedHere = activeStageIdx === idx && createdItem?.status === 'FAILED';

              return (
                <div
                  key={stage.id}
                  className={`rounded-xl px-3 py-2.5 border transition-colors ${
                    isFailedHere
                      ? 'bg-[#231413] border-[#6b2f2b]'
                      : isDone
                      ? 'bg-[#13211b] border-[#2c4b3d]'
                      : isCurrent
                      ? 'bg-[#1c1814] border-[#784b30]'
                      : 'bg-[#0d1011] border-[#1c2321]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {isDone ? (
                      <Check className="h-3.5 w-3.5 text-[#6fb393] shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="h-3.5 w-3.5 text-[#e08a56] animate-spin shrink-0" />
                    ) : isFailedHere ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[#e06d62] shrink-0" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-[#33413b] shrink-0" />
                    )}
                    <span className={isDone ? 'text-[#cde5d9]' : isCurrent ? 'text-[#f5c7a9]' : 'text-[#899791]'}>
                      {stage.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6a7872] mt-0.5 truncate">{stage.description}</p>
                </div>
              );
            })}
          </div>

          {createdItem?.errorMessage && (
            <p className="text-xs text-[#f29d95] bg-[#241312] border border-[#5d2b27] rounded-xl px-3 py-2">
              {createdItem.errorMessage}
            </p>
          )}

          {(createdItem?.status === 'COMPLETED' || createdItem?.status === 'FAILED') && (
            <div className="space-y-3 pt-1">
              {createdItem.status === 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => navigate(`/library/${createdItem.id}`)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4f846c] hover:bg-[#5c977d] text-white text-xs font-semibold transition-colors"
                >
                  <CheckCircle2 className="h-4 w-4" /> Open Intelligence Workspace
                </button>
              )}
              {createdItem.status === 'FAILED' && isYoutubeBlockedError(createdItem) && (
                <YoutubeFallbackPanel
                  initialText={fallbackTranscript}
                  onSubmitTranscript={async (text) => {
                    await handleRetry(text);
                  }}
                  onSwitchToUpload={() => {
                    setMode('file');
                    setCreatedItem(null);
                    setError('');
                    setShowAdvanced(false);
                  }}
                  variant="studio"
                />
              )}
              {createdItem.status === 'FAILED' && !isYoutubeBlockedError(createdItem) && (
                <button
                  type="button"
                  onClick={() => handleRetry().catch(() => {})}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#e08a56] hover:bg-[#ea9866] text-[#0b0d0e] text-xs font-semibold transition-colors"
                >
                  <RefreshCw className="h-4 w-4" /> Retry Processing
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Studio Footer — Supported Formats */}
      <div className="relative z-10 max-w-4xl w-full mx-auto pt-6 mt-6 border-t border-[#1b2220] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#7c8a84]">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="mr-1 text-[#96a69f]">Supported:</span>
          {['MP3', 'WAV', 'M4A', 'OGG', 'MP4', 'MOV', 'WebM', 'YouTube'].map((fmt) => (
            <span
              key={fmt}
              className="px-2 py-0.5 rounded-md bg-[#121816] border border-[#222d29] text-[#9eb2a9]"
            >
              {fmt}
            </span>
          ))}
          <span className="px-2 py-0.5 rounded-md bg-[#121816] border border-[#222d29] text-[#c78b67]">
            Up to 250 MB
          </span>
        </div>
        <span>Turn every recording into knowledge and action.</span>
      </div>
    </section>
  );
};
