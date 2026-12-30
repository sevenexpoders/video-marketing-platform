import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

/**
 * The 404 page for the whole site. Also what signed-in people see for an area
 * their role may not use (requireRole calls notFound()), so it names no area.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-[#f6f5fb] px-6 py-16 text-center text-[#14111f]">
      <Link
        href="/"
        className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-violet"
      >
        <Logo className="text-lg" markClassName="size-8" />
      </Link>
      <div className="space-y-3">
        <p className="pf-gradient-text font-display text-6xl font-bold tracking-tight sm:text-7xl">
          404
        </p>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="max-w-md text-pretty text-[#5c5770]">
          The page you are looking for does not exist or has moved.
        </p>
      </div>
      <Link
        href="/"
        className="pf-gradient pf-cta inline-flex min-h-11 items-center rounded-xl px-6 text-sm font-semibold text-white outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/35"
      >
        Back to home
      </Link>
    </main>
  );
}
