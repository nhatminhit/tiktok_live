'use client';

import { create } from 'zustand';

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Widget {
  widgetKey: string;
  tiktokUsername: string | null;
  tiktokRoomId: string | null;
  status: string;
  ttsEnabled: boolean;
  ttsVoice: string;
  ttsSpeed: number;
  ttsVolume: number;
  ttsReadName: boolean;
  ttsPrefix: string;
  filterSpam: boolean;
  filterLinks: boolean;
  filterMaxLen: number;
  blockedWords: string[];
  overlayTheme: string;
  overlayFont: number;
  overlayMax: number;
  overlayAvatar: boolean;
  overlayAnimation: string;
  overlayDuration: number;
  overlayBg: string;
  overlayColor: string;
}

export interface Session {
  id: string;
  status: string;
  tiktokUsername: string | null;
  tiktokRoomId: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface Comment {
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

export interface Stats {
  commentCount: number;
  giftCount: number;
  likeCount: number;
  followCount: number;
  commentsPerMinute: number;
  topCommenters: Array<{ username: string; count: number }>;
}

interface AppState {
  user: User | null;
  token: string | null;
  widget: Widget | null;
  session: Session | null;
  comments: Comment[];
  stats: Stats;

  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setWidget: (widget: Widget | null) => void;
  setSession: (session: Session | null) => void;
  addComment: (comment: Comment) => void;
  clearComments: () => void;
  setStats: (stats: Stats) => void;
  logout: () => void;
}

export const useStore = create<AppState>((set) => ({
  user: null,
  token: null,
  widget: null,
  session: null,
  comments: [],
  stats: {
    commentCount: 0,
    giftCount: 0,
    likeCount: 0,
    followCount: 0,
    commentsPerMinute: 0,
    topCommenters: [],
  },

  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  setWidget: (widget) => set({ widget }),
  setSession: (session) => set({ session }),
  addComment: (comment) =>
    set((state) => ({
      comments: [...state.comments.slice(-199), comment],
    })),
  clearComments: () => set({ comments: [] }),
  setStats: (stats) => set({ stats }),
  logout: () =>
    set({
      user: null,
      token: null,
      widget: null,
      session: null,
      comments: [],
      stats: {
        commentCount: 0,
        giftCount: 0,
        likeCount: 0,
        followCount: 0,
        commentsPerMinute: 0,
        topCommenters: [],
      },
    }),
}));
