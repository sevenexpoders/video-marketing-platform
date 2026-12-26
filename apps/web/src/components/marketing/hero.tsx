import { siteConfig } from '@/lib/site-config';
import { PrimaryCta, SecondaryCta } from './cta-buttons';
import { HeroVisual } from './hero-visual';
import { Container } from './section';

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="pf-hero-bg relative overflow-hidden text-white"
    >
      <div aria-hidden="true" className="pf-grid absolute inset-0" />
      <Container className="relative grid items-center gap-12 pt-14 pb-20 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pt-24 lg:pb-28">
        <div className="max-w-xl">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-1 text-xs font-medium text-white/85 ring-1 ring-white/15">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-400" />
            Early access · Video creation is in development
          </p>
          <h1
            id="hero-title"
            className="font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.6rem]"
          >
            Turn your raw videos into{' '}
            <span className="pf-gradient-text-light">marketing content</span> that gets attention.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-pretty text-white/75">
            {siteConfig.name} is being built to turn the clips on your phone into professional,
            ready-to-post social media videos, without hours of editing. Upload your footage, choose
            a style, and get a video made for the feed.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <PrimaryCta />
            <SecondaryCta />
          </div>
          <p className="mt-4 text-sm text-white/60">
            Creating an account is free. Video creation opens later; your account will be ready.
          </p>
        </div>
        <HeroVisual />
      </Container>
    </section>
  );
}
