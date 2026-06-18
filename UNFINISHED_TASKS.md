# TikTok Live Comment Reader — Task chưa hoàn thành

## Tình trạng hiện tại

| Component | Trạng thái | Ghi chú |
|-----------|-----------|---------|
| Server API (port 3001) | ✅ | Chạy OK, socket.io + REST |
| Dashboard (port 3000) | ✅ | Next.js 14, build OK |
| Simulation mode | ✅ | Chat, gift, like, follow |
| Browser automation (Puppeteer) | ✅ | stealth plugin, anti-detect |
| zerody.one integration | ✅ | Socket.IO client, auto reCAPTCHA solve |
| Circuit breaker + retry | ✅ | `tiktok.parser.ts` |
| Session management (DB) | ✅ | `tiktok.session.ts`, Prisma SQLite |
| **Real TikTok comments** | ❌ | Chưa lấy được — cần test end-to-end |
| OBS Widget overlay | ⚠️ | Cần verify render trên OBS |

---

## Task chính: Lấy được comment TikTok thật

### Nguyên nhân gốc
- `tiktok-live-connector` v2.4.0 yêu cầu **Euler API key** (trả phí $10/tháng)
- zerody.one yêu cầu **reCAPTCHA token** trước khi cho kết nối TikTok
- Puppeteer headless không solve được reCAPTCHA v2 (Google detect automation)

### Giải pháp hiện tại
Server dùng `getRecaptchaTokenViaBrowser()` trong `tiktok.zerody.ts`:
1. Mở Chrome **visible** (headless: false)
2. Navigate tới `https://tiktok-chat-reader.zerody.one/`
3. **User tự click reCAPTCHA checkbox** trong cửa sổ browser
4. Script poll `textarea[name=g-recaptcha-response]` mỗi 2s
5. Token lấy được → gửi lên zerody.one Socket.IO → kết nối TikTok

### Cần làm

- [ ] **Test flow auto-solve**: Chạy server → bấm kết nối → verify Chrome mở → user click CAPTCHA → token lấy về → socket kết nối thành công
- [ ] **Kiểm tra comment flow**: Khi socket kết nối, events `chat`, `gift`, `like`, `follow` có emit đúng về frontend không
- [ ] **Kiểm tra Widget OBS**: Comment real có hiện trên `/widget/:key` overlay không

### Files liên quan
```
apps/server/src/modules/tiktok/
├── tiktok.service.ts    # connect() → zerody → events → DB → socket → widget
├── tiktok.zerody.ts     # createZerodyConnection(), getRecaptchaTokenViaBrowser()
├── tiktok.session.ts    # Cookie persistence
└── tiktok.parser.ts     # HTTP fallback + circuit breaker (không dùng cho WS nữa)

apps/server/src/modules/session/
└── session.service.ts   # Orchestrator: connect → tiktok → DB

apps/server/src/main.ts  # Routes: /api/session/connect, /api/comments
apps/web/src/app/dashboard/page.tsx  # UI bấm kết nối
```

### Flow kết nối (hiện tại)
```
User bấm "Kết nối"
  → POST /api/session/connect { url, simulate, fallbackToSimulation }
  → sessionService.connect()
    → tiktokService.connect()
      → createZerodyConnection(username, null)  // token=null
        → zerody trả captcha_required
      → getRecaptchaTokenViaBrowser()  // mở Chrome visible
        → user click reCAPTCHA
        → token auto-captured
      → createZerodyConnection(username, token)
        → zerody trả socket + roomInfo
      → socket.on('chat') → emit('chat') → DB → Socket.IO → dashboard
```

---

## Các task phụ

### Cleanup
- [x] Xóa test files (test-quick.ts, test-debug.ts, etc.)
- [x] Xóa debug screenshots (debug-*.png)
- [x] Xóa code thừa trong tiktok.service.ts (connectWithBrowser, parseWebcastMessage)
- [x] Xóa reCAPTCHA script tag trong layout.tsx
- [x] Xóa iframe zerody.one trong dashboard
- [ ] Cập nhật `UNFINISHED_TASKS.md` khi xong

### Cần xem xét lại
- [ ] `tiktok.parser.ts` — còn cần không? Chỉ dùng cho HTTP fallback + circuit breaker. Có thể xóa nếu không cần HTTP fallback
- [ ] `tiktok.session.ts` — cookie persistence đã tích hợp đúng chưa? Currently `getCookieHeader()` được gọi trong parser nhưng parser không dùng cho connections nữa
- [ ] `useRecaptcha.ts` — đã xóa khỏi dashboard nhưng có thể cần giữ lại cho tương lai?
- [ ] Socket.IO trong `apps/web` — dashboard có nghe events real-time từ server không? (handleComment trong dashboard)
- [ ] `/api/config/voices` route — cần verify TTS hoạt động

### Production readiness
- [ ] Dockerfile cho deployment
- [ ] Environment variables documentation (`.env.example`)
- [ ] Error monitoring / logging
- [ ] Graceful shutdown khi server stop

---

## Cách test end-to-end

1. Khởi động server: `cd apps/server && npx tsx src/main.ts`
2. Khởi động web: `cd apps/web && npx next dev`
3. Mở `http://localhost:3000` → Login → Dashboard
4. Nhập tên TikTok đang live (VD: `@msthree_`) → Bấm "Kết nối"
5. Chrome sẽ mở → click reCAPTCHA checkbox
6. Sau khi connected, comments sẽ hiện trên dashboard
7. Widget OBS: mở `http://localhost:3001/widget/<key>`

---

## Lưu ý
- reCAPTCHA token hết hạn sau ~2 phút → phải solve lại mỗi lần connect
- zerody.one có thể thay đổi API bất cứ lúc nào
- TikTok WAF chặn HTTP requests → cần browser automation
- `tiktok-live-connector` v2+ cần Euler API key → không dùng được
