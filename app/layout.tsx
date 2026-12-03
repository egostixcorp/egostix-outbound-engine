import type { Metadata, Viewport } from 'next';
import './globals.css';
import { OutboundProvider } from '@/components/OutboundProvider';
import AppShell from '@/components/AppShell';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f172a',
};

export const metadata: Metadata = {
  title: {
    template: '%s | Egostix Outbound',
    default: 'Direct Mailbox | Egostix Outbound',
  },
  description:
    'Dual-brand outbound email command center for Egostix Media & Exelth with Resend dispatch, data normalization, and Supabase auto follow-ups.',
  applicationName: 'Egostix Outbound Engine',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f8fafc] text-[#1e293b] antialiased">
        <OutboundProvider>
          <AppShell>{children}</AppShell>
        </OutboundProvider>
      </body>
    </html>
  );
}
