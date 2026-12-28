import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import FormValidationToast from '@/components/FormValidationToast';
import './globals.css';

export const metadata: Metadata = {
  title: 'Oral Exam · Quản lý ca thi',
  description: 'Hệ thống quản lý ca thi cho hội đồng và giám thị.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>{children}<FormValidationToast /></body>
    </html>
  );
}
