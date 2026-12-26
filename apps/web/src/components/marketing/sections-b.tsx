import { ArrowRight, ChevronDown, Info } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AUDIENCES, FAQ, TEMPLATES, type Template } from '@/lib/marketing/content';
import { cn } from '@/lib/utils';
import { PrimaryCta, SecondaryCta } from './cta-buttons';
import { IconTile } from './icon';
import { Container, StatusBadge } from './section';

/** A small phone frame for illustrations. Not a real customer video. */
function MiniPhone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative mx-auto aspect-[9/17] w-full max-w-[200px] rounded-[1.8rem] bg-ink-900 p-1.5 shadow-[0_30px_60px_-30px_rgb(10_15_36/0.6)] ring-1 ring-black/10',
        className,
      )}
    >
      <div className="relative h-full overflow-hidden rounded-[1.4rem]">{children}</div>
    </div>
  );
}

/** Before and after, drawn in CSS and clearly labelled as an illustration. */
export function Showcase() {
  return (
    <div className="pf-reveal rounded-[2rem] bg-white p-6 ring-1 ring-slate-200 sm:p-10">
      <div className="grid items-center gap-10 md:grid-cols-[1fr_auto_1fr]">
        <figure className="space-y-4">
          <MiniPhone>
            <div className="absolute inset-0 bg-slate-800" />
            <div className="absolute inset-x-0 top-1/2 aspect-video -translate-y-1/2 bg-linear-to-br from-slate-500 to-slate-700">
              <div className="absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-400/70" />
            </div>
            <div className="absolute inset-x-3 bottom-3 flex h-6 items-end gap-0.5">
              {[30, 60, 10, 8, 55, 70, 12, 9, 40, 65, 50, 10, 45].map((h, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-sm bg-slate-400/70"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </MiniPhone>
          <figcaption className="text-center">
            <p className="font-semibold text-ink-900">Before: the raw clip</p>
            <p className="text-sm text-slate-600">
              Landscape, long pauses, no captions, no branding
            </p>
          </figcaption>
        </figure>

        <div
          aria-hidden="true"
          className="pf-gradient mx-auto flex size-12 rotate-90 items-center justify-center rounded-full text-white md:rotate-0"
        >
          <ArrowRight className="size-5" />
        </div>

        <figure className="space-y-4">
          <MiniPhone>
            <div className="absolute inset-0 bg-linear-to-b from-[#7a4cc9] via-[#3b2a7a] to-[#161433]" />
            <div className="absolute top-[34%] left-1/2 size-14 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_40%_35%,#f3c6a5,#b97a5a_70%)]" />
            <div className="absolute top-[52%] left-1/2 h-2/5 w-3/5 -translate-x-1/2 rounded-t-[45%] bg-linear-to-b from-[#1e2a5a] to-[#111734]" />
            <span className="pf-gradient absolute top-6 left-3 rounded-md px-2 py-0.5 font-display text-xs font-bold text-white">
              Weekend offer
            </span>
            <span className="absolute top-6 right-3 size-5 rounded-md bg-white/90" />
            <p className="absolute inset-x-3 bottom-8 text-center font-display text-sm leading-tight font-extrabold text-white [text-shadow:0_2px_6px_rgb(0_0_0/0.6)]">
              Everything you need in one visit
            </p>
            <div className="absolute inset-x-4 bottom-4 h-1 rounded-full bg-white/30">
              <div className="h-full w-2/3 rounded-full bg-white" />
            </div>
          </MiniPhone>
          <figcaption className="text-center">
            <p className="font-semibold text-ink-900">After: ready for the feed</p>
            <p className="text-sm text-slate-600">
              Vertical, tightened, captioned, with headline and logo
            </p>
          </figcaption>
        </figure>
      </div>
      <p className="mt-8 flex items-start justify-center gap-2 text-center text-sm text-slate-500">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Illustration of the planned result, not a real customer video.
      </p>
    </div>
  );
}

const TEMPLATE_LOOK: Record<Template['key'], { screen: string; chip: string }> = {
  shop: { screen: 'from-[#ffb36b] via-[#f0717a] to-[#6a3df0]', chip: 'bg-white text-ink-900' },
  founder: { screen: 'from-[#1d2752] via-[#2b3a7a] to-[#0a0f24]', chip: 'pf-gradient text-white' },
  product: { screen: 'from-[#f5f1ea] via-[#e8dfd2] to-[#cdbfae]', chip: 'bg-ink-900 text-white' },
};

export function Templates() {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {TEMPLATES.map((template) => {
        const look = TEMPLATE_LOOK[template.key];
        const darkText = template.key === 'product';
        return (
          <li
            key={template.key}
            className="pf-reveal pf-lift flex flex-col rounded-3xl bg-white p-6 ring-1 ring-slate-200"
          >
            <div className="rounded-2xl bg-slate-50 p-6">
              <MiniPhone className="max-w-[170px]">
                <div className={cn('absolute inset-0 bg-linear-to-b', look.screen)} />
                <span
                  className={cn(
                    'absolute top-6 left-3 rounded-md px-2 py-0.5 font-display text-xs font-bold',
                    look.chip,
                  )}
                >
                  {template.headline}
                </span>
                <p
                  className={cn(
                    'absolute inset-x-3 bottom-8 text-center font-display text-[13px] leading-tight font-extrabold',
                    darkText ? 'text-ink-900' : 'text-white [text-shadow:0_2px_6px_rgb(0_0_0/0.5)]',
                  )}
                >
                  {template.caption}
                </p>
              </MiniPhone>
            </div>
            <div className="mt-6 flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-semibold text-ink-900">{template.name}</h3>
              <StatusBadge status="planned" />
            </div>
            <p className="mt-2 text-slate-600">{template.description}</p>
            <ul
              className="mt-4 flex flex-wrap gap-2"
              aria-label={`${template.name} style is good for`}
            >
              {template.goodFor.map((use) => (
                <li
                  key={use}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {use}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

export function Audiences() {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {AUDIENCES.map((audience) => (
        <li
          key={audience.title}
          className="pf-reveal flex gap-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200"
        >
          <IconTile name={audience.icon} />
          <div>
            <h3 className="font-display text-lg font-semibold text-ink-900">{audience.title}</h3>
            <p className="mt-1 text-slate-600">{audience.description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Native disclosure widgets: work without JavaScript and with the keyboard. */
export function Faq({ items = FAQ }: { items?: typeof FAQ }) {
  return (
    <div className="divide-y divide-slate-200 rounded-3xl bg-white ring-1 ring-slate-200">
      {items.map((item) => (
        <details key={item.question} className="group px-6 sm:px-8">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-semibold text-ink-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-violet/40 [&::-webkit-details-marker]:hidden">
            {item.question}
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <p className="pb-6 text-slate-600">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function PricingTeaser() {
  return (
    <div className="pf-reveal flex flex-col items-start justify-between gap-6 rounded-3xl bg-white p-8 ring-1 ring-slate-200 md:flex-row md:items-center">
      <div className="max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
          Pricing to be announced
        </p>
        <h3 className="mt-4 font-display text-2xl font-semibold text-ink-900">
          Plans are not final yet, and we will not guess.
        </h3>
        <p className="mt-2 text-slate-600">
          Creating an account is free, and there is no payment system yet, so nothing can be
          charged. Plans and credits will be published before video creation opens.
        </p>
      </div>
      <Link
        href="/pricing"
        className="inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-3 font-semibold text-brand-violet ring-1 ring-brand-violet/30 outline-none hover:bg-brand-violet/5 focus-visible:ring-2 focus-visible:ring-brand-violet/50"
      >
        About pricing <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}

export function FinalCta({
  title = 'Your next video could be your best post yet.',
  text = 'Create your account today and be ready when video creation opens. No credit card, no payment details: there is no payment system yet.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="pf-hero-bg relative overflow-hidden text-white"
    >
      <div aria-hidden="true" className="pf-grid absolute inset-0" />
      <Container className="relative py-24 text-center sm:py-28">
        <h2
          id="final-cta-title"
          className="mx-auto max-w-3xl font-display text-3xl font-semibold tracking-tight text-balance sm:text-5xl"
        >
          {title}
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-pretty text-white/75">{text}</p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <PrimaryCta />
          <SecondaryCta href="/features" label="Explore the features" />
        </div>
      </Container>
    </section>
  );
}

/** The dark title band at the top of every inner marketing page. */
export function PageHero({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: ReactNode;
  intro: ReactNode;
}) {
  return (
    <section
      aria-labelledby="page-title"
      className="pf-hero-bg relative overflow-hidden text-white"
    >
      <div aria-hidden="true" className="pf-grid absolute inset-0" />
      <Container className="relative py-20 sm:py-24">
        <p className="text-sm font-semibold tracking-wide text-brand-violet-soft uppercase">
          {eyebrow}
        </p>
        <h1
          id="page-title"
          className="mt-4 max-w-3xl font-display text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl"
        >
          {title}
        </h1>
        <div className="mt-6 max-w-2xl text-lg text-pretty text-white/75">{intro}</div>
      </Container>
    </section>
  );
}
