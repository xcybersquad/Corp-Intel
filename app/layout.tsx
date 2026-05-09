import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-serif',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'CorpIntel OSINT | Corporate Reconnaissance',
  description: 'Professional grade corporate intelligence and OSINT tool.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable} dark`}>
      <body className="bg-[#0A0A0B] text-white min-h-screen font-sans selection:bg-[#C5A059]/30" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
