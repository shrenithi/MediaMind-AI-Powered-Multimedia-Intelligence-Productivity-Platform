import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  FileAudio,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import type { ContentItem } from '../../types';
import type { SmartChapter } from '../../utils/chapters';
import { formatTimestamp } from '../../utils/format';

export interface MediaStudioPlayerHandle {
  seekTo: (seconds: number) => void;
}

interface Props {
  content: ContentItem;
  mediaBlobUrl: string | null;
  chapters: SmartChapter[];
  activeTimeSeconds: number;
  onTimeUpdate: (seconds: number) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];
const AUDIO_BARS = [32, 55, 42, 82, 65, 95, 58, 44, 78, 92, 62, 48, 86, 68, 40, 74, 88, 52, 64, 38];

export const MediaStudioPlayer = React.forwardRef<MediaStudioPlayerHandle, Props>(
  ({ content, mediaBlobUrl, chapters, activeTimeSeconds, onTimeUpdate }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mediaElRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(content.durationSeconds || 0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [muted, setMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
      if (content.durationSeconds && content.durationSeconds > 0 && duration === 0) {
        setDuration(content.durationSeconds);
      }
    }, [content.durationSeconds, duration]);

    useEffect(() => {
      const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
      document.addEventListener('fullscreenchange', onFsChange);
      return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    const seekTo = (seconds: number) => {
      const target = Math.max(0, seconds);
      setCurrentTime(target);
      onTimeUpdate(target);

      if (mediaElRef.current) {
        mediaElRef.current.currentTime = target;
        mediaElRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      } else if (content.sourceType === 'YOUTUBE' && iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [target, true] }),
          '*'
        );
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*'
        );
        setIsPlaying(true);
      }
    };

    useImperativeHandle(ref, () => ({ seekTo }));

    const togglePlay = () => {
      if (!mediaElRef.current) return;
      if (mediaElRef.current.paused) {
        mediaElRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        mediaElRef.current.pause();
        setIsPlaying(false);
      }
    };

    const cycleSpeed = () => {
      const next = SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(playbackRate) + 1) % SPEED_OPTIONS.length];
      setPlaybackRate(next);
      if (mediaElRef.current) {
        mediaElRef.current.playbackRate = next;
      }
    };

    const toggleMute = () => {
      if (!mediaElRef.current) return;
      mediaElRef.current.muted = !muted;
      setMuted(!muted);
    };

    const toggleFullscreen = () => {
      if (!containerRef.current) return;
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };

    const effectiveTime = mediaBlobUrl ? currentTime : activeTimeSeconds;
    const effectiveDuration = duration || (chapters.length ? chapters[chapters.length - 1].endSeconds : 0);
    const activeChapter = chapters.find(
      (c) => effectiveTime >= c.startSeconds && effectiveTime <= c.endSeconds + 0.5
    ) || chapters[0];

    const isVideoFile = content.sourceType === 'VIDEO' && Boolean(mediaBlobUrl);
    const isAudioFile = content.sourceType !== 'VIDEO' && content.sourceType !== 'YOUTUBE' && Boolean(mediaBlobUrl);
    const isYoutube = content.sourceType === 'YOUTUBE' && Boolean(content.externalVideoId);

    return (
      <div
        ref={containerRef}
        className="rounded-2xl bg-[#080A0C] border border-[#2B322E] overflow-hidden shadow-xl"
      >
        <div className="relative aspect-video w-full bg-[#080A0C] flex items-center justify-center">
          {isVideoFile && (
            <video
              ref={mediaElRef as React.RefObject<HTMLVideoElement>}
              src={mediaBlobUrl!}
              onClick={togglePlay}
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(d);
              }}
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                setCurrentTime(t);
                onTimeUpdate(t);
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="w-full h-full object-contain bg-black cursor-pointer"
            />
          )}

          {isAudioFile && (
            <>
              <audio
                ref={mediaElRef as React.RefObject<HTMLAudioElement>}
                src={mediaBlobUrl!}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) setDuration(d);
                }}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  setCurrentTime(t);
                  onTimeUpdate(t);
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-[radial-gradient(ellipse_at_center,rgba(58,94,78,0.22),#080A0C_72%)]">
                <div className="flex items-end gap-1.5 h-20 mb-4" aria-hidden="true">
                  {AUDIO_BARS.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}%`, animationDelay: `${(i % 6) * 0.14}s` }}
                      className={`w-1.5 rounded-full transition-colors ${
                        isPlaying ? 'bg-[#D67845] animate-studio-bar' : 'bg-[#5A7F6D]/70'
                      }`}
                    />
                  ))}
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111417]/90 border border-[#2B322E] text-xs text-[#A8CFBB]">
                  <FileAudio className="h-3.5 w-3.5" />
                  <span>{content.originalFilename || 'Audio Recording'}</span>
                </div>
              </div>
            </>
          )}

          {isYoutube && (
            <iframe
              ref={iframeRef}
              title={content.title}
              src={`https://www.youtube-nocookie.com/embed/${content.externalVideoId}?enablejsapi=1&rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="w-full h-full border-0"
            />
          )}

          {!isVideoFile && !isAudioFile && !isYoutube && (
            <div className="flex flex-col items-center justify-center px-6 text-center">
              {content.thumbnailUrl ? (
                <img
                  src={content.thumbnailUrl}
                  alt={content.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              ) : null}
              <div className="relative z-10 flex flex-col items-center gap-2">
                <div className="h-12 w-12 rounded-2xl bg-[#191C1F] border border-[#2B322E] text-[#A8CFBB] flex items-center justify-center">
                  {content.sourceType === 'YOUTUBE' ? <Youtube className="h-6 w-6" /> : <FileAudio className="h-6 w-6" />}
                </div>
                <p className="text-sm font-medium text-[#E1E2E7]">
                  {content.status === 'COMPLETED' ? 'Transcript & Intelligence Deck' : 'Media Source Queued'}
                </p>
                <p className="text-xs text-[#A9ABAF]">Click any chapter or transcript timestamp to inspect sections.</p>
              </div>
            </div>
          )}

          {/* Custom Center Play Overlay for uploaded audio/video */}
          {(isVideoFile || isAudioFile) && !isPlaying && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Play media"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-14 w-14 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#080A0C] flex items-center justify-center shadow-lg transition-transform hover:scale-105"
            >
              <Play className="h-6 w-6 fill-current ml-0.5" />
            </button>
          )}
        </div>

        {/* Studio Bottom Control & Chapter Scrubber Bar */}
        <div className="px-4 py-3 bg-[#111417] border-t border-[#2B322E] space-y-2.5">
          {/* Chapter-segmented progress bar */}
          {chapters.length > 0 ? (
            <div
              className="w-full grid gap-1 h-1.5"
              style={{ gridTemplateColumns: `repeat(${chapters.length}, minmax(0, 1fr))` }}
              role="group"
              aria-label="Chapter timeline"
            >
              {chapters.map((ch) => {
                const isPast = effectiveTime > ch.endSeconds;
                const isCurrent = activeChapter?.index === ch.index;
                return (
                  <button
                    key={ch.index}
                    type="button"
                    onClick={() => seekTo(ch.startSeconds)}
                    title={`${ch.title} (${formatTimestamp(ch.startSeconds)})`}
                    aria-label={`Jump to chapter ${ch.index + 1}: ${ch.title}`}
                    className={`h-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-[#D67845]'
                        : isPast
                        ? 'bg-[#A8CFBB]'
                        : 'bg-[#2E3134] hover:bg-[#3A5E4E]'
                    }`}
                  />
                );
              })}
            </div>
          ) : effectiveDuration > 0 ? (
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.5}
              value={Math.min(effectiveTime, effectiveDuration)}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Seek timeline"
              className="w-full accent-[#D67845] h-1.5 bg-[#2E3134] rounded-full cursor-pointer"
            />
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              {(isVideoFile || isAudioFile) && (
                <>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="h-8 w-8 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#080A0C] flex items-center justify-center transition-colors"
                  >
                    {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="p-1.5 rounded-lg text-[#A9ABAF] hover:text-[#E1E2E7] hover:bg-[#191C1F]"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </>
              )}

              <span className="font-mono text-[#E1E2E7] tabular-nums">
                {formatTimestamp(effectiveTime)}
                <span className="text-[#717974] mx-1">/</span>
                <span className="text-[#A9ABAF]">{formatTimestamp(effectiveDuration)}</span>
              </span>

              {activeChapter && (
                <span className="hidden sm:inline-block text-[#A8CFBB] font-medium truncate max-w-[220px]">
                  Ch {activeChapter.index + 1} • {activeChapter.title}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {(isVideoFile || isAudioFile) && (
                <button
                  type="button"
                  onClick={cycleSpeed}
                  aria-label="Playback speed"
                  className="px-2.5 py-1 rounded-full bg-[#191C1F] border border-[#2B322E] text-[#E1E2E7] hover:border-[#A8CFBB] font-mono text-[11px] font-medium"
                >
                  {playbackRate}x
                </button>
              )}
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="p-1.5 rounded-lg text-[#A9ABAF] hover:text-[#E1E2E7] hover:bg-[#191C1F]"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

MediaStudioPlayer.displayName = 'MediaStudioPlayer';
