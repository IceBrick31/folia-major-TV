import { useState } from 'react';
import { CheckCircle2, KeyRound, LogOut, QrCode, Smartphone } from 'lucide-react';
import type { PlatformAccount } from '../shared/types';

interface AccountsViewProps {
  platforms: PlatformAccount[];
  onRefreshState: () => Promise<void>;
  onOpenMobileRemoteQr: () => void;
  onNotify: (msg: string, level?: 'info' | 'success' | 'error') => void;
}

interface ActiveQrSession {
  platform: PlatformAccount;
  qrDataUrl: string;
  ticket: string;
}

export function AccountsView({
  platforms,
  onRefreshState,
  onOpenMobileRemoteQr,
  onNotify,
}: AccountsViewProps) {
  const [activeQr, setActiveQr] = useState<ActiveQrSession | null>(null);
  const [cookiePlatform, setCookiePlatform] = useState<PlatformAccount | null>(null);
  const [cookieInput, setCookieInput] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [cookieError, setCookieError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function startQrLogin(platform: PlatformAccount) {
    setBusyId(platform.id);
    try {
      const res = await fetch(`/api/platforms/${platform.id}/qr`, { method: 'POST' });
      const data = (await res.json()) as { qrDataUrl?: string; ticket?: string; error?: string };
      if (!res.ok || !data.qrDataUrl) {
        onNotify(data.error ?? '获取平台二维码失败', 'error');
        return;
      }
      setActiveQr({ platform, qrDataUrl: data.qrDataUrl, ticket: data.ticket ?? '' });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmQrSession() {
    if (!activeQr) return;
    setBusyId(activeQr.platform.id);
    try {
      const res = await fetch(`/api/platforms/${activeQr.platform.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'qr' }),
      });
      if (res.ok) {
        setActiveQr(null);
        await onRefreshState();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function submitCookieBind() {
    if (!cookiePlatform) return;
    setCookieError(null);
    if (cookieInput.trim().length < 8) {
      setCookieError('请输入有效的 Cookie 或 sessionid（至少 8 位字符）');
      return;
    }
    setBusyId(cookiePlatform.id);
    try {
      const res = await fetch(`/api/platforms/${cookiePlatform.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'cookie',
          cookie: cookieInput.trim(),
          nickname: nicknameInput.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCookieError(data.error ?? 'Cookie 绑定失败');
        return;
      }
      setCookiePlatform(null);
      setCookieInput('');
      setNicknameInput('');
      await onRefreshState();
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout(platform: PlatformAccount) {
    setBusyId(platform.id);
    try {
      const res = await fetch(`/api/platforms/${platform.id}/logout`, { method: 'POST' });
      if (res.ok) {
        await onRefreshState();
        onNotify(`已断开 ${platform.name} 账号授权`, 'info');
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="max-w-[1440px] mx-auto px-8 pt-8 pb-32 space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <h1 className="font-display text-3xl font-bold text-[#F4F2ED] tracking-tight">
            多平台音源账号中心
          </h1>
          <p className="text-sm text-[#A6A29A] leading-relaxed">
            内置网易云、QQ音乐、酷狗音乐（KuGouMusicApi）与汽水音乐（抖音 SSO）独立适配器。所有授权凭证仅保存在电视端本地 Node 服务内存中，支持通过手机扫码控制页远程完成登录并实时同步至大屏。
          </p>
        </div>

        <button
          type="button"
          data-tv-focusable="true"
          onClick={onOpenMobileRemoteQr}
          className="tv-focusable inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-white/15 text-[#F4F2ED] hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-[#E5A93C]" />
          <span>在手机端快捷登录各平台</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {platforms.map((platform) => (
          <section
            key={platform.id}
            className="tv-surface border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#F4F2ED]">
                    {platform.name}
                  </h2>
                  <p className="text-xs font-mono-tabular text-[#8D8981] mt-0.5">
                    {platform.adapter}
                  </p>
                </div>

                {platform.connected ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4ADE80] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>已授权同步</span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-[#A6A29A] whitespace-nowrap shrink-0">
                    未登录
                  </span>
                )}
              </div>

              <p className="text-sm text-[#C6C1B8] leading-relaxed">
                {platform.protocolNote}
              </p>

              {platform.connected && (
                <p className="text-xs font-mono-tabular text-[#A6A29A] pt-1">
                  当前账号：{platform.nickname}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="text-[#E5A93C]">{platform.vipTier}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {platform.lastSyncedAt}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/8">
              <button
                type="button"
                disabled={busyId === platform.id}
                data-tv-focusable="true"
                onClick={() => startQrLogin(platform)}
                className="tv-focusable inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#F4F2ED] text-[#090A0F] hover:bg-white cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{platform.connected ? '重新扫码授权' : '扫码登录'}</span>
              </button>

              <button
                type="button"
                disabled={busyId === platform.id}
                data-tv-focusable="true"
                onClick={() => {
                  setCookiePlatform(platform);
                  setCookieInput('');
                  setNicknameInput('');
                  setCookieError(null);
                }}
                className="tv-focusable inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-white/15 text-[#D8D4CC] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>填入 Cookie / sessionid</span>
              </button>

              {platform.connected && (
                <button
                  type="button"
                  disabled={busyId === platform.id}
                  data-tv-focusable="true"
                  onClick={() => handleLogout(platform)}
                  className="tv-focusable ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#A6A29A] hover:text-[#F87171] rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>退出</span>
                </button>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* Platform QR Authorization Modal */}
      {activeQr && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="platform-qr-title"
          data-tv-modal-scope="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6"
        >
          <div className="tv-surface-elevated border border-white/15 rounded-2xl max-w-md w-full p-7 space-y-5 text-center">
            <h2 id="platform-qr-title" className="font-display text-xl font-bold text-[#F4F2ED]">
              {activeQr.platform.name} 扫码登录
            </h2>
            <p className="text-xs text-[#A6A29A]">
              请使用手机端对应 App 扫描下方二维码完成授权，登录态将自动写入本地 Node 后端。
            </p>
            <div className="inline-block p-3 rounded-xl bg-[#F4F2ED] mx-auto">
              <img
                src={activeQr.qrDataUrl}
                alt={`${activeQr.platform.name} 授权二维码`}
                className="w-52 h-52 block"
              />
            </div>
            <p className="text-xs font-mono-tabular text-[#8D8981]">
              会话票据：{activeQr.ticket.slice(0, 12)}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => setActiveQr(null)}
                className="tv-focusable px-4 py-2.5 text-sm rounded-lg border border-white/15 text-[#D8D4CC] hover:bg-white/10 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                onClick={confirmQrSession}
                className="tv-focusable px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#E5A93C] text-[#090A0F] hover:bg-[#F0BA52] cursor-pointer"
              >
                我已在手机确认授权
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cookie / SessionID Binding Modal */}
      {cookiePlatform && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-bind-title"
          data-tv-modal-scope="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6"
        >
          <div className="tv-surface-elevated border border-white/15 rounded-2xl max-w-lg w-full p-7 space-y-4">
            <h2 id="cookie-bind-title" className="font-display text-xl font-bold text-[#F4F2ED]">
              绑定 {cookiePlatform.name} Cookie / sessionid
            </h2>
            <p className="text-xs text-[#A6A29A] leading-relaxed">
              凭证仅在本地后端会话内存中校验并使用，绝不明文落盘或回传前端。
            </p>
            <div>
              <label htmlFor="cookie-nick" className="block text-xs text-[#A6A29A] mb-1.5">
                显示昵称（可选）
              </label>
              <input
                id="cookie-nick"
                type="text"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                placeholder="例如：客厅发烧账号"
                className="w-full px-3.5 py-2.5 text-sm bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>
            <div>
              <label htmlFor="cookie-val" className="block text-xs text-[#A6A29A] mb-1.5">
                Cookie 或 sessionid
              </label>
              <textarea
                id="cookie-val"
                rows={3}
                value={cookieInput}
                onChange={(e) => setCookieInput(e.target.value)}
                placeholder="sessionid=xxxxxxxx; ..."
                className="w-full px-3.5 py-2.5 text-xs font-mono-tabular bg-white/[0.05] border border-white/12 rounded-xl text-[#F4F2ED] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>
            {cookieError && (
              <p role="alert" className="text-xs text-[#F87171]">
                {cookieError}
              </p>
            )}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => setCookiePlatform(null)}
                className="tv-focusable px-4 py-2.5 text-sm rounded-lg border border-white/15 text-[#D8D4CC] hover:bg-white/10 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                data-tv-focusable="true"
                onClick={submitCookieBind}
                className="tv-focusable px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#E5A93C] text-[#090A0F] hover:bg-[#F0BA52] cursor-pointer"
              >
                保存并同步至电视
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
