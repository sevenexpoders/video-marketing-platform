import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import './marketing.css';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    // Navy behind the translucent header, so it matches the dark hero.
    <div className="flex flex-1 flex-col bg-ink-950">
      <SiteHeader />
      <main id="main" className="flex-1 bg-slate-50">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
