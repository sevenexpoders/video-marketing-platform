import { Section, SectionHeading } from '@/components/marketing/section';
import { Steps } from '@/components/marketing/sections-a';
import { Faq, FinalCta, PageHero, Showcase } from '@/components/marketing/sections-b';
import { FAQ } from '@/lib/marketing/content';
import { metadataFor } from '@/lib/seo/metadata';

export const metadata = metadataFor('howItWorks');

const BEHIND_THE_SCENES = [
  {
    title: 'Your video is processed in the background',
    text: 'Editing runs on our servers as a separate job, not while a page loads. You will be able to close the page and come back when the video is ready.',
  },
  {
    title: 'Your brand is set up once',
    text: 'Logo, product photos and colours are saved to your account and applied to every new video automatically.',
  },
  {
    title: 'You stay in control',
    text: 'You preview the result before downloading it, and you decide where and when it is posted. Postframe does not post to your social accounts.',
  },
];

const FORMAT_QUESTIONS = new Set([
  'Can I create videos with Postframe today?',
  'Which video formats will be supported?',
  'How long will processing take?',
  'Will the videos work on Instagram, TikTok and YouTube Shorts?',
]);

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="How it works"
        title="From raw clip to ready-to-post video in three steps"
        intro={
          <p>
            This is the workflow Postframe is being built around. Video creation is in development,
            so the steps below describe how it will work once it opens.
          </p>
        }
      />

      <Section labelledBy="steps-title" className="bg-white">
        <SectionHeading id="steps-title" eyebrow="The workflow" title="Upload, choose, receive" />
        <Steps detailed />
      </Section>

      <Section labelledBy="example-title">
        <SectionHeading
          id="example-title"
          eyebrow="Before and after"
          title="What the editing is designed to change"
        />
        <Showcase />
      </Section>

      <Section labelledBy="behind-title" className="bg-white">
        <SectionHeading
          id="behind-title"
          eyebrow="Behind the scenes"
          title="Designed to stay out of your way"
        />
        <ul className="grid gap-6 md:grid-cols-3">
          {BEHIND_THE_SCENES.map((item) => (
            <li
              key={item.title}
              className="pf-reveal rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-200"
            >
              <h3 className="font-display text-lg font-semibold text-ink-900">{item.title}</h3>
              <p className="mt-2 text-slate-600">{item.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="hiw-faq-title">
        <SectionHeading
          id="hiw-faq-title"
          eyebrow="FAQ"
          title="Common questions about the process"
        />
        <Faq items={FAQ.filter((item) => FORMAT_QUESTIONS.has(item.question))} />
      </Section>

      <FinalCta />
    </>
  );
}
