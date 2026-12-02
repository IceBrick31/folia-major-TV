import {
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatSampleRate, PLATFORM_LABELS } from '../shared/catalog';
import { formatTime } from '../shared/lyrics';
import type { AudioOutputConfig, Track } from '../shared/types';
import { AlbumArtwork } from './AlbumArtwork';

interface PlayerBarProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  volume: number;
  audioConfig: AudioOutputConfig;
  isLyricsView: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleLyrics: () => void;
}

export function PlayerBar({
  track,
  isPlaying,
  currentTime,
  volume,
  audioConfig,
  isLyricsView,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleLyrics,
}: PlayerBarProps) {
  const duration = Math.max(1, track.duration);
  const progressPct = Math.min(100, Math.max(0, (currentTime / duration) * 100));

  const outputLabel = audioConfig.hdmiPassthrough
    ? 'HDMI eARC 源码直通'
    : 'ExoPlayer PCM 输出';

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 tv-surface-elevated">
      {/* Interactive top scrub line */}
      <div className="w-full h-1.5 bg-white/10 relative group">
        <div
          className="h-full bg-[#E5A93C] transition-[width] duration-150"
          style={{ width: `${progressPct}%` }}
        />
        <input
          type="range"
          aria-label="播放进度条"
          min={0}
          max={duration}
          step={0.5}
          value={Math.min(duration, currentTime)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute inset-0 w-full h-4 -top-1.5 opacity-0 cursor-pointer"
        />
      </div>

      <div className="max-w-[1440px] mx-auto px-8 h-[84px] grid grid-cols-[1fr_auto_1fr] items-center gap-6">
        {/* Track Info */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onToggleLyrics}
            aria-label={isLyricsView ? '返回音乐库' : '进入沉浸歌词全屏'}
            className="tv-focusable relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-white/15 cursor-pointer"
          >
            <AlbumArtwork
              src={track.coverUrl}
              alt={`${track.title} 专辑封面`}
              palette={track.palette}
              className="w-full h-full"
            />
          </button>
          <div className="min-w-0">
            <p className="text-base font-semibold text-[#F4F2ED] truncate">
              {track.title}
            </p>
            <p className="text-xs text-[#A6A29A] truncate mt-0.5 font-mono-tabular">
              <span>{track.artist}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{PLATFORM_LABELS[track.platform]}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span className="text-[#E5A93C]">
                {formatSampleRate(track.sampleRate, track.bitDepth, track.codec)}
              </span>
            </p>
          </div>
        </div>

        {/* Center Transport Controls */}
        <div className="flex items-center gap-4">
          <span className="text-xs text-[#A6A29A] font-mono-tabular w-11 text-right">
            {formatTime(currentTime)}
          </span>
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onPrev}
            aria-label="上一曲"
            className="tv-focusable w-11 h-11 rounded-full flex items-center justify-center text-[#D8D4CC] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-5 h-5" />
          </button>
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '暂停播放' : '开始播放'}
            className="tv-focusable w-12 h-12 rounded-full flex items-center justify-center bg-[#F4F2ED] text-[#090A0F] hover:bg-white cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onNext}
            aria-label="下一曲"
            className="tv-focusable w-11 h-11 rounded-full flex items-center justify-center text-[#D8D4CC] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-5 h-5" />
          </button>
          <span className="text-xs text-[#A6A29A] font-mono-tabular w-11">
            {formatTime(duration)}
          </span>
        </div>

        {/* Right Output Signal Path + Volume + Lyrics Toggle */}
        <div className="flex items-center justify-end gap-5">
          <span className="hidden xl:inline text-xs text-[#A6A29A] whitespace-nowrap font-mono-tabular">
            {outputLabel}
          </span>

          <div className="flex items-center gap-2.5 w-32">
            <button
              type="button"
              data-tv-focusable="true"
              aria-label={volume === 0 ? '取消静音' : '静音'}
              onClick={() => onVolumeChange(volume === 0 ? 75 : 0)}
              className="tv-focusable p-1.5 rounded-md text-[#A6A29A] hover:text-white cursor-pointer"
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              aria-label="主音量调节"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="w-full accent-[#E5A93C] cursor-pointer h-1.5"
            />
          </div>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={onToggleLyrics}
            aria-label={isLyricsView ? '退出沉浸歌词' : '展开沉浸歌词'}
            className={`tv-focusable inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
              isLyricsView
                ? 'border-[#E5A93C] text-[#E5A93C] bg-[#E5A93C]/10'
                : 'border-white/15 text-[#D8D4CC] hover:text-white hover:border-white/30'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{isLyricsView ? '返回曲库' : '全屏歌词'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
