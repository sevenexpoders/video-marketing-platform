import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clapperboard,
  CreditCard,
  FolderOpen,
  Palette,
  Play,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CreateVideoButton } from '@/components/app/create-video-button';
import { EmptyState } from '@/components/app/empty-state';
import { Panel } from '@/components/app/panel';
import { SoonBadge } from '@/components/app/soon-badge';
import { UserAvatar } from '@/components/app/user-avatar';
import { displayNameFor, formatSessionEnd } from '@/components/app/user-display';
import { requireCustomerArea } from '@/lib/auth/guards';
import { getCurrentUser } from '@/lib/auth/session';
import { PUBLIC_PAGES } from '@/lib/seo/pages';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata: Metadata = { title: 'Dashboard', robots: PRIVATE_PAGE_ROBOTS };

/**
 * Only facts are shown. Signing in requires a verified email address, so the
 * first two steps are true for everyone here; the rest does not exist yet.
 */
const GETTING_STARTED: { label: string; done: boolean }[] = [
  { label: 'Create your account', done: true },
  { label: 'Verify your email address', done: true },
  { label: 'Create your first video', done: false },
  { label: 'Set up your brand kit', done: false },
];

const COMING: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Clapperboard,
    title: 'Video creation',
    description: 'Upload footage and create videos.',
  },
  { icon: Palette, title: 'Brand kit', description: 'Logos, colours and product images.' },
  { icon: CreditCard, title: 'Credits', description: 'Your balance and purchase history.' },
];

export default async function DashboardPage() {
  await requireCustomerArea('/dashboard');
  const user = await getCurrentUser();
  const greeting = user ? displayNameFor(user.name, user.email) : null;
  const done = GETTING_STARTED.filter((step) => step.done).length;

  return (
    <div className="space-y-6 lg:space-y-8">
      <section
        aria-labelledby="welcome-title"
        className="pf-app-hero relative overflow-hidden rounded-3xl px-6 py-8 text-white sm:px-10 sm:py-10"
      >
        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-xl space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-white/85 ring-1 ring-white/15">
              <span aria-hidden="true" className="pf-gradient size-1.5 rounded-full" />
              Early access
            </p>
            <h1
              id="welcome-title"
              className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              {greeting ? (
                <>
                  Welcome back, <span className="pf-gradient-text-light">{greeting}</span>
                </>
              ) : (
                'Welcome back'
              )}
            </h1>
            <p className="text-pretty text-white/75 sm:text-lg">
              {siteConfig.name} is being built to turn the clips on your phone into polished,
              vertical marketing videos. Video creation opens soon; your account is ready for it.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">
              <CreateVideoButton />
              <Link
                href={PUBLIC_PAGES.howItWorks.path}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-white/85 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
              >
                See how it will work
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>

          {/* Decorative: a vertical video frame, as on the marketing site. */}
          <div aria-hidden="true" className="hidden justify-self-end lg:block">
            <div className="pf-corners relative p-4">
              <div className="flex h-56 w-32 flex-col justify-between rounded-[1.4rem] bg-white/8 p-3 ring-1 ring-white/20 backdrop-blur-sm">
                <div className="h-1.5 w-12 rounded-full bg-white/30" />
                <span className="pf-gradient mx-auto inline-flex size-12 items-center justify-center rounded-full shadow-lg">
                  <Play className="size-5 translate-x-px fill-white text-white" />
                </span>
                <div className="space-y-1.5">
                  <div className="h-1.5 w-20 rounded-full bg-white/40" />
                  <div className="h-1.5 w-14 rounded-full bg-white/25" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        <Panel
          title="Getting started"
          description={`${done} of ${GETTING_STARTED.length} done. The rest opens with video creation.`}
          className="lg:col-span-2"
        >
          <div
            className="mb-5 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Getting started progress"
            aria-valuemin={0}
            aria-valuemax={GETTING_STARTED.length}
            aria-valuenow={done}
          >
            <div
              className="pf-gradient h-full rounded-full"
              style={{ width: `${(done / GETTING_STARTED.length) * 100}%` }}
            />
          </div>
          <ul className="divide-y divide-border">
            {GETTING_STARTED.map((step) => (
              <li key={step.label} className="flex min-h-12 items-center gap-3 py-2.5">
                {step.done ? (
                  <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
                ) : (
                  <Circle aria-hidden="true" className="size-5 shrink-0 text-muted-foreground/60" />
                )}
                <span className={step.done ? 'flex-1 font-medium' : 'flex-1 text-muted-foreground'}>
                  {step.label}
                  <span className="sr-only">{step.done ? ' (done)' : ' (not available yet)'}</span>
                </span>
                {step.done ? null : <SoonBadge>Soon</SoonBadge>}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Your account">
          {user ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={user.name}
                  email={user.email}
                  className="size-11 ring-primary/15"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{displayNameFor(user.name, user.email)}</p>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Account type</dt>
                  <dd className="font-medium">{user.role === 'ADMIN' ? 'Admin' : 'Customer'}</dd>
                </div>
                {/* Label and value each stay on one line; in a narrow card the
                    value moves under the label rather than breaking. */}
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
                  <dt className="whitespace-nowrap text-muted-foreground">Session ends</dt>
                  <dd className="font-medium whitespace-nowrap">
                    {formatSessionEnd(user.sessionExpiresAt)} UTC
                  </dd>
                </div>
              </dl>
              <Link
                href="/dashboard/account"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Manage account
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Your details could not be loaded.</p>
          )}
        </Panel>
      </div>

      <Panel
        title="Recent projects"
        description="Your videos will be listed here."
        aside={
          <Link
            href="/dashboard/projects"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      >
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description="When video creation opens, every video you make appears here, ready to preview and download."
        />
      </Panel>

      <section aria-labelledby="coming-title" className="space-y-4">
        <h2 id="coming-title" className="font-display text-base font-semibold sm:text-lg">
          Coming to your workspace
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {COMING.map(({ icon: Icon, title, description }) => (
            <li
              key={title}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{title}</h3>
                  <SoonBadge>Soon</SoonBadge>
                </div>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
