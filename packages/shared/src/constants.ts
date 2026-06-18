export const TTS_VOICES = [
  { id: 'vi-VN-HoaiMyNeural', name: 'Hoài My (Nữ - Bắc)', language: 'vi', gender: 'Female' as const },
  { id: 'vi-VN-NamMinhNeural', name: 'Nam Minh (Nam - Bắc)', language: 'vi', gender: 'Male' as const },
  { id: 'vi-VN-LeMinhNeural', name: 'Lê Minh (Nam)', language: 'vi', gender: 'Male' as const },
  { id: 'en-US-JennyNeural', name: 'Jenny (Female - US)', language: 'en', gender: 'Female' as const },
  { id: 'en-US-GuyNeural', name: 'Guy (Male - US)', language: 'en', gender: 'Male' as const },
  { id: 'ja-JP-NanamiNeural', name: 'Nanami (Female - JP)', language: 'ja', gender: 'Female' as const },
  { id: 'ko-KR-SunHiNeural', name: 'SunHi (Female - KR)', language: 'ko', gender: 'Female' as const },
  { id: 'zh-CN-XiaoxiaoNeural', name: 'Xiaoxiao (Female - CN)', language: 'zh', gender: 'Female' as const },
  { id: 'th-TH-PremwadeeNeural', name: 'Premwadee (Female - TH)', language: 'th', gender: 'Female' as const },
] as const;

export const OVERLAY_THEMES = ['default', 'neon', 'minimal', 'cute', 'dark'] as const;

export const ANIMATION_TYPES = ['slide', 'fade', 'bounce', 'pop'] as const;

export const MAX_WIDGETS_PER_USER = 3;
export const MAX_COMMENTS_PER_MINUTE = 100;
export const WIDGET_KEY_LENGTH = 16;
