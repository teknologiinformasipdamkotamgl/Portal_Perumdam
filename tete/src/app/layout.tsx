import './globals.css';
import type { Metadata } from 'next';
import AppShell from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'AetherSign Vault — Sistem Tanda Tangan Digital Berurutan',
  description: 'Enterprise Sequential Approval & Cryptographic Integrity Audit Platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('perumdam-theme') || 'dark';
                  document.documentElement.setAttribute('data-theme', t);
                  document.documentElement.classList.toggle('dark', t === 'dark');
                  document.documentElement.classList.toggle('light', t === 'light');
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
