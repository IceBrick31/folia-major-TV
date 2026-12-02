import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  CornerDownLeft,
  Disc3,
  HardDrive,
  Pause,
  Play,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Sliders,
  Tv,
  UserCheck,
  Volume2,
} from 'lucide-react';
import {
  filterTracks,
  formatSampleRate,
  PLATFORM_LABELS,
  validateNasSourceInput,
} from '../shared/catalog';
import { formatTime } from '../shared/lyrics';
import type { DpadDirection, PlatformAccount, PlatformId } from '../shared/types';
import { useSyncedState } from '../hooks/useSyncedState';
import { AlbumArtwork } from './AlbumArtwork';

type MobileTab = 'control' | 'search' | 'accounts' | 'nas';

export function MobileRemoteApp() {
  const { serverState, wsConnected, toast, showToast, sendCommand, refreshState } =
    useSyncedState('remote');
  const [activeTab, setActiveTab] = useState<MobileTab>('control');
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<PlatformId | 'all'>('all');
  const [cookieDrafts, setCookieDrafts] = useState<Record<string, string>>({});
  const [nasName, setNasName] = useState('');
  const [nasProtocol, setNasProtocol] = useState<'smb' | 'webdav' | 'usb'>('smb');
  const [nasEndpoint, setNasEndpoint] = useState('');
  const [nasError, setNasError] = useState<string | null>(null);

  const currentTrack = useMemo(
    () =>
      serverState.tracks.find((t) => t.id === serverState.playback.currentTrackId) ??
      serverState.tracks[0],
    [serverState.tracks, serverState.playback.currentTrackId]
  );

  const searchResults = useMemo(
    () => filterTracks(serverState.tracks, { platform: platformFilter, query }),
    [serverState.tracks, platformFilter, query]
  );

  function sendDpad(direction: DpadDirection) {
    sendCommand({ type: 'remote:dpad', direction });
  }

  async function quickAuthorizePlatform(platform: PlatformAccount) {
    const cookieVal = (cookieDrafts[platform.id] ?? '').trim();
    const res = await fetch(`/api/platforms/${platform.id}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        cookieVal.length >= 8
          ? { mode: 'cookie', cookie: cookieVal }
          : { mode: 'qr' }
      ),
    });
    if (res.ok) {
      setCookieDrafts((prev) => ({ ...prev, [platform.id]: '' }));
      await refreshState();
      showToast(`${platform.name} 已在手机端完成授权并同步至电视`, 'success');
    } else {
      const data = (await res.json()) as { error?: string };
      showToast(data.error ?? '授权失败', 'error');
    }
  }

  async function handleAddNas(e: FormEvent) {
    e.preventDefault();
    setNasError(null);
    const v = validateNasSourceInput({
      name: nasName,
      protocol: nasProtocol,
      endpoint: nasEndpoint,
    });
    if (!v.valid) {
      setNasError(v.error ?? '输入格式不正确');
      return;
    }
    const res = await fetch('/api/nas/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: nasName.trim(),
        protocol: nasProtocol,
        endpoint: nasEndpoint.trim(),
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNasError(data.error ?? '挂载失败');
      return;
    }
    setNasName('');
    setNasEndpoint('');
    await refreshState();
    showToast('已同步新增 NAS 存储源至电视端', 'success');
  }

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#F4F2ED] flex flex-col">
      {/* Compact Sticky Top Bar (<= 52px to stay well within 15% mobile sticky cap together with bottom nav) */}
      <header className="sticky top-0 z-30 h-[52px] px-4 bg-[#0E1018]/95 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Tv className="w-4 h-4 text-[#E5A93C] shrink-0" />
          <span className="font-display text-sm font-bold truncate">
            Folia-Major 手机遥控
          </span>
        </div>

        <a
          href="/"
          className="text-xs font-medium text-[#E5A93C] hover:underline whitespace-nowrap shrink-0 min-h-[44px] flex items-center px-2"
        >
          返回电视大屏
        </a>
      </header>

      {/* Main Scrollable Viewport (responsive: thumb-friendly on mobile, balanced container on desktop) */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pt-5 pb-24">
        {activeTab === 'control' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Now Playing Card */}
            <section className="lg:col-span-7 bg-[#12141C] border border-white/10 rounded-2xl p-5 space-y-5">
              <div className="flex items-center gap-4">
                <AlbumArtwork
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  palette={currentTrack.palette}
                  className="w-20 h-20 rounded-xl shrink-0 border border-white/15"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#E5A93C] font-medium">
                    {wsConnected ? '电视端已实时同步' : '正在连接电视端...'}
                  </p>
                  <h1 className="font-display text-lg font-bold text-[#F4F2ED] truncate mt-0.5">
                    {currentTrack.title}
                  </h1>
                  <p className="text-xs text-[#A6A29A] truncate mt-0.5">
                    {currentTrack.artist} · {PLATFORM_LABELS[currentTrack.platform]}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-[#8D8981] mt-1">
                    {formatSampleRate(
                      currentTrack.sampleRate,
                      currentTrack.bitDepth,
                      currentTrack.codec
                    )}
                  </p>
                </div>
              </div>

              {/* Scrub Progress */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  aria-label="遥控播放进度"
                  min={0}
                  max={Math.max(1, currentTrack.duration)}
                  value={Math.min(currentTrack.duration, serverState.playback.currentTime)}
                  onChange={(e) =>
                    sendCommand({ type: 'playback:seek', time: Number(e.target.value) })
                  }
                  className="w-full accent-[#E5A93C] h-2 cursor-pointer"
                />
                <div className="flex justify-between text-xs font-mono-tabular text-[#8D8981]">
                  <span>{formatTime(serverState.playback.currentTime)}</span>
                  <span>{formatTime(currentTrack.duration)}</span>
                </div>
              </div>

              {/* Transport Controls (>=48px touch targets) */}
              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  aria-label="电视上一曲"
                  onClick={() => sendCommand({ type: 'playback:prev' })}
                  className="min-w-[48px] min-h-[48px] rounded-full bg-white/[0.06] flex items-center justify-center text-[#F4F2ED] active:scale-95 cursor-pointer"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label={serverState.playback.isPlaying ? '暂停电视播放' : '开始电视播放'}
                  onClick={() => sendCommand({ type: 'playback:toggle' })}
                  className="min-w-[60px] min-h-[60px] rounded-full bg-[#E5A93C] text-[#090A0F] flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  {serverState.playback.isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="电视下一曲"
                  onClick={() => sendCommand({ type: 'playback:next' })}
                  className="min-w-[48px] min-h-[48px] rounded-full bg-white/[0.06] flex items-center justify-center text-[#F4F2ED] active:scale-95 cursor-pointer"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-3 pt-2 border-t border-white/8">
                <Volume2 className="w-4 h-4 text-[#A6A29A] shrink-0" />
                <input
                  type="range"
                  aria-label="调节电视音量"
                  min={0}
                  max={100}
                  value={serverState.playback.volume}
                  onChange={(e) =>
                    sendCommand({ type: 'playback:volume', volume: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#E5A93C] h-2 cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#A6A29A] w-9 text-right">
                  {serverState.playback.volume}%
                </span>
              </div>

              {/* Quick TV Screen Actions */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    sendCommand({
                      type: 'ui:setView',
                      view: serverState.activeView === 'lyrics' ? 'discover' : 'lyrics',
                    })
                  }
                  className="min-h-[44px] px-3 py-2.5 text-xs font-medium rounded-xl border border-white/12 bg-white/[0.04] text-[#F4F2ED] cursor-pointer"
                >
                  {serverState.activeView === 'lyrics' ? '电视切回曲库' : '电视展开沉浸歌词'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    sendCommand({
                      type: 'settings:performanceMode',
                      mode: serverState.performanceMode === 'high' ? 'low' : 'high',
                    })
                  }
                  className="min-h-[44px] px-3 py-2.5 text-xs font-medium rounded-xl border border-white/12 bg-white/[0.04] text-[#F4F2ED] cursor-pointer"
                >
                  {serverState.performanceMode === 'high'
                    ? '切至低配 60fps 模式'
                    : '切回高配画质模式'}
                </button>
              </div>

              {/* Folia-Major Lyric Theme Remote Switcher */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-[#8D8981]">切换大屏 Folia-Major 歌词主题</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'fluid', label: '流光 Lumiere' },
                      { id: 'float', label: '浮名 Fume' },
                      { id: 'mirror', label: '镜台 3D' },
                    ] as const
                  ).map((item) => {
                    const active = (serverState.lyricTheme ?? 'fluid') === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          sendCommand({ type: 'settings:lyricTheme', theme: item.id });
                          sendCommand({ type: 'ui:setView', view: 'lyrics' });
                        }}
                        className={`min-h-[44px] text-xs font-medium rounded-xl cursor-pointer ${
                          active
                            ? 'bg-[#F4F2ED] text-[#090A0F]'
                            : 'bg-white/[0.05] border border-white/10 text-[#C6C1B8]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Virtual TV D-Pad Remote */}
            <section className="lg:col-span-5 bg-[#12141C] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#F4F2ED]">
                虚拟电视遥控方向键
              </h2>
              <div className="grid grid-cols-3 gap-2.5 max-w-[240px] mx-auto">
                <div />
                <button
                  type="button"
                  aria-label="遥控器上方向"
                  onClick={() => sendDpad('up')}
                  className="min-h-[52px] rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center active:bg-[#E5A93C] active:text-[#090A0F] cursor-pointer"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
                <div />
                <button
                  type="button"
                  aria-label="遥控器左方向"
                  onClick={() => sendDpad('left')}
                  className="min-h-[52px] rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center active:bg-[#E5A93C] active:text-[#090A0F] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="遥控器确认键"
                  onClick={() => sendDpad('enter')}
                  className="min-h-[52px] rounded-xl bg-[#E5A93C] text-[#090A0F] text-xs font-bold flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  OK
                </button>
                <button
                  type="button"
                  aria-label="遥控器右方向"
                  onClick={() => sendDpad('right')}
                  className="min-h-[52px] rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center active:bg-[#E5A93C] active:text-[#090A0F] cursor-pointer"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="遥控器返回键"
                  onClick={() => sendDpad('back')}
                  className="min-h-[48px] rounded-xl bg-white/[0.05] border border-white/10 text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <CornerDownLeft className="w-4 h-4" />
                  <span>返回</span>
                </button>
                <button
                  type="button"
                  aria-label="遥控器下方向"
                  onClick={() => sendDpad('down')}
                  className="min-h-[52px] rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center active:bg-[#E5A93C] active:text-[#090A0F] cursor-pointer"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <div />
              </div>
            </section>
          </div>
        )}

        {activeTab === 'search' && (
          <section className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8D8981] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="手机搜索网易云 / QQ / 酷狗 / 汽水 / NAS 曲目..."
                aria-label="手机端搜索曲目"
                className="w-full min-h-[46px] pl-10 pr-4 text-sm bg-[#12141C] border border-white/12 rounded-xl text-[#F4F2ED] placeholder:text-[#7E7A72] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                ['all', 'netease', 'qq', 'kugou', 'soda', 'bilibili', 'nas', 'local'] as const
              ).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setPlatformFilter(pid)}
                  className={`min-h-[40px] px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                    platformFilter === pid
                      ? 'bg-[#F4F2ED] text-[#090A0F]'
                      : 'bg-[#12141C] border border-white/10 text-[#A6A29A]'
                  }`}
                >
                  {pid === 'all' ? '全部音源' : PLATFORM_LABELS[pid]}
                </button>
              ))}
            </div>

            <div className="bg-[#12141C] border border-white/10 rounded-2xl divide-y divide-white/8 overflow-hidden">
              {searchResults.map((track) => {
                const isCurrent = track.id === serverState.playback.currentTrackId;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center gap-3 px-4 py-3 ${
                      isCurrent ? 'bg-[#E5A93C]/10' : ''
                    }`}
                  >
                    <AlbumArtwork
                      src={track.coverUrl}
                      alt={track.title}
                      palette={track.palette}
                      className="w-12 h-12 rounded-lg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#F4F2ED] truncate">
                        {track.title}
                      </p>
                      <p className="text-xs text-[#A6A29A] truncate mt-0.5">
                        {track.artist} · {PLATFORM_LABELS[track.platform]}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`在电视上播放 ${track.title}`}
                      onClick={() => sendCommand({ type: 'playback:playTrack', trackId: track.id })}
                      className="min-h-[44px] px-3.5 text-xs font-semibold rounded-xl bg-[#E5A93C] text-[#090A0F] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      推至电视播
                    </button>
                  </div>
                );
              })}
              {searchResults.length === 0 && (
                <div className="p-8 text-center text-sm text-[#8D8981]">
                  没有找到匹配歌曲，请尝试其他关键词。
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'accounts' && (
          <section className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#F4F2ED]">
                手机端快捷授权并同步至电视
              </h2>
              <p className="text-xs text-[#A6A29A]">
                免去电视遥控器输密码的痛苦：在手机上完成酷狗、汽水、QQ、网易云登录或粘贴 Cookie，电视端即刻同步。
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {serverState.platforms.map((platform) => (
                <div
                  key={platform.id}
                  className="bg-[#12141C] border border-white/10 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-[#F4F2ED]">{platform.name}</p>
                      <p className="text-xs text-[#8D8981] mt-0.5">{platform.adapter}</p>
                    </div>
                    {platform.connected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4ADE80]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>已同步</span>
                      </span>
                    ) : (
                      <span className="text-xs text-[#A6A29A]">未登录</span>
                    )}
                  </div>

                  <input
                    type="text"
                    value={cookieDrafts[platform.id] ?? ''}
                    onChange={(e) =>
                      setCookieDrafts((prev) => ({
                        ...prev,
                        [platform.id]: e.target.value,
                      }))
                    }
                    placeholder="可选：粘贴 Cookie / sessionid（留空则走一键唤起授权）"
                    aria-label={`${platform.name} Cookie 输入框`}
                    className="w-full min-h-[44px] px-3 text-xs font-mono-tabular bg-white/[0.05] border border-white/10 rounded-xl text-[#F4F2ED] placeholder:text-[#6E6A63]"
                  />

                  <button
                    type="button"
                    onClick={() => quickAuthorizePlatform(platform)}
                    className="w-full min-h-[44px] text-xs font-semibold rounded-xl bg-[#F4F2ED] text-[#090A0F] active:scale-[0.99] cursor-pointer"
                  >
                    {platform.connected
                      ? `刷新 ${platform.name} 授权并同步电视`
                      : `一键授权登录 ${platform.name}`}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'nas' && (
          <section className="space-y-5">
            <div className="bg-[#12141C] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-[#F4F2ED]">
                手机端配置 NAS / SMB / WebDAV 挂载
              </h2>
              <form onSubmit={handleAddNas} className="space-y-3" noValidate>
                <div className="grid grid-cols-3 gap-2">
                  {(['smb', 'webdav', 'usb'] as const).map((proto) => (
                    <button
                      key={proto}
                      type="button"
                      onClick={() => setNasProtocol(proto)}
                      className={`min-h-[44px] text-xs font-medium rounded-xl cursor-pointer ${
                        nasProtocol === proto
                          ? 'bg-[#F4F2ED] text-[#090A0F]'
                          : 'bg-white/[0.06] text-[#A6A29A]'
                      }`}
                    >
                      {proto.toUpperCase()}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={nasName}
                  onChange={(e) => setNasName(e.target.value)}
                  placeholder="存储源名称（如：客厅群晖）"
                  aria-label="手机端 NAS 名称"
                  className="w-full min-h-[44px] px-3.5 text-sm bg-white/[0.05] border border-white/10 rounded-xl text-[#F4F2ED]"
                />
                <input
                  type="text"
                  value={nasEndpoint}
                  onChange={(e) => setNasEndpoint(e.target.value)}
                  placeholder="smb://192.168.1.100/Music 或 https://nas:5006/music"
                  aria-label="手机端 NAS 路径"
                  className="w-full min-h-[44px] px-3.5 text-xs font-mono-tabular bg-white/[0.05] border border-white/10 rounded-xl text-[#F4F2ED]"
                />
                {nasError && (
                  <p role="alert" className="text-xs text-[#F87171]">
                    {nasError}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[46px] text-sm font-semibold rounded-xl bg-[#E5A93C] text-[#090A0F] cursor-pointer"
                >
                  添加并同步到电视曲库
                </button>
              </form>
            </div>

            <div className="bg-[#12141C] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#F4F2ED]">电视渲染性能模式</span>
                <button
                  type="button"
                  onClick={() =>
                    sendCommand({
                      type: 'settings:performanceMode',
                      mode: serverState.performanceMode === 'high' ? 'low' : 'high',
                    })
                  }
                  className="min-h-[44px] px-4 text-xs font-semibold rounded-xl bg-white/10 text-[#F4F2ED] cursor-pointer"
                >
                  当前：{serverState.performanceMode === 'high' ? '高配画质' : '低配 60fps'}
                </button>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/8">
                <span className="text-sm font-medium text-[#F4F2ED]">HDMI eARC 源码直通</span>
                <button
                  type="button"
                  onClick={() =>
                    sendCommand({
                      type: 'settings:audioConfig',
                      config: {
                        hdmiPassthrough: !serverState.audioConfig.hdmiPassthrough,
                      },
                    })
                  }
                  className="min-h-[44px] px-4 text-xs font-semibold rounded-xl bg-white/10 text-[#F4F2ED] cursor-pointer"
                >
                  {serverState.audioConfig.hdmiPassthrough ? '已开启直通' : '已关闭'}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Fixed Bottom Tab Bar (56px height -> total fixed height 52+56=108px, <= 12.8% of 844px mobile viewport!) */}
      <nav
        aria-label="手机遥控底部导航"
        className="fixed bottom-0 left-0 right-0 z-40 h-[56px] bg-[#0E1018]/95 border-t border-white/10 grid grid-cols-4"
      >
        {(
          [
            { id: 'control', label: '遥控播放', Icon: Radio },
            { id: 'search', label: '全网点歌', Icon: Disc3 },
            { id: 'accounts', label: '账号扫码', Icon: UserCheck },
            { id: 'nas', label: 'NAS与设置', Icon: HardDrive },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[#E5A93C]' : 'text-[#8D8981]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-16 left-4 right-4 z-50 max-w-md mx-auto bg-[#1B1F2B] border border-[#E5A93C]/40 text-[#F4F2ED] text-xs px-4 py-3 rounded-xl shadow-xl flex items-center gap-2"
        >
          <Sliders className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
