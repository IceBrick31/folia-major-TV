export type PlatformId =
  | 'netease'
  | 'qq'
  | 'kugou'
  | 'soda'
  | 'bilibili'
  | 'local'
  | 'nas';

export type PerformanceMode = 'high' | 'low';

export type LyricTheme = 'fluid' | 'float' | 'mirror';

export type TvView = 'discover' | 'lyrics' | 'nas' | 'accounts' | 'settings';

export type OutputMode = 'hdmi_passthrough' | 'pcm_float' | 'dsd_dop' | 'web_audio';

export type WebViewFlavor = 'standard' | 'geckoview_legacy';

export interface LyricWord {
  text: string;
  startTime: number;
  endTime: number;
}

export interface LyricLine {
  time: number;
  text: string;
  translation?: string;
  isInterlude?: boolean;
  words: LyricWord[];
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  credits?: string;
  platform: PlatformId;
  duration: number; // seconds
  coverUrl: string;
  palette: [string, string, string];
  codec: 'FLAC' | 'DSD256' | 'WAV' | 'ALAC' | 'APE' | 'AAC';
  sampleRate: number; // e.g. 192000, 96000, 44100
  bitDepth: number; // e.g. 24, 16, 1 (DSD)
  bitrateKbps: number;
  streamUrl?: string;
  filePath?: string;
  hasEmbeddedLrc?: boolean;
  chordProgression: number[][]; // Frequencies for studio-grade Web Audio playback preview
  melodyNotes?: number[]; // Optional expressive vocal-register melody sequence
  bpm: number;
  lyrics: LyricLine[];
}

export interface PlatformAccount {
  id: Exclude<PlatformId, 'local' | 'nas'>;
  name: string;
  adapter: string;
  protocolNote: string;
  connected: boolean;
  nickname?: string;
  vipTier?: string;
  lastSyncedAt?: string;
  cookieBound?: boolean;
}

export interface NasSource {
  id: string;
  name: string;
  protocol: 'smb' | 'webdav' | 'usb';
  endpoint: string;
  username?: string;
  mounted: boolean;
  trackCount: number;
  lastScannedAt: string;
  formats: string[];
}

export interface AudioOutputConfig {
  outputMode: OutputMode;
  hdmiPassthrough: boolean;
  targetSampleRate: 48000 | 96000 | 192000 | 384000;
  bitDepth: 16 | 24 | 32;
  webViewFlavor: WebViewFlavor;
  hardwareVolumeLock: boolean;
}

export interface PlaybackState {
  currentTrackId: string;
  isPlaying: boolean;
  currentTime: number;
  volume: number; // 0 to 100
  queueIds: string[];
  shuffle: boolean;
  repeatMode: 'list' | 'one';
  updatedAt: number;
}

export interface AppServerState {
  playback: PlaybackState;
  performanceMode: PerformanceMode;
  lyricTheme: LyricTheme;
  activeView: TvView;
  audioConfig: AudioOutputConfig;
  platforms: PlatformAccount[];
  nasSources: NasSource[];
  tracks: Track[];
  connectedRemotes: number;
  connectedTvs: number;
  serverAddress: string;
}

export type DpadDirection = 'up' | 'down' | 'left' | 'right' | 'enter' | 'back';

export type WsClientMessage =
  | { type: 'register'; role: 'tv' | 'remote'; deviceName?: string }
  | { type: 'playback:playTrack'; trackId: string }
  | { type: 'playback:toggle' }
  | { type: 'playback:next' }
  | { type: 'playback:prev' }
  | { type: 'playback:seek'; time: number }
  | { type: 'playback:volume'; volume: number }
  | { type: 'playback:addToQueue'; trackId: string }
  | { type: 'playback:tick'; currentTime: number }
  | { type: 'settings:performanceMode'; mode: PerformanceMode }
  | { type: 'settings:lyricTheme'; theme: LyricTheme }
  | { type: 'settings:audioConfig'; config: Partial<AudioOutputConfig> }
  | { type: 'ui:setView'; view: TvView }
  | { type: 'remote:dpad'; direction: DpadDirection };

export type WsServerMessage =
  | { type: 'state:sync'; state: AppServerState }
  | { type: 'playback:time'; currentTime: number; isPlaying: boolean; updatedAt: number }
  | { type: 'remote:dpad'; direction: DpadDirection }
  | { type: 'toast'; message: string; level: 'info' | 'success' | 'error' };
