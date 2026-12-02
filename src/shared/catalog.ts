import { buildWordTimings } from './lyrics';
import type { NasSource, PlatformAccount, PlatformId, Track } from './types';

function makeLines(
  entries: Array<{ time: number; text: string; translation?: string }>,
  duration: number
) {
  return entries.map((entry, idx) => {
    const nextTime = idx < entries.length - 1 ? entries[idx + 1].time : duration;
    const endTime = Math.min(nextTime - 0.15, entry.time + 6.2);
    return {
      time: entry.time,
      text: entry.text,
      translation: entry.translation,
      words: buildWordTimings(entry.text, entry.time, Math.max(entry.time + 1.2, endTime)),
    };
  });
}

export const PLATFORM_LABELS: Record<PlatformId, string> = {
  netease: '网易云音乐',
  qq: 'QQ音乐',
  kugou: '酷狗音乐',
  soda: '汽水音乐',
  bilibili: 'Bilibili',
  local: 'U盘本地',
  nas: '局域网 NAS',
};

export const INITIAL_PLATFORMS: PlatformAccount[] = [
  {
    id: 'netease',
    name: '网易云音乐',
    adapter: 'folia-core / NeteaseCloudMusicApi',
    protocolNote: '支持黑胶 Hi-Res 192kHz/24bit 母带与逐字 YRC 歌词',
    connected: true,
    nickname: 'HiFi发烧友',
    vipTier: '黑胶 SVIP',
    lastSyncedAt: '刚刚同步',
    cookieBound: true,
  },
  {
    id: 'qq',
    name: 'QQ音乐',
    adapter: 'folia-core / QMusic-API',
    protocolNote: '支持臻品母带 2.0、臻品全景声与 QRC 逐字歌词',
    connected: true,
    nickname: 'LivingRoom_DAC',
    vipTier: '超级会员',
    lastSyncedAt: '5 分钟前',
    cookieBound: true,
  },
  {
    id: 'kugou',
    name: '酷狗音乐',
    adapter: 'KuGouMusicApi (Node 内置扩展)',
    protocolNote: '支持酷狗概念版/正式版扫码登录、VIP 歌单与 FLAC 母带流',
    connected: false,
  },
  {
    id: 'soda',
    name: '汽水音乐',
    adapter: 'Douyin SSO / Soda track_v2 扩展',
    protocolNote: '抖音账号互通扫码获取 sessionid，拉取收藏热歌与高码率音频流',
    connected: false,
  },
  {
    id: 'bilibili',
    name: 'Bilibili 音频',
    adapter: 'folia-core / BiliAudio',
    protocolNote: '支持无损 Hi-Res 现场演出、音乐区收藏夹与歌单同步',
    connected: true,
    nickname: 'StudioMonitor',
    vipTier: '大会员',
    lastSyncedAt: '12 分钟前',
    cookieBound: true,
  },
];

export const INITIAL_NAS_SOURCES: NasSource[] = [
  {
    id: 'nas-synology-smb',
    name: '客厅群晖 NAS · 母带库',
    protocol: 'smb',
    endpoint: 'smb://192.168.1.100/Music/HiRes',
    username: 'audiophile',
    mounted: true,
    trackCount: 2,
    lastScannedAt: '今日 20:15',
    formats: ['DSD256', 'FLAC', 'WAV'],
  },
  {
    id: 'usb-tv-drive',
    name: '电视 USB 3.0 移动硬盘',
    protocol: 'usb',
    endpoint: '/storage/usb1/Lossless',
    mounted: true,
    trackCount: 1,
    lastScannedAt: '今日 19:40',
    formats: ['WAV', 'FLAC', 'APE'],
  },
];

export const INITIAL_TRACKS: Track[] = [
  {
    id: 'trk-fujing-listening',
    title: '我愿为你侧耳倾听',
    artist: '傅菁',
    album: '蜻蜓FM十周年主题曲 · Single',
    credits: '作词：唐恬 · 作曲：杨璐 · 编曲：高做',
    platform: 'netease',
    duration: 182,
    coverUrl: '/src/assets/images/album_fujing_listening_1796190234540.jpg',
    palette: ['#D97845', '#9A3F63', '#243A6B'],
    codec: 'FLAC',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 5380,
    bpm: 74,
    chordProgression: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ],
    melodyNotes: [
      523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0,
      523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 392.0,
    ],
    lyrics: [
      {
        time: 0,
        text: '● ● ●',
        translation: '前奏 · 晚风与城市电台频段缓缓亮起',
        isInterlude: true,
        words: buildWordTimings('● ● ●', 0, 2.2),
      },
      ...makeLines(
        [
          {
            time: 2.4,
            text: '当黄昏把整座城市的灯火轻轻点亮',
            translation: 'As dusk softly illuminates the skyline across the river',
          },
          {
            time: 9.8,
            text: '耳机里传来熟悉又温柔的晚风声响',
            translation: 'Familiar evening melodies drift through quiet airwaves',
          },
          {
            time: 16.0,
            text: '穿过人海喧嚣的街角与漫长地铁站台',
            translation: 'Through crowded avenues and late-night train platforms',
          },
          {
            time: 22.5,
            text: '总有一道清澈声音在暗处陪你慢慢走完',
            translation: 'A clear, steady voice walks beside you through the dark',
          },
          {
            time: 29.2,
            text: '我愿为你侧耳倾听 每一句未说出口的心事',
            translation: 'I am here to listen closely to every unspoken story',
          },
          {
            time: 36.4,
            text: '把漂泊夜色里的叹息 都折成星光妥帖安放',
            translation: 'Folding every midnight sigh gently into warm starlight',
          },
          {
            time: 43.8,
            text: '哪怕世界偶尔失焦 哪怕雨落得很晚很长',
            translation: 'Even when the world blurs and the evening rain lingers',
          },
          {
            time: 51.0,
            text: '调频依然为你留着 永不打烊的微光与远方',
            translation: 'This frequency stays open with an unfailing glow for you',
          },
          {
            time: 58.6,
            text: '十年光阴在声波里 酿成最笃定的回响',
            translation: 'Ten years of soundscapes gather into a timeless resonance',
          },
          {
            time: 66.0,
            text: '只要你轻轻开口 整个夜晚都会为你安静下来',
            translation: 'Whenever you speak, the whole night hushes just to listen',
          },
        ],
        182
      ),
    ],
  },
  {
    id: 'trk-midnight-vinyl',
    title: '午夜黑胶与松木声场',
    artist: '陈屿 & 东京四重奏',
    album: 'Analog Sessions Vol. IV',
    platform: 'netease',
    duration: 248,
    coverUrl: '/src/assets/images/album_midnight_vinyl_1796187168096.jpg',
    palette: ['#8C5828', '#3B2314', '#161214'],
    codec: 'FLAC',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 5420,
    bpm: 76,
    chordProgression: [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '唱针轻落进胡桃木色的夜', translation: 'The stylus settles into walnut-tinted midnight' },
        { time: 5.5, text: '真空管微温点亮客厅的弧线', translation: 'Warm tubes illuminate the quiet living room arc' },
        { time: 11.5, text: '九十六千赫兹的空气轻轻振动', translation: 'High-resolution air trembles softly across the stage' },
        { time: 18, text: '像旧唱片里未曾褪色的雨声', translation: 'Like unforgotten rainfall pressed into vintage vinyl' },
        { time: 24.5, text: '低音大提琴在暗处缓缓呼吸', translation: 'Double bass breathes gently in the warm shadow' },
        { time: 31, text: '无需重采样的纯粹在此刻抵达', translation: 'Bit-perfect purity arrives without compromise' },
        { time: 38, text: '让时间停留在最后一个泛音里', translation: 'Let time linger inside the final harmonic overtone' },
      ],
      248
    ),
  },
  {
    id: 'trk-tokyo-rain',
    title: '雨夜涩谷高架桥',
    artist: '林澈 & Neon City Ensemble',
    album: 'Twilight Expressway',
    platform: 'qq',
    duration: 232,
    coverUrl: '/src/assets/images/album_tokyo_rain_1796187168930.jpg',
    palette: ['#284B73', '#965A2B', '#111622'],
    codec: 'FLAC',
    sampleRate: 96000,
    bitDepth: 24,
    bitrateKbps: 3180,
    bpm: 92,
    chordProgression: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '雨滴在落地窗上连成流动星轨', translation: 'Raindrops streak across the glass like drifting starlight' },
        { time: 6, text: '远处橙黄色的尾灯温柔地倒映', translation: 'Amber taillights shimmer across the wet avenue below' },
        { time: 12.5, text: '电子钢琴拨开潮湿的晚风', translation: 'Electric piano keys part the humid midnight breeze' },
        { time: 19, text: '我们沿着高架桥驶向无眠的港湾', translation: 'Cruising along the expressway toward a sleepless harbor' },
        { time: 26, text: '每一个鼓点都敲在心拍的正中央', translation: 'Every crisp snare lands squarely on the heartbeat' },
        { time: 33, text: '整座城市今夜只为这首歌慢下来', translation: 'Tonight the whole city slows down for this melody' },
      ],
      232
    ),
  },
  {
    id: 'trk-alpine-cello',
    title: '无伴奏大提琴组曲 · 暮色序曲',
    artist: '陆沉 (Solo Cello)',
    album: 'Nocturnes on Slate',
    platform: 'nas',
    duration: 274,
    coverUrl: '/src/assets/images/album_alpine_cello_1796187170183.jpg',
    palette: ['#5A4331', '#2B343D', '#101217'],
    codec: 'DSD256',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 11289,
    filePath: 'smb://192.168.1.100/Music/HiRes/Nocturnes_Cello_Suite.dsf',
    hasEmbeddedLrc: true,
    bpm: 64,
    chordProgression: [
      [130.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 261.63, 349.23],
      [164.81, 246.94, 293.66, 392.0],
      [130.81, 196.0, 261.63, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '松香与琴弦初次相遇的呼吸', translation: 'First breath where rosin meets dark wound strings' },
        { time: 6.5, text: '石板厅堂里回荡着百年枫木共鸣', translation: 'Aged maple resonance fills the quiet slate hall' },
        { time: 13.5, text: '弓毛缓缓拉出深邃而克制的弧光', translation: 'The bow draws an arc of restrained, deep luminance' },
        { time: 21, text: 'DSD 源码直通还原每一丝厅堂堂音', translation: 'Direct DSD passthrough preserves every room reflection' },
        { time: 29, text: '在寂静与雄浑之间找到永恒平衡', translation: 'Finding timeless balance between silence and grandeur' },
      ],
      274
    ),
  },
  {
    id: 'trk-ocean-horizon',
    title: '海平面上的薄雾与微光',
    artist: '苏白 · 氛围声景计划',
    album: 'Blue Hour Reflections',
    platform: 'kugou',
    duration: 218,
    coverUrl: '/src/assets/images/album_ocean_horizon_1796187170766.jpg',
    palette: ['#3B4E6B', '#8B6D4E', '#121720'],
    codec: 'FLAC',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 4860,
    bpm: 72,
    chordProgression: [
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [164.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 261.63, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '清晨五点半的海面像一面银色镜子', translation: 'At 5:30 AM the ocean rests like a silver mirror' },
        { time: 6, text: '天边升起一道极其克制的淡金微光', translation: 'A restrained band of pale gold warms the far horizon' },
        { time: 12.5, text: '潮汐把远方灯塔的讯号轻轻推近', translation: 'Gentle tides carry distant lighthouse echoes ashore' },
        { time: 19, text: '酷狗母带级无损细节在此刻铺开', translation: 'Master lossless detail unfolds across the wide soundstage' },
        { time: 26, text: '闭上双眼便能听见风吹过水面的纹理', translation: 'Close your eyes and hear wind grazing the glassy tide' },
      ],
      218
    ),
  },
  {
    id: 'trk-autumn-kyoto',
    title: '秋庭落叶与檐下灯影',
    artist: '许清晏',
    album: '石阶雨后',
    platform: 'soda',
    duration: 205,
    coverUrl: '/src/assets/images/album_autumn_kyoto_1796187171905.jpg',
    palette: ['#7A3A28', '#3B4A38', '#141312'],
    codec: 'FLAC',
    sampleRate: 96000,
    bitDepth: 24,
    bitrateKbps: 2940,
    bpm: 80,
    chordProgression: [
      [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [164.81, 196.0, 246.94, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '青石板还留着午后骤雨的微凉', translation: 'Dark flagstones hold the cool sheen of afternoon rain' },
        { time: 5.5, text: '木灯笼在庭院一角亮起暖橘色', translation: 'A wooden lantern glows warm amber beside the path' },
        { time: 11.5, text: '红枫悄然飘落在苔藓与水钵旁', translation: 'Crimson maple leaves drift beside the stone basin' },
        { time: 18, text: '木吉他指弹声清澈得像山间泉水', translation: 'Fingerpicked acoustic notes ring clear as mountain springs' },
        { time: 24.5, text: '汽水私人电台为你珍藏这一刻宁静', translation: 'A quiet sanctuary curated from your evening favorites' },
      ],
      205
    ),
  },
  {
    id: 'trk-studio-tape',
    title: '1/4 英寸母带实录 · 蓝调一号棚',
    artist: 'Analog Master Guild',
    album: 'Reel-to-Reel Reference 1978',
    platform: 'local',
    duration: 262,
    coverUrl: '/src/assets/images/album_studio_tape_1796187172794.jpg',
    palette: ['#8F602B', '#2E323B', '#111216'],
    codec: 'WAV',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 9216,
    filePath: '/storage/usb1/Lossless/Studio_One_Master_192k.wav',
    streamUrl: '/api/local/stream?path=Studio_One_Master_192k.wav',
    hasEmbeddedLrc: true,
    bpm: 84,
    chordProgression: [
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
      [130.81, 196.0, 246.94, 329.63],
      [164.81, 207.65, 246.94, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '铝合金盘带以每秒十五英寸匀速旋转', translation: 'Brushed aluminum reels glide at fifteen inches per second' },
        { time: 6.5, text: '模拟 VU 指针在琥珀色灯光下微微摆动', translation: 'Analog VU needles sway gently beneath amber lamps' },
        { time: 13, text: '未压缩的 192kHz WAV 波形直通功放', translation: 'Uncompressed 192kHz WAV signal flows directly to the amplifier' },
        { time: 20, text: '一号录音棚里的每一次呼吸都清晰可辨', translation: 'Every breath inside Studio One remains vividly tangible' },
        { time: 27, text: '这就是硬件源码透传存在的全部意义', translation: 'This is the true purpose of native bit-perfect passthrough' },
      ],
      262
    ),
  },
  {
    id: 'trk-bili-live',
    title: '东京室内乐现场 · 弦乐与合成器',
    artist: '月见草室内乐团',
    album: 'Live at Shibuya Hall',
    platform: 'bilibili',
    duration: 240,
    coverUrl: '/src/assets/images/album_alpine_cello_1796187170183.jpg',
    palette: ['#394D5C', '#6E4C36', '#10131A'],
    codec: 'FLAC',
    sampleRate: 96000,
    bitDepth: 24,
    bitrateKbps: 3020,
    bpm: 88,
    chordProgression: [
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
      [220.0, 261.63, 329.63, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '聚光灯暗下后观众席归于沉静', translation: 'As the spotlights dim, the hall falls completely still' },
        { time: 6, text: '第一小提琴与模拟合成器交织升起', translation: 'First violin and warm analog synth rise together' },
        { time: 12.5, text: '声场向客厅左右两侧自然延展', translation: 'The soundstage widens effortlessly beyond both speakers' },
        { time: 19, text: '掌声与残响定格在无损现场录音之中', translation: 'Applause and hall decay live on in lossless clarity' },
      ],
      240
    ),
  },
  {
    id: 'trk-nas-piano',
    title: '月光奏鸣曲 · 群晖母带珍藏版',
    artist: '叶知秋 (Steinway Model D)',
    album: 'Midnight Grand Piano',
    platform: 'nas',
    duration: 295,
    coverUrl: '/src/assets/images/album_midnight_vinyl_1796187168096.jpg',
    palette: ['#5D4735', '#272936', '#0E1016'],
    codec: 'FLAC',
    sampleRate: 192000,
    bitDepth: 24,
    bitrateKbps: 5610,
    filePath: 'smb://192.168.1.100/Music/HiRes/Moonlight_Steinway_192k.flac',
    hasEmbeddedLrc: true,
    bpm: 66,
    chordProgression: [
      [164.81, 207.65, 246.94, 329.63],
      [146.83, 196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0, 261.63],
      [123.47, 164.81, 196.0, 246.94],
    ],
    lyrics: makeLines(
      [
        { time: 0, text: '施坦威三角钢琴的低音琴槌轻触琴弦', translation: 'Steinway grand hammers kiss the deep bass strings' },
        { time: 7, text: '月光沿着窗框缓缓铺满客厅地板', translation: 'Moonlight spills across the quiet hardwood floor' },
        { time: 14, text: '局域网 SMB 零延迟串流 192kHz 母带', translation: 'Zero-latency LAN SMB streaming at 192kHz master resolution' },
        { time: 21, text: '每一个弱音踏板细节都被忠实保留', translation: 'Every soft-pedal nuance remains faithfully intact' },
      ],
      295
    ),
  },
];

export function formatSampleRate(sampleRate: number, bitDepth: number, codec: Track['codec']): string {
  if (codec === 'DSD256') return 'DSD256 · 11.2MHz';
  const khz = sampleRate >= 1000 ? `${(sampleRate / 1000).toFixed(sampleRate % 1000 === 0 ? 0 : 1)}kHz` : `${sampleRate}Hz`;
  return `${codec} · ${khz}/${bitDepth}bit`;
}

export function filterTracks(
  tracks: Track[],
  options: { platform?: PlatformId | 'all'; query?: string }
): Track[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  return tracks.filter((track) => {
    if (options.platform && options.platform !== 'all' && track.platform !== options.platform) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = `${track.title} ${track.artist} ${track.album} ${track.codec} ${PLATFORM_LABELS[track.platform]}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export interface NasValidationResult {
  valid: boolean;
  error?: string;
}

export function validateNasSourceInput(input: {
  name: string;
  protocol: 'smb' | 'webdav' | 'usb';
  endpoint: string;
}): NasValidationResult {
  const name = input.name.trim();
  const endpoint = input.endpoint.trim();

  if (!name) {
    return { valid: false, error: '请输入存储源名称（例如：书房群晖 NAS）' };
  }
  if (!endpoint) {
    return { valid: false, error: '请输入挂载路径或网络地址' };
  }
  if (endpoint.includes('..') || endpoint.includes('\0')) {
    return { valid: false, error: '路径包含非法目录穿越字符' };
  }

  if (input.protocol === 'smb') {
    if (!/^smb:\/\/[a-zA-Z0-9._-]+(\/[^\s]+)+$/.test(endpoint)) {
      return { valid: false, error: 'SMB 地址格式应为 smb://192.168.1.x/共享目录' };
    }
  } else if (input.protocol === 'webdav') {
    if (!/^https?:\/\/[a-zA-Z0-9._:-]+(\/[^\s]*)?$/.test(endpoint)) {
      return { valid: false, error: 'WebDAV 地址格式应为 https://nas-host:5006/music' };
    }
    const lower = endpoint.toLowerCase();
    if (lower.includes('169.254.169.254') || lower.includes('localhost') || lower.includes('127.0.0.1')) {
      return { valid: false, error: '安全限制：禁止填写本机回环或元数据地址' };
    }
  } else if (input.protocol === 'usb') {
    if (!endpoint.startsWith('/')) {
      return { valid: false, error: '本地或 U盘路径必须以 / 开头（例如 /storage/usb1/Music）' };
    }
  }

  return { valid: true };
}
