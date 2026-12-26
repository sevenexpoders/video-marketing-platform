import { Check } from 'lucide-react';
import { PrimaryCta } from '@/components/marketing/cta-buttons';
import { Section, SectionHeading } from '@/components/marketing/section';
import { Faq, FinalCta, PageHero } from '@/components/marketing/sections-b';
import { FAQ } from '@/lib/marketing/content';
import { metadataFor } from '@/lib/seo/metadata';

export const metadata = metadataFor('pricing');

/** Facts that are true today. No prices, plans or credit amounts until they are decided. */
const TRUE_TODAY = [
  'Creating an account is free',
  'There is no payment system yet, so nothing can be charged',
  'No credit card or payment details are asked for',
  'Plans and credits will be published before video creation opens',
];

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Pricing will be announced before launch"
        intro={
          <p>
            We are still finalising plans and a credit system for video creation. Rather than show
            numbers that may change, this page will list real prices once they are decided.
          </p>
        }
      />

      <Section labelledBy="today-title" className="bg-white">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <SectionHeading
              id="today-title"
              eyebrow="What is true today"
              title="Start now, pay nothing"
              className="mb-8"
            />
            <ul className="space-y-4">
              {TRUE_TODAY.map((fact) => (
                <li key={fact} className="flex items-start gap-3">
                  <span className="pf-gradient mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full">
                    <Check aria-hidden="true" className="size-3.5 text-white" />
                  </span>
                  <span className="text-lg text-slate-700">{fact}</span>
                </li>
              ))}
            </ul>
            <PrimaryCta className="mt-10" />
          </div>

          <div className="pf-reveal rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center sm:p-10">
            <p className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
              Placeholder
            </p>
            <h3 className="mt-5 font-display text-2xl font-semibold text-ink-900">
              Plans and credits
            </h3>
            <p className="mt-3 text-slate-600">
              Prices, plan names and credit amounts will appear here when they are final. Nothing
              shown on this site is an offer or a price yet.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="pricing-faq-title">
        <SectionHeading id="pricing-faq-title" eyebrow="FAQ" title="Pricing questions" />
        <Faq
          items={FAQ.filter((item) =>
            ['How much will Postframe cost?', 'Can I create videos with Postframe today?'].includes(
              item.question,
            ),
          )}
        />
      </Section>

      <FinalCta />
    </>
  );
}
