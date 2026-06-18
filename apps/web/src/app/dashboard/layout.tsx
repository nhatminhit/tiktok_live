'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { MessageCircle, LayoutDashboard, Settings, LogOut, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { getSocket, joinDashboard, leaveDashboard, disconnectSocket } from '@/lib/socket';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Bảng điều khiển', icon: LayoutDashboard },
  { href: '/dashboard/settings', label: 'Cài đặt', icon: Settings },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, setUser, setToken, setWidget, setSession, setStats, logout } = useStore();
  const [initialized, setInitialized] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('tlcr_token');
    if (!token) {
      router.push('/login');
      return;
    }

    api.setToken(token);
    setToken(token);

    const loadUser = async () => {
      const res = await api.getMe();
      if (res.success && res.data) {
        setUser(res.data.user);
        localStorage.setItem('tlcr_user', JSON.stringify(res.data.user));

        // Connect socket
        const socket = getSocket();
        joinDashboard(res.data.user.id);

        // Listen for events
        socket.on('stats:update', (stats: any) => {
          setStats(stats);
        });

        // Load widget config
        const widgetRes = await api.getWidget();
        if (widgetRes.success && widgetRes.data) {
          setWidget(widgetRes.data);
        }

        // Load current session
        const sessionRes = await api.getCurrentSession();
        if (sessionRes.success && sessionRes.data) {
          setSession(sessionRes.data);
        }

        // Load stats
        const statsRes = await api.getStats();
        if (statsRes.success && statsRes.data) {
          setStats(statsRes.data);
        }
      } else {
        localStorage.removeItem('tlcr_token');
        localStorage.removeItem('tlcr_user');
        router.push('/login');
      }
      setInitialized(true);
    };

    loadUser();

    return () => {
      const storedUser = localStorage.getItem('tlcr_user');
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          leaveDashboard(parsed.id);
        } catch {}
      }
    };
  }, []);

  const handleLogout = () => {
    const storedUser = localStorage.getItem('tlcr_user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        leaveDashboard(parsed.id);
      } catch {}
    }
    disconnectSocket();
    api.setToken(null);
    logout();
    localStorage.removeItem('tlcr_token');
    localStorage.removeItem('tlcr_user');
    router.push('/login');
  };

  if (!initialized) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center animate-pulse">
            <MessageCircle className="w-6 h-6 text-white" />
          </div>
          <p className="text-dark-500 text-sm">Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-50 bg-[#0a0a0f]/80 backdrop-blur-xl border-b border-dark-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">TLCR</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === item.href
                    ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20'
                    : 'text-dark-500 hover:text-white hover:bg-dark-100'
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden sm:flex items-center gap-2 text-sm text-dark-500">
                <div className="w-8 h-8 bg-dark-200 rounded-full flex items-center justify-center">
                  <User className="w-4 h-4 text-dark-500" />
                </div>
                <span className="max-w-[120px] truncate">{user.name || user.email}</span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-2 text-dark-500 hover:text-red-400 hover:bg-dark-100 rounded-lg transition-colors"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-dark-500 hover:text-white hover:bg-dark-100 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileMenuOpen ? (
                  <path d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path d="M3 12h18M3 6h18M3 18h18" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-dark-200 bg-[#0a0a0f]">
            <div className="px-4 py-2 space-y-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    pathname === item.href
                      ? 'bg-primary-500/10 text-primary-400'
                      : 'text-dark-500 hover:text-white hover:bg-dark-100'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
