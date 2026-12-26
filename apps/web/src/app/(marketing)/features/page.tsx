import { Section, SectionHeading } from '@/components/marketing/section';
import { FeatureGrid } from '@/components/marketing/sections-a';
import { FinalCta, PageHero, Templates } from '@/components/marketing/sections-b';
import { ACCOUNT_FEATURES, VIDEO_FEATURES } from '@/lib/marketing/content';
import { metadataFor } from '@/lib/seo/metadata';

export const metadata = metadataFor('features');

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title="Everything a short marketing video needs, done for you"
        intro={
          <p>
            Postframe is being built to handle the editing steps that take the most time. Here is
            exactly what is available today and what is planned, with nothing in between.
          </p>
        }
      />

      <Section labelledBy="available-title" className="bg-white">
        <SectionHeading
          id="available-title"
          eyebrow="Available now"
          title="Your account, ready before launch"
          intro="Video creation is not open yet. What works today is a secure account, so you are ready when it does."
        />
        <FeatureGrid features={ACCOUNT_FEATURES} />
      </Section>

      <Section labelledBy="planned-title">
        <SectionHeading
          id="planned-title"
          eyebrow="Planned"
          title="Video editing features in development"
          intro="These are the capabilities we are building. Each will be marked as available here only when it really works."
        />
        <FeatureGrid features={VIDEO_FEATURES} />
      </Section>

      <Section labelledBy="styles-title" className="bg-white">
        <SectionHeading
          id="styles-title"
          eyebrow="Styles"
          title="Three launch styles"
          intro="A style decides how captions, headlines, music and your branding look and move."
        />
        <Templates />
      </Section>

      <FinalCta
        title="Be ready when video creation opens"
        text="Create your account now. It is free, and there is no payment system yet."
      />
    </>
  );
}
