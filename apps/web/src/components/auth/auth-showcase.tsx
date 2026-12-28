import { Captions, Scissors, Smartphone } from 'lucide-react';
import type { CSSProperties } from 'react';
import { LogoMark } from '@/components/brand/logo';
import { AuthHeadline } from './auth-headline';

const CAPTION = ['Fresh', 'stock', 'just', 'landed'];

const STEPS = [
  { icon: Scissors, label: 'Pauses cut' },
  { icon: Captions, label: 'Captions added' },
  { icon: Smartphone, label: 'Sized for 9:16' },
];

/** Timeline segments: relative width, and whether it is a pause that is cut. */
const TIMELINE: [number, boolean][] = [
  [3, false],
  [1, true],
  [4, false],
  [2, false],
  [1, true],
  [3, false],
  [1, true],
  [2, false],
];

/**
 * The left half of the account pages on wide screens: a headline for the
 * page, and an illustration of an edit suite (a raw clip becoming a
 * captioned vertical video). Purely illustrative, hidden from assistive
 * technology: the page's content is the form.
 */
export function AuthShowcase() {
  return (
    <div className="hidden space-y-10 lg:block">
      <AuthHeadline />

      <div aria-hidden="true" className="pf-glass relative max-w-xl rounded-3xl p-5 select-none">
        <div className="flex items-center justify-between text-[11px] font-semibold tracking-widest text-white/70 uppercase">
          <span className="inline-flex items-center gap-2">
            <span className="pf-rec size-2 rounded-full bg-[#ff4d6d] shadow-[0_0_10px_#ff4d6d]" />
            Rec
          </span>
          <span className="font-mono tracking-normal tabular-nums">00:00:12:08</span>
        </div>

        <div className="mt-4 flex items-center gap-6">
          <div className="pf-auth-scene relative aspect-[9/16] w-36 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/20">
            <div className="pf-person-body" />
            <div className="pf-person-head" />
            <div className="pf-thirds absolute inset-0" />
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur-sm">
              <LogoMark className="size-3" />
              Your logo
            </div>
            <p className="absolute right-2 bottom-4 left-2 text-center font-display text-[12px] leading-snug font-extrabold text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
              {CAPTION.map((word, index) => (
                <span key={word} className="pf-word" style={{ '--i': index } as CSSProperties}>
                  {word}
                  {index < CAPTION.length - 1 ? '\u00a0' : ''}
                </span>
              ))}
            </p>
          </div>

          <div className="flex-1 space-y-2.5">
            <p className="text-[11px] font-semibold tracking-widest text-white/50 uppercase">
              Auto-edit
            </p>
            {STEPS.map(({ icon: Icon, label }, index) => (
              <div
                key={label}
                className="pf-step flex items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-white/10"
                style={{ '--i': index } as CSSProperties}
              >
                <span className="pf-gradient grid size-7 place-items-center rounded-lg">
                  <Icon className="size-3.5 text-white" />
                </span>
                <span className="text-sm font-medium text-white/90">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mt-5 overflow-hidden rounded-lg bg-white/[0.05] p-1.5 ring-1 ring-white/10">
          <div className="flex h-7 gap-1">
            {TIMELINE.map(([grow, cut], index) => (
              <span
                key={index}
                className={cut ? 'pf-cut rounded-[5px]' : 'pf-clip rounded-[5px]'}
                style={{ flexGrow: grow }}
              />
            ))}
          </div>
          <div className="pf-playhead pointer-events-none absolute inset-0">
            <span className="absolute inset-y-0 left-0 w-0.5 bg-white shadow-[0_0_8px_white]" />
          </div>
        </div>
      </div>
    </div>
  );
}
