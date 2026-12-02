import { useEffect, useState } from 'react';
import { ExternalLink, Smartphone, X } from 'lucide-react';

interface RemoteQrModalProps {
  open: boolean;
  connectedRemotes: number;
  onClose: () => void;
}

interface QrResponse {
  remoteUrl: string;
  lanUrl: string;
  dataUrl: string;
}

export function RemoteQrModal({
  open,
  connectedRemotes,
  onClose,
}: RemoteQrModalProps) {
  const [qrData, setQrData] = useState<QrResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    fetch('/api/qr')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: QrResponse | null) => {
        if (active && data) setQrData(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="remote-qr-heading"
      data-tv-modal-scope="true"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6"
    >
      <div className="tv-surface-elevated border border-white/15 rounded-2xl max-w-xl w-full p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="remote-qr-heading" className="font-display text-2xl font-bold text-[#F4F2ED]">
              手机扫码协同遥控
            </h2>
            <p className="text-sm text-[#A6A29A] mt-1">
              微信或浏览器扫码即开，无需安装 App，支持全网点歌、切歌与各平台账号登录同步。
            </p>
          </div>
          <button
            type="button"
            data-tv-focusable="true"
            aria-label="关闭扫码遥控弹窗"
            onClick={onClose}
            className="tv-focusable p-2 rounded-lg text-[#A6A29A] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-7">
          <div className="w-52 h-52 rounded-xl bg-[#F4F2ED] p-3 flex items-center justify-center shrink-0">
            {loading || !qrData ? (
              <span className="text-xs text-[#090A0F] font-medium">正在生成二维码...</span>
            ) : (
              <img
                src={qrData.dataUrl}
                alt="手机遥控端二维码"
                className="w-full h-full block"
              />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-3.5 text-sm">
            <div className="flex items-center gap-2 text-[#E5A93C] font-medium">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className="font-mono-tabular">
                当前在线遥控端：{connectedRemotes} 台
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-[#8D8981]">当前控制端地址</p>
              <p className="text-xs font-mono-tabular text-[#F4F2ED] break-words bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2">
                {qrData?.remoteUrl ?? `${window.location.origin}/remote`}
              </p>
            </div>

            {qrData?.lanUrl && !qrData.lanUrl.includes('169.254.') && (
              <div className="space-y-1">
                <p className="text-xs text-[#8D8981]">局域网直连地址</p>
                <p className="text-xs font-mono-tabular text-[#A6A29A] break-words">
                  {qrData.lanUrl}
                </p>
              </div>
            )}

            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href="/remote"
                data-tv-focusable="true"
                className="tv-focusable inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#E5A93C] text-[#090A0F] hover:bg-[#F0BA52] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>打开手机控制页 (/remote)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
