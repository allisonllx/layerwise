import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';
import BackToTop from '../components/back-to-top';

export const metadata: Metadata = {
  icons: { icon: '/favicon.svg' },
  title: 'Layerwise — Interactive AI lessons',
  description:
    'Explore neural networks and inference systems through interactive lessons.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
      >
        {children}
        <BackToTop />
      </body>
    </html>
  );
}
