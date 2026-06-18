const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

class ApiClient {
  private token: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('tlcr_token');
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('tlcr_token', token);
      } else {
        localStorage.removeItem('tlcr_token');
      }
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(path: string, options?: RequestInit): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options?.headers as Record<string, string>) || {}),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
      });

      const json = await res.json();
      return json as ApiResponse<T>;
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  // Auth
  async login(email: string, password: string) {
    return this.request<{ token: string; user: { id: string; email: string; name: string } }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    );
  }

  async register(email: string, password: string, name: string) {
    return this.request<{ token: string; user: { id: string; email: string; name: string } }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify({ email, password, name }) }
    );
  }

  async demoLogin() {
    return this.request<{ token: string; user: { id: string; email: string; name: string } }>(
      '/api/auth/demo',
      { method: 'POST', body: JSON.stringify({}) }
    );
  }

  async getMe() {
    return this.request<{ user: { id: string; email: string; name: string } }>(
      '/api/auth/me',
      { method: 'GET' }
    );
  }

  // Widget
  async getWidget() {
    return this.request<{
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
    }>('/api/widget', { method: 'GET' });
  }

  async updateWidget(data: Record<string, unknown>) {
    return this.request('/api/widget', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async regenerateKey() {
    return this.request<{ widgetKey: string }>('/api/widget/regenerate', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  // Session
  async connectLive(url: string, simulate?: boolean, recaptchaToken?: string | null) {
    return this.request<{
      sessionId: string;
      status: string;
      tiktokUsername: string;
    }>('/api/session/connect', {
      method: 'POST',
      body: JSON.stringify({ url, simulate, recaptchaToken, fallbackToSimulation: true }),
    });
  }

  async disconnectLive() {
    return this.request<{ status: string }>('/api/session/disconnect', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  async getCurrentSession() {
    return this.request<{
      id: string;
      status: string;
      tiktokUsername: string | null;
      tiktokRoomId: string | null;
      startedAt: string;
      endedAt: string | null;
    }>('/api/session/current', { method: 'GET' });
  }

  async getHistory(limit = 20, offset = 0) {
    return this.request<
      Array<{
        id: string;
        status: string;
        tiktokUsername: string | null;
        startedAt: string;
        endedAt: string | null;
        commentCount: number;
      }>
    >(`/api/session/history?limit=${limit}&offset=${offset}`, { method: 'GET' });
  }

  // Comments
  async getComments(sessionId?: string) {
    const params = sessionId ? `?sessionId=${sessionId}` : '';
    return this.request<Array<{
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string;
      content: string;
      commentType: string;
      giftName?: string;
      giftCount?: number;
      createdAt: number;
    }>>(`/api/comments${params}`, { method: 'GET' });
  }

  async getStats() {
    return this.request<{
      commentCount: number;
      giftCount: number;
      likeCount: number;
      followCount: number;
      commentsPerMinute: number;
      topCommenters: Array<{ username: string; count: number }>;
    }>('/api/comments/stats', { method: 'GET' });
  }

  // Config
  async updateTTS(data: {
    ttsEnabled?: boolean;
    ttsVoice?: string;
    ttsSpeed?: number;
    ttsVolume?: number;
    ttsReadName?: boolean;
    ttsPrefix?: string;
  }) {
    return this.request('/api/config/tts', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async updateFilter(data: {
    filterSpam?: boolean;
    filterLinks?: boolean;
    filterMaxLen?: number;
    blockedWords?: string[];
  }) {
    return this.request('/api/config/filter', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getVoices() {
    return this.request<
      Array<{
        id: string;
        name: string;
        language: string;
        gender: 'Male' | 'Female';
      }>
    >('/api/config/voices', { method: 'GET' });
  }

  async testTTS(text: string, voice: string, speed: number, volume: number) {
    return this.request<{ audioBase64: string }>('/api/tts/test', {
      method: 'POST',
      body: JSON.stringify({ text, voice, speed, volume }),
    });
  }
}

export const api = new ApiClient();
