'use client';

import { useState, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Shield,
  Paintbrush,
  Check,
  Loader2,
  Save,
  Plus,
  X,
  Type,
  Maximize,
  Image,
  Sparkles,
  Clock,
  Palette,
  Play,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';

type Tab = 'tts' | 'filter' | 'overlay';

const THEMES = [
  { id: 'default', name: 'Mặc định', colors: ['#14b8a6', '#0f766e', '#134e4a'] },
  { id: 'neon', name: 'Neon', colors: ['#a855f7', '#7c3aed', '#581c87'] },
  { id: 'minimal', name: 'Tối giản', colors: ['#71717a', '#52525b', '#27272a'] },
  { id: 'cute', name: 'Đáng yêu', colors: ['#f472b6', '#ec4899', '#9d174d'] },
  { id: 'dark', name: 'Tối', colors: ['#1e293b', '#0f172a', '#020617'] },
] as const;

const ANIMATION_OPTIONS = [
  { id: 'slide', name: 'Trượt' },
  { id: 'fade', name: 'Mờ dần' },
  { id: 'bounce', name: 'Nảy' },
  { id: 'pop', name: 'Phóng to' },
] as const;

const PRESET_COLORS = [
  '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6',
  '#ec4899', '#ef4444', '#f59e0b', '#22c55e',
  '#ffffff', '#a1a1aa', '#71717a', '#000000',
];

export default function SettingsPage() {
  const { widget, setWidget } = useStore();
  const [activeTab, setActiveTab] = useState<Tab>('tts');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [voices, setVoices] = useState<Array<{ id: string; name: string; language: string; gender: string }>>([]);

  // TTS state
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsVoice, setTtsVoice] = useState('vi-VN-HoaiMyNeural');
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsVolume, setTtsVolume] = useState(1.0);
  const [ttsReadName, setTtsReadName] = useState(true);
  const [ttsPrefix, setTtsPrefix] = useState('');

  // Filter state
  const [filterSpam, setFilterSpam] = useState(true);
  const [filterLinks, setFilterLinks] = useState(true);
  const [filterMaxLen, setFilterMaxLen] = useState(500);
  const [blockedWords, setBlockedWords] = useState<string[]>([]);
  const [newBlockedWord, setNewBlockedWord] = useState('');

  // TTS Test
  const [testText, setTestText] = useState('Xin chào mọi người, đây là giọng đọc demo');
  const [testingTTS, setTestingTTS] = useState(false);

  // Overlay state
  const [overlayTheme, setOverlayTheme] = useState('default');
  const [overlayFont, setOverlayFont] = useState(14);
  const [overlayMax, setOverlayMax] = useState(5);
  const [overlayAvatar, setOverlayAvatar] = useState(true);
  const [overlayAnimation, setOverlayAnimation] = useState('slide');
  const [overlayDuration, setOverlayDuration] = useState(5);
  const [overlayBg, setOverlayBg] = useState('#000000');
  const [overlayColor, setOverlayColor] = useState('#14b8a6');

  // Load voices
  useEffect(() => {
    api.getVoices().then((res) => {
      if (res.success && res.data) {
        setVoices(res.data);
      }
    });
  }, []);

  // Load widget config
  useEffect(() => {
    if (widget) {
      setTtsEnabled(widget.ttsEnabled ?? false);
      setTtsVoice(widget.ttsVoice ?? 'vi-VN-HoaiMyNeural');
      setTtsSpeed(widget.ttsSpeed ?? 1.0);
      setTtsVolume(widget.ttsVolume ?? 1.0);
      setTtsReadName(widget.ttsReadName ?? true);
      setTtsPrefix(widget.ttsPrefix ?? '');
      setFilterSpam(widget.filterSpam ?? true);
      setFilterLinks(widget.filterLinks ?? true);
      setFilterMaxLen(widget.filterMaxLen ?? 500);
      const bw = widget.blockedWords;
      setBlockedWords(
        Array.isArray(bw) ? bw
          : typeof bw === 'string' ? (() => { try { return JSON.parse(bw); } catch { return []; } })()
          : []
      );
      setOverlayTheme(widget.overlayTheme ?? 'default');
      setOverlayFont(widget.overlayFont ?? 14);
      setOverlayMax(widget.overlayMax ?? 5);
      setOverlayAvatar(widget.overlayAvatar ?? true);
      setOverlayAnimation(widget.overlayAnimation ?? 'slide');
      setOverlayDuration(widget.overlayDuration ?? 5);
      setOverlayBg(widget.overlayBg ?? '#000000');
      setOverlayColor(widget.overlayColor ?? '#14b8a6');
    }
  }, [widget]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);

    try {
      if (activeTab === 'tts') {
        await api.updateTTS({
          ttsEnabled,
          ttsVoice,
          ttsSpeed,
          ttsVolume,
          ttsReadName,
          ttsPrefix,
        });
      } else if (activeTab === 'filter') {
        await api.updateFilter({
          filterSpam,
          filterLinks,
          filterMaxLen,
          blockedWords,
        });
      } else if (activeTab === 'overlay') {
        await api.updateWidget({
          overlayTheme,
          overlayFont,
          overlayMax,
          overlayAvatar,
          overlayAnimation,
          overlayDuration,
          overlayBg,
          overlayColor,
        });
      }

      // Reload widget
      const res = await api.getWidget();
      if (res.success && res.data) {
        setWidget(res.data);
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      alert('Lỗi lưu cài đặt');
    } finally {
      setSaving(false);
    }
  };

  const addBlockedWord = () => {
    const word = newBlockedWord.trim().toLowerCase();
    if (word && !blockedWords.includes(word)) {
      setBlockedWords([...blockedWords, word]);
      setNewBlockedWord('');
    }
  };

  const removeBlockedWord = (word: string) => {
    setBlockedWords(blockedWords.filter((w) => w !== word));
  };

  const handleTestTTS = async () => {
    if (!testText.trim() || testingTTS) return;
    setTestingTTS(true);
    try {
      const res = await api.testTTS(testText, ttsVoice, ttsSpeed, ttsVolume);
      if (res.success && res.data?.audioBase64) {
        const binary = atob(res.data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const audioBlob = new Blob([bytes], { type: 'audio/mp3' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.volume = ttsVolume;
        audio.play();
        audio.onended = () => URL.revokeObjectURL(audioUrl);
      } else {
        alert(res.error || 'Không thể tạo audio');
      }
    } catch {
      alert('Lỗi kết nối khi test giọng đọc');
    } finally {
      setTestingTTS(false);
    }
  };

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'tts', label: 'Cài đặt giọng đọc', icon: Volume2 },
    { id: 'filter', label: 'Bộ lọc', icon: Shield },
    { id: 'overlay', label: 'Giao diện widget', icon: Paintbrush },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Cài đặt</h1>
        <p className="text-dark-500 text-sm mt-1">
          Cấu hình TTS, bộ lọc và giao diện widget
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Tab Navigation */}
        <div className="lg:col-span-1">
          <div className="card p-2 space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20'
                    : 'text-dark-500 hover:text-white hover:bg-dark-100'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Settings Content */}
        <div className="lg:col-span-3">
          <div className="card">
            {/* TTS Settings */}
            {activeTab === 'tts' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white mb-1">Cài đặt giọng đọc</h2>
                  <p className="text-sm text-dark-500">Cấu hình giọng đọc comment</p>
                </div>

                {/* Enable TTS */}
                <div className="flex items-center justify-between p-4 bg-dark-100 rounded-lg">
                  <div className="flex items-center gap-3">
                    {ttsEnabled ? (
                      <Volume2 className="w-5 h-5 text-primary-400" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-dark-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-white">Bật TTS</p>
                      <p className="text-xs text-dark-500">Đọc comment bằng giọng nói</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ttsEnabled}
                      onChange={(e) => setTtsEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                </div>

                {/* Voice Select */}
                <div>
                  <label className="label">Giọng đọc</label>
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="input-field"
                  >
                    {voices.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.name} ({voice.gender})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Test TTS */}
                <div className="p-4 bg-dark-100 rounded-lg space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Play className="w-4 h-4 text-primary-400" />
                    <p className="text-sm font-medium text-white">Test giọng đọc</p>
                  </div>
                  <div>
                    <label className="label">Nội dung test</label>
                    <input
                      type="text"
                      value={testText}
                      onChange={(e) => setTestText(e.target.value)}
                      className="input-field text-sm"
                      placeholder="Nhập nội dung cần nghe thử..."
                    />
                  </div>
                  <button
                    onClick={handleTestTTS}
                    disabled={testingTTS || !testText.trim()}
                    className="btn-primary flex items-center gap-2 text-sm"
                  >
                    {testingTTS ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                    {testingTTS ? 'Đang tạo audio...' : 'Nghe thử'}
                  </button>
                </div>

                {/* Speed */}
                <div>
                  <label className="label">
                    Tốc độ: <span className="text-primary-400">{ttsSpeed.toFixed(1)}x</span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={ttsSpeed}
                    onChange={(e) => setTtsSpeed(parseFloat(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>0.5x</span>
                    <span>2.0x</span>
                  </div>
                </div>

                {/* Volume */}
                <div>
                  <label className="label">
                    Âm lượng: <span className="text-primary-400">{Math.round(ttsVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1.0"
                    step="0.05"
                    value={ttsVolume}
                    onChange={(e) => setTtsVolume(parseFloat(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>0%</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Read Name */}
                <div className="flex items-center justify-between p-4 bg-dark-100 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-white">Đọc tên người gửi</p>
                    <p className="text-xs text-dark-500">Ví dụ: "Minh Anh nói: Hay quá"</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ttsReadName}
                      onChange={(e) => setTtsReadName(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                </div>

                {/* Prefix */}
                <div>
                  <label className="label">Tiền tố</label>
                  <input
                    type="text"
                    value={ttsPrefix}
                    onChange={(e) => setTtsPrefix(e.target.value)}
                    placeholder="Ví dụ: 'Có tin nhắn mới:'"
                    className="input-field"
                  />
                  <p className="text-xs text-dark-500 mt-1">Nội dung trước khi đọc comment</p>
                </div>
              </div>
            )}

            {/* Filter Settings */}
            {activeTab === 'filter' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white mb-1">Bộ lọc comment</h2>
                  <p className="text-sm text-dark-500">Lọc comment spam và nội dung không mong muốn</p>
                </div>

                {/* Spam Filter */}
                <div className="flex items-center justify-between p-4 bg-dark-100 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-primary-400" />
                    <div>
                      <p className="text-sm font-medium text-white">Chống spam</p>
                      <p className="text-xs text-dark-500">Tự động loại bỏ comment spam</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterSpam}
                      onChange={(e) => setFilterSpam(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                </div>

                {/* Link Filter */}
                <div className="flex items-center justify-between p-4 bg-dark-100 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-primary-400">🔗</span>
                    <div>
                      <p className="text-sm font-medium text-white">Ẩn link</p>
                      <p className="text-xs text-dark-500">Loại bỏ comment chứa link</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterLinks}
                      onChange={(e) => setFilterLinks(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                </div>

                {/* Max Length */}
                <div>
                  <label className="label">
                    Độ dài tối đa: <span className="text-primary-400">{filterMaxLen} ký tự</span>
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="1000"
                    step="10"
                    value={filterMaxLen}
                    onChange={(e) => setFilterMaxLen(parseInt(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>10</span>
                    <span>1000</span>
                  </div>
                </div>

                {/* Blocked Words */}
                <div>
                  <label className="label">Từ khóa bị chặn</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newBlockedWord}
                      onChange={(e) => setNewBlockedWord(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addBlockedWord()}
                      placeholder="Nhập từ muốn chặn..."
                      className="input-field flex-1"
                    />
                    <button
                      onClick={addBlockedWord}
                      className="btn-primary px-4 flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm
                    </button>
                  </div>

                  {blockedWords.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {blockedWords.map((word) => (
                        <span
                          key={word}
                          className="inline-flex items-center gap-1 bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-3 py-1 rounded-full"
                        >
                          {word}
                          <button
                            onClick={() => removeBlockedWord(word)}
                            className="hover:text-red-300"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {blockedWords.length === 0 && (
                    <p className="text-xs text-dark-500 mt-2">Chưa có từ khóa bị chặn</p>
                  )}
                </div>
              </div>
            )}

            {/* Overlay Settings */}
            {activeTab === 'overlay' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white mb-1">Giao diện widget</h2>
                  <p className="text-sm text-dark-500">Cấu hình hiển thị widget overlay</p>
                </div>

                {/* Theme Selector */}
                <div>
                  <label className="label">Giao diện</label>
                  <div className="grid grid-cols-5 gap-3">
                    {THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        onClick={() => setOverlayTheme(theme.id)}
                        className={`relative p-3 rounded-lg border-2 transition-all ${
                          overlayTheme === theme.id
                            ? 'border-primary-500 bg-primary-500/10'
                            : 'border-dark-200 hover:border-dark-300 bg-dark-100'
                        }`}
                      >
                        {overlayTheme === theme.id && (
                          <div className="absolute -top-1.5 -right-1.5 bg-primary-500 rounded-full p-0.5">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                        )}
                        <div className="flex gap-1 mb-2">
                          {theme.colors.map((color, i) => (
                            <div
                              key={i}
                              className="w-4 h-4 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        <p className="text-xs font-medium text-white">{theme.name}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size */}
                <div>
                  <label className="label">
                    Cỡ chữ: <span className="text-primary-400">{overlayFont}px</span>
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="24"
                    step="1"
                    value={overlayFont}
                    onChange={(e) => setOverlayFont(parseInt(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>10px</span>
                    <span>24px</span>
                  </div>
                </div>

                {/* Max Comments */}
                <div>
                  <label className="label">
                    Số comment tối đa: <span className="text-primary-400">{overlayMax}</span>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    step="1"
                    value={overlayMax}
                    onChange={(e) => setOverlayMax(parseInt(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>1</span>
                    <span>20</span>
                  </div>
                </div>

                {/* Avatar Toggle */}
                <div className="flex items-center justify-between p-4 bg-dark-100 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Image className="w-5 h-5 text-primary-400" />
                    <div>
                      <p className="text-sm font-medium text-white">Hiển thị avatar</p>
                      <p className="text-xs text-dark-500">Hiển thị avatar người bình luận</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={overlayAvatar}
                      onChange={(e) => setOverlayAvatar(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                </div>

                {/* Animation */}
                <div>
                  <label className="label">Hiệu ứng</label>
                  <div className="grid grid-cols-4 gap-2">
                    {ANIMATION_OPTIONS.map((anim) => (
                      <button
                        key={anim.id}
                        onClick={() => setOverlayAnimation(anim.id)}
                        className={`py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                          overlayAnimation === anim.id
                            ? 'bg-primary-500 text-white'
                            : 'bg-dark-100 text-dark-500 hover:text-white hover:bg-dark-200 border border-dark-200'
                        }`}
                      >
                        {anim.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Duration */}
                <div>
                  <label className="label">
                    Thời gian hiển thị: <span className="text-primary-400">{overlayDuration}s</span>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    step="1"
                    value={overlayDuration}
                    onChange={(e) => setOverlayDuration(parseInt(e.target.value))}
                    className="w-full h-2 bg-dark-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                  />
                  <div className="flex justify-between text-xs text-dark-500 mt-1">
                    <span>1s</span>
                    <span>30s</span>
                  </div>
                </div>

                {/* Background Color */}
                <div>
                  <label className="label">Màu nền</label>
                  <div className="flex items-center gap-3">
                    <div className="flex flex-wrap gap-2">
                      {PRESET_COLORS.map((color) => (
                        <button
                          key={color}
                          onClick={() => setOverlayBg(color)}
                          className={`w-8 h-8 rounded-lg border-2 transition-all ${
                            overlayBg === color
                              ? 'border-primary-500 scale-110'
                              : 'border-dark-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="relative">
                      <input
                        type="color"
                        value={overlayBg}
                        onChange={(e) => setOverlayBg(e.target.value)}
                        className="w-8 h-8 rounded-lg cursor-pointer bg-transparent"
                      />
                    </div>
                    <span className="text-xs text-dark-500 font-mono">{overlayBg}</span>
                  </div>
                </div>

                {/* Comment Color */}
                <div>
                  <label className="label">Màu sắc</label>
                  <div className="flex items-center gap-3">
                    <div className="flex flex-wrap gap-2">
                      {PRESET_COLORS.map((color) => (
                        <button
                          key={color}
                          onClick={() => setOverlayColor(color)}
                          className={`w-8 h-8 rounded-lg border-2 transition-all ${
                            overlayColor === color
                              ? 'border-primary-500 scale-110'
                              : 'border-dark-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="relative">
                      <input
                        type="color"
                        value={overlayColor}
                        onChange={(e) => setOverlayColor(e.target.value)}
                        className="w-8 h-8 rounded-lg cursor-pointer bg-transparent"
                      />
                    </div>
                    <span className="text-xs text-dark-500 font-mono">{overlayColor}</span>
                  </div>
                </div>

                {/* Live Preview */}
                <div>
                  <label className="label">Xem trước</label>
                  <div
                    className="rounded-xl p-4 border border-dark-200 min-h-[120px]"
                    style={{ backgroundColor: overlayBg }}
                  >
                    <div className="space-y-2">
                      {[1, 2, 3].slice(0, Math.min(overlayMax, 3)).map((i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2"
                          style={{ fontSize: `${overlayFont}px` }}
                        >
                          {overlayAvatar && (
                            <div
                              className="rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
                              style={{
                                width: `${overlayFont + 10}px`,
                                height: `${overlayFont + 10}px`,
                                backgroundColor: overlayColor + '20',
                              }}
                            >
                              <span style={{ color: overlayColor, fontSize: `${overlayFont - 2}px` }} className="font-bold">
                                U
                              </span>
                            </div>
                          )}
                          <div>
                            <span className="font-semibold" style={{ color: overlayColor }}>
                              User{i}
                            </span>
                            <p style={{ color: '#ffffffcc' }}>Đây là comment mẫu số {i}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Save Button */}
            <div className="mt-8 pt-6 border-t border-dark-200 flex items-center justify-between">
              <div className="text-sm text-dark-500">
                {saved && (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <Check className="w-4 h-4" />
                    Đã lưu thành công
                  </span>
                )}
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-primary flex items-center gap-2"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="text-center text-xs text-dark-500 py-4">
        &copy; 2026 TLCR
      </div>
    </div>
  );
}
