import { QrCode } from 'lucide-react';
import type { TvView } from '../shared/types';

interface TopBarProps {
  activeView: TvView;
  onSelectView: (view: TvView) => void;
  onOpenQrModal: () => void;
}

const NAV_ITEMS: Array<{ id: TvView; label: string }> = [
  { id: 'discover', label: '发现音乐' },
  { id: 'lyrics', label: '沉浸歌词' },
  { id: 'nas', label: '本地与NAS' },
  { id: 'accounts', label: '账号中心' },
  { id: 'settings', label: '系统设置' },
];

export function TopBar({ activeView, onSelectView, onOpenQrModal }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 tv-surface">
      <div className="max-w-[1440px] mx-auto px-8 h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          data-tv-focusable="true"
          onClick={() => onSelectView('discover')}
          className="tv-focusable font-display text-xl font-bold tracking-tight text-[#F4F2ED] whitespace-nowrap shrink-0 rounded-md px-2 py-1"
        >
          Folia-Major TV
        </button>

        {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
        <nav aria-label="主导航" className="flex items-center gap-7 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-tv-focusable="true"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`tv-focusable relative py-2 px-2 text-sm font-medium whitespace-nowrap shrink-0 rounded-md transition-colors ${
                  isActive
                    ? 'text-[#F4F2ED]'
                    : 'text-[#A6A29A] hover:text-[#F4F2ED]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2 right-2 -bottom-0.5 h-[2px] bg-[#E5A93C] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action Button */}
        <div className="shrink-0">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onOpenQrModal}
            className="tv-focusable inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#090A0F] bg-[#E5A93C] hover:bg-[#F0BA52] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>手机扫码遥控</span>
          </button>
        </div>
      </div>
    </header>
  );
}
