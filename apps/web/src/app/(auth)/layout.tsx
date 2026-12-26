import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site-config';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <Link
        href="/"
        aria-label={`${siteConfig.name} home`}
        className="rounded-md text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Logo />
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
