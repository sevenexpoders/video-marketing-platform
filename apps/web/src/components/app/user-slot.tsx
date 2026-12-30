import { LogOut } from 'lucide-react';
import { unstable_rethrow } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { signOut } from '@/lib/auth/actions';
import { getCurrentUser } from '@/lib/auth/session';
import type { AppArea } from './nav-items';
import { UserMenu } from './user-menu';

/**
 * Loads the signed-in person for the sidebar. Display only: each page still
 * runs its own guard. If the API cannot answer, the frame must still render
 * (the page shows the error), so this falls back to a plain sign-out button.
 */
export async function UserSlot({ area }: { area: AppArea }) {
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch (error) {
    // Next.js signals (prerendering, redirects) must pass through.
    unstable_rethrow(error);
    user = null;
  }
  if (user) {
    return <UserMenu area={area} user={{ name: user.name, email: user.email, role: user.role }} />;
  }
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/70 outline-none hover:bg-white/6 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
      >
        <LogOut aria-hidden="true" className="size-[18px]" />
        Sign out
      </button>
    </form>
  );
}

/** Shown while UserSlot loads. */
export function UserSlotSkeleton() {
  return (
    <div className="flex items-center gap-3 p-2" aria-hidden="true">
      <Skeleton className="size-9 rounded-full bg-white/10" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-24 bg-white/10" />
        <Skeleton className="h-3 w-32 bg-white/10" />
      </div>
    </div>
  );
}
