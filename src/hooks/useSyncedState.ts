import { useCallback, useEffect, useRef, useState } from 'react';
import {
  INITIAL_NAS_SOURCES,
  INITIAL_PLATFORMS,
  INITIAL_TRACKS,
} from '../shared/catalog';
import type {
  AppServerState,
  DpadDirection,
  WsClientMessage,
  WsServerMessage,
} from '../shared/types';

const FALLBACK_STATE: AppServerState = {
  playback: {
    currentTrackId: INITIAL_TRACKS[0].id,
    isPlaying: false,
    currentTime: 0,
    volume: 78,
    queueIds: INITIAL_TRACKS.map((t) => t.id),
    shuffle: false,
    repeatMode: 'list',
    updatedAt: Date.now(),
  },
  performanceMode: 'high',
  lyricTheme: 'fluid',
  activeView: 'discover',
  audioConfig: {
    outputMode: 'hdmi_passthrough',
    hdmiPassthrough: true,
    targetSampleRate: 192000,
    bitDepth: 24,
    webViewFlavor: 'standard',
    hardwareVolumeLock: false,
  },
  platforms: INITIAL_PLATFORMS,
  nasSources: INITIAL_NAS_SOURCES,
  tracks: INITIAL_TRACKS,
  connectedRemotes: 0,
  connectedTvs: 1,
  serverAddress: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
};

export interface ToastNotice {
  id: number;
  message: string;
  level: 'info' | 'success' | 'error';
}

export function useSyncedState(
  role: 'tv' | 'remote',
  onRemoteDpad?: (direction: DpadDirection) => void
) {
  const [serverState, setServerState] = useState<AppServerState>(FALLBACK_STATE);
  const [wsConnected, setWsConnected] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const dpadCallbackRef = useRef(onRemoteDpad);
  dpadCallbackRef.current = onRemoteDpad;

  const showToast = useCallback((message: string, level: ToastNotice['level'] = 'info') => {
    const id = Date.now();
    setToast({ id, message, level });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const data = (await res.json()) as AppServerState;
        setServerState(data);
      }
    } catch {
      // Keep fallback state if server is momentarily restarting
    }
  }, []);

  useEffect(() => {
    fetchInitialState();

    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const reg: WsClientMessage = {
          type: 'register',
          role,
          deviceName: role === 'tv' ? 'Android TV MainScreen' : 'Mobile Remote',
        };
        ws.send(JSON.stringify(reg));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WsServerMessage;
          if (msg.type === 'state:sync') {
            setServerState(msg.state);
          } else if (msg.type === 'playback:time') {
            setServerState((prev) => ({
              ...prev,
              playback: {
                ...prev.playback,
                currentTime: msg.currentTime,
                isPlaying: msg.isPlaying,
                updatedAt: msg.updatedAt,
              },
            }));
          } else if (msg.type === 'remote:dpad') {
            dpadCallbackRef.current?.(msg.direction);
          } else if (msg.type === 'toast') {
            showToast(msg.message, msg.level);
          }
        } catch {
          // Ignore invalid JSON frames
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [role, fetchInitialState, showToast]);

  const applyLocalFallbackCommand = useCallback((cmd: WsClientMessage) => {
    setServerState((prev) => {
      switch (cmd.type) {
        case 'playback:playTrack': {
          const exists = prev.tracks.some((t) => t.id === cmd.trackId);
          if (!exists) return prev;
          return {
            ...prev,
            playback: {
              ...prev.playback,
              currentTrackId: cmd.trackId,
              currentTime: 0,
              isPlaying: true,
              updatedAt: Date.now(),
            },
          };
        }
        case 'playback:toggle':
          return {
            ...prev,
            playback: {
              ...prev.playback,
              isPlaying: !prev.playback.isPlaying,
              updatedAt: Date.now(),
            },
          };
        case 'playback:next': {
          const idx = prev.playback.queueIds.indexOf(prev.playback.currentTrackId);
          const nextId =
            prev.playback.queueIds[(idx + 1) % prev.playback.queueIds.length] ??
            prev.tracks[0].id;
          return {
            ...prev,
            playback: {
              ...prev.playback,
              currentTrackId: nextId,
              currentTime: 0,
              isPlaying: true,
              updatedAt: Date.now(),
            },
          };
        }
        case 'playback:prev': {
          const idx = prev.playback.queueIds.indexOf(prev.playback.currentTrackId);
          const prevId =
            prev.playback.queueIds[
              (idx - 1 + prev.playback.queueIds.length) % prev.playback.queueIds.length
            ] ?? prev.tracks[0].id;
          return {
            ...prev,
            playback: {
              ...prev.playback,
              currentTrackId: prevId,
              currentTime: 0,
              isPlaying: true,
              updatedAt: Date.now(),
            },
          };
        }
        case 'playback:seek':
          return {
            ...prev,
            playback: {
              ...prev.playback,
              currentTime: Math.max(0, cmd.time),
              updatedAt: Date.now(),
            },
          };
        case 'playback:volume':
          return {
            ...prev,
            playback: {
              ...prev.playback,
              volume: Math.max(0, Math.min(100, Math.round(cmd.volume))),
              updatedAt: Date.now(),
            },
          };
        case 'playback:addToQueue':
          if (prev.playback.queueIds.includes(cmd.trackId)) return prev;
          return {
            ...prev,
            playback: {
              ...prev.playback,
              queueIds: [...prev.playback.queueIds, cmd.trackId],
            },
          };
        case 'ui:setView':
          return { ...prev, activeView: cmd.view };
        case 'settings:performanceMode':
          return { ...prev, performanceMode: cmd.mode };
        case 'settings:lyricTheme':
          return { ...prev, lyricTheme: cmd.theme };
        case 'settings:audioConfig':
          return {
            ...prev,
            audioConfig: { ...prev.audioConfig, ...cmd.config },
          };
        default:
          return prev;
      }
    });
  }, []);

  const sendCommand = useCallback(
    async (cmd: WsClientMessage) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(cmd));
        return;
      }
      // Resilient REST fallback if WS is reconnecting; falls back to standalone offline reducer in APK mode
      try {
        const res = await fetch('/api/playback/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cmd),
        });
        if (res.ok) {
          const data = (await res.json()) as { state?: AppServerState };
          if (data.state) {
            setServerState(data.state);
            return;
          }
        }
        applyLocalFallbackCommand(cmd);
      } catch {
        applyLocalFallbackCommand(cmd);
      }
    },
    [applyLocalFallbackCommand]
  );

  return {
    serverState,
    setServerState,
    wsConnected,
    toast,
    showToast,
    sendCommand,
    refreshState: fetchInitialState,
  };
}
