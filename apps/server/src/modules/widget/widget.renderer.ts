import fs from 'fs';
import path from 'path';
import { env } from '../../config/env';

export interface WidgetRenderConfig {
  widgetKey: string;
  theme: string;
  fontSize: number;
  maxComments: number;
  showAvatar: boolean;
  animation: string;
  duration: number;
  bgColor: string;
  textColor: string;
  socketUrl: string;
}

/**
 * Render a self-contained HTML page for a widget overlay.
 * The page includes inline CSS and JS for Socket.IO + rendering.
 */
export function renderWidgetHTML(config: WidgetRenderConfig): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>TLCR Widget - ${config.widgetKey}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: ${config.bgColor === 'transparent' ? 'transparent' : config.bgColor};
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    overflow: hidden;
    width: 100vw;
    height: 100vh;
  }
  #comments-container {
    position: fixed;
    bottom: 20px;
    left: 20px;
    right: 20px;
    display: flex;
    flex-direction: column-reverse;
    gap: 8px;
    pointer-events: none;
  }
  .comment-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    max-width: 500px;
    padding: 10px 16px;
    border-radius: 12px;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(8px);
    color: ${config.textColor || '#ffffff'};
    font-size: ${config.fontSize}px;
    line-height: 1.4;
    animation: ${config.animation} 0.4s ease-out;
    transition: opacity 0.3s;
  }
  .comment-item.removing {
    opacity: 0;
    transform: translateY(20px);
  }
  .comment-avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    flex-shrink: 0;
    object-fit: cover;
  }
  .comment-body { flex: 1; min-width: 0; }
  .comment-name {
    font-weight: 700;
    margin-bottom: 2px;
    color: #5eead4;
  }
  .comment-text {
    word-break: break-word;
  }
  .comment-gift .comment-name { color: #fbbf24; }
  .comment-follow .comment-name { color: #a78bfa; }
  .comment-like .comment-name { color: #fb7185; }
  .comment-type-badge {
    font-size: 0.75em;
    margin-left: 6px;
    opacity: 0.7;
  }

  ${getThemeCSS(config.theme)}

  @keyframes slide {
    from { opacity: 0; transform: translateY(30px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes bounce {
    0% { opacity: 0; transform: translateY(30px) scale(0.9); }
    60% { transform: translateY(-5px) scale(1.02); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pop {
    0% { opacity: 0; transform: scale(0.5); }
    70% { transform: scale(1.05); }
    100% { opacity: 1; transform: scale(1); }
  }

  #status-indicator {
    position: fixed;
    top: 10px;
    right: 10px;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 12px;
    color: white;
    background: rgba(0,0,0,0.5);
    backdrop-filter: blur(4px);
    display: none;
  }
  #status-indicator.error {
    display: block;
    background: rgba(220, 38, 38, 0.8);
  }
</style>
</head>
<body>
  <div id="comments-container"></div>
  <div id="status-indicator"></div>

  <script>
    (function() {
      const CONFIG = ${JSON.stringify(config)};
      const container = document.getElementById('comments-container');
      const statusEl = document.getElementById('status-indicator');
      const MAX_COMMENTS = CONFIG.maxComments || 5;
      const REMOVE_DELAY = (CONFIG.duration || 5) * 1000;

      let audioCtx = null;

      function playAudio(buffer) {
        if (!audioCtx) {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        audioCtx.decodeAudioData(buffer, function(decoded) {
          const source = audioCtx.createBufferSource();
          source.buffer = decoded;
          source.connect(audioCtx.destination);
          source.start(0);
        }).catch(function(e) {
          console.error('Audio decode error:', e);
        });
      }

      function addComment(data) {
        const item = document.createElement('div');
        item.className = 'comment-item comment-' + (data.commentType || 'text');

        var avatarHTML = '';
        if (CONFIG.showAvatar && data.avatarUrl) {
          avatarHTML = '<img class="comment-avatar" src="' + escapeHtml(data.avatarUrl) + '" alt="" onerror="this.style.display=\\'none\\'" />';
        }

        var badge = '';
        if (data.commentType === 'gift') badge = '<span class="comment-type-badge">🎁</span>';
        if (data.commentType === 'follow') badge = '<span class="comment-type-badge">➕</span>';
        if (data.commentType === 'like') badge = '<span class="comment-type-badge">❤️</span>';

        item.innerHTML = avatarHTML +
          '<div class="comment-body">' +
            '<div class="comment-name">' + escapeHtml(data.displayName || data.username) + badge + '</div>' +
            '<div class="comment-text">' + escapeHtml(data.content) + '</div>' +
          '</div>';

        container.appendChild(item);

        // Limit visible comments
        while (container.children.length > MAX_COMMENTS) {
          var oldest = container.children[0];
          oldest.classList.add('removing');
          setTimeout(function(el) { el.remove(); }, 300, oldest);
        }

        // Auto-remove after duration
        setTimeout(function() {
          if (item.parentNode) {
            item.classList.add('removing');
            setTimeout(function() { item.remove(); }, 300);
          }
        }, REMOVE_DELAY);
      }

      function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
      }

      function connectSocket() {
        var script = document.createElement('script');
        script.src = CONFIG.socketUrl + '/socket.io/socket.io.js';
        script.onload = function() {
          var socket = io(CONFIG.socketUrl + '/widget', {
            query: { widgetKey: CONFIG.widgetKey },
            transports: ['websocket', 'polling']
          });

          socket.on('connect', function() {
            statusEl.style.display = 'none';
            console.log('[TLCR] Connected');
          });

          socket.on('disconnect', function() {
            statusEl.textContent = 'Disconnected - reconnecting...';
            statusEl.className = 'error';
          });

          socket.on('comment', function(data) {
            if (!data.filtered) {
              addComment(data);
            }
          });

          socket.on('tts:audio', function(data) {
            try {
              if (data instanceof ArrayBuffer) {
                playAudio(data);
              } else if (data && data.buffer) {
                playAudio(data.buffer);
              }
            } catch(e) {
              console.error('[TLCR] Audio playback error:', e);
            }
          });

          socket.on('connect_error', function(err) {
            statusEl.textContent = 'Connection error';
            statusEl.className = 'error';
          });
        };
        document.head.appendChild(script);
      }

      connectSocket();
    })();
  </script>
</body>
</html>`;
}

function getThemeCSS(theme: string): string {
  switch (theme) {
    case 'neon':
      return `
        .comment-item {
          border: 1px solid rgba(94, 234, 212, 0.4);
          box-shadow: 0 0 15px rgba(94, 234, 212, 0.2), inset 0 0 15px rgba(94, 234, 212, 0.05);
        }
        .comment-name { color: #5eead4; text-shadow: 0 0 8px rgba(94, 234, 212, 0.5); }
      `;
    case 'minimal':
      return `
        .comment-item {
          background: rgba(255, 255, 255, 0.95);
          color: #1a1a1a;
          border-radius: 4px;
          padding: 8px 12px;
        }
        .comment-name { color: #0ea5e9; }
      `;
    case 'cute':
      return `
        .comment-item {
          background: linear-gradient(135deg, rgba(251, 191, 36, 0.3), rgba(244, 114, 182, 0.3));
          border: 1px solid rgba(251, 191, 36, 0.3);
          border-radius: 16px;
        }
        .comment-name { color: #f472b6; }
      `;
    case 'dark':
      return `
        .comment-item {
          background: rgba(0, 0, 0, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 4px;
        }
        .comment-name { color: #22d3ee; }
      `;
    default: // 'default'
      return '';
  }
}

/**
 * Build a full widget page URL.
 */
export function getWidgetURL(widgetKey: string, baseUrl: string): string {
  return `${baseUrl}/widget/${widgetKey}`;
}
