import { Check, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import {
  type Feature,
  HIGHLIGHTS,
  PROBLEMS,
  SOCIAL_PROOF,
  SOLUTION_POINTS,
  STEPS,
} from '@/lib/marketing/content';
import { siteConfig } from '@/lib/site-config';
import { cn } from '@/lib/utils';
import { IconTile } from './icon';
import { Container, Section, SectionHeading, StatusBadge } from './section';

/**
 * Real customer logos, numbers and testimonials appear here once they exist
 * (SOCIAL_PROOF in lib/marketing/content.ts). Until then: product facts
 * (HIGHLIGHTS), never invented customers, quotes or ratings.
 */
export function SocialProof() {
  const { logos, testimonials, stats } = SOCIAL_PROOF;
  const hasProof = logos.length + testimonials.length + stats.length > 0;
  return (
    <section
      aria-label={hasProof ? 'Customers' : 'Highlights'}
      className="border-b border-slate-200 bg-white"
    >
      <Container className="py-10">
        {hasProof ? (
          <div className="space-y-8">
            {stats.length > 0 ? (
              <dl className="grid gap-6 sm:grid-cols-3">
                {stats.map((stat) => (
                  <div key={stat.label} className="text-center">
                    <dt className="text-sm text-slate-600">{stat.label}</dt>
                    <dd className="font-display text-3xl font-semibold text-ink-900">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {logos.length > 0 ? (
              <ul className="flex flex-wrap items-center justify-center gap-10 opacity-80">
                {logos.map((logo) => (
                  <li key={logo.name}>
                    <Image
                      src={logo.src}
                      alt={logo.name}
                      width={140}
                      height={32}
                      className="h-8 w-auto"
                    />
                  </li>
                ))}
              </ul>
            ) : null}
            {testimonials.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-3">
                {testimonials.map((t) => (
                  <figure
                    key={t.name}
                    className="rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-200"
                  >
                    <blockquote className="text-slate-700">“{t.quote}”</blockquote>
                    <figcaption className="mt-4 text-sm font-semibold text-ink-900">
                      {t.name} <span className="font-normal text-slate-600">· {t.role}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-8">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
              {HIGHLIGHTS.map((item) => (
                <div key={item.value} className="flex flex-col-reverse items-center text-center">
                  <dt className="mt-1.5 max-w-[16rem] text-sm leading-snug text-slate-600">
                    {item.label}
                  </dt>
                  <dd className="pf-gradient-text font-display text-4xl font-bold tracking-tight sm:text-5xl">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-center text-sm text-slate-600">
              {siteConfig.name} is in early access.{' '}
              <Link
                href={siteConfig.cta.primary.href}
                className="rounded-md font-semibold text-brand-violet underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-violet/40"
              >
                Be one of the first to try it <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
        )}
      </Container>
    </section>
  );
}

export function ProblemSolution() {
  return (
    <Section labelledBy="problem-title" className="bg-slate-50">
      <SectionHeading
        id="problem-title"
        eyebrow="Why it matters"
        title="Video marketing works. Editing gets in the way."
        intro="Short vertical videos are how many customers discover businesses today. But turning a raw clip into something worth posting takes time, skills and money that most small teams do not have."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="pf-reveal rounded-3xl bg-white p-7 ring-1 ring-slate-200 sm:p-9">
          <h3 className="font-display text-xl font-semibold text-ink-900">The usual way</h3>
          <ul className="mt-6 space-y-5">
            {PROBLEMS.map((problem) => (
              <li key={problem.title} className="flex gap-4">
                <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-200">
                  <X aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="font-semibold text-ink-900">{problem.title}</p>
                  <p className="mt-1 text-slate-600">{problem.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="pf-reveal relative overflow-hidden rounded-3xl bg-ink-900 p-7 text-white sm:p-9">
          <div
            aria-hidden="true"
            className="pf-gradient absolute -top-24 -right-24 size-64 rounded-full opacity-40 blur-3xl"
          />
          <h3 className="relative font-display text-xl font-semibold">The {siteConfig.name} way</h3>
          <p className="relative mt-3 text-white/75">
            One upload, one style choice, and the editing happens for you. That is the product we
            are building.
          </p>
          <ul className="relative mt-6 space-y-4">
            {SOLUTION_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="pf-gradient mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full">
                  <Check aria-hidden="true" className="size-3.5 text-white" />
                </span>
                <span className="text-white/90">{point}</span>
              </li>
            ))}
          </ul>
          <StatusBadge status="planned" className="relative mt-8" />
        </div>
      </div>
    </Section>
  );
}

export function Steps({ detailed = false }: { detailed?: boolean }) {
  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="absolute top-11 right-[16%] left-[16%] hidden h-px bg-linear-to-r from-brand-violet/0 via-brand-violet/40 to-brand-coral/0 md:block"
      />
      <ol className="relative grid gap-6 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="pf-reveal pf-lift relative rounded-3xl bg-white p-7 ring-1 ring-slate-200"
          >
            <div className="flex items-center gap-3">
              <IconTile name={step.icon} />
              <span className="font-display text-sm font-semibold text-slate-500">
                Step {index + 1}
              </span>
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-ink-900">{step.title}</h3>
            <p className="mt-2 text-slate-600">{step.description}</p>
            {detailed ? <p className="mt-3 text-sm text-slate-600">{step.detail}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function FeatureGrid({ features, columns = 3 }: { features: Feature[]; columns?: 2 | 3 }) {
  return (
    <ul className={cn('grid gap-5 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {features.map((feature) => (
        <li
          key={feature.title}
          className="pf-reveal pf-lift flex flex-col rounded-2xl bg-white p-6 ring-1 ring-slate-200"
        >
          <div className="flex items-start justify-between gap-3">
            <IconTile name={feature.icon} />
            <StatusBadge status={feature.status} />
          </div>
          <h3 className="mt-5 font-display text-lg font-semibold text-ink-900">{feature.title}</h3>
          <p className="mt-2 text-slate-600">{feature.description}</p>
        </li>
      ))}
    </ul>
  );
}
