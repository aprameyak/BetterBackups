import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import '../src/styles/index.css';

export const metadata: Metadata = {
  title: 'BetterBackups - Cost-Optimized Cloud Backup',
  description: 'Enterprise-grade cloud storage efficiency for everyone',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
    >
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}

