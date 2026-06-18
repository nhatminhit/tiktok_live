export interface TikTokRoomInfo {
  roomId: string | null;
  title: string;
  status: 'live' | 'ended' | 'not_found' | 'error';
  viewerCount: number;
  author: {
    id: string;
    uniqueId: string;
    nickname: string;
    avatarUrl: string;
  } | null;
}

export interface TikTokParsedEvent {
  type: 'chat' | 'gift' | 'like' | 'follow' | 'share' | 'member' | 'question' | 'unknown';
  rawData: Record<string, unknown>;
}
