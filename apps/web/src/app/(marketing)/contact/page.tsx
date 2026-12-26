import { Construction } from 'lucide-react';
import Link from 'next/link';
import { Section } from '@/components/marketing/section';
import { PageHero } from '@/components/marketing/sections-b';
import { metadataFor } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata = metadataFor('contact');

/**
 * Development placeholder. There is no public contact address yet
 * (siteConfig.contactEmail is null) and deliberately no form: a form that
 * cannot deliver messages would mislead visitors.
 */
export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Contact details are coming soon"
        intro={<p>We will publish a way to reach the {siteConfig.name} team before launch.</p>}
      />
      <Section labelledBy="contact-status" className="bg-white">
        <div className="mx-auto max-w-2xl rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/60 p-8 sm:p-10">
          <div className="flex items-start gap-4">
            <Construction aria-hidden="true" className="mt-1 size-6 shrink-0 text-amber-700" />
            <div>
              <h2 id="contact-status" className="font-display text-xl font-semibold text-ink-900">
                Development placeholder
              </h2>
              <p className="mt-3 text-slate-700">
                This page does not have a contact address or a message form yet. We have not added a
                form on purpose: it would not be able to deliver your message, and we will not
                pretend otherwise.
              </p>
              <p className="mt-3 text-slate-700">
                In the meantime you can{' '}
                <Link
                  href="/register"
                  className="font-semibold text-brand-violet underline underline-offset-4"
                >
                  create your account
                </Link>{' '}
                or read the{' '}
                <Link
                  href="/how-it-works"
                  className="font-semibold text-brand-violet underline underline-offset-4"
                >
                  overview of how {siteConfig.name} will work
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
