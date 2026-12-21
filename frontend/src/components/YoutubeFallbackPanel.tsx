import React, { useRef, useState } from 'react';
import { FileText, FileUp, Sparkles, Upload } from 'lucide-react';
import type { ContentItem } from '../types';

export function isYoutubeBlockedError(item?: ContentItem | null): boolean {
  if (!item || item.sourceType !== 'YOUTUBE' || item.status !== 'FAILED') {
    return false;
  }
  const msg = (item.errorMessage || '').toLowerCase();
  return (
    msg.includes('blocked automated caption') ||
    msg.includes('cloud ip') ||
    msg.includes('blocking requests from your ip') ||
    msg.includes('captions are unavailable')
  );
}

interface YoutubeFallbackPanelProps {
  initialText?: string;
  submitting?: boolean;
  onSubmitTranscript: (transcriptText: string) => Promise<void>;
  onSwitchToUpload: () => void;
  variant?: 'studio' | 'card';
}

export const YoutubeFallbackPanel: React.FC<YoutubeFallbackPanelProps> = ({
  initialText = '',
  submitting = false,
  onSubmitTranscript,
  onSwitchToUpload,
  variant = 'studio',
}) => {
  const [text, setText] = useState(initialText);
  const [localError, setLocalError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadSubtitleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError('');
    const picked = e.target.files?.[0];
    if (!picked) return;
    try {
      const content = await picked.text();
      if (!content.trim()) {
        setLocalError('Selected transcript file is empty.');
        return;
      }
      setText(content);
    } catch {
      setLocalError('Could not read the selected transcript file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleProcess = async () => {
    setLocalError('');
    const trimmed = text.trim();
    if (!trimmed) {
      setLocalError('Paste transcript text or load an .SRT / .VTT / .TXT file before retrying.');
      return;
    }
    try {
      await onSubmitTranscript(trimmed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to process transcript.');
    }
  };

  const isStudio = variant === 'studio';

  return (
    <div
      className={
        isStudio
          ? 'rounded-xl bg-[#0d1112] border border-[#2c3430] p-4 space-y-3'
          : 'rounded-xl bg-amber-50/70 dark:bg-[#141718] border border-amber-200 dark:border-[#2c3430] p-4 space-y-3'
      }
    >
      <div className="space-y-1">
        <p className={`text-xs font-semibold ${isStudio ? 'text-[#f5c7a9]' : 'text-amber-800 dark:text-[#f5c7a9]'}`}>
          Automated YouTube Captions Blocked on Cloud Server IP
        </p>
        <p className={`text-xs leading-relaxed ${isStudio ? 'text-[#9aa7a1]' : 'text-slate-600 dark:text-[#9aa7a1]'}`}>
          YouTube rejects automated caption lookups from shared cloud hosting IPs, so retrying the link alone will fail again.
          Copy the video&apos;s transcript from YouTube (&quot;...more&quot; → &quot;Show transcript&quot;), load an <code className="font-mono">.srt</code>/<code className="font-mono">.vtt</code>/<code className="font-mono">.txt</code> file, or upload your own audio/video file instead.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="youtube-recovery-transcript"
            className={`text-xs font-medium inline-flex items-center gap-1.5 ${isStudio ? 'text-[#cde0d7]' : 'text-slate-700 dark:text-[#cde0d7]'}`}
          >
            <FileText className="h-3.5 w-3.5 text-[#e08a56]" />
            Paste Transcript or Subtitle File (SRT, VTT, or Plain Text)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.srt,.vtt,text/plain,text/vtt"
            onChange={handleLoadSubtitleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={
              isStudio
                ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171e1c] border border-[#2b3732] hover:border-[#4f846c] text-[11px] font-medium text-[#b9cbc3]'
                : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#171e1c] border border-slate-300 dark:border-[#2b3732] text-[11px] font-medium text-slate-700 dark:text-[#b9cbc3]'
            }
          >
            <FileUp className="h-3 w-3" /> Load .SRT / .VTT / .TXT
          </button>
        </div>

        <textarea
          id="youtube-recovery-transcript"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste transcript text or SRT/VTT captions here..."
          className={
            isStudio
              ? 'w-full px-3 py-2 rounded-xl bg-[#090c0d] border border-[#252e2b] text-xs text-[#e3eae7] placeholder:text-[#5d6964] focus:outline-none focus:border-[#4f846c]'
              : 'w-full px-3 py-2 rounded-xl bg-white dark:bg-[#090c0d] border border-slate-300 dark:border-[#252e2b] text-xs text-slate-900 dark:text-[#e3eae7] placeholder:text-slate-400 dark:placeholder:text-[#5d6964] focus:outline-none focus:border-[#4f846c]'
          }
        />
      </div>

      {localError && (
        <p className="text-xs text-[#f29d95]">{localError}</p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={submitting || !text.trim()}
          onClick={handleProcess}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#e08a56] hover:bg-[#ea9866] disabled:opacity-50 text-[#0b0d0e] text-xs font-semibold transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {submitting ? 'Processing...' : 'Paste Transcript & Process'}
        </button>
        <button
          type="button"
          onClick={onSwitchToUpload}
          className={
            isStudio
              ? 'inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#18211e] hover:bg-[#202d28] border border-[#2f413a] text-[#cde0d7] text-xs font-medium transition-colors'
              : 'inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#18211e] hover:bg-slate-100 dark:hover:bg-[#202d28] border border-slate-300 dark:border-[#2f413a] text-slate-700 dark:text-[#cde0d7] text-xs font-medium transition-colors'
          }
        >
          <Upload className="h-3.5 w-3.5 text-[#6fb393]" /> Upload Audio/Video
        </button>
      </div>
    </div>
  );
};
