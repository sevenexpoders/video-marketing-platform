import { Captions, Scissors, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { LogoMark } from '@/components/brand/logo';

/** Waveform of the raw clip: true marks a pause that will be cut. */
const BARS: [number, boolean][] = [
  [40, false],
  [70, false],
  [55, false],
  [20, true],
  [15, true],
  [18, true],
  [65, false],
  [85, false],
  [60, false],
  [45, false],
  [12, true],
  [10, true],
  [50, false],
  [75, false],
  [90, false],
  [58, false],
  [14, true],
  [16, true],
  [62, false],
  [48, false],
];

const CAPTION = ['Fresh', 'stock', 'just', 'landed', 'today'];

const at = (x: string, y: string, z: number, extra: CSSProperties = {}): CSSProperties =>
  ({ '--x': x, '--y': y, '--z': `${z}px`, ...extra }) as CSSProperties;

const float = (duration: number, delay = 0): CSSProperties =>
  ({ '--float-duration': `${duration}s`, '--float-delay': `${delay}s` }) as CSSProperties;

/**
 * The hero illustration, in CSS 3D only (no 3D library, no images): a raw
 * clip with pauses becomes a captioned, branded vertical video on a phone.
 * It is one image to assistive technology, described by its label.
 * Purely illustrative: not a real customer video.
 */
export function HeroVisual() {
  return (
    <div
      role="img"
      aria-label="Illustration: a raw video clip with pauses becomes a vertical marketing video on a phone, with captions, a headline and a logo."
      className="pf-stage select-none"
    >
      <div className="pf-scene">
        <div className="pf-glow" />

        {/* The phone with the finished video. */}
        <div className="pf-at" style={at('52%', '50%', 30)}>
          <div className="pf-float" style={float(8)}>
            <div className="pf-phone">
              <div className="pf-screen">
                <div className="pf-notch" />
                <div className="pf-person-body" />
                <div className="pf-person-head" />
                <div className="absolute top-9 left-3 flex items-center gap-1.5 rounded-full bg-black/35 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                  <LogoMark className="size-3.5" />
                  Your logo
                </div>
                <div className="absolute top-[18%] right-3 left-3">
                  <span className="pf-gradient inline-block rounded-md px-2 py-1 font-display text-[13px] leading-tight font-bold text-white shadow-lg">
                    New in store
                  </span>
                </div>
                <div className="absolute right-3 bottom-10 left-3 text-center">
                  <p className="font-display text-[15px] leading-snug font-extrabold text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
                    {CAPTION.map((word, index) => (
                      <span
                        key={word}
                        className="pf-word"
                        style={{ '--i': index } as CSSProperties}
                      >
                        {word}
                        {index < CAPTION.length - 1 ? '\u00a0' : ''}
                      </span>
                    ))}
                  </p>
                </div>
                <div className="absolute right-4 bottom-5 left-4 h-1 overflow-hidden rounded-full bg-white/25">
                  <div className="pf-progress h-full w-full rounded-full bg-white" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* The raw clip, behind and to the left. */}
        <div className="pf-at" style={at('20%', '30%', -40)}>
          <div className="pf-float" style={float(9, -2)}>
            <div className="pf-glass w-44 rounded-2xl p-3 text-white sm:w-52">
              <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-white/80">
                <span>Raw clip</span>
                <span className="inline-flex items-center gap-1 text-brand-coral-soft">
                  <Scissors aria-hidden="true" className="size-3" />
                  pauses
                </span>
              </div>
              <div className="mb-2 aspect-video rounded-lg bg-linear-to-br from-slate-500/60 to-slate-800/80" />
              <div className="pf-bars">
                {BARS.map(([height, cut], index) => (
                  <span
                    key={index}
                    data-cut={cut ? '' : undefined}
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Captions chip, in front on the right. */}
        <div className="pf-at pf-hide-sm" style={at('86%', '30%', 90)}>
          <div className="pf-float" style={float(7, -1)}>
            <div className="pf-glass flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white">
              <Captions aria-hidden="true" className="size-4 text-brand-violet-soft" />
              Auto captions
            </div>
          </div>
        </div>

        {/* Format badge. */}
        <div className="pf-at pf-hide-sm" style={at('14%', '74%', 60)}>
          <div className="pf-float" style={float(10, -4)}>
            <div className="pf-glass rounded-xl px-3 py-2 text-white">
              <p className="font-display text-xl leading-none font-bold">9:16</p>
              <p className="mt-1 text-[10px] text-white/70">Reels · TikTok · Shorts</p>
            </div>
          </div>
        </div>

        {/* Headline card, beside the phone (not over its captions). */}
        <div className="pf-at" style={at('89%', '57%', 50)}>
          <div className="pf-float" style={float(8.5, -3)}>
            <div className="pf-glass w-40 rounded-2xl p-3 text-white sm:w-44">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                <Sparkles aria-hidden="true" className="size-3 text-brand-coral-soft" />
                Headline
              </p>
              <p className="font-display text-sm leading-tight font-bold">
                Summer collection is here
              </p>
              <div className="mt-2 h-1.5 w-2/3 rounded-full pf-gradient" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
