import { useState, type FormEvent } from 'react';
import { HardDrive, Play, Plus, RefreshCw, Server, Trash2, Usb } from 'lucide-react';
import { formatSampleRate, validateNasSourceInput } from '../shared/catalog';
import { formatTime } from '../shared/lyrics';
import type { NasSource, Track } from '../shared/types';
import { AlbumArtwork } from './AlbumArtwork';

interface NasLocalViewProps {
  sources: NasSource[];
  tracks: Track[];
  currentTrackId: string;
  onPlayTrack: (trackId: string) => void;
  onRefreshState: () => Promise<void>;
  onNotify: (msg: string, level?: 'info' | 'success' | 'error') => void;
}

export function NasLocalView({
  sources,
  tracks,
  currentTrackId,
  onPlayTrack,
  onRefreshState,
  onNotify,
}: NasLocalViewProps) {
  const [name, setName] = useState('');
  const [protocol, setProtocol] = useState<'smb' | 'webdav' | 'usb'>('smb');
  const [endpoint, setEndpoint] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);

  const localAndNasTracks = tracks.filter(
    (t) => t.platform === 'local' || t.platform === 'nas'
  );

  const placeholderByProtocol: Record<'smb' | 'webdav' | 'usb', string> = {
    smb: 'smb://192.168.1.100/Music/Lossless',
    webdav: 'https://nas.home:5006/music',
    usb: '/storage/usb1/HiResMusic',
  };

  async function handleAddSource(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const validation = validateNasSourceInput({ name, protocol, endpoint });
    if (!validation.valid) {
      setFormError(validation.error ?? '请检查存储源输入格式');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/nas/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          protocol,
          endpoint: endpoint.trim(),
          username: username.trim() || undefined,
          password: password || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFormError(data.error ?? '挂载失败，请检查地址与权限');
        return;
      }
      setName('');
      setEndpoint('');
      setUsername('');
      setPassword('');
      await onRefreshState();
      onNotify('新存储源挂载成功，已扫描无损曲目', 'success');
    } catch {
      setFormError('网络请求异常，请确认本地后端服务正在运行');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRescan(id: string) {
    setScanningId(id);
    try {
      const res = await fetch(`/api/nas/sources/${id}/scan`, { method: 'POST' });
      if (res.ok) {
        await onRefreshState();
        onNotify('已完成目录增量扫描与 LRC 歌词匹配', 'success');
      }
    } finally {
      setScanningId(null);
    }
  }

  async function handleDelete(id: string, sourceName: string) {
    const res = await fetch(`/api/nas/sources/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onRefreshState();
      onNotify(`已卸载存储源：${sourceName}`, 'info');
    }
  }

  return (
    <main className="max-w-[1440px] mx-auto px-8 pt-8 pb-32 space-y-10">
      <header className="space-y-2 max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-[#F4F2ED] tracking-tight">
          本地存储与局域网 NAS 无损库
        </h1>
        <p className="text-sm text-[#A6A29A] leading-relaxed">
          通过内置 Node.js 流媒体代理挂载电视 USB 硬盘、群晖/威联通 SMB 与 WebDAV 目录，自动解析 FLAC / WAV / DSD / APE 元数据与同名 LRC 歌词，并经由 /api/local/stream 提供支持拖拽的 HTTP 206 Range 无损直出流。
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Add Mount Form */}
        <section className="lg:col-span-5 tv-surface border border-white/10 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
            挂载新存储源
          </h2>

          <form onSubmit={handleAddSource} className="space-y-4" noValidate>
            <div>
              <span className="block text-xs font-medium text-[#A6A29A] mb-2">
                连接协议
              </span>
              <div className="grid grid-cols-3 gap-2 p-1 bg-white/[0.04] border border-white/10 rounded-xl">
                {(
                  [
                    { id: 'smb', label: 'SMB / NAS' },
                    { id: 'webdav', label: 'WebDAV' },
                    { id: 'usb', label: 'U盘 / 本地' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-tv-focusable="true"
                    onClick={() => {
                      setProtocol(item.id);
                      setFormError(null);
                    }}
                    className={`tv-focusable py-2 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      protocol === item.id
                        ? 'bg-[#F4F2ED] text-[#090A0F]'
                        : 'text-[#A6A29A] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="nas-name" className="block text-xs font-medium text-[#A6A29A] mb-1.5">
                存储源名称
              </label>
              <input
                id="nas-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：书房威联通 NAS · DSD 库"
                className="w-full px-3.5 py-2.5 text-sm bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div>
              <label htmlFor="nas-endpoint" className="block text-xs font-medium text-[#A6A29A] mb-1.5">
                {protocol === 'usb' ? '电视本地挂载路径' : '共享目录地址'}
              </label>
              <input
                id="nas-endpoint"
                type="text"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                placeholder={placeholderByProtocol[protocol]}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            {protocol !== 'usb' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nas-user" className="block text-xs font-medium text-[#A6A29A] mb-1.5">
                    账号（可选）
                  </label>
                  <input
                    id="nas-user"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="audiophile"
                    className="w-full px-3.5 py-2.5 text-sm bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div>
                  <label htmlFor="nas-pass" className="block text-xs font-medium text-[#A6A29A] mb-1.5">
                    密码（可选）
                  </label>
                  <input
                    id="nas-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5A93C]"
                  />
                </div>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-tv-focusable="true"
              className="tv-focusable w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-xl bg-[#E5A93C] hover:bg-[#F0BA52] text-[#090A0F] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? '正在连接并扫描曲目...' : '连接并扫描无损音频'}</span>
            </button>
          </form>
        </section>

        {/* Right: Mounted Storage Drives */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F4F2ED]">
              已挂载存储源
            </h2>
            <span className="text-xs font-mono-tabular text-[#8D8981]">
              {sources.length} 个活跃挂载点
            </span>
          </div>

          {sources.length === 0 ? (
            <div className="tv-surface border border-white/10 rounded-2xl p-8 text-center text-sm text-[#8D8981]">
              当前尚未挂载任何 U盘或局域网 NAS 目录，请在左侧添加。
            </div>
          ) : (
            <div className="space-y-3">
              {sources.map((src) => {
                const Icon =
                  src.protocol === 'usb'
                    ? Usb
                    : src.protocol === 'smb'
                      ? Server
                      : HardDrive;
                return (
                  <div
                    key={src.id}
                    className="tv-surface border border-white/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 text-[#E5A93C]">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#F4F2ED] truncate">
                          {src.name}
                        </p>
                        <p className="text-xs font-mono-tabular text-[#A6A29A] truncate mt-0.5">
                          {src.endpoint}
                        </p>
                        <p className="text-xs text-[#8D8981] mt-1.5 font-mono-tabular">
                          {src.protocol.toUpperCase()}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          支持 {src.formats.join(' / ')}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          最近扫描：{src.lastScannedAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-tv-focusable="true"
                        aria-label={`重新扫描 ${src.name}`}
                        onClick={() => handleRescan(src.id)}
                        className="tv-focusable inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/12 text-[#D8D4CC] hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${scanningId === src.id ? 'animate-spin' : ''}`}
                        />
                        <span>重扫</span>
                      </button>
                      <button
                        type="button"
                        data-tv-focusable="true"
                        aria-label={`卸载 ${src.name}`}
                        onClick={() => handleDelete(src.id, src.name)}
                        className="tv-focusable p-2 rounded-lg border border-white/12 text-[#A6A29A] hover:text-[#F87171] hover:border-[#F87171]/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Scanned Local / NAS Lossless Track Table */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-[#F4F2ED]">
            已索引本地与 NAS 母带文件
          </h2>
          <span className="text-xs font-mono-tabular text-[#8D8981]">
            共 {localAndNasTracks.length} 个可直通音频流
          </span>
        </div>

        <div className="tv-surface border border-white/10 rounded-xl divide-y divide-white/8 overflow-hidden">
          {localAndNasTracks.map((track) => {
            const isCurrent = track.id === currentTrackId;
            return (
              <div
                key={track.id}
                className={`flex items-center gap-4 px-5 py-4 ${
                  isCurrent ? 'bg-[#E5A93C]/10' : 'hover:bg-white/[0.04]'
                }`}
              >
                <AlbumArtwork
                  src={track.coverUrl}
                  alt={track.title}
                  palette={track.palette}
                  className="w-12 h-12 rounded-lg shrink-0 border border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#F4F2ED] truncate">
                    {track.title}
                  </p>
                  <p className="text-xs font-mono-tabular text-[#8D8981] truncate mt-0.5">
                    {track.filePath ?? track.album}
                  </p>
                </div>
                <div className="hidden md:block text-xs font-mono-tabular text-[#C6C1B8] whitespace-nowrap">
                  {formatSampleRate(track.sampleRate, track.bitDepth, track.codec)}
                  {track.hasEmbeddedLrc ? ' · 内嵌 LRC' : ''}
                </div>
                <div className="text-xs font-mono-tabular text-[#8D8981] w-12 text-right">
                  {formatTime(track.duration)}
                </div>
                <button
                  type="button"
                  data-tv-focusable="true"
                  aria-label={`播放本地母带 ${track.title}`}
                  onClick={() => onPlayTrack(track.id)}
                  className="tv-focusable inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F4F2ED] text-[#090A0F] hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>源码播放</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
