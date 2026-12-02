import { useState } from 'react';
import { Check, Copy, Cpu, Gauge, Speaker } from 'lucide-react';
import { ANDROID_BLUEPRINT_FILES } from '../shared/androidBlueprint';
import type { AudioOutputConfig, PerformanceMode } from '../shared/types';

interface SettingsViewProps {
  performanceMode: PerformanceMode;
  audioConfig: AudioOutputConfig;
  onChangePerformanceMode: (mode: PerformanceMode) => void;
  onUpdateAudioConfig: (patch: Partial<AudioOutputConfig>) => void;
}

export function SettingsView({
  performanceMode,
  audioConfig,
  onChangePerformanceMode,
  onUpdateAudioConfig,
}: SettingsViewProps) {
  const [selectedFileId, setSelectedFileId] = useState(ANDROID_BLUEPRINT_FILES[0].id);
  const [copied, setCopied] = useState(false);

  const selectedFile =
    ANDROID_BLUEPRINT_FILES.find((f) => f.id === selectedFileId) ??
    ANDROID_BLUEPRINT_FILES[0];

  function handleCopyCode() {
    navigator.clipboard?.writeText(selectedFile.code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <main className="max-w-[1440px] mx-auto px-8 pt-8 pb-32 space-y-10">
      <header className="space-y-2 max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-[#F4F2ED] tracking-tight">
          画质性能与 Hi-Res 源码透传设置
        </h1>
        <p className="text-sm text-[#A6A29A] leading-relaxed">
          兼顾旗舰 4K 电视与 Android 5.0 老机顶盒：可一键关闭流体 Canvas 与毛玻璃模糊以锁定 60 帧，并配置 Media3 ExoPlayer HDMI eARC 源码直通参数。
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 1. Performance Mode Card */}
        <section className="tv-surface border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <Gauge className="w-5 h-5 text-[#E5A93C]" />
            <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
              画质与老电视性能自适应（PerformanceMode）
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              data-tv-focusable="true"
              aria-pressed={performanceMode === 'high'}
              onClick={() => onChangePerformanceMode('high')}
              className={`tv-focusable text-left p-5 rounded-xl border cursor-pointer ${
                performanceMode === 'high'
                  ? 'border-[#E5A93C] bg-[#E5A93C]/10'
                  : 'border-white/10 hover:border-white/25'
              }`}
            >
              <p className="text-base font-semibold text-[#F4F2ED]">高配画质模式</p>
              <p className="text-xs text-[#A6A29A] mt-2 leading-relaxed">
                开启 Apple Music 风格动态流体网格背景、逐字弹性辉光歌词与全局毛玻璃质感，适合中高端 Android TV 与 Shield TV。
              </p>
            </button>

            <button
              type="button"
              data-tv-focusable="true"
              aria-pressed={performanceMode === 'low'}
              onClick={() => onChangePerformanceMode('low')}
              className={`tv-focusable text-left p-5 rounded-xl border cursor-pointer ${
                performanceMode === 'low'
                  ? 'border-[#E5A93C] bg-[#E5A93C]/10'
                  : 'border-white/10 hover:border-white/25'
              }`}
            >
              <p className="text-base font-semibold text-[#F4F2ED]">低配流畅 / 养老模式</p>
              <p className="text-xs text-[#A6A29A] mt-2 leading-relaxed">
                彻底停止 Canvas 动态渲染并移除 CSS backdrop-filter 模糊，替换为静态暗色主调背景，1GB 内存老电视也能稳定 60fps。
              </p>
            </button>
          </div>

          <div className="pt-3 border-t border-white/8 space-y-3">
            <p className="text-xs font-medium text-[#A6A29A]">
              Android 5.0 ~ 7.0 兼容打包内核（APK Flavor）
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => onUpdateAudioConfig({ webViewFlavor: 'standard' })}
                className={`tv-focusable px-4 py-2.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  audioConfig.webViewFlavor === 'standard'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#F4F2ED]'
                    : 'border-white/12 text-[#A6A29A] hover:text-white'
                }`}
              >
                标准版 · 系统 WebView（体积小）
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => onUpdateAudioConfig({ webViewFlavor: 'geckoview_legacy' })}
                className={`tv-focusable px-4 py-2.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  audioConfig.webViewFlavor === 'geckoview_legacy'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#F4F2ED]'
                    : 'border-white/12 text-[#A6A29A] hover:text-white'
                }`}
              >
                兼容版 · 内置 GeckoView（Android 5+）
              </button>
            </div>
          </div>
        </section>

        {/* 2. Hi-Res Audio Engine & HDMI Passthrough */}
        <section className="tv-surface border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <Speaker className="w-5 h-5 text-[#E5A93C]" />
            <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
              Media3 ExoPlayer Hi-Res 音频输出
            </h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-4">
              <div>
                <p className="text-sm font-medium text-[#F4F2ED]">
                  HDMI eARC / ARC 源码直通（Passthrough）
                </p>
                <p className="text-xs text-[#8D8981] mt-0.5">
                  绕过 Android AudioFlinger 48kHz 强制重采样，直出至外接功放与回音壁
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={audioConfig.hdmiPassthrough}
                data-tv-focusable="true"
                onClick={() =>
                  onUpdateAudioConfig({ hdmiPassthrough: !audioConfig.hdmiPassthrough })
                }
                className={`tv-focusable px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  audioConfig.hdmiPassthrough
                    ? 'bg-[#E5A93C] text-[#090A0F]'
                    : 'bg-white/10 text-[#A6A29A]'
                }`}
              >
                {audioConfig.hdmiPassthrough ? '已开启直通' : '已关闭'}
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-[#A6A29A] mb-2">目标采样率上限</p>
              <div className="grid grid-cols-4 gap-2">
                {([48000, 96000, 192000, 384000] as const).map((sr) => (
                  <button
                    key={sr}
                    type="button"
                    data-tv-focusable="true"
                    onClick={() => onUpdateAudioConfig({ targetSampleRate: sr })}
                    className={`tv-focusable py-2 text-xs font-mono-tabular rounded-lg border cursor-pointer ${
                      audioConfig.targetSampleRate === sr
                        ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#F4F2ED]'
                        : 'border-white/12 text-[#A6A29A] hover:text-white'
                    }`}
                  >
                    {sr / 1000} kHz
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#A6A29A] mb-2">AudioTrack 量化位深</p>
              <div className="grid grid-cols-3 gap-2">
                {([16, 24, 32] as const).map((bits) => (
                  <button
                    key={bits}
                    type="button"
                    data-tv-focusable="true"
                    onClick={() => onUpdateAudioConfig({ bitDepth: bits })}
                    className={`tv-focusable py-2 text-xs font-mono-tabular rounded-lg border cursor-pointer ${
                      audioConfig.bitDepth === bits
                        ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#F4F2ED]'
                        : 'border-white/12 text-[#A6A29A] hover:text-white'
                    }`}
                  >
                    {bits}-bit {bits === 32 ? 'Float' : 'PCM'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 3. Android TV Native Shell & APK Build Blueprint */}
      <section className="tv-surface border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Cpu className="w-5 h-5 text-[#E5A93C]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
                Android TV 原生 APK 工程源码（阶段四 / 阶段五已就绪）
              </h2>
              <p className="text-xs text-[#8D8981] mt-0.5">
                已同步生成于工程目录 /android-tv/ 下，可直接导入 Android Studio 编译 32/64 位双架构 APK。
              </p>
            </div>
          </div>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={handleCopyCode}
            className="tv-focusable inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-[#D8D4CC] hover:text-white hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? '已复制当前源码' : '复制当前文件'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {ANDROID_BLUEPRINT_FILES.map((file) => (
            <button
              key={file.id}
              type="button"
              data-tv-focusable="true"
              onClick={() => setSelectedFileId(file.id)}
              className={`tv-focusable px-3.5 py-2 text-xs font-mono-tabular rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFile.id === file.id
                  ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F4F2ED]'
                  : 'border-white/10 text-[#A6A29A] hover:text-white'
              }`}
            >
              {file.filename}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-xs text-[#C6C1B8]">
            <span className="text-[#E5A93C] font-medium">{selectedFile.phase}</span>
            <span aria-hidden="true" className="mx-2 text-white/30">·</span>
            <span>{selectedFile.summary}</span>
          </p>
          <pre className="p-4 rounded-xl bg-[#07080D] border border-white/10 overflow-x-auto text-xs font-mono-tabular text-[#D8D4CC] leading-relaxed max-h-[340px]">
            <code>{selectedFile.code}</code>
          </pre>
        </div>
      </section>
    </main>
  );
}
