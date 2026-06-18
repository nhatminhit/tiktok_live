export const TTS_VOICES = [
  { id: 'vi-VN-HoaiMyNeural', name: 'Hoài My (Nữ - Bắc)', language: 'vi', gender: 'Female' as const },
  { id: 'vi-VN-NamMinhNeural', name: 'Nam Minh (Nam - Bắc)', language: 'vi', gender: 'Male' as const },
  { id: 'vi-VN-LeMinhNeural', name: 'Lê Minh (Nam)', language: 'vi', gender: 'Male' as const },
  { id: 'vi-VN-PhuongTriNeural', name: 'Phương Trí (Nam)', language: 'vi', gender: 'Male' as const },
  { id: 'en-US-JennyNeural', name: 'Jenny (Female - US)', language: 'en', gender: 'Female' as const },
  { id: 'en-US-GuyNeural', name: 'Guy (Male - US)', language: 'en', gender: 'Male' as const },
  { id: 'en-US-AriaNeural', name: 'Aria (Female - US)', language: 'en', gender: 'Female' as const },
  { id: 'ja-JP-NanamiNeural', name: 'Nanami (Female - JP)', language: 'ja', gender: 'Female' as const },
  { id: 'ja-JP-KeitaNeural', name: 'Keita (Male - JP)', language: 'ja', gender: 'Male' as const },
  { id: 'ko-KR-SunHiNeural', name: 'SunHi (Female - KR)', language: 'ko', gender: 'Female' as const },
  { id: 'ko-KR-InJoonNeural', name: 'InJoon (Male - KR)', language: 'ko', gender: 'Male' as const },
  { id: 'zh-CN-XiaoxiaoNeural', name: 'Xiaoxiao (Female - CN)', language: 'zh', gender: 'Female' as const },
  { id: 'zh-CN-YunxiNeural', name: 'Yunxi (Male - CN)', language: 'zh', gender: 'Male' as const },
  { id: 'th-TH-PremwadeeNeural', name: 'Premwadee (Female - TH)', language: 'th', gender: 'Female' as const },
  { id: 'th-TH-PattaraNeural', name: 'Pattara (Male - TH)', language: 'th', gender: 'Male' as const },
  { id: 'fr-FR-DeniseNeural', name: 'Denise (Female - FR)', language: 'fr', gender: 'Female' as const },
  { id: 'de-DE-KatjaNeural', name: 'Katja (Female - DE)', language: 'de', gender: 'Female' as const },
  { id: 'es-ES-ElviraNeural', name: 'Elvira (Female - ES)', language: 'es', gender: 'Female' as const },
  { id: 'pt-BR-FranciscaNeural', name: 'Francisca (Female - BR)', language: 'pt', gender: 'Female' as const },
] as const;

export function getVoiceById(voiceId: string) {
  return TTS_VOICES.find((v) => v.id === voiceId) || null;
}

export function getVoicesByLanguage(language: string) {
  return TTS_VOICES.filter((v) => v.language === language);
}
