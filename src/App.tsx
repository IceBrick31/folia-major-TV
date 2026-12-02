import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DiscoverView } from './components/DiscoverView';
import { FluidBackground } from './components/FluidBackground';
import { LyricsView } from './components/LyricsView';
import { MobileRemoteApp } from './components/MobileRemoteApp';
import { NasLocalView } from './components/NasLocalView';
import { PlayerBar } from './components/PlayerBar';
import { RemoteQrModal } from './components/RemoteQrModal';
import { SettingsView } from './components/SettingsView';
import { TopBar } from './components/TopBar';
import { AccountsView } from './components/AccountsView';
import { useSpatialNavigation } from './hooks/useSpatialNavigation';
import { useSyncedState } from './hooks/useSyncedState';
import type { DpadDirection, LyricLine, TvView } from './shared/types';
import { audioEngine } from './utils/audioEngine';

function TvMainScreen() {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [localTime, setLocalTime] = useState(0);
  const [customLyricsByTrack, setCustomLyricsByTrack] = useState<Record<string, LyricLine[]>>({});
  const [customDurationByTrack, setCustomDurationByTrack] = useState<Record<string, number>>({});
  const moveFocusRef = useRef<(dir: DpadDirection) => void>(() => {});
  const lastSyncSentRef = useRef(0);
  const lastManualSeekRef = useRef(0);

  const handleRemoteDpad = useCallback((dir: DpadDirection) => {
    moveFocusRef.current(dir);
  }, []);

  const { serverState, toast, showToast, sendCommand, refreshState } = useSyncedState(
    'tv',
    handleRemoteDpad
  );

  const activeTrack = useMemo(() => {
    const base =
      serverState.tracks.find((t) => t.id === serverState.playback.currentTrackId) ??
      serverState.tracks[0];
    const overrideLyrics = customLyricsByTrack[base.id];
    const overrideDuration = customDurationByTrack[base.id];
    if (!overrideLyrics && !overrideDuration) return base;
    return {
      ...base,
      lyrics: overrideLyrics ?? base.lyrics,
      duration: overrideDuration ?? base.duration,
    };
  }, [
    serverState.tracks,
    serverState.playback.currentTrackId,
    customLyricsByTrack,
    customDurationByTrack,
  ]);

  // Sync audioEngine with authoritative server playback state
  useEffect(() => {
    audioEngine.setCallbacks(
      (timeSec) => {
        setLocalTime(timeSec);
        const now = performance.now();
        if (now - lastSyncSentRef.current > 650) {
          lastSyncSentRef.current = now;
          sendCommand({ type: 'playback:tick', currentTime: timeSec });
        }
      },
      () => {
        sendCommand({ type: 'playback:next' });
      }
    );
  }, [sendCommand]);

  useEffect(() => {
    audioEngine.setVolume(serverState.playback.volume);
  }, [serverState.playback.volume]);

  useEffect(() => {
    const serverTime = serverState.playback.currentTime;
    const recentlySeeked = performance.now() - lastManualSeekRef.current < 1200;
    if (!recentlySeeked && Math.abs(audioEngine.getCurrentTime() - serverTime) > 1.6) {
      audioEngine.seek(serverTime);
      setLocalTime(serverTime);
    }

    if (serverState.playback.isPlaying) {
      audioEngine.play(activeTrack, serverState.audioConfig);
    } else {
      audioEngine.pause();
      audioEngine.loadTrack(activeTrack, serverTime);
      setLocalTime(serverTime);
    }
  }, [
    activeTrack,
    serverState.playback.isPlaying,
    serverState.playback.currentTrackId,
    serverState.playback.currentTime,
    serverState.audioConfig,
  ]);

  const handleBack = useCallback(() => {
    if (qrModalOpen) {
      setQrModalOpen(false);
      return;
    }
    if (serverState.activeView !== 'discover') {
      sendCommand({ type: 'ui:setView', view: 'discover' });
    }
  }, [qrModalOpen, serverState.activeView, sendCommand]);

  const { moveFocus } = useSpatialNavigation({
    enabled: true,
    onBack: handleBack,
    onToggleQr: () => setQrModalOpen((prev) => !prev),
    onPlayPause: () => sendCommand({ type: 'playback:toggle' }),
    onNextTrack: () => sendCommand({ type: 'playback:next' }),
    onPrevTrack: () => sendCommand({ type: 'playback:prev' }),
  });

  moveFocusRef.current = moveFocus;

  const handleSelectView = useCallback(
    (view: TvView) => {
      sendCommand({ type: 'ui:setView', view });
    },
    [sendCommand]
  );

  const handleImportLocalMedia = useCallback(
    async (payload: { audioFile?: File; lyrics?: LyricLine[]; filename?: string }) => {
      if (payload.lyrics && payload.lyrics.length > 0) {
        setCustomLyricsByTrack((prev) => ({
          ...prev,
          [activeTrack.id]: payload.lyrics!,
        }));
      }
      if (payload.audioFile) {
        const dur = await audioEngine.attachLocalAudioFile(activeTrack.id, payload.audioFile);
        setCustomDurationByTrack((prev) => ({ ...prev, [activeTrack.id]: dur }));
        audioEngine.seek(0);
        setLocalTime(0);
        sendCommand({ type: 'playback:playTrack', trackId: activeTrack.id });
      }
      showToast(
        payload.audioFile && payload.lyrics
          ? `已导入本地音频与逐字歌词：${payload.filename}`
          : payload.audioFile
            ? `已载入本地无损音频：${payload.filename}`
            : `已载入自定义逐字歌词（共 ${payload.lyrics?.length ?? 0} 行）`,
        'success'
      );
    },
    [activeTrack.id, sendCommand, showToast]
  );

  const handleManualSeek = useCallback(
    (time: number) => {
      lastManualSeekRef.current = performance.now();
      audioEngine.seek(time);
      setLocalTime(time);
      sendCommand({ type: 'playback:seek', time });
    },
    [sendCommand]
  );

  const isImmersiveLyrics = serverState.activeView === 'lyrics';

  return (
    <div
      data-performance-mode={serverState.performanceMode}
      data-tv-view={serverState.activeView}
      className="min-h-screen text-[#F4F2ED] relative isolate"
    >
      <FluidBackground
        coverUrl={activeTrack.coverUrl}
        palette={activeTrack.palette}
        performanceMode={serverState.performanceMode}
        isPlaying={serverState.playback.isPlaying}
        immersive={isImmersiveLyrics}
      />

      {!isImmersiveLyrics && (
        <TopBar
          activeView={serverState.activeView}
          onSelectView={handleSelectView}
          onOpenQrModal={() => setQrModalOpen(true)}
        />
      )}

      {!isImmersiveLyrics && (
        <div className="relative z-10">
          {serverState.activeView === 'discover' && (
            <DiscoverView
              tracks={serverState.tracks}
              currentTrackId={activeTrack.id}
              isPlaying={serverState.playback.isPlaying}
              performanceMode={serverState.performanceMode}
              audioConfig={serverState.audioConfig}
              connectedRemotes={serverState.connectedRemotes}
              onPlayTrack={(trackId) => sendCommand({ type: 'playback:playTrack', trackId })}
              onTogglePlay={() => sendCommand({ type: 'playback:toggle' })}
              onAddToQueue={(trackId) => sendCommand({ type: 'playback:addToQueue', trackId })}
              onOpenLyrics={() => handleSelectView('lyrics')}
            />
          )}

          {serverState.activeView === 'nas' && (
            <NasLocalView
              sources={serverState.nasSources}
              tracks={serverState.tracks}
              currentTrackId={activeTrack.id}
              onPlayTrack={(trackId) => sendCommand({ type: 'playback:playTrack', trackId })}
              onRefreshState={refreshState}
              onNotify={showToast}
            />
          )}

          {serverState.activeView === 'accounts' && (
            <AccountsView
              platforms={serverState.platforms}
              onRefreshState={refreshState}
              onOpenMobileRemoteQr={() => setQrModalOpen(true)}
              onNotify={showToast}
            />
          )}

          {serverState.activeView === 'settings' && (
            <SettingsView
              performanceMode={serverState.performanceMode}
              audioConfig={serverState.audioConfig}
              onChangePerformanceMode={(mode) =>
                sendCommand({ type: 'settings:performanceMode', mode })
              }
              onUpdateAudioConfig={(config) =>
                sendCommand({ type: 'settings:audioConfig', config })
              }
            />
          )}
        </div>
      )}

      {isImmersiveLyrics && (
        <LyricsView
          track={activeTrack}
          currentTime={localTime}
          isPlaying={serverState.playback.isPlaying}
          volume={serverState.playback.volume}
          performanceMode={serverState.performanceMode}
          lyricTheme={serverState.lyricTheme ?? 'fluid'}
          audioConfig={serverState.audioConfig}
          onTogglePlay={() => sendCommand({ type: 'playback:toggle' })}
          onPrev={() => sendCommand({ type: 'playback:prev' })}
          onNext={() => sendCommand({ type: 'playback:next' })}
          onSeek={handleManualSeek}
          onVolumeChange={(volume) => sendCommand({ type: 'playback:volume', volume })}
          onTogglePerformanceMode={() =>
            sendCommand({
              type: 'settings:performanceMode',
              mode: serverState.performanceMode === 'high' ? 'low' : 'high',
            })
          }
          onChangeLyricTheme={(theme) =>
            sendCommand({ type: 'settings:lyricTheme', theme })
          }
          onOpenQrModal={() => setQrModalOpen(true)}
          onImportLocalMedia={handleImportLocalMedia}
          onBack={() => handleSelectView('discover')}
        />
      )}

      {!isImmersiveLyrics && (
        <PlayerBar
          track={activeTrack}
          isPlaying={serverState.playback.isPlaying}
          currentTime={localTime}
          volume={serverState.playback.volume}
          audioConfig={serverState.audioConfig}
          isLyricsView={isImmersiveLyrics}
          onTogglePlay={() => sendCommand({ type: 'playback:toggle' })}
          onPrev={() => sendCommand({ type: 'playback:prev' })}
          onNext={() => sendCommand({ type: 'playback:next' })}
          onSeek={handleManualSeek}
          onVolumeChange={(volume) => sendCommand({ type: 'playback:volume', volume })}
          onToggleLyrics={() => handleSelectView('lyrics')}
        />
      )}

      <RemoteQrModal
        open={qrModalOpen}
        connectedRemotes={serverState.connectedRemotes}
        onClose={() => setQrModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none tv-surface-elevated border border-[#E5A93C]/45 text-[#F4F2ED] text-sm px-5 py-2.5 rounded-xl shadow-2xl whitespace-nowrap ${
            isImmersiveLyrics ? 'bottom-8' : 'bottom-28'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const isRemoteRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/remote');

  if (isRemoteRoute) {
    return <MobileRemoteApp />;
  }

  return <TvMainScreen />;
}
