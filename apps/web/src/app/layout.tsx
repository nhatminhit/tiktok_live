import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TLCR - Đọc Comment TikTok Live',
  description: 'Đọc comment TikTok Live với Widget overlay cho OBS Studio',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="bg-[#0a0a0f] text-white antialiased">
        {children}
      </body>
    </html>
  );
}
