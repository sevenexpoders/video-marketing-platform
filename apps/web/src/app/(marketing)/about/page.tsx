import { Section, SectionHeading } from '@/components/marketing/section';
import { Audiences, FinalCta, PageHero } from '@/components/marketing/sections-b';
import { metadataFor } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata = metadataFor('about');

const PRINCIPLES = [
  {
    title: 'Honest by default',
    text: 'We label what is planned as planned, show no invented reviews or numbers, and publish prices only when they are real.',
  },
  {
    title: 'Simple over powerful-but-complicated',
    text: 'A business owner should get a good video without learning an editor. Every feature has to earn its place.',
  },
  {
    title: 'Your content stays yours',
    text: 'Your footage, your brand and your customers belong to you. No tracking scripts or advertising cookies run on this site.',
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="Professional video marketing should not need an editing team"
        intro={
          <p>
            Most small businesses have a phone full of footage and no time to edit it.{' '}
            {siteConfig.name} is being built to close that gap.
          </p>
        }
      />

      <Section labelledBy="mission-title" className="bg-white">
        <div className="grid gap-10 lg:grid-cols-2">
          <SectionHeading
            id="mission-title"
            eyebrow="Our mission"
            title="Make good marketing video possible for every business"
            className="mb-0"
          />
          <div className="pf-reveal space-y-5 text-lg text-slate-600">
            <p>
              Short vertical video is now one of the main ways people discover shops, products and
              services. Yet the editing behind a good post (cutting pauses, adding captions,
              reframing, branding) still takes hours or an expensive editor.
            </p>
            <p>
              {siteConfig.name} is being built to do that editing for you, so you can focus on what
              you sell. We are in early development: accounts are open, and video creation is being
              built and tested before it opens to everyone.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="principles-title">
        <SectionHeading id="principles-title" eyebrow="Principles" title="How we work" />
        <ul className="grid gap-6 md:grid-cols-3">
          {PRINCIPLES.map((principle) => (
            <li
              key={principle.title}
              className="pf-reveal rounded-2xl bg-white p-7 ring-1 ring-slate-200"
            >
              <h3 className="font-display text-lg font-semibold text-ink-900">{principle.title}</h3>
              <p className="mt-2 text-slate-600">{principle.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="about-audience-title" className="bg-white">
        <SectionHeading
          id="about-audience-title"
          eyebrow="Who we build for"
          title="The people we have in mind"
        />
        <Audiences />
      </Section>

      <FinalCta />
    </>
  );
}
