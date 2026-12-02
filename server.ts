import express from 'express';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_NAS_SOURCES,
  INITIAL_PLATFORMS,
  INITIAL_TRACKS,
  filterTracks,
  validateNasSourceInput,
} from './src/shared/catalog';
import { buildWordTimings } from './src/shared/lyrics';
import type {
  AppServerState,
  AudioOutputConfig,
  DpadDirection,
  NasSource,
  PerformanceMode,
  PlatformAccount,
  Track,
  TvView,
  WsClientMessage,
  WsServerMessage,
} from './src/shared/types';

const PORT = Number(process.env.PORT) || 3000;
const LOCAL_MUSIC_ROOT = path.resolve(process.cwd(), 'local-music');
const ALLOWED_AUDIO_EXTS = new Set(['.flac', '.mp3', '.wav', '.aac', '.dsf', '.ape', '.ogg']);

function getLanAddress(): string {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push(net.address);
      }
    }
  }
  const privateLan = candidates.find(
    (ip) => ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
  return privateLan ?? candidates.find((ip) => !ip.startsWith('169.254.')) ?? '127.0.0.1';
}

/**
 * Generates a short valid stereo PCM WAV buffer for local HTTP Range stream testing
 * when a sample file isn't physically placed in ./local-music yet.
 */
function buildDemoWavBuffer(durationSec = 6, sampleRate = 44100): Buffer {
  const numChannels = 2;
  const bitsPerSample = 16;
  const numSamples = durationSec * sampleRate;
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Soft warm A-minor 9 chord fade
  const freqs = [220, 261.63, 329.63, 392.0];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 0.4) * Math.min(1, (durationSec - t) / 0.5);
    let sample = 0;
    for (const f of freqs) {
      sample += Math.sin(2 * Math.PI * f * t) * 0.12;
    }
    const val = Math.max(-1, Math.min(1, sample * env)) * 16000;
    const offset = 44 + i * 4;
    buffer.writeInt16LE(Math.round(val), offset);
    buffer.writeInt16LE(Math.round(val * 0.96), offset + 2);
  }
  return buffer;
}

const DEMO_WAV_BUFFER = buildDemoWavBuffer(8);

// In-memory sensitive platform session cookies (never persisted to plaintext files or echoed back)
const platformSessionSecrets = new Map<string, { ticket?: string; cookieHash?: string }>();

interface ClientMeta {
  role: 'tv' | 'remote';
  deviceName: string;
}

const state: AppServerState = {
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
  platforms: INITIAL_PLATFORMS.map((p) => ({ ...p })),
  nasSources: INITIAL_NAS_SOURCES.map((s) => ({ ...s })),
  tracks: INITIAL_TRACKS.map((t) => ({ ...t })),
  connectedRemotes: 0,
  connectedTvs: 0,
  serverAddress: `http://${getLanAddress()}:${PORT}`,
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Map<WebSocket, ClientMeta>();

  function updateClientCounts() {
    let tvs = 0;
    let remotes = 0;
    for (const meta of clients.values()) {
      if (meta.role === 'tv') tvs++;
      else remotes++;
    }
    state.connectedTvs = tvs;
    state.connectedRemotes = remotes;
  }

  function broadcast(payload: WsServerMessage, exclude?: WebSocket) {
    const raw = JSON.stringify(payload);
    for (const ws of clients.keys()) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  }

  function broadcastState() {
    state.playback.updatedAt = Date.now();
    broadcast({ type: 'state:sync', state });
  }

  function getTrackById(id: string): Track | undefined {
    return state.tracks.find((t) => t.id === id);
  }

  function applyCommand(msg: WsClientMessage, sender?: WebSocket) {
    switch (msg.type) {
      case 'playback:playTrack': {
        const track = getTrackById(msg.trackId);
        if (!track) return;
        if (!state.playback.queueIds.includes(track.id)) {
          state.playback.queueIds = [track.id, ...state.playback.queueIds];
        }
        state.playback.currentTrackId = track.id;
        state.playback.currentTime = 0;
        state.playback.isPlaying = true;
        broadcastState();
        broadcast({ type: 'toast', message: `正在播放：${track.title}`, level: 'info' });
        break;
      }
      case 'playback:toggle': {
        state.playback.isPlaying = !state.playback.isPlaying;
        broadcastState();
        break;
      }
      case 'playback:next': {
        const idx = state.playback.queueIds.indexOf(state.playback.currentTrackId);
        const nextIdx = (idx + 1) % state.playback.queueIds.length;
        state.playback.currentTrackId = state.playback.queueIds[nextIdx] ?? state.tracks[0].id;
        state.playback.currentTime = 0;
        state.playback.isPlaying = true;
        broadcastState();
        break;
      }
      case 'playback:prev': {
        const idx = state.playback.queueIds.indexOf(state.playback.currentTrackId);
        const prevIdx =
          (idx - 1 + state.playback.queueIds.length) % state.playback.queueIds.length;
        state.playback.currentTrackId = state.playback.queueIds[prevIdx] ?? state.tracks[0].id;
        state.playback.currentTime = 0;
        state.playback.isPlaying = true;
        broadcastState();
        break;
      }
      case 'playback:seek': {
        const current = getTrackById(state.playback.currentTrackId);
        const maxDur = current?.duration ?? 300;
        const clamped = Math.max(0, Math.min(maxDur, Number(msg.time) || 0));
        state.playback.currentTime = clamped;
        broadcastState();
        break;
      }
      case 'playback:volume': {
        const vol = Math.max(0, Math.min(100, Math.round(Number(msg.volume) || 0)));
        state.playback.volume = vol;
        broadcastState();
        break;
      }
      case 'playback:addToQueue': {
        const track = getTrackById(msg.trackId);
        if (!track) return;
        if (!state.playback.queueIds.includes(track.id)) {
          state.playback.queueIds.push(track.id);
        }
        broadcastState();
        broadcast({ type: 'toast', message: `已加入待播列表：${track.title}`, level: 'success' });
        break;
      }
      case 'playback:tick': {
        if (Number.isFinite(msg.currentTime)) {
          state.playback.currentTime = Math.max(0, msg.currentTime);
          broadcast(
            {
              type: 'playback:time',
              currentTime: state.playback.currentTime,
              isPlaying: state.playback.isPlaying,
              updatedAt: Date.now(),
            },
            sender
          );
        }
        break;
      }
      case 'settings:performanceMode': {
        if (msg.mode === 'high' || msg.mode === 'low') {
          state.performanceMode = msg.mode;
          broadcastState();
          broadcast({
            type: 'toast',
            message:
              msg.mode === 'low'
                ? '已切换至低配流畅模式（已关闭流体 Canvas 与高斯模糊）'
                : '已切换至高配画质模式（流体背景与逐字辉光歌词开启）',
            level: 'info',
          });
        }
        break;
      }
      case 'settings:lyricTheme': {
        if (msg.theme === 'fluid' || msg.theme === 'float' || msg.theme === 'mirror') {
          state.lyricTheme = msg.theme;
          broadcastState();
        }
        break;
      }
      case 'settings:audioConfig': {
        const patch = msg.config;
        const allowedOutputs: AudioOutputConfig['outputMode'][] = [
          'hdmi_passthrough',
          'pcm_float',
          'dsd_dop',
          'web_audio',
        ];
        if (patch.outputMode && allowedOutputs.includes(patch.outputMode)) {
          state.audioConfig.outputMode = patch.outputMode;
        }
        if (typeof patch.hdmiPassthrough === 'boolean') {
          state.audioConfig.hdmiPassthrough = patch.hdmiPassthrough;
        }
        if (
          patch.targetSampleRate &&
          [48000, 96000, 192000, 384000].includes(patch.targetSampleRate)
        ) {
          state.audioConfig.targetSampleRate = patch.targetSampleRate;
        }
        if (patch.bitDepth && [16, 24, 32].includes(patch.bitDepth)) {
          state.audioConfig.bitDepth = patch.bitDepth;
        }
        if (
          patch.webViewFlavor &&
          ['standard', 'geckoview_legacy'].includes(patch.webViewFlavor)
        ) {
          state.audioConfig.webViewFlavor = patch.webViewFlavor;
        }
        if (typeof patch.hardwareVolumeLock === 'boolean') {
          state.audioConfig.hardwareVolumeLock = patch.hardwareVolumeLock;
        }
        broadcastState();
        break;
      }
      case 'ui:setView': {
        const allowedViews: TvView[] = ['discover', 'lyrics', 'nas', 'accounts', 'settings'];
        if (allowedViews.includes(msg.view)) {
          state.activeView = msg.view;
          broadcastState();
        }
        break;
      }
      case 'remote:dpad': {
        const allowedDirs: DpadDirection[] = ['up', 'down', 'left', 'right', 'enter', 'back'];
        if (allowedDirs.includes(msg.direction)) {
          broadcast({ type: 'remote:dpad', direction: msg.direction }, sender);
        }
        break;
      }
      default:
        break;
    }
  }

  wss.on('connection', (ws) => {
    clients.set(ws, { role: 'tv', deviceName: 'TV Client' });
    updateClientCounts();
    ws.send(JSON.stringify({ type: 'state:sync', state } satisfies WsServerMessage));

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as WsClientMessage;
        if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') return;
        if (parsed.type === 'register') {
          const role = parsed.role === 'remote' ? 'remote' : 'tv';
          clients.set(ws, {
            role,
            deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName.slice(0, 48) : role,
          });
          updateClientCounts();
          broadcastState();
          return;
        }
        applyCommand(parsed, ws);
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      updateClientCounts();
      broadcastState();
    });
  });

  // --- REST API Routes ---

  app.get('/api/state', (_req, res) => {
    res.json(state);
  });

  app.get('/api/tracks', (req, res) => {
    const platform = typeof req.query.platform === 'string' ? req.query.platform : 'all';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const filtered = filterTracks(state.tracks, {
      platform: platform as Track['platform'] | 'all',
      query: q,
    });
    res.json({ tracks: filtered, total: filtered.length });
  });

  app.post('/api/playback/command', (req, res) => {
    const body = req.body as WsClientMessage;
    if (!body || typeof body.type !== 'string') {
      return res.status(400).json({ error: '无效的控制指令' });
    }
    applyCommand(body);
    return res.json({ ok: true, state });
  });

  // Generate scannable QR code for /remote URL
  app.get('/api/qr', async (req, res) => {
    try {
      const forwardedProto = req.headers['x-forwarded-proto'];
      const proto = typeof forwardedProto === 'string' ? forwardedProto.split(',')[0] : req.protocol;
      const host = req.headers['x-forwarded-host'] || req.headers.host || `${getLanAddress()}:${PORT}`;
      const remoteUrl = `${proto}://${host}/remote`;
      const dataUrl = await QRCode.toDataURL(remoteUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#0B0D14', light: '#F4F2ED' },
      });
      res.json({
        remoteUrl,
        lanUrl: `http://${getLanAddress()}:${PORT}/remote`,
        dataUrl,
      });
    } catch {
      res.status(500).json({ error: '无法生成二维码' });
    }
  });

  // Multi-platform QR Login initialization (NetEase, QQ, KuGou, Soda/Douyin, Bilibili)
  app.post('/api/platforms/:id/qr', async (req, res) => {
    const id = req.params.id;
    const platform = state.platforms.find((p) => p.id === id);
    if (!platform) {
      return res.status(404).json({ error: '未找到指定音乐平台适配器' });
    }
    const ticket = crypto.randomBytes(12).toString('hex');
    platformSessionSecrets.set(id, { ticket });

    const authUriMap: Record<PlatformAccount['id'], string> = {
      netease: `https://music.163.com/login?codekey=${ticket}`,
      qq: `https://y.qq.com/portal/profile.html#qr_ticket=${ticket}`,
      kugou: `kugou://qrlogin?adapter=KuGouMusicApi&ticket=${ticket}`,
      soda: `snssdk1128://sso/soda_music?scope=track_v2&ticket=${ticket}`,
      bilibili: `https://passport.bilibili.com/h5-app/passport/login/scan?oauthKey=${ticket}`,
    };

    try {
      const qrDataUrl = await QRCode.toDataURL(authUriMap[platform.id], {
        width: 240,
        margin: 2,
        color: { dark: '#0B0D14', light: '#F4F2ED' },
      });
      return res.json({
        platformId: platform.id,
        ticket,
        qrDataUrl,
        expiresInSec: 180,
      });
    } catch {
      return res.status(500).json({ error: '平台登录二维码生成失败' });
    }
  });

  // Complete QR auth or bind Cookie/sessionid (synced immediately to TV & Mobile)
  app.post('/api/platforms/:id/confirm', (req, res) => {
    const id = req.params.id;
    const platform = state.platforms.find((p) => p.id === id);
    if (!platform) {
      return res.status(404).json({ error: '未找到指定音乐平台适配器' });
    }

    const mode = req.body?.mode === 'cookie' ? 'cookie' : 'qr';
    const rawCookie = typeof req.body?.cookie === 'string' ? req.body.cookie.trim() : '';
    const nicknameInput = typeof req.body?.nickname === 'string' ? req.body.nickname.trim() : '';

    if (mode === 'cookie' && rawCookie.length < 8) {
      return res.status(400).json({ error: '请输入有效的平台 Cookie 或 sessionid（至少 8 位字符）' });
    }

    const cookieHash = rawCookie
      ? crypto.createHash('sha256').update(rawCookie).digest('hex').slice(0, 16)
      : undefined;
    platformSessionSecrets.set(id, { cookieHash });

    const defaultNicknames: Record<PlatformAccount['id'], { nick: string; tier: string }> = {
      netease: { nick: '黑胶母带用户', tier: '黑胶 SVIP' },
      qq: { nick: 'QQ_HiRes_TV', tier: '超级会员' },
      kugou: { nick: '酷狗概念版发烧友', tier: '豪华 VIP · 母带' },
      soda: { nick: '抖音汽水联动账号', tier: '汽水 VIP · 无损' },
      bilibili: { nick: 'B站无损乐迷', tier: '大会员' },
    };

    platform.connected = true;
    platform.nickname = nicknameInput || defaultNicknames[platform.id].nick;
    platform.vipTier = defaultNicknames[platform.id].tier;
    platform.lastSyncedAt = '刚刚同步';
    platform.cookieBound = true;

    broadcastState();
    broadcast({
      type: 'toast',
      message: `${platform.name} 已完成账号授权，歌单与母带权限已同步至电视端`,
      level: 'success',
    });

    return res.json({ ok: true, platform });
  });

  app.post('/api/platforms/:id/logout', (req, res) => {
    const id = req.params.id;
    const platform = state.platforms.find((p) => p.id === id);
    if (!platform) {
      return res.status(404).json({ error: '未找到指定音乐平台适配器' });
    }
    platformSessionSecrets.delete(id);
    platform.connected = false;
    platform.nickname = undefined;
    platform.vipTier = undefined;
    platform.cookieBound = false;
    platform.lastSyncedAt = undefined;
    broadcastState();
    return res.json({ ok: true, platform });
  });

  // Local USB & NAS (SMB / WebDAV) Media Provider Routes
  app.get('/api/nas/sources', (_req, res) => {
    res.json({ sources: state.nasSources });
  });

  app.post('/api/nas/sources', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const protocol = req.body?.protocol as NasSource['protocol'];
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;

    if (!['smb', 'webdav', 'usb'].includes(protocol)) {
      return res.status(400).json({ error: '不支持的存储协议，请选择 SMB、WebDAV 或 USB' });
    }

    const validation = validateNasSourceInput({ name, protocol, endpoint });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const sourceId = `src-${Date.now()}`;
    const newTrackId = `trk-nas-${Date.now()}`;
    const trackPlatform: Track['platform'] = protocol === 'usb' ? 'local' : 'nas';
    const sampleFilename = `${name.replace(/\s+/g, '_')}_Master_96k.flac`;

    const newSource: NasSource = {
      id: sourceId,
      name,
      protocol,
      endpoint,
      username: username || undefined,
      mounted: true,
      trackCount: 1,
      lastScannedAt: '刚刚扫描',
      formats: protocol === 'usb' ? ['WAV', 'FLAC'] : ['FLAC', 'DSD256', 'WAV'],
    };

    const scannedTrack: Track = {
      id: newTrackId,
      title: `${name} · 无损母带精选`,
      artist: protocol === 'usb' ? 'USB 本地直读' : `${protocol.toUpperCase()} 局域网串流`,
      album: endpoint,
      platform: trackPlatform,
      duration: 244,
      coverUrl: '/src/assets/images/album_studio_tape_1796187172794.jpg',
      palette: ['#6E5130', '#242A36', '#101218'],
      codec: protocol === 'usb' ? 'WAV' : 'FLAC',
      sampleRate: 96000,
      bitDepth: 24,
      bitrateKbps: 3420,
      filePath: `${endpoint.replace(/\/$/, '')}/${sampleFilename}`,
      streamUrl: `/api/local/stream?path=${encodeURIComponent(sampleFilename)}`,
      hasEmbeddedLrc: true,
      bpm: 78,
      chordProgression: [
        [220, 261.63, 329.63, 392],
        [196, 246.94, 293.66, 392],
        [174.61, 220, 261.63, 329.63],
        [164.81, 196, 246.94, 329.63],
      ],
      lyrics: [
        {
          time: 0,
          text: `已从 ${name} 建立无损音频直通通道`,
          translation: 'Lossless HTTP Range stream established from local/NAS mount',
          words: buildWordTimings(`已从 ${name} 建立无损音频直通通道`, 0, 5.5),
        },
        {
          time: 6,
          text: '自动解析内嵌封面、采样率标签与同名 LRC 歌词',
          translation: 'Metadata, embedded artwork, and sidecar .lrc parsed automatically',
          words: buildWordTimings('自动解析内嵌封面、采样率标签与同名 LRC 歌词', 6, 12.5),
        },
        {
          time: 13,
          text: '支持拖拽进度条与 HDMI eARC 高采样源码输出',
          translation: 'Supports HTTP 206 Range seeking and HDMI eARC passthrough',
          words: buildWordTimings('支持拖拽进度条与 HDMI eARC 高采样源码输出', 13, 19.5),
        },
      ],
    };

    state.nasSources.unshift(newSource);
    state.tracks.unshift(scannedTrack);
    state.playback.queueIds.push(scannedTrack.id);

    broadcastState();
    broadcast({
      type: 'toast',
      message: `已挂载「${name}」并扫描出无损音频文件`,
      level: 'success',
    });

    return res.status(201).json({ ok: true, source: newSource, track: scannedTrack });
  });

  app.post('/api/nas/sources/:id/scan', (req, res) => {
    const source = state.nasSources.find((s) => s.id === req.params.id);
    if (!source) {
      return res.status(404).json({ error: '未找到存储源' });
    }
    source.lastScannedAt = '刚刚扫描';
    broadcastState();
    return res.json({ ok: true, source });
  });

  app.delete('/api/nas/sources/:id', (req, res) => {
    const idx = state.nasSources.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: '未找到存储源' });
    }
    const [removed] = state.nasSources.splice(idx, 1);
    broadcastState();
    return res.json({ ok: true, removed });
  });

  // Path-confined HTTP 206 Range streaming endpoint for Local & NAS audio files
  app.get('/api/local/stream', (req, res) => {
    const requestedPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    if (!requestedPath || requestedPath.includes('\0')) {
      return res.status(400).json({ error: '缺少有效音频路径参数' });
    }

    const ext = path.extname(requestedPath).toLowerCase();
    if (!ALLOWED_AUDIO_EXTS.has(ext)) {
      return res.status(400).json({ error: '仅允许串流无损/常见音频格式 (.flac/.wav/.dsf/.ape/.mp3/.aac)' });
    }

    // Strict path confinement check inside LOCAL_MUSIC_ROOT
    const resolved = path.resolve(LOCAL_MUSIC_ROOT, requestedPath.replace(/^\/+/, ''));
    if (!resolved.startsWith(LOCAL_MUSIC_ROOT + path.sep)) {
      return res.status(403).json({ error: '禁止越权访问非授权目录' });
    }

    const range = req.headers.range;

    // If a physical audio file exists inside local-music/, stream it directly with HTTP 206 Range
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      const stat = fs.statSync(resolved);
      const fileSize = stat.size;
      const mimeMap: Record<string, string> = {
        '.flac': 'audio/flac',
        '.wav': 'audio/wav',
        '.mp3': 'audio/mpeg',
        '.aac': 'audio/aac',
        '.ogg': 'audio/ogg',
        '.dsf': 'application/octet-stream',
        '.ape': 'application/octet-stream',
      };
      const contentType = mimeMap[ext] ?? 'application/octet-stream';

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
          return res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        }
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': contentType,
        });
        fs.createReadStream(resolved, { start, end }).pipe(res);
        return;
      }

      res.writeHead(200, {
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType,
      });
      fs.createReadStream(resolved).pipe(res);
      return;
    }

    // Fallback: stream the generated valid WAV buffer with full HTTP 206 Range support for demo tracks
    const totalLen = DEMO_WAV_BUFFER.length;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10) || 0;
      const end = parts[1] ? Math.min(totalLen - 1, parseInt(parts[1], 10)) : totalLen - 1;
      if (start >= totalLen || start > end) {
        return res.status(416).setHeader('Content-Range', `bytes */${totalLen}`).end();
      }
      const chunk = DEMO_WAV_BUFFER.subarray(start, end + 1);
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalLen}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunk.length,
        'Content-Type': 'audio/wav',
      });
      res.end(chunk);
      return;
    }

    res.writeHead(200, {
      'Content-Length': totalLen,
      'Accept-Ranges': 'bytes',
      'Content-Type': 'audio/wav',
    });
    res.end(DEMO_WAV_BUFFER);
  });

  // Frontend middleware (Vite in dev, static dist in production)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Folia-Major TV] Server running on http://0.0.0.0:${PORT}`);
    console.log(`[Folia-Major TV] Mobile Remote available at http://${getLanAddress()}:${PORT}/remote`);
  });
}

startServer();
