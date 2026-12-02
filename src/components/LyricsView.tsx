import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  Cpu,
  Gauge,
  ListMusic,
  Pause,
  Play,
  QrCode,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatSampleRate, PLATFORM_LABELS } from '../shared/catalog';
import {
  getDioramaPlanePose,
  getFumeCameraPose,
  splitFumeClauses,
} from '../shared/foliaStage';
import {
  formatTime,
  getActiveLyricState,
  parseTtmlOrLrc,
} from '../shared/lyrics';
import type {
  AudioOutputConfig,
  LyricLine,
  LyricTheme,
  PerformanceMode,
  Track,
} from '../shared/types';
import { AlbumArtwork } from './AlbumArtwork';
import { FoliaStageCanvas } from './FoliaStageCanvas';

interface LyricsViewProps {
  track: Track;
  currentTime: number;
  isPlaying: boolean;
  volume: number;
  performanceMode: PerformanceMode;
  lyricTheme: LyricTheme;
  audioConfig: AudioOutputConfig;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onTogglePerformanceMode: () => void;
  onChangeLyricTheme: (theme: LyricTheme) => void;
  onOpenQrModal: () => void;
  onImportLocalMedia: (payload: {
    audioFile?: File;
    lyrics?: LyricLine[];
    filename?: string;
  }) => void;
  onBack: () => void;
}

const FOLIA_THEMES: Array<{ id: LyricTheme; label: string; en: string }> = [
  { id: 'fluid', label: '流光', en: 'Lumiere' },
  { id: 'float', label: '浮名', en: 'Fume' },
  { id: 'mirror', label: '镜台', en: 'Diorama' },
];

export function LyricsView({
  track,
  currentTime,
  isPlaying,
  volume,
  performanceMode,
  lyricTheme,
  audioConfig,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onTogglePerformanceMode,
  onChangeLyricTheme,
  onOpenQrModal,
  onImportLocalMedia,
  onBack,
}: LyricsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const lyricState = useMemo(
    () => getActiveLyricState(track.lyrics, currentTime),
    [track.lyrics, currentTime]
  );

  const activeIdx = Math.max(0, lyricState.activeLineIndex);
  const activeLine = track.lyrics[activeIdx] ?? track.lyrics[0];
  const prevLine = activeIdx > 0 ? track.lyrics[activeIdx - 1] : null;
  const nextLine = activeIdx < track.lyrics.length - 1 ? track.lyrics[activeIdx + 1] : null;
  const nextNextLine = activeIdx < track.lyrics.length - 2 ? track.lyrics[activeIdx + 2] : null;

  // Compute smooth 0..1 progress across the entire active line for light-trails & camera tracking
  const lineProgress = useMemo(() => {
    if (!activeLine) return 0;
    const nextStart = nextLine ? nextLine.time : track.duration;
    const span = Math.max(1.2, nextStart - activeLine.time);
    return Math.max(0, Math.min(1, (currentTime - activeLine.time) / span));
  }, [activeLine, nextLine, track.duration, currentTime]);

  // Auto-hide HUD while listening so 100% of the viewport belongs to the Folia kinetic typography PV
  useEffect(() => {
    const wakeChrome = () => {
      setChromeVisible(true);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      if (isPlaying && !drawerOpen) {
        hideTimerRef.current = window.setTimeout(() => {
          setChromeVisible(false);
        }, 4600);
      }
    };

    wakeChrome();
    window.addEventListener('mousemove', wakeChrome);
    window.addEventListener('keydown', wakeChrome);
    return () => {
      window.removeEventListener('mousemove', wakeChrome);
      window.removeEventListener('keydown', wakeChrome);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, drawerOpen]);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    let audioFile: File | undefined;
    let parsedLyrics: LyricLine[] | undefined;

    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.lrc') || lower.endsWith('.ttml') || lower.endsWith('.xml')) {
        const text = await file.text();
        const lines = parseTtmlOrLrc(text, track.duration);
        if (lines.length > 0) parsedLyrics = lines;
      } else if (
        lower.endsWith('.mp3') ||
        lower.endsWith('.flac') ||
        lower.endsWith('.wav') ||
        lower.endsWith('.m4a') ||
        lower.endsWith('.aac') ||
        lower.endsWith('.ogg')
      ) {
        audioFile = file;
      }
    }

    if (audioFile || parsedLyrics) {
      onImportLocalMedia({
        audioFile,
        lyrics: parsedLyrics,
        filename: audioFile?.name ?? files[0].name,
      });
    }
    e.target.value = '';
  }

  /**
   * Renders Folia-Major per-character kinetic light-trail typography:
   * - 流光 (fluid): comet glow sweep + subtle horizontal glide + luminous warm halo on sung characters
   * - 浮名 (float): crisp editorial ink-to-light reveal
   * - 镜台 (mirror): crystalline white bloom
   */
  const renderKineticLine = (
    line: LyricLine,
    variant: 'lumiere' | 'fume' | 'diorama',
    overrideSlice?: { startChar: number; endChar: number }
  ) => {
    if (line.isInterlude) {
      return (
        <div className="inline-flex items-center justify-center gap-4 py-3" aria-label="前奏过渡">
          {[0, 1, 2].map((dotIdx) => (
            <span
              key={dotIdx}
              className={`w-3 h-3 rounded-full bg-[#FFF4DC] ${
                isPlaying ? 'interlude-dot' : 'opacity-45'
              }`}
              style={
                isPlaying
                  ? {
                      animationDelay: `${dotIdx * 0.28}s`,
                      boxShadow:
                        performanceMode === 'high'
                          ? `0 0 18px ${track.palette[0]}, 0 0 32px rgba(255,244,220,0.65)`
                          : 'none',
                    }
                  : undefined
              }
            />
          ))}
        </div>
      );
    }

    const words = line.words;
    if (!words || words.length === 0) {
      return <span>{line.text}</span>;
    }

    // Optional character slice for 浮名 (Fume) multi-clause split
    let charCursor = 0;
    const items = words
      .map((word, wIdx) => {
        const start = charCursor;
        charCursor += word.text.length;
        return { word, wIdx, start, end: charCursor };
      })
      .filter((item) => {
        if (!overrideSlice) return true;
        return item.end > overrideSlice.startChar && item.start < overrideSlice.endChar;
      });

    return items.map(({ word, wIdx }) => {
      const isSung = wIdx < lyricState.activeWordIndex;
      const isCurrent = wIdx === lyricState.activeWordIndex;
      const fillPct = isSung ? 100 : isCurrent ? Math.round(lyricState.wordProgress * 100) : 0;

      if (performanceMode === 'low') {
        return (
          <span
            key={wIdx}
            className={isSung || isCurrent ? 'text-[#FFFDF8]' : 'text-white/32'}
          >
            {word.text}
          </span>
        );
      }

      const glowColor =
        variant === 'lumiere'
          ? 'rgba(255, 224, 168, 0.78)'
          : variant === 'fume'
            ? 'rgba(255, 255, 255, 0.55)'
            : 'rgba(220, 236, 255, 0.72)';

      const liftY =
        isCurrent && variant === 'lumiere'
          ? -3.5 * Math.sin(lyricState.wordProgress * Math.PI)
          : isCurrent
            ? -2.0 * Math.sin(lyricState.wordProgress * Math.PI)
            : 0;

      const glideX =
        variant === 'lumiere' && !isSung && !isCurrent
          ? 4
          : isCurrent && variant === 'lumiere'
            ? (1 - lyricState.wordProgress) * 3
            : 0;

      return (
        <span
          key={wIdx}
          className="inline-block will-change-transform transition-transform duration-300 ease-out bg-clip-text text-transparent"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(255,253,246,1) 0%, rgba(255,253,246,1) ${fillPct}%, rgba(255,255,255,0.28) ${Math.min(100, fillPct + 14)}%, rgba(255,255,255,0.26) 100%)`,
            transform: `translate3d(${glideX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) scale(${isCurrent ? 1.055 : 1})`,
            filter: isCurrent
              ? `drop-shadow(0 0 22px ${glowColor}) drop-shadow(0 0 8px rgba(255,255,255,0.65))`
              : isSung
                ? `drop-shadow(0 0 10px rgba(255,244,224,0.24))`
                : 'none',
          }}
        >
          {word.text}
        </span>
      );
    });
  };

  // Precompute 浮名 (Fume) stacked poster clauses & camera rig pose
  const fumeClauses = useMemo(
    () => splitFumeClauses(activeLine?.text ?? ''),
    [activeLine?.text]
  );
  const fumeCamera = useMemo(
    () => getFumeCameraPose(activeIdx, lineProgress),
    [activeIdx, lineProgress]
  );

  // Compute character index boundaries against concatenated word tokens so spaces never shift slices
  const fumeSlices = useMemo(() => {
    const tokenStream = (activeLine?.words ?? []).map((w) => w.text).join('');
    const primaryNoSpace = fumeClauses.primary.replace(/\s+/g, '');
    const secondaryNoSpace = fumeClauses.secondary?.replace(/\s+/g, '') ?? null;
    const pLen = primaryNoSpace.length;
    const secStart =
      secondaryNoSpace && tokenStream.length > 0
        ? tokenStream.indexOf(secondaryNoSpace, Math.max(0, pLen - 1))
        : -1;
    return {
      primary: { startChar: 0, endChar: Math.max(1, pLen) },
      secondary:
        secStart >= 0 && secondaryNoSpace
          ? { startChar: secStart, endChar: secStart + secondaryNoSpace.length }
          : null,
    };
  }, [activeLine?.words, fumeClauses]);

  const duration = Math.max(1, track.duration);
  const progressPct = Math.min(100, Math.max(0, (currentTime / duration) * 100));
  const formattedLineIndex = `${String(activeIdx + 1).padStart(2, '0')} / ${String(track.lyrics.length).padStart(2, '0')}`;

  return (
    <main
      data-testid="immersive-lyrics-stage"
      data-lyric-theme={lyricTheme}
      className="fixed inset-0 z-40 w-screen h-screen overflow-hidden select-none flex flex-col"
    >
      {/* Dedicated Folia-Major PV Particle / Light-Trail / 3D Horizon Canvas */}
      <FoliaStageCanvas
        theme={lyricTheme}
        palette={track.palette}
        isPlaying={isPlaying}
        performanceMode={performanceMode}
        activeLineIndex={activeIdx}
        lineProgress={lineProgress}
      />

      {/* Hidden Local Lossless Audio / LRC / TTML Importer */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".lrc,.ttml,.xml,.mp3,.flac,.wav,.m4a,.aac,.ogg"
        onChange={handleFileSelect}
        className="hidden"
        aria-label="导入本地音频或LRC/TTML歌词文件"
      />

      {/* === AUTO-HIDING MINIMAL TOP FLOATING STRIP === */}
      <header
        className={`absolute top-0 left-0 right-0 z-30 px-8 pt-6 pb-4 flex items-center justify-between gap-4 transition-opacity duration-500 ${
          chromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onBack}
            className="tv-focusable inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/30 hover:bg-black/50 border border-white/15 text-xs font-medium text-white/90 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>退出沉浸</span>
          </button>
          <span className="hidden md:inline-block text-[11px] tracking-[0.22em] text-white/45 font-lyric-serif">
            FOLIA · 辞曲新境
          </span>
        </div>

        {/* Folia-Major 3 Signature PV Themes: 流光 / 浮名 / 镜台 */}
        <div
          role="tablist"
          aria-label="Folia 歌词动画主题"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-black/35 border border-white/15"
        >
          {FOLIA_THEMES.map((item) => {
            const active = lyricTheme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-tv-focusable="true"
                onClick={() => onChangeLyricTheme(item.id)}
                className={`tv-focusable px-4 py-1.5 text-xs font-medium rounded-full whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#0B0C12] shadow-sm'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => fileInputRef.current?.click()}
            className="tv-focusable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/30 hover:bg-black/50 border border-white/15 text-xs font-medium text-white/90 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>导入音频 / LRC</span>
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={onTogglePerformanceMode}
            className="tv-focusable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/30 hover:bg-black/50 border border-white/15 text-xs font-medium text-white/90 whitespace-nowrap cursor-pointer"
          >
            {performanceMode === 'high' ? (
              <>
                <Gauge className="w-3.5 h-3.5 text-[#F6C86E]" />
                <span>高配 PV</span>
              </>
            ) : (
              <>
                <Cpu className="w-3.5 h-3.5 text-[#F6C86E]" />
                <span>低配 60fps</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            aria-label="选句跳转"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`tv-focusable p-2 rounded-full border text-white/90 cursor-pointer ${
              drawerOpen
                ? 'bg-white text-[#0B0C12] border-white'
                : 'bg-black/30 hover:bg-black/50 border-white/15'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            aria-label="打开手机扫码遥控"
            onClick={onOpenQrModal}
            className="tv-focusable p-2 rounded-full bg-black/30 hover:bg-black/50 border border-white/15 text-white/90 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ========================================================================
          STAGE 1: 流光 (Lumiere) — Fullscreen Kinetic Light-Trail Typography PV
         ======================================================================== */}
      {lyricTheme === 'fluid' && (
        <section
          aria-label="流光全屏文字PV舞台"
          className="relative z-20 flex-1 w-full flex flex-col items-center justify-center px-10 md:px-20 xl:px-28"
        >
          {/* Subtle top poetic whisper: song & credits */}
          <div className="absolute top-22 left-1/2 -translate-x-1/2 flex items-center gap-3 text-xs tracking-[0.26em] text-white/45 font-lyric-serif whitespace-nowrap">
            <span>{track.artist}</span>
            <span className="w-6 h-px bg-white/25" />
            <span>{track.title}</span>
          </div>

          <div className="w-full max-w-[1160px] flex flex-col items-center text-center -mt-4">
            {/* Previous Line: drifting gently upward into luminous mist */}
            <div className="h-14 flex items-end justify-center mb-8 overflow-hidden">
              {prevLine && !prevLine.isInterlude && (
                <button
                  type="button"
                  onClick={() => onSeek(prevLine.time)}
                  className="font-lyric-serif text-xl md:text-2xl text-white/30 hover:text-white/65 tracking-[0.06em] transition-all duration-700 cursor-pointer"
                  style={{
                    filter: performanceMode === 'high' ? 'blur(1.4px)' : 'none',
                  }}
                >
                  {prevLine.text}
                </button>
              )}
            </div>

            {/* Active Hero Line: luminous 流光 serif typography with comet light-trail underline */}
            <div className="relative py-4 max-w-full">
              <div
                key={`lumiere-${activeIdx}`}
                className="font-lyric-serif text-4xl md:text-5xl xl:text-[62px] font-bold leading-[1.32] tracking-[0.06em] text-white [text-wrap:balance]"
              >
                {activeLine && renderKineticLine(activeLine, 'lumiere')}
              </div>

              {/* Luminous 流光 light-rail gliding directly beneath the sung syllable */}
              <div className="relative mt-6 mx-auto w-[min(640px,78vw)] h-[2px] bg-white/10 overflow-visible rounded-full">
                <div
                  className="h-full rounded-full transition-[width] duration-150"
                  style={{
                    width: `${Math.max(4, Math.round(lineProgress * 100))}%`,
                    background: `linear-gradient(90deg, transparent 0%, ${track.palette[0]} 60%, #FFF8E6 100%)`,
                    boxShadow:
                      performanceMode === 'high'
                        ? `0 0 14px ${track.palette[0]}, 0 0 28px rgba(255,248,230,0.85)`
                        : 'none',
                  }}
                />
              </div>

              {/* Poetic English / Subtitle Whisper */}
              {activeLine?.translation && (
                <p className="mt-5 font-editorial-latin italic text-lg md:text-xl xl:text-2xl text-white/68 tracking-wide">
                  {activeLine.translation}
                </p>
              )}
            </div>

            {/* Upcoming Line Echoes */}
            <div className="mt-10 space-y-3.5 min-h-[84px] flex flex-col items-center">
              {nextLine && (
                <button
                  type="button"
                  onClick={() => onSeek(nextLine.time)}
                  className="font-lyric-serif text-xl md:text-2xl text-white/38 hover:text-white/75 tracking-[0.06em] transition-all duration-500 cursor-pointer"
                  style={{
                    filter: performanceMode === 'high' ? 'blur(0.8px)' : 'none',
                  }}
                >
                  {nextLine.text}
                </button>
              )}
              {nextNextLine && (
                <button
                  type="button"
                  onClick={() => onSeek(nextNextLine.time)}
                  className="font-lyric-serif text-base md:text-lg text-white/20 hover:text-white/55 tracking-[0.06em] transition-all duration-500 cursor-pointer"
                  style={{
                    filter: performanceMode === 'high' ? 'blur(1.8px)' : 'none',
                  }}
                >
                  {nextNextLine.text}
                </button>
              )}
            </div>
          </div>

          {/* Right-edge ultra-minimal vertical lyric chapter pips */}
          <div
            aria-label="歌词段落进度"
            className={`hidden lg:flex fixed right-7 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-2.5 transition-opacity duration-500 ${
              chromeVisible ? 'opacity-90' : 'opacity-25 hover:opacity-90'
            }`}
          >
            {track.lyrics.map((l, idx) => (
              <button
                key={`${l.time}-${idx}`}
                type="button"
                aria-label={`跳转至第 ${idx + 1} 句：${l.text}`}
                onClick={() => onSeek(l.time)}
                className={`rounded-full transition-all duration-300 cursor-pointer ${
                  idx === activeIdx
                    ? 'w-1.5 h-7 bg-[#FFF4DC] shadow-[0_0_12px_rgba(255,244,220,0.85)]'
                    : 'w-1.5 h-1.5 bg-white/30 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </section>
      )}

      {/* ========================================================================
          STAGE 2: 浮名 (Fume) — Kinetic Editorial Poster / 大字报 Virtual Camera PV
         ======================================================================== */}
      {lyricTheme === 'float' && (
        <section
          aria-label="浮名大字报动态运镜舞台"
          className="relative z-20 flex-1 w-full overflow-hidden flex items-center justify-center px-10 md:px-20"
        >
          {/* Vertical Right-Margin Chinese Editorial Colophon (辞曲新境竖排题记) */}
          <aside
            aria-hidden="true"
            className="hidden md:flex absolute right-10 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-5 text-white/40 pointer-events-none"
          >
            <span className="w-px h-14 bg-white/25" />
            <span className="writing-vertical-rl font-lyric-serif text-xs tracking-[0.42em]">
              {track.title} · {track.artist}
            </span>
            <span className="w-px h-14 bg-white/25" />
          </aside>

          {/* Left-Margin Editorial Scene Stamp */}
          <aside
            aria-hidden="true"
            className="hidden md:flex absolute left-10 top-1/2 -translate-y-1/2 z-20 flex-col items-start gap-3 text-white/40 pointer-events-none"
          >
            <span className="font-mono-tabular text-xs tracking-[0.24em] text-[#F6C86E]/80">
              {formattedLineIndex}
            </span>
            <span className="w-10 h-px bg-white/25" />
            <span className="font-editorial-latin italic text-xs tracking-[0.18em]">
              FUME · PV
            </span>
          </aside>

          {/* Virtual Camera Rig: pans, zooms & tilts smoothly as each phrase activates */}
          <div
            className="relative w-full max-w-[1100px] min-h-[520px] flex flex-col justify-center will-change-transform transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform:
                performanceMode === 'high'
                  ? `translate3d(${fumeCamera.xPx}px, ${fumeCamera.yPx}px, 0) scale(${fumeCamera.scale}) rotate(${fumeCamera.rotateDeg}deg)`
                  : 'none',
            }}
          >
            {/* Layer 0: Oversized Ghosted Songti Watermark Typography (大字报背景巨字) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-visible"
            >
              <span
                className="font-lyric-serif font-black text-[220px] xl:text-[290px] leading-none tracking-[0.12em] text-white/[0.065] whitespace-nowrap transition-all duration-1000"
                style={{
                  transform: `translate3d(${(-fumeCamera.xPx * 1.4).toFixed(1)}px, ${(-fumeCamera.yPx * 1.2).toFixed(1)}px, 0)`,
                }}
              >
                {fumeClauses.watermark}
              </span>
            </div>

            {/* Layer 1: Receding Previous Line Ghost Layer (叠层回响) */}
            {prevLine && !prevLine.isInterlude && (
              <div
                aria-hidden="true"
                className={`relative z-10 mb-5 font-lyric-serif text-2xl md:text-3xl font-semibold tracking-[0.1em] text-white/22 transition-all duration-700 ${
                  fumeCamera.align === 'right'
                    ? 'text-left pl-4'
                    : fumeCamera.align === 'left'
                      ? 'text-right pr-4'
                      : 'text-center'
                }`}
                style={{
                  filter: performanceMode === 'high' ? 'blur(1.2px)' : 'none',
                }}
              >
                {prevLine.text}
              </div>
            )}

            {/* Layer 2: Hero Multi-Layer Stacked Editorial Poster Clauses */}
            <div
              className={`relative z-20 flex flex-col gap-3 ${
                fumeCamera.align === 'left'
                  ? 'items-start text-left pl-2 md:pl-8'
                  : fumeCamera.align === 'right'
                    ? 'items-end text-right pr-2 md:pr-8'
                    : 'items-center text-center'
              }`}
            >
              {/* Thin framing architectural rule */}
              <div className="flex items-center gap-3 mb-2">
                <span className="w-12 h-px bg-[#F6C86E]/75" />
                <span className="text-[11px] tracking-[0.28em] text-white/55 uppercase font-mono-tabular">
                  {formatTime(activeLine?.time ?? 0)}
                </span>
              </div>

              {activeLine?.isInterlude ? (
                <div className="py-6">{renderKineticLine(activeLine, 'fume')}</div>
              ) : (
                <>
                  {/* Primary Oversized Poster Headline */}
                  <div className="font-lyric-serif font-black text-5xl md:text-6xl xl:text-[74px] leading-[1.18] tracking-[0.06em] text-white drop-shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
                    {activeLine && renderKineticLine(activeLine, 'fume', fumeSlices.primary)}
                  </div>

                  {/* Asymmetric Staggered Secondary Clause */}
                  {fumeClauses.secondary && fumeSlices.secondary && activeLine && (
                    <div
                      className={`font-lyric-serif font-bold text-4xl md:text-5xl xl:text-[58px] leading-[1.24] tracking-[0.08em] text-white/95 mt-1 ${
                        fumeCamera.align === 'left'
                          ? 'pl-8 md:pl-16'
                          : fumeCamera.align === 'right'
                            ? 'pr-8 md:pr-16'
                            : 'pl-6'
                      }`}
                    >
                      {renderKineticLine(activeLine, 'fume', fumeSlices.secondary)}
                    </div>
                  )}
                </>
              )}

              {/* Editorial Italic Translation & Hairline */}
              {activeLine?.translation && (
                <p className="mt-5 font-editorial-latin italic text-lg md:text-2xl text-white/68 max-w-3xl tracking-wide">
                  {activeLine.translation}
                </p>
              )}
            </div>

            {/* Layer 3: Subtle Preview of Next Cue */}
            {nextLine && (
              <div
                className={`relative z-10 mt-10 flex items-center gap-3 ${
                  fumeCamera.align === 'left'
                    ? 'justify-start pl-2 md:pl-8'
                    : fumeCamera.align === 'right'
                      ? 'justify-end pr-2 md:pr-8'
                      : 'justify-center'
                }`}
              >
                <span className="text-[10px] tracking-[0.24em] text-white/35 uppercase font-mono-tabular">
                  NEXT
                </span>
                <button
                  type="button"
                  onClick={() => onSeek(nextLine.time)}
                  className="font-lyric-serif text-lg md:text-xl text-white/38 hover:text-white/80 tracking-[0.08em] transition-colors cursor-pointer"
                >
                  {nextLine.text}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ========================================================================
          STAGE 3: 镜台 (Diorama) — 3D Spatial Camera Fly-Through & Mirror Stage
         ======================================================================== */}
      {lyricTheme === 'mirror' && (
        <section
          aria-label="镜台三维空间运镜与倒影舞台"
          className="relative z-20 flex-1 w-full overflow-hidden flex items-center justify-center"
          style={{
            perspective: performanceMode === 'high' ? '1050px' : 'none',
            perspectiveOrigin: '50% 48%',
          }}
        >
          {/* 3D Camera World Container: gently banks & drifts along the spatial corridor */}
          <div
            className="relative w-full h-full flex items-center justify-center will-change-transform transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transformStyle: performanceMode === 'high' ? 'preserve-3d' : 'flat',
              transform:
                performanceMode === 'high'
                  ? `rotateY(${(((activeIdx % 3) - 1) * 4.5).toFixed(1)}deg) rotateX(${(2.4 - lineProgress * 1.4).toFixed(1)}deg)`
                  : 'none',
            }}
          >
            {track.lyrics.map((line, lineIdx) => {
              const rel = lineIdx - activeIdx;
              const pose = getDioramaPlanePose(rel, lineProgress, performanceMode);
              if (!pose.visible) return null;

              const isFocal = rel === 0;

              return (
                <div
                  key={`${line.time}-${lineIdx}`}
                  className="absolute inset-x-0 flex flex-col items-center justify-center px-10 text-center transition-[transform,opacity,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    top: '44%',
                    transform:
                      performanceMode === 'high'
                        ? `translate3d(${pose.xPx}px, ${pose.yPx}px, ${pose.zPx}px) scale(${pose.scale})`
                        : `translateY(${pose.yPx}px) scale(${pose.scale})`,
                    opacity: pose.opacity,
                    filter: pose.blurPx > 0 ? `blur(${pose.blurPx}px)` : 'none',
                    pointerEvents: isFocal || rel === 1 ? 'auto' : 'none',
                    zIndex: isFocal ? 30 : 20 - Math.abs(rel),
                  }}
                >
                  {/* Floating 3D Lyric Plane */}
                  <button
                    type="button"
                    onClick={() => onSeek(line.time)}
                    className="group max-w-5xl cursor-pointer focus:outline-none"
                  >
                    <div
                      className={`font-lyric-serif leading-[1.28] tracking-[0.08em] [text-wrap:balance] ${
                        isFocal
                          ? 'text-4xl md:text-5xl xl:text-[58px] font-bold text-white'
                          : 'text-2xl md:text-3xl xl:text-[38px] font-semibold text-white/75 group-hover:text-white'
                      }`}
                    >
                      {isFocal ? renderKineticLine(line, 'diorama') : line.text}
                    </div>

                    {isFocal && line.translation && (
                      <p className="mt-3.5 font-editorial-latin italic text-base md:text-xl text-white/65 tracking-wide">
                        {line.translation}
                      </p>
                    )}
                  </button>

                  {/* Authentic Mirror Stage Reflection Plane (镜台水面/镜面倒影) beneath the active 3D plane */}
                  {isFocal && !line.isInterlude && performanceMode === 'high' && (
                    <div
                      aria-hidden="true"
                      className="mt-4 max-w-5xl pointer-events-none select-none opacity-38 -scale-y-100 blur-[1.6px]"
                      style={{
                        maskImage:
                          'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 55%, transparent 96%)',
                        WebkitMaskImage:
                          'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 55%, transparent 96%)',
                      }}
                    >
                      <div className="font-lyric-serif text-4xl md:text-5xl xl:text-[58px] font-bold leading-[1.28] tracking-[0.08em] text-[#F4ECDF] [text-wrap:balance]">
                        {line.text}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* === OPTIONAL SLIDE-IN LYRIC JUMP DRAWER (cleanly hidden until toggled) === */}
      {drawerOpen && (
        <aside
          aria-label="歌词选句跳转"
          className="fixed top-20 right-8 bottom-24 z-40 w-[340px] max-w-[85vw] rounded-2xl bg-[#0D0F18]/88 backdrop-blur-xl border border-white/15 p-4 flex flex-col shadow-2xl"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="text-xs font-medium text-white/80 tracking-wider">
              词句跳转 · {track.lyrics.length} 句
            </span>
            <button
              type="button"
              aria-label="关闭选句列表"
              onClick={() => setDrawerOpen(false)}
              className="p-1 rounded-full text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto mt-2 space-y-1 pr-1">
            {track.lyrics.map((l, idx) => {
              const current = idx === activeIdx;
              return (
                <button
                  key={`${l.time}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSeek(l.time);
                    setDrawerOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer flex items-baseline gap-3 ${
                    current
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-white/65 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] text-white/40 shrink-0">
                    {formatTime(l.time)}
                  </span>
                  <span className="truncate font-lyric-serif">
                    {l.isInterlude ? '前奏 · Interlude' : l.text}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* === ULTRA-MINIMAL FOLIA BOTTOM WHISPER HUD (never steals the PV stage) === */}
      <footer
        className={`relative z-30 w-full px-8 pb-6 pt-3 transition-opacity duration-500 ${
          chromeVisible ? 'opacity-100' : 'opacity-20 hover:opacity-100'
        }`}
      >
        <div className="max-w-[1280px] mx-auto flex flex-col gap-2.5">
          {/* Razor-thin full-width PV timeline scrub bar */}
          <div className="relative h-1.5 bg-white/15 rounded-full overflow-hidden group cursor-pointer">
            <div
              className="h-full bg-white/90 rounded-full transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
            <input
              type="range"
              aria-label="沉浸播放进度条"
              min={0}
              max={duration}
              step={0.2}
              value={Math.min(duration, currentTime)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            {/* Compact Bottom-Left Track Whisper (36px cover — never blocks the PV!) */}
            <div className="flex items-center gap-3 min-w-0">
              <AlbumArtwork
                src={track.coverUrl}
                alt={`${track.title} 封面`}
                palette={track.palette}
                className="w-9 h-9 rounded-lg shrink-0 shadow-md"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white/92 truncate">
                  {track.title}
                  <span className="mx-2 text-white/35 font-normal">·</span>
                  <span className="text-white/70 font-normal">{track.artist}</span>
                </p>
                <p className="text-[11px] text-white/48 font-mono-tabular truncate">
                  {track.credits ? `${track.credits} · ` : ''}
                  {PLATFORM_LABELS[track.platform]} ·{' '}
                  {formatSampleRate(track.sampleRate, track.bitDepth, track.codec)} ·{' '}
                  {audioConfig.hdmiPassthrough ? 'HDMI eARC' : 'PCM'}
                </p>
              </div>
            </div>

            {/* Center Compact Borderless Transport */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[11px] font-mono-tabular text-white/55">
                {formatTime(currentTime)}
              </span>
              <button
                type="button"
                data-tv-focusable="true"
                aria-label="上一曲"
                onClick={onPrev}
                className="tv-focusable p-2 rounded-full text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                onClick={onTogglePlay}
                className="tv-focusable w-10 h-10 rounded-full bg-white text-[#0B0C12] hover:bg-white/95 flex items-center justify-center shadow-lg cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                aria-label="下一曲"
                onClick={onNext}
                className="tv-focusable p-2 rounded-full text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
              <span className="text-[11px] font-mono-tabular text-white/55">
                {formatTime(duration)}
              </span>
            </div>

            {/* Right Minimal Volume */}
            <div className="hidden sm:flex items-center gap-2 w-28 justify-end">
              <button
                type="button"
                data-tv-focusable="true"
                aria-label={volume === 0 ? '取消静音' : '静音'}
                onClick={() => onVolumeChange(volume === 0 ? 78 : 0)}
                className="tv-focusable p-1.5 rounded-full text-white/65 hover:text-white cursor-pointer"
              >
                {volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                aria-label="沉浸音量调节"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-20 accent-white h-1 cursor-pointer opacity-75 hover:opacity-100"
              />
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
