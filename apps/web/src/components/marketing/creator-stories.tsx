import { Play } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CREATOR_STORIES, type StoryScene } from '@/lib/marketing/content';
import { Container } from './section';

/**
 * Five example story videos, one per kind of creator. Drawn in CSS: no
 * images, no video files, nothing to download. They are illustrations, and
 * the section says so: no names, handles, views or results.
 */
export function CreatorStories() {
  return (
    <section
      aria-labelledby="stories-title"
      className="pf-hero-bg relative overflow-hidden text-white"
    >
      <div aria-hidden="true" className="pf-grid absolute inset-0" />
      <Container className="relative py-20 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wider text-brand-coral-soft uppercase">
            Example videos
          </p>
          <h2
            id="stories-title"
            className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl"
          >
            One clip in. A story-ready video out.
          </h2>
          <p className="mt-4 text-lg text-slate-300">
            The kind of vertical videos Postframe is being built to make, for every kind of creator
            and business.
          </p>
        </div>

        <ul className="pf-stories mt-14 -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-0">
          {CREATOR_STORIES.map((story, i) => (
            <li
              key={story.scene}
              className="w-52 shrink-0 snap-center lg:w-auto lg:even:mt-12"
              style={{ '--i': i } as CSSProperties}
            >
              <figure>
                <div aria-hidden="true" className="pf-story">
                  <div className={`pf-story-screen pf-scene-${story.scene}`}>
                    <Subject scene={story.scene} />
                    <div className="pf-story-shade" />

                    {/* Story progress: one segment per scene, the middle one playing. */}
                    <div className="absolute inset-x-2.5 top-2.5 flex gap-1">
                      <span className="h-0.5 flex-1 rounded-full bg-white" />
                      <span className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                        <span className="pf-story-fill block h-full bg-white" />
                      </span>
                      <span className="h-0.5 flex-1 rounded-full bg-white/30" />
                    </div>

                    <div className="absolute inset-x-2.5 top-5 flex items-center gap-1.5">
                      <span className="pf-gradient flex size-6 items-center justify-center rounded-full font-display text-[0.65rem] font-bold ring-2 ring-white/80">
                        {story.initial}
                      </span>
                      <span className="truncate text-[0.7rem] font-semibold">{story.creator}</span>
                      <span className="ml-auto size-4 shrink-0 rounded bg-white/90" />
                    </div>

                    <span className="pf-gradient absolute top-14 left-2.5 rounded-md px-1.5 py-0.5 font-display text-[0.65rem] font-bold">
                      {story.tag}
                    </span>

                    <p className="absolute inset-x-3 bottom-12 text-center font-display text-[0.95rem] leading-tight font-extrabold [text-shadow:0_2px_8px_rgb(0_0_0/0.7)]">
                      {story.headline.split(' ').map((word, w) => (
                        <span key={w} className="pf-word" style={{ '--i': w } as CSSProperties}>
                          {word}&nbsp;
                        </span>
                      ))}
                    </p>

                    <div className="absolute inset-x-2.5 bottom-3 flex items-center justify-between text-[0.65rem] font-semibold">
                      <span className="flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 backdrop-blur-sm">
                        <Play className="size-2.5 fill-current" />
                        {story.length}
                      </span>
                      <span className="rounded-full bg-black/35 px-2 py-0.5 backdrop-blur-sm">
                        9:16
                      </span>
                    </div>
                  </div>
                </div>
                <figcaption className="mt-4 text-center">
                  <p className="font-semibold">{story.creator}</p>
                  <p className="mt-0.5 text-sm text-slate-400">
                    {story.style} style · {story.length}
                  </p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-center text-sm text-slate-400">
          Illustrations of planned output, not customer videos.
        </p>
      </Container>
    </section>
  );
}

/** The illustrated subject of each scene, drawn with plain shapes. */
function Subject({ scene }: { scene: StoryScene }) {
  switch (scene) {
    case 'bakery':
      return (
        <>
          <span className="pf-shape pf-plate" />
          <span className="pf-shape pf-bun" />
        </>
      );
    case 'skincare':
      return (
        <>
          <span className="pf-shape pf-bottle-cap" />
          <span className="pf-shape pf-bottle" />
        </>
      );
    case 'property':
      return (
        <>
          <span className="pf-shape pf-sun" />
          <span className="pf-shape pf-roof" />
          <span className="pf-shape pf-house" />
        </>
      );
    case 'cafe':
      return (
        <>
          <span className="pf-shape pf-lid" />
          <span className="pf-shape pf-cup" />
        </>
      );
    default:
      return (
        <>
          <span className="pf-person-head" />
          <span className="pf-person-body" />
        </>
      );
  }
}
