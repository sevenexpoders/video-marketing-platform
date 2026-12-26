import { FileWarning } from 'lucide-react';
import type { ReactNode } from 'react';
import { Container } from './section';
import { PageHero } from './sections-b';

/** A clearly marked draft legal page. Kept out of search results until final. */
export function DraftLegalPage({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageHero
        eyebrow={eyebrow}
        title={title}
        intro={<p>A draft. This is not yet a final, legally reviewed document.</p>}
      />
      <section className="bg-white py-16 sm:py-20">
        <Container className="max-w-3xl">
          <div className="mb-10 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
            <FileWarning aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <p>
              <strong>Draft, not in effect.</strong> This page is a placeholder written during
              development. It will be replaced by a final document, reviewed by a legal
              professional, before video creation opens.
            </p>
          </div>
          <div className="space-y-8 text-slate-700 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink-900 [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:space-y-2">
            {children}
          </div>
        </Container>
      </section>
    </>
  );
}
