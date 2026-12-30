'use client';

import { ChevronsUpDown, LayoutDashboard, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOut } from '@/lib/auth/actions';
import type { AppArea } from './nav-items';
import { UserAvatar } from './user-avatar';
import { displayNameFor } from './user-display';

export interface UserMenuUser {
  name: string | null;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
}

/**
 * The signed-in person, at the foot of the sidebar: a button that opens their
 * menu (account, the other area for admins, sign out). Signing out is the
 * existing server action, so it checks Origin and ends the session in the API.
 */
export function UserMenu({ user, area }: { user: UserMenuUser; area: AppArea }) {
  const shownName = displayNameFor(user.name, user.email);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group flex w-full items-center gap-3 rounded-xl p-2 text-left outline-none transition-colors hover:bg-white/6 focus-visible:ring-2 focus-visible:ring-brand-violet-soft data-[state=open]:bg-white/10">
        <UserAvatar name={user.name} email={user.email} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{shownName}</span>
          <span className="block truncate text-xs text-white/60">{user.email}</span>
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-white/50" />
        <span className="sr-only">Open account menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-60"
      >
        <DropdownMenuLabel>
          <span className="block truncate font-semibold">{shownName}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/account">
            <UserRound aria-hidden="true" />
            Account
          </Link>
        </DropdownMenuItem>
        {user.role === 'ADMIN' ? (
          area === 'admin' ? (
            <DropdownMenuItem asChild>
              <Link href="/dashboard">
                <LayoutDashboard aria-hidden="true" />
                Customer dashboard
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <ShieldCheck aria-hidden="true" />
                Admin area
              </Link>
            </DropdownMenuItem>
          )
        ) : null}
        <DropdownMenuSeparator />
        <form action={signOut}>
          {/* Keep the menu open on select, so the form is still there to submit. */}
          <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
            <button type="submit" className="w-full">
              <LogOut aria-hidden="true" />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
