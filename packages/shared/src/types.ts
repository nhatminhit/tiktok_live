// Widget types
export interface WidgetConfig {
  widgetKey: string;
  tiktokUsername: string | null;
  tiktokRoomId: string | null;
  status: 'idle' | 'connecting' | 'live' | 'ended';

  // TTS
  ttsEnabled: boolean;
  ttsVoice: string;
  ttsSpeed: number;
  ttsVolume: number;
  ttsReadName: boolean;
  ttsPrefix: string;

  // Filter
  filterSpam: boolean;
  filterLinks: boolean;
  filterMaxLen: number;
  blockedWords: string[];

  // Overlay
  overlayTheme: string;
  overlayFont: number;
  overlayMax: number;
  overlayAvatar: boolean;
  overlayAnimation: string;
  overlayDuration: number;
  overlayBg: string;
  overlayColor: string;
}

// Comment types
export interface CommentData {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  commentType: 'text' | 'gift' | 'like' | 'follow' | 'share';
  giftName?: string;
  giftCount?: number;
  createdAt: number;
}

// TikTok event types
export interface TikTokComment {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  comment: string;
  timestamp: number;
}

export interface TikTokGift {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  giftName: string;
  giftCount: number;
  diamondCount: number;
  timestamp: number;
}

export interface TikTokLike {
  userId: string;
  username: string;
  displayName: string;
  timestamp: number;
}

export interface TikTokFollow {
  userId: string;
  username: string;
  displayName: string;
  timestamp: number;
}

// TTS types
export interface TTSVoice {
  id: string;
  name: string;
  language: string;
  gender: 'Male' | 'Female';
}

export interface TTSConfig {
  voice: string;
  speed: number;
  volume: number;
}

// Socket events
export interface SocketEvents {
  // Dashboard
  'comment:new': (data: CommentData) => void;
  'gift:new': (data: CommentData) => void;
  'like:new': (data: CommentData) => void;
  'follow:new': (data: CommentData) => void;
  'session:status': (status: { status: string; username?: string }) => void;
  'stats:update': (stats: LiveStats) => void;

  // Widget
  'tts:audio': (buffer: ArrayBuffer) => void;
}

// Stats
export interface LiveStats {
  viewerCount: number;
  commentCount: number;
  giftCount: number;
  likeCount: number;
  commentsPerMinute: number;
  topCommenters: Array<{ username: string; count: number }>;
}

// API types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SessionConnectRequest {
  url: string;
}

export interface ConfigUpdateRequest {
  ttsEnabled?: boolean;
  ttsVoice?: string;
  ttsSpeed?: number;
  ttsVolume?: number;
  ttsReadName?: boolean;
  ttsPrefix?: string;
  filterSpam?: boolean;
  filterLinks?: boolean;
  filterMaxLen?: number;
  blockedWords?: string[];
  overlayTheme?: string;
  overlayFont?: number;
  overlayMax?: number;
  overlayAvatar?: boolean;
  overlayAnimation?: string;
  overlayDuration?: number;
  overlayBg?: string;
  overlayColor?: string;
}
