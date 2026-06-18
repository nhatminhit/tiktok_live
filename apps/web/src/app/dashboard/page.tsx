'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  Check,
  MessageCircle,
  Gift,
  Heart,
  Users,
  BarChart3,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { getSocket } from '@/lib/socket';
const SERVER_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function DashboardPage() {
  const {
    session,
    comments,
    stats,
    widget,
    setSession,
    addComment,
    clearComments,
    setStats,
    setWidget,
  } = useStore();

  const [url, setUrl] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [simMode, setSimMode] = useState(false);
  const commentListRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  const isLive = session?.status === 'live' || session?.status === 'connecting';

  const widgetUrl = widget?.widgetKey
    ? `${SERVER_URL}/widget/${widget.widgetKey}`
    : '';

  // Socket listener for new comments
  useEffect(() => {
    const socket = getSocket();

    const handleComment = (data: any) => {
      addComment(data);
    };

    const handleSessionStatus = (status: any) => {
      const current = useStore.getState().session;
      if (status.status === 'disconnected' || status.status === 'ended') {
        setSession(null);
      } else if (current) {
        setSession({
          ...current,
          status: status.status,
          tiktokUsername: status.username || current.tiktokUsername,
        });
      }
    };

    socket.on('comment', handleComment);
    socket.on('comment:new', handleComment);
    socket.on('session:status', handleSessionStatus);

    return () => {
      socket.off('comment', handleComment);
      socket.off('comment:new', handleComment);
      socket.off('session:status', handleSessionStatus);
    };
  }, [addComment, setSession]);

  // Auto scroll comments
  useEffect(() => {
    if (autoScrollRef.current && commentListRef.current) {
      commentListRef.current.scrollTop = commentListRef.current.scrollHeight;
    }
  }, [comments]);

  const handleScroll = () => {
    if (!commentListRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = commentListRef.current;
    autoScrollRef.current = scrollHeight - scrollTop - clientHeight < 50;
  };

  // Load existing session comments
  useEffect(() => {
    if (session?.id) {
      api.getComments(session.id).then((res) => {
        if (res.success && res.data) {
          clearComments();
          res.data.forEach((comment) => addComment({ ...comment, commentType: comment.commentType as any }));
        }
      });
    }
  }, [session?.id]);

  const extractUsername = (input: string): string => {
    const cleaned = input.trim();
    if (cleaned.includes('tiktok.com')) {
      const match = cleaned.match(/tiktok\.com\/@([^/?]+)/);
      return match ? match[1] : cleaned;
    }
    return cleaned.replace('@', '');
  };

  const handleConnect = async () => {
    if (connecting) return;

    const username = extractUsername(url);
    if (!username && !simMode) return;

    setConnecting(true);
    try {
      const connectUrl = simMode ? 'demo' : username;
      const res = await api.connectLive(connectUrl, simMode);
      if (res.success && res.data) {
        setSession({
          id: res.data.sessionId,
          status: res.data.status,
          tiktokUsername: res.data.tiktokUsername,
          tiktokRoomId: null,
          startedAt: new Date().toISOString(),
          endedAt: null,
        });
        clearComments();
      } else {
        alert(res.error || 'Không thể kết nối');
      }
    } catch {
      alert('Lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (disconnecting) return;
    setDisconnecting(true);
    try {
      await api.disconnectLive();
      setSession(null);
      clearComments();
    } catch {
      // ignore
    } finally {
      setDisconnecting(false);
    }
  };

  const copyWidgetUrl = () => {
    if (widgetUrl) {
      navigator.clipboard.writeText(widgetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const regenerateKey = async () => {
    const res = await api.regenerateKey();
    if (res.success && res.data) {
      const widgetRes = await api.getWidget();
      if (widgetRes.success && widgetRes.data) {
        setWidget(widgetRes.data);
      }
    }
  };

  const getCommentIcon = (type: string) => {
    switch (type) {
      case 'gift':
        return <Gift className="w-3.5 h-3.5 text-yellow-400" />;
      case 'like':
        return <Heart className="w-3.5 h-3.5 text-pink-400" />;
      case 'follow':
        return <Users className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <MessageCircle className="w-3.5 h-3.5 text-primary-400" />;
    }
  };

  const getCommentColor = (type: string) => {
    switch (type) {
      case 'gift':
        return 'border-yellow-500/20 bg-yellow-500/5';
      case 'like':
        return 'border-pink-500/20 bg-pink-500/5';
      case 'follow':
        return 'border-purple-500/20 bg-purple-500/5';
      default:
        return 'border-dark-200 bg-dark-50';
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-dark-500 text-sm mt-1">
          Quản lý phòng chat TikTok Live của bạn
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={MessageCircle}
          label="Bình luận"
          value={stats.commentCount}
          color="text-primary-400"
          bgColor="bg-primary-500/10"
        />
        <StatCard
          icon={Gift}
          label="Quà tặng"
          value={stats.giftCount}
          color="text-yellow-400"
          bgColor="bg-yellow-500/10"
        />
        <StatCard
          icon={Heart}
          label="Tim"
          value={stats.likeCount}
          color="text-pink-400"
          bgColor="bg-pink-500/10"
        />
        <StatCard
          icon={BarChart3}
          label="Phút"
          value={stats.commentsPerMinute.toFixed(1)}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Connection & Widget */}
        <div className="space-y-6">
          {/* Connection Panel */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Kết nối</h2>
              {isLive ? (
                <span className="badge badge-green">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {session?.status === 'live' ? 'Đang sống' : 'Đang kết nối...'}
                </span>
              ) : (
                <span className="badge badge-red">
                  <span className="w-2 h-2 rounded-full bg-red-400" />
                  Offline
                </span>
              )}
            </div>

            {isLive && session?.tiktokUsername && (
              <div className="bg-dark-100 rounded-lg px-4 py-3 mb-4">
                <p className="text-xs text-dark-500 mb-1">Đang kết nối với</p>
                <p className="text-white font-medium">@{session.tiktokUsername}</p>
              </div>
            )}

            {!isLive && (
              <div className="space-y-3">
                <div>
                  <label className="label">Link hoặc tên TikTok</label>
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://www.tiktok.com/@user/live"
                    className="input-field text-sm"
                    disabled={isLive}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simMode}
                      onChange={(e) => setSimMode(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-dark-300 peer-focus:ring-2 peer-focus:ring-primary-500/50 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-500" />
                  </label>
                  <span className="text-sm text-dark-500">Chế độ Demo</span>
                </div>

                <button
                  onClick={handleConnect}
                  disabled={connecting || (!url && !simMode)}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  {connecting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  {connecting ? 'Đang kết nối...' : 'Kết nối'}
                </button>
              </div>
            )}

            {isLive && (
              <button
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="btn-danger w-full flex items-center justify-center gap-2"
              >
                {disconnecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
                {disconnecting ? 'Đang ngắt...' : 'Ngắt kết nối'}
              </button>
            )}
          </div>

          {/* Widget URL Box */}
          {widgetUrl && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">Link Widget</h2>
                <button
                  onClick={regenerateKey}
                  className="p-1.5 text-dark-500 hover:text-white hover:bg-dark-200 rounded-lg transition-colors"
                  title="Tạo lại key"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-dark-500 mb-3">
                Copy URL này và thêm vào OBS Studio như Browser Source
              </p>

              <div className="flex items-stretch gap-2">
                <div className="flex-1 bg-dark-100 border border-dark-300 rounded-lg px-3 py-2 overflow-hidden">
                  <p className="text-xs text-dark-600 font-mono truncate">{widgetUrl}</p>
                </div>
                <button
                  onClick={copyWidgetUrl}
                  className="bg-primary-500 hover:bg-primary-600 text-white px-4 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Đã copy
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 p-3 bg-dark-100 rounded-lg border border-dark-200">
                <p className="text-xs text-dark-500 font-medium mb-2">Hướng dẫn OBS:</p>
                <ol className="text-xs text-dark-500 space-y-1 list-decimal list-inside">
                  <li>Mở OBS Studio</li>
                  <li>Click + trong Sources</li>
                  <li>Chọn Browser</li>
                  <li>Paste URL vào trường URL</li>
                  <li>Đặt Width: 400, Height: 600</li>
                  <li>Tick "Shutdown source when not visible"</li>
                </ol>
              </div>
            </div>
          )}

          {/* Quick Stats */}
          {stats.topCommenters && stats.topCommenters.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-bold text-white mb-4">Top Người bình luận</h2>
              <div className="space-y-2">
                {stats.topCommenters.slice(0, 5).map((commenter, i) => (
                  <div
                    key={commenter.username}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-dark-500 w-5">{i + 1}.</span>
                      <span className="text-white">@{commenter.username}</span>
                    </div>
                    <span className="badge badge-blue">{commenter.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column - Comment Feed */}
        <div className="lg:col-span-2">
          <div className="card h-[600px] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Bình luận trực tuyến</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-dark-500">{comments.length} comment</span>
                {comments.length > 0 && (
                  <button
                    onClick={() => {
                      clearComments();
                    }}
                    className="p-1.5 text-dark-500 hover:text-red-400 hover:bg-dark-200 rounded-lg transition-colors text-xs"
                    title="Xóa comment"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Comment list */}
            <div
              ref={commentListRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto space-y-2 pr-1"
            >
              {comments.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-dark-500">
                  <MessageCircle className="w-12 h-12 mb-3 text-dark-300" />
                  <p className="text-sm">
                    {isLive
                      ? 'Đang chờ comment...'
                      : 'Kết nối vào TikTok Live để bắt đầu đọc comment'}
                  </p>
                </div>
              ) : (
                comments.map((comment, i) => (
                  <div
                    key={comment.id || i}
                    className={`comment-enter flex items-start gap-3 p-3 rounded-lg border transition-colors ${getCommentColor(comment.commentType)}`}
                  >
                    {/* Avatar */}
                    <div className="w-8 h-8 rounded-full bg-dark-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {comment.avatarUrl ? (
                        <img
                          src={comment.avatarUrl}
                          alt={comment.displayName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="text-xs font-bold text-dark-500">
                          {(comment.displayName || comment.username || '?').charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {getCommentIcon(comment.commentType)}
                        <span className="text-sm font-semibold text-white truncate">
                          {comment.displayName || comment.username}
                        </span>
                        <span className="text-xs text-dark-500 ml-auto flex-shrink-0">
                          {formatTime(comment.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-dark-600 mt-0.5 break-words">
                        {comment.commentType === 'gift' && comment.giftName ? (
                          <span>
                            Gửi{' '}
                            <span className="text-yellow-400 font-medium">
                              {comment.giftName}
                              {comment.giftCount && comment.giftCount > 1
                                ? ` x${comment.giftCount}`
                                : ''}
                            </span>
                          </span>
                        ) : comment.commentType === 'like' ? (
                          <span className="text-pink-400">Đang tim</span>
                        ) : comment.commentType === 'follow' ? (
                          <span className="text-purple-400">Đã theo dõi</span>
                        ) : comment.commentType === 'share' ? (
                          <span className="text-blue-400">Đã chia sẻ</span>
                        ) : (
                          comment.content
                        )}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Scroll to bottom indicator */}
            {!autoScrollRef.current && comments.length > 0 && (
              <div className="absolute bottom-20 right-8">
                <button
                  onClick={() => {
                    autoScrollRef.current = true;
                    if (commentListRef.current) {
                      commentListRef.current.scrollTop = commentListRef.current.scrollHeight;
                    }
                  }}
                  className="bg-primary-500 text-white rounded-full p-2 shadow-lg hover:bg-primary-600 transition-colors"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M19 12l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="text-center text-xs text-dark-500 py-4">
        © 2026 TLCR
      </div>
    </div>
  );
}

// Stat Card Component
function StatCard({
  icon: Icon,
  label,
  value,
  color,
  bgColor,
}: {
  icon: any;
  label: string;
  value: string | number;
  color: string;
  bgColor: string;
}) {
  return (
    <div className="card">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bgColor}`}>
          <Icon className={`w-5 h-5 ${color}`} />
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-xs text-dark-500">{label}</p>
        </div>
      </div>
    </div>
  );
}
