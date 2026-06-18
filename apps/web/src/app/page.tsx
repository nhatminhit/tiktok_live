'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  MessageCircle,
  Volume2,
  Palette,
  Zap,
  Wifi,
  MonitorPlay,
  Copy,
  Check,
  ArrowRight,
  Sparkles,
  Gift,
  Heart,
  Eye,
} from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('tlcr_token');
    if (token) {
      router.push('/dashboard');
    }
  }, [router]);

  const features = [
    {
      icon: Volume2,
      title: 'Đọc comment bằng giọng nói',
      desc: 'TTS đồng bộ hóa đọc mỗi comment bằng giọng tự nhiên, hỗ trợ 9 ngôn ngữ.',
    },
    {
      icon: Zap,
      title: 'Real-time',
      desc: 'Comment hiển thị trong thời gian thực. Không delay. Cập nhật liên tục.',
    },
    {
      icon: Palette,
      title: '5 Theme Overlay',
      desc: 'Chọn theme phù hợp: Default, Neon, Minimal, Cute, Dark. Tùy chỉnh màu sắc.',
    },
    {
      icon: MessageCircle,
      title: 'Miễn phí',
      desc: 'Sử dụng miễn phí với tính năng đầy đủ. Không cần trả tiền để bắt đầu.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Nhập link Live',
      desc: 'Copy link TikTok Live của bạn và dán vào dashboard',
      icon: MonitorPlay,
    },
    {
      num: '02',
      title: 'Cấu hình Widget',
      desc: 'Chọn theme, màu sắc, bộ lọc, và TTS theo ý muốn',
      icon: SettingsIcon,
    },
    {
      num: '03',
      title: 'Copy Widget vào OBS',
      desc: 'Copy URL Widget và thêm Browser Source vào OBS Studio',
      icon: Copy,
    },
  ];

  const mockComments = [
    { name: 'Minh Anh', content: 'Hay quá cảm ơn nha!', color: 'text-pink-400' },
    { name: 'Tuan Anh', content: 'Chào buổi tối mọi người', color: 'text-blue-400' },
    { name: 'Linh Chi', content: 'Demo đẹp lắm', color: 'text-green-400' },
    { name: 'Hoang Nam', content: 'Thử demo xem sao', color: 'text-yellow-400' },
  ];

  const [mockIdx, setMockIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMockIdx((prev) => (prev + 1) % mockComments.length);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 bg-[#0a0a0f]/80 backdrop-blur-xl border-b border-dark-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">TLCR</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/login')}
              className="btn-ghost text-sm"
            >
              Đăng nhập
            </button>
            <button
              onClick={() => router.push('/register')}
              className="btn-primary text-sm"
            >
              Bắt đầu miễn phí
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary-500/10 rounded-full blur-[120px]" />

        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 bg-primary-500/10 border border-primary-500/20 rounded-full px-4 py-1.5 mb-8">
            <Sparkles className="w-4 h-4 text-primary-400" />
            <span className="text-sm text-primary-300 font-medium">Miễn phí - Không cần thẻ tín dụng</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold mb-6 leading-tight">
            Đọc Comment <span className="gradient-text">TikTok Live</span>
            <br />
            bằng Widget Overlay
          </h1>

          <p className="text-lg sm:text-xl text-dark-600 max-w-2xl mx-auto mb-10">
            Hiển thị comment TikTok Live trên OBS Studio với TTS đọc comment bằng giọng nói,
            5 theme overlay đẹp và bộ lọc comment tự động.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => router.push('/register')}
              className="btn-primary text-lg px-8 py-3 flex items-center gap-2"
            >
              Bắt đầu sử dụng
              <ArrowRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => router.push('/login')}
              className="btn-secondary text-lg px-8 py-3"
            >
              Đăng nhập
            </button>
          </div>

          {/* Stats */}
          <div className="flex items-center justify-center gap-8 mt-12 text-dark-500 text-sm">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>1000+ người sử dụng</span>
            </div>
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              <span>5M+ comment đã đọc</span>
            </div>
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4" />
              <span>4.8/5 đánh giá</span>
            </div>
          </div>
        </div>
      </section>

      {/* Widget Demo Mockup */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="relative">
            {/* Browser frame */}
            <div className="bg-dark-50 border border-dark-200 rounded-xl overflow-hidden glow-strong">
              {/* Browser toolbar */}
              <div className="bg-dark-100 px-4 py-3 flex items-center gap-2 border-b border-dark-200">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                  <div className="w-3 h-3 rounded-full bg-green-500/80" />
                </div>
                <div className="flex-1 bg-dark-200 rounded-md px-3 py-1 ml-4 text-xs text-dark-500 font-mono">
                  localhost:3001/widget/abc123...
                </div>
              </div>

              {/* Widget preview */}
              <div className="bg-gradient-to-br from-dark-100 to-dark-50 p-8 min-h-[300px] flex items-end relative">
                {/* Simulated OBS background */}
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute top-4 left-4 text-xs text-dark-500 font-mono">OBS Studio Preview</div>
                </div>

                {/* Widget overlay preview */}
                <div className="w-full max-w-sm ml-auto">
                  <div className="bg-black/60 backdrop-blur-sm rounded-xl p-4 border border-dark-300/50">
                    {/* Comment */}
                    <div className="space-y-2">
                      {mockComments.map((c, i) => (
                        <div
                          key={i}
                          className={`flex items-start gap-2 transition-all duration-500 ${
                            i === mockIdx ? 'opacity-100 translate-x-0' : i < mockIdx ? 'opacity-40' : 'opacity-60'
                          }`}
                        >
                          <div className="w-7 h-7 rounded-full bg-primary-500/20 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-bold text-primary-400">
                              {c.name.charAt(0)}
                            </span>
                          </div>
                          <div>
                            <span className={`text-xs font-semibold ${c.color}`}>{c.name}</span>
                            <p className="text-sm text-white/90">{c.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating badges */}
            <div className="absolute -top-4 -right-4 bg-primary-500 rounded-full p-3 animate-float">
              <MessageCircle className="w-6 h-6 text-white" />
            </div>
            <div className="absolute -bottom-4 -left-4 bg-dark-50 border border-dark-200 rounded-full p-3 animate-float" style={{ animationDelay: '1s' }}>
              <Gift className="w-6 h-6 text-yellow-400" />
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Guide */}
      <section className="py-20 px-4 bg-dark-50/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              3 bước để <span className="gradient-text">bắt đầu</span>
            </h2>
            <p className="text-dark-500 text-lg">
              Chỉ cần 3 bước đơn giản là bạn có thể sử dụng Widget
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((step, i) => (
              <div key={i} className="relative">
                <div className="card-hover text-center">
                  <div className="w-14 h-14 bg-primary-500/10 border border-primary-500/20 rounded-xl flex items-center justify-center mx-auto mb-5">
                    <step.icon className="w-7 h-7 text-primary-400" />
                  </div>
                  <div className="text-xs font-bold text-primary-500 mb-2">BƯỚC {step.num}</div>
                  <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                  <p className="text-sm text-dark-500">{step.desc}</p>
                </div>
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute top-1/2 -right-4 transform -translate-y-1/2">
                    <ArrowRight className="w-6 h-6 text-dark-400" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Tính năng <span className="gradient-text">nổi bật</span>
            </h2>
            <p className="text-dark-500 text-lg">
              Mỗi tính năng được thiết kế để hỗ trợ streamer Việt Nam
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {features.map((f, i) => (
              <div key={i} className="card-hover group">
                <div className="w-12 h-12 bg-primary-500/10 border border-primary-500/20 rounded-xl flex items-center justify-center mb-4 group-hover:bg-primary-500/20 transition-colors">
                  <f.icon className="w-6 h-6 text-primary-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-dark-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="card bg-gradient-to-br from-primary-500/10 to-dark-50 border-primary-500/20 text-center py-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Sẵn sàng <span className="gradient-text">bắt đầu</span>?
            </h2>
            <p className="text-dark-500 text-lg mb-8 max-w-xl mx-auto">
              Đăng ký tài khoản miễn phí và bắt đầu đọc comment TikTok Live ngay bây giờ
            </p>
            <button
              onClick={() => router.push('/register')}
              className="btn-primary text-lg px-10 py-3.5 flex items-center gap-2 mx-auto"
            >
              Đăng ký miễn phí
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-dark-200 py-12 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-primary-500 rounded-lg flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white">TLCR</span>
            <span className="text-dark-500 text-sm">TikTok Live Comment Reader</span>
          </div>
          <div className="text-dark-500 text-sm">
            &copy; 2026 TLCR. Tất cả quyền được bảo lưu.
          </div>
        </div>
      </footer>
    </div>
  );
}

// Settings icon component (used in step guide)
function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
