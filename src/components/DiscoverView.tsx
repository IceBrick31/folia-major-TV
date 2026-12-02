import { useMemo, useState } from 'react';
import { ListPlus, Pause, Play, Search, Sparkles } from 'lucide-react';
import {
  filterTracks,
  formatSampleRate,
  PLATFORM_LABELS,
} from '../shared/catalog';
import { formatTime } from '../shared/lyrics';
import type {
  AudioOutputConfig,
  PerformanceMode,
  PlatformId,
  Track,
} from '../shared/types';
import { AlbumArtwork } from './AlbumArtwork';

interface DiscoverViewProps {
  tracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  performanceMode: PerformanceMode;
  audioConfig: AudioOutputConfig;
  connectedRemotes: number;
  onPlayTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onAddToQueue: (trackId: string) => void;
  onOpenLyrics: () => void;
}

const FILTER_TABS: Array<{ id: PlatformId | 'all'; label: string }> = [
  { id: 'all', label: '全部音源' },
  { id: 'netease', label: '网易云音乐' },
  { id: 'qq', label: 'QQ音乐' },
  { id: 'kugou', label: '酷狗音乐' },
  { id: 'soda', label: '汽水音乐' },
  { id: 'bilibili', label: 'Bilibili' },
  { id: 'nas', label: '局域网 NAS' },
  { id: 'local', label: 'U盘本地' },
];

export function DiscoverView({
  tracks,
  currentTrackId,
  isPlaying,
  performanceMode,
  audioConfig,
  connectedRemotes,
  onPlayTrack,
  onTogglePlay,
  onAddToQueue,
  onOpenLyrics,
}: DiscoverViewProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0],
    [tracks, currentTrackId]
  );

  const filteredTracks = useMemo(
    () => filterTracks(tracks, { platform: selectedPlatform, query: searchQuery }),
    [tracks, selectedPlatform, searchQuery]
  );

  return (
    <main className="max-w-[1440px] mx-auto px-8 pt-8 pb-32 space-y-10">
      {/* Dominant Focal Anchor: Hi-Res Master Feature Stage */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-8 tv-surface border border-white/10 rounded-2xl p-8 flex flex-col md:flex-row gap-8 items-center">
          <div className="w-52 h-52 md:w-60 md:h-60 rounded-xl overflow-hidden shrink-0 border border-white/15 shadow-2xl">
            <AlbumArtwork
              src={activeTrack.coverUrl}
              alt={`${activeTrack.title} 母带封面`}
              palette={activeTrack.palette}
              className="w-full h-full"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <p className="text-xs text-[#E5A93C] font-medium tracking-wide">
              当前焦点母带 · {PLATFORM_LABELS[activeTrack.platform]}
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-[#F4F2ED] [text-wrap:balance]">
              {activeTrack.title}
            </h1>
            <p className="text-base text-[#D8D4CC]">
              {activeTrack.artist}
              <span aria-hidden="true" className="mx-2 text-white/30">/</span>
              <span className="text-[#A6A29A]">{activeTrack.album}</span>
            </p>
            <div className="text-sm text-[#A6A29A] font-mono-tabular flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[#F4F2ED]">
                {formatSampleRate(activeTrack.sampleRate, activeTrack.bitDepth, activeTrack.codec)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeTrack.bitrateKbps.toLocaleString()} kbps</span>
              <span aria-hidden="true">·</span>
              <span>
                {audioConfig.hdmiPassthrough ? 'HDMI eARC 源码透传' : 'ExoPlayer PCM 解码'}
              </span>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => (isPlaying ? onTogglePlay() : onPlayTrack(activeTrack.id))}
                className="tv-focusable inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#F4F2ED] text-[#090A0F] font-semibold text-sm hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>{isPlaying ? '暂停当前母带' : '立即播放母带'}</span>
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                onClick={onOpenLyrics}
                className="tv-focusable inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/15 text-[#F4F2ED] font-medium text-sm hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#E5A93C]" />
                <span>进入大屏流体歌词</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Living Room Playback Profile Summary */}
        <aside className="lg:col-span-4 tv-surface border border-white/10 rounded-2xl p-7 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
              客厅音频链路与遥控概览
            </h2>
            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-3">
                <dt className="text-[#A6A29A]">渲染模式</dt>
                <dd className="text-[#F4F2ED] font-medium">
                  {performanceMode === 'high' ? '高配画质 · 流体背景' : '低配流畅 · 60fps 养老'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-3">
                <dt className="text-[#A6A29A]">音频采样规格</dt>
                <dd className="text-[#F4F2ED] font-mono-tabular">
                  {(audioConfig.targetSampleRate / 1000).toFixed(0)}kHz / {audioConfig.bitDepth}-bit
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-3">
                <dt className="text-[#A6A29A]">在线手机遥控器</dt>
                <dd className="text-[#F4F2ED] font-mono-tabular">
                  {connectedRemotes} 台已连接
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#A6A29A]">遥控器快捷键</dt>
                <dd className="text-[#A6A29A] text-xs font-mono-tabular">
                  方向键聚焦 · Enter 播放 · M 扫码
                </dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-[#8D8981] pt-5 leading-relaxed">
            支持方向键空间导航操作，也可点击右上角「手机扫码遥控」直接在手机微信或浏览器内搜歌、切歌与授权各平台账号。
          </p>
        </aside>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="音源平台筛选"
            className="flex items-center gap-1.5 p-1 bg-white/[0.04] border border-white/10 rounded-xl overflow-x-auto"
          >
            {FILTER_TABS.map((tab) => {
              const active = selectedPlatform === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-tv-focusable="true"
                  onClick={() => setSelectedPlatform(tab.id)}
                  className={`tv-focusable px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F4F2ED] text-[#090A0F]'
                      : 'text-[#A6A29A] hover:text-[#F4F2ED]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-80 shrink-0">
            <Search className="w-4 h-4 text-[#8D8981] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索歌名、歌手、编码或音源..."
              aria-label="搜索多平台无损曲库"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-[#F4F2ED] placeholder:text-[#7E7A72] focus:outline-none focus:border-[#E5A93C]"
            />
          </div>
        </div>

        {/* High-Legibility TV Curated Album Grid (Top 4) */}
        {selectedPlatform === 'all' && !searchQuery.trim() && (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xl font-semibold text-[#F4F2ED]">
                发烧精选专辑
              </h2>
              <span className="text-xs text-[#8D8981] font-mono-tabular">
                共 {tracks.length} 首无损曲目已就绪
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {tracks.slice(0, 4).map((track) => {
                const isCurrent = track.id === currentTrackId;
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-tv-focusable="true"
                    onClick={() => onPlayTrack(track.id)}
                    className={`tv-focusable text-left tv-surface rounded-xl p-4 border transition-colors cursor-pointer group ${
                      isCurrent ? 'border-[#E5A93C]/70' : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="aspect-square w-full rounded-lg overflow-hidden mb-3.5 border border-white/10">
                      <AlbumArtwork
                        src={track.coverUrl}
                        alt={track.title}
                        palette={track.palette}
                        className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <p className="font-semibold text-base text-[#F4F2ED] truncate">
                      {track.title}
                    </p>
                    <p className="text-xs text-[#A6A29A] truncate mt-1">
                      {track.artist}
                    </p>
                    <p className="text-xs text-[#8D8981] mt-2 font-mono-tabular truncate">
                      {PLATFORM_LABELS[track.platform]}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className={isCurrent ? 'text-[#E5A93C]' : 'text-[#C6C1B8]'}>
                        {formatSampleRate(track.sampleRate, track.bitDepth, track.codec)}
                      </span>
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Unified Multi-Platform Lossless Track Table */}
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F4F2ED]">
              {selectedPlatform === 'all' ? '全平台统一播放队列' : `${PLATFORM_LABELS[selectedPlatform]} 无损曲目`}
            </h2>
            <span className="text-xs text-[#8D8981] font-mono-tabular">
              显示 {filteredTracks.length} 首
            </span>
          </div>

          {filteredTracks.length === 0 ? (
            <div className="tv-surface border border-white/10 rounded-xl p-10 text-center space-y-3">
              <p className="text-base text-[#D8D4CC]">未找到匹配的曲目</p>
              <p className="text-sm text-[#8D8981]">
                请切换音源平台或清空搜索关键词后重试。
              </p>
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => {
                  setSelectedPlatform('all');
                  setSearchQuery('');
                }}
                className="tv-focusable px-4 py-2 text-sm font-medium bg-white/10 hover:bg-white/15 text-[#F4F2ED] rounded-lg cursor-pointer"
              >
                重置筛选条件
              </button>
            </div>
          ) : (
            <div className="tv-surface border border-white/10 rounded-xl divide-y divide-white/8 overflow-hidden">
              {filteredTracks.map((track, idx) => {
                const isCurrent = track.id === currentTrackId;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center gap-4 px-5 py-3.5 transition-colors ${
                      isCurrent ? 'bg-[#E5A93C]/10' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="w-7 text-xs font-mono-tabular text-[#8D8981] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <button
                      type="button"
                      data-tv-focusable="true"
                      onClick={() => onPlayTrack(track.id)}
                      className="tv-focusable flex-1 min-w-0 flex items-center gap-4 text-left rounded-lg py-1 px-1.5 cursor-pointer"
                    >
                      <AlbumArtwork
                        src={track.coverUrl}
                        alt={track.title}
                        palette={track.palette}
                        className="w-11 h-11 rounded-md shrink-0 border border-white/10"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isCurrent ? 'text-[#E5A93C]' : 'text-[#F4F2ED]'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs text-[#A6A29A] truncate mt-0.5">
                          {track.artist}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          {track.album}
                        </p>
                      </div>
                    </button>

                    <div className="hidden md:block text-xs text-[#A6A29A] whitespace-nowrap shrink-0">
                      {PLATFORM_LABELS[track.platform]}
                    </div>

                    <div className="hidden lg:block text-xs font-mono-tabular text-[#C6C1B8] whitespace-nowrap shrink-0 w-36 text-right">
                      {formatSampleRate(track.sampleRate, track.bitDepth, track.codec)}
                    </div>

                    <div className="text-xs font-mono-tabular text-[#8D8981] w-12 text-right shrink-0">
                      {formatTime(track.duration)}
                    </div>

                    <button
                      type="button"
                      data-tv-focusable="true"
                      aria-label={`将「${track.title}」加入待播列表`}
                      onClick={() => onAddToQueue(track.id)}
                      className="tv-focusable p-2 rounded-lg text-[#A6A29A] hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
