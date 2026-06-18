# TLCR - TikTok Live Comment Reader

Đọc comment TikTok Live real-time, hiển thị trên OBS overlay với TTS giọng Việt miễn phí.

---

## Tính năng chính

- **Đọc comment TikTok Live real-time** — Kết nối trực tiếp với live, nhận comment từng giây.
- **TTS giọng Việt (Edge TTS)** — Đọc comment bằng giọng nói Việt Nam, miễn phí, không cần API key.
- **5 theme overlay** — Mặc định, Neon, Tối giản, Đáng yêu, Tối.
- **Overlay trong suốt cho OBS Browser Source** — Widget tự động ẩn nền, hiển thị comment nổi trên video stream.
- **Dashboard quản lý** — Giao diện web để cấu hình, quản lý session, theo dõi comment.
- **Bộ lọc comment** — Chống spam, ẩn link, từ khóa bị chặn.
- **Test giọng đọc** — Nghe thử giọng trước khi áp dụng vào livestream thực tế.
- **Demo mode** — Chạy thử với dữ liệu giả lập, không cần tài khoản TikTok.

---

## Yêu cầu hệ thống

- **Node.js** 18+
- **npm**
- Chrome hoặc Chromium (cho Puppeteer headless browser)

---

## Cài đặt

```bash
git clone <repo-url>
cd tiktok-live-comment-reader
npm install
```

### Setup Database

```bash
npm run db:generate
npm run db:push
```

### Cấu hình môi trường

```bash
cp .env.example apps/server/.env
```

Chỉnh sửa `apps/server/.env` theo nhu cầu:

| Biên | Mặc định | Mô tả |
|------|----------|-------|
| `PORT` | `3001` | Port của server |
| `HOST` | `0.0.0.0` | Host của server |
| `DATABASE_URL` | `file:./dev.db` | Đường dẫn SQLite database |
| `JWT_SECRET` | - | Secret key JWT (bắt buộc khi production) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | API URL cho frontend |
| `NEXT_PUBLIC_WS_URL` | `http://localhost:3001` | WebSocket URL cho frontend |

---

## Chạy development

### Cách 1: Chạy tất cả (khuyến nghị)

```bash
npm run dev
```

Turborepo chạy đồng thời server (port 3001) và dashboard (port 3000).

### Cách 2: Chạy riêng từng phần

```bash
# Terminal 1: Server
cd apps/server && npm run dev

# Terminal 2: Dashboard
cd apps/web && npm run dev
```

---

## Truy cập

| Dịch vụ | Địa chỉ |
|---------|---------|
| Dashboard | `http://localhost:3000` |
| API Health | `http://localhost:3001/api/health` |
| Widget Overlay | `http://localhost:3001/widget/:key` |

---

## Hướng dẫn sử dụng

### Bước 1: Đăng nhập

- Mở `http://localhost:3000` trên trình duyệt.
- Click **"Đăng nhập Demo"** để vào chế độ demo, hoặc đăng ký tài khoản mới.

### Bước 2: Kết nối Live

- **Chế độ Demo:** Bật toggle **"Demo mode"** rồi click **"Kết nối"** — hệ thống tạo dữ liệu giả lập.
- **TikTok Live:** Nhập link hoặc username TikTok rồi click **"Kết nối"**.

### Bước 3: Copy Widget vào OBS

- Copy link widget hiển thị trên dashboard.
- Mở **OBS Studio** → **Add** → **Browser Source** → Paste link widget.
- Cài đặt Browser Source:
  - **Width:** 800
  - **Height:** 600
  - Tick **"Shutdown source when not visible"**

### Bước 4: Cấu hình

- **Tab "Cài đặt giọng đọc":** Bật TTS, chọn giọng, test nghe trước khi dùng.
- **Tab "Bộ lọc":** Chống spam, ẩn link, đặt từ khóa bị chặn.
- **Tab "Giao diện widget":** Chọn theme, font, hiệu ứng, thời gian hiển thị comment.

---

## Cấu trúc dự án

```
tiktok-live-comment-reader/
├── apps/
│   ├── server/              # Backend (Fastify + Prisma + Socket.IO)
│   │   ├── prisma/          # Schema database SQLite
│   │   └── src/
│   │       ├── main.ts      # Entry point
│   │       ├── config/      # env.ts, constants.ts
│   │       ├── modules/
│   │       │   ├── tiktok/  # Kết nối TikTok Live (zerody.one proxy)
│   │       │   ├── widget/  # Widget rendering + CRUD
│   │       │   ├── comment/ # Lọc + lưu comment
│   │       │   ├── tts/     # Edge TTS (msedge-tts)
│   │       │   ├── auth/    # JWT auth + demo mode
│   │       │   └── session/ # Quản lý phiên live
│   │       ├── socket/      # Socket.IO handlers
│   │       └── utils/       # Helpers, logger
│   └── web/                 # Dashboard (Next.js 14 + Tailwind)
├── packages/
│   └── shared/              # Shared types + constants
├── docker/                  # Docker setup
└── README.md
```

---

## Công nghệ

| Lớp | Công nghệ |
|-----|-----------|
| Backend | Fastify 4 + TypeScript |
| Database | SQLite + Prisma ORM |
| Real-time | Socket.IO |
| TikTok | Puppeteer-core + zerody.one proxy |
| TTS | Edge TTS (msedge-tts) — miễn phí |
| Dashboard | Next.js 14 + React 18 + Tailwind CSS |
| State | Zustand |
| Widget | HTML/CSS self-contained overlay |
| Monorepo | Turborepo |

---

## API Endpoints

### Public (không cần token)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/demo` | Đăng nhập demo |
| GET | `/api/config/voices` | Danh sách giọng TTS |
| GET | `/widget/:key` | Widget overlay page |

### Protected (cần Bearer token)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/api/auth/me` | Thông tin user hiện tại |
| GET | `/api/widget` | Lấy cấu hình widget |
| PUT | `/api/widget` | Cập nhật cấu hình widget |
| POST | `/api/widget/regenerate` | Tạo lại widget key |
| POST | `/api/session/connect` | Kết nối vào livestream |
| POST | `/api/session/disconnect` | Ngắt kết nối livestream |
| GET | `/api/session/current` | Session hiện tại |
| GET | `/api/session/history` | Lịch sử session |
| GET | `/api/comments` | Danh sách comment |
| GET | `/api/comments/stats` | Thống kê comment |
| GET | `/api/config` | Lấy cấu hình |
| PUT | `/api/config` | Cập nhật cấu hình |
| PUT | `/api/config/tts` | Cài đặt TTS |
| PUT | `/api/config/filter` | Cài đặt bộ lọc |
| POST | `/api/tts/test` | Test giọng đọc |
| POST | `/api/session/test-comment` | Gửi comment test |
| POST | `/api/session/test-gift` | Gửi gift test |

> **Định dạng response:** `{ success: boolean, data?: any, error?: string }`

---

## Docker

```bash
cd docker
docker-compose up -d
```

---

## License

MIT © 2026 TLCR
