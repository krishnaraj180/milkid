import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { MilkidProvider } from '@/hooks/useMilkid';
import './globals.css';

export const metadata: Metadata = {
  title: 'Milkid Manager',
  description: 'Internal dairy business management system for Milkid.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <MilkidProvider>{children}</MilkidProvider>
      </body>
    </html>
  );
}
