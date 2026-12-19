import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, FileAudio, Link2, RefreshCw, UploadCloud } from 'lucide-react';
import { contentService } from '../services/mediamindApi';
import { getApiErrorMessage } from '../services/api';
import type { ContentCategory, ContentItem, SourceType } from '../types';
import { StatusBadge } from '../components/UiPrimitives';

const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.mp4', '.mov', '.webm'];
const MAX_SIZE_BYTES = 250 * 1024 * 1024;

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
      setError(`Unsupported file format. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`);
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
      if (!youtubeUrl.trim()) {
        setError('Please enter a valid YouTube URL.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await contentService.submitYoutube({
          title: title.trim() || 'YouTube Video',
          sourceUrl: youtubeUrl.trim(),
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

  const handleRetry = async () => {
    if (!createdItem) return;
    setError('');
    try {
      const res = await contentService.retry(createdItem.id, fallbackTranscript.trim() || undefined);
      setCreatedItem(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Retry failed.'));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Upload & Process Content</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload audio/video files, meeting recordings, or YouTube URLs for AI transcription and intelligence extraction.
        </p>
      </div>

      <div className="flex gap-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        <button
          type="button"
          onClick={() => setMode('file')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === 'file' ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <FileAudio className="h-4 w-4" /> Audio / Video / Meeting File
        </button>
        <button
          type="button"
          onClick={() => setMode('youtube')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === 'youtube' ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Link2 className="h-4 w-4" /> YouTube Link
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        {mode === 'file' ? (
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
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
              dragActive
                ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30'
                : 'border-slate-300 dark:border-slate-700 hover:border-brand-400'
            }`}
          >
            <UploadCloud className="h-10 w-10 mx-auto text-brand-600 dark:text-brand-400 mb-3" />
            <p className="text-sm font-medium">
              {file ? `Selected: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)` : 'Drag and drop your media file here'}
            </p>
            <p className="text-xs text-slate-500 mt-1">MP3, WAV, M4A, OGG, MP4, MOV, WebM up to 250 MB</p>
            <label className="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer">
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
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">YouTube Video URL</label>
              <input
                type="url"
                required
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">
                Optional Manual Transcript (SRT, VTT, or plain text if captions are disabled)
              </label>
              <textarea
                rows={4}
                value={fallbackTranscript}
                onChange={(e) => setFallbackTranscript(e.target.value)}
                placeholder="Paste transcript or captions here as a fallback when YouTube captions are unavailable..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Content Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Q4 Architecture Sync or Lecture 5"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ContentCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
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
            <div>
              <label className="block text-sm font-medium mb-1.5">Recording Type</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as SourceType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="AUDIO">Audio Recording</option>
                <option value="VIDEO">Video Recording</option>
                <option value="MEETING">Meeting Recording</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1.5">Folder (Optional)</label>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">Tags (comma-separated)</label>
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="architecture, sprint-4, biology"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">Description (Optional)</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Context, agenda, or study goal..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>

        {submitting && mode === 'file' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Uploading file...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-brand-600 transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          {submitting ? 'Uploading & Queuing...' : 'Upload and Process'}
        </button>
      </form>

      {createdItem && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">{createdItem.title}</h2>
              <p className="text-xs text-slate-500">{createdItem.latestJob?.currentStage || 'Queued'}</p>
            </div>
            <StatusBadge status={createdItem.status} />
          </div>

          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                createdItem.status === 'FAILED' ? 'bg-rose-500' : createdItem.status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-brand-600'
              }`}
              style={{ width: `${createdItem.latestJob?.progressPercent || 10}%` }}
            />
          </div>

          {createdItem.errorMessage && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{createdItem.errorMessage}</p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {createdItem.status === 'COMPLETED' && (
              <button
                type="button"
                onClick={() => navigate(`/library/${createdItem.id}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" /> Open Intelligence Workspace
              </button>
            )}
            {createdItem.status === 'FAILED' && (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                <RefreshCw className="h-4 w-4" /> Retry Processing
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
