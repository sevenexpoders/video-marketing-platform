import { KeyRound, LogOut, Mail, ShieldAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Panel } from '@/components/app/panel';
import { UserAvatar } from '@/components/app/user-avatar';
import { LocalTime } from '@/components/app/local-time';
import { displayNameFor } from '@/components/app/user-display';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth/actions';
import { requireCustomerArea } from '@/lib/auth/guards';
import { getCurrentUser } from '@/lib/auth/session';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';

export const metadata: Metadata = { title: 'Account', robots: PRIVATE_PAGE_ROBOTS };

export default async function AccountPage() {
  await requireCustomerArea('/dashboard/account');
  const user = await getCurrentUser();

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Account"
        description="Your profile, password and sign-in."
      />
      <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
        <Panel
          title="Profile"
          description="Changing these details here is not available yet."
          className="lg:col-span-3"
        >
          {user ? (
            <>
              <div className="mb-6 flex items-center gap-4">
                <UserAvatar
                  name={user.name}
                  email={user.email}
                  className="size-14 text-lg ring-primary/15"
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold">
                    {displayNameFor(user.name, user.email)}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <dl className="divide-y divide-border rounded-xl border border-border">
                <div className="grid gap-1 p-4 sm:grid-cols-3 sm:gap-4">
                  <dt className="text-sm text-muted-foreground">Name</dt>
                  <dd className="text-sm font-medium break-words sm:col-span-2">
                    {user.name?.trim() || <span className="text-muted-foreground">Not set</span>}
                  </dd>
                </div>
                <div className="grid gap-1 p-4 sm:grid-cols-3 sm:gap-4">
                  <dt className="text-sm text-muted-foreground">Email address</dt>
                  <dd className="flex flex-wrap items-center gap-2 text-sm font-medium break-all sm:col-span-2">
                    {user.email}
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                      <Mail aria-hidden="true" className="size-3" />
                      Verified
                    </span>
                  </dd>
                </div>
                <div className="grid gap-1 p-4 sm:grid-cols-3 sm:gap-4">
                  <dt className="text-sm text-muted-foreground">Account type</dt>
                  <dd className="text-sm font-medium sm:col-span-2">
                    {user.role === 'ADMIN' ? 'Admin' : 'Customer'}
                  </dd>
                </div>
                <div className="grid gap-1 p-4 sm:grid-cols-3 sm:gap-4">
                  <dt className="text-sm text-muted-foreground">This session ends</dt>
                  <dd className="text-sm font-medium sm:col-span-2">
                    <LocalTime iso={user.sessionExpiresAt} format="dateTime" />, or sooner after a
                    period of inactivity
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Your details could not be loaded.</p>
          )}
        </Panel>

        <div className="space-y-6 lg:col-span-2 lg:space-y-8">
          <Panel title="Password" description="Change it with a single-use link sent by email.">
            <div className="mb-5 flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200">
              <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-700" />
              <p>
                Setting a new password <strong>signs you out on every device</strong>, this one
                included. You then sign in again with the new password.
              </p>
            </div>
            <ol className="mb-5 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-foreground">
              <li>Ask for a reset link with your email address.</li>
              <li>Open the link in the email (it works once, for 30 minutes).</li>
              <li>Choose your new password.</li>
            </ol>
            <Button
              asChild
              className="h-11 w-full gap-2 rounded-xl px-4 text-sm font-semibold sm:w-auto"
            >
              <Link href="/forgot-password">
                <KeyRound aria-hidden="true" />
                Change password
              </Link>
            </Button>
          </Panel>

          <Panel title="Sign out" description="End the session in this browser only.">
            <form action={signOut}>
              <Button
                type="submit"
                variant="outline"
                className="h-11 w-full gap-2 rounded-xl px-4 text-sm font-semibold sm:w-auto"
              >
                <LogOut aria-hidden="true" />
                Sign out of this device
              </Button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
}
