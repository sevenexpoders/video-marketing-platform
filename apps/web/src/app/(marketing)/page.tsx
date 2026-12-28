import Link from 'next/link';
import { CreatorStories } from '@/components/marketing/creator-stories';
import { Hero } from '@/components/marketing/hero';
import { JsonLd } from '@/components/marketing/json-ld';
import { Section, SectionHeading } from '@/components/marketing/section';
import {
  FeatureGrid,
  ProblemSolution,
  SocialProof,
  Steps,
} from '@/components/marketing/sections-a';
import {
  Audiences,
  Faq,
  FinalCta,
  PricingTeaser,
  Showcase,
  Templates,
} from '@/components/marketing/sections-b';
import { VIDEO_FEATURES } from '@/lib/marketing/content';
import { metadataFor } from '@/lib/seo/metadata';
import { homeStructuredData } from '@/lib/seo/structured-data';

export const metadata = metadataFor('home');

const moreLink =
  'mt-10 inline-flex items-center gap-1 rounded-md font-semibold text-brand-violet outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-violet/40';

export default function HomePage() {
  return (
    <>
      <JsonLd data={homeStructuredData()} />
      <Hero />
      <SocialProof />
      <CreatorStories />
      <ProblemSolution />

      <Section labelledBy="how-title" className="bg-white">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="Three steps from raw clip to finished post"
          intro="No timeline, no keyframes, no export settings. This is the workflow Postframe is being built around."
        />
        <Steps />
        <Link href="/how-it-works" className={moreLink}>
          More about how it works <span aria-hidden="true">→</span>
        </Link>
      </Section>

      <Section labelledBy="showcase-title">
        <SectionHeading
          id="showcase-title"
          eyebrow="Before and after"
          title="From everyday footage to a video made for the feed"
          intro="The same clip, before and after the planned editing steps: tightened, reframed, captioned and branded."
        />
        <Showcase />
      </Section>

      <Section labelledBy="features-title" className="bg-white">
        <SectionHeading
          id="features-title"
          eyebrow="Features"
          title="Everything a short marketing video needs"
          intro="Each capability is labelled honestly. Video features are planned and in development; nothing here is available until it says so."
        />
        <FeatureGrid features={VIDEO_FEATURES} />
        <Link href="/features" className={moreLink}>
          See all features and what is available now <span aria-hidden="true">→</span>
        </Link>
      </Section>

      <Section labelledBy="templates-title">
        <SectionHeading
          id="templates-title"
          eyebrow="Styles"
          title="Start with a style made for your goal"
          intro="Three launch styles are planned. Each one decides how captions, headlines, music and your branding look."
        />
        <Templates />
      </Section>

      <Section labelledBy="audience-title" className="bg-white">
        <SectionHeading
          id="audience-title"
          eyebrow="Who it is for"
          title="For people who sell, not people who edit"
        />
        <Audiences />
      </Section>

      <Section labelledBy="pricing-title">
        <SectionHeading id="pricing-title" eyebrow="Pricing" title="Pricing is being finalised" />
        <PricingTeaser />
      </Section>

      <Section labelledBy="faq-title" className="bg-white">
        <SectionHeading
          id="faq-title"
          eyebrow="FAQ"
          title="Questions, answered plainly"
          intro="Where something is not decided or built yet, we say so."
        />
        <Faq />
      </Section>

      <FinalCta />
    </>
  );
}
