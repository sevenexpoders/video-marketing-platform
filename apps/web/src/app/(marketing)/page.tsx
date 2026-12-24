import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { siteConfig } from '@/lib/site-config';

const steps = [
  {
    title: 'Upload your footage',
    description: 'Add a raw clip from your phone, plus your logo and product photos.',
  },
  {
    title: 'Pick a template',
    description: 'Choose a style made for Reels, Shorts or TikTok. Your brand kit is applied.',
  },
  {
    title: 'Download and post',
    description: 'Get a vertical, captioned video ready to publish in minutes.',
  },
];

const features = [
  { title: 'Silence removal', description: 'Pauses and dead air are cut automatically.' },
  { title: 'Automatic captions', description: 'Speech is transcribed and styled as captions.' },
  { title: 'Vertical format', description: 'Landscape clips are reframed for phone screens.' },
  { title: 'Brand overlays', description: 'Your logo and product images appear on screen.' },
  { title: 'Background music', description: 'Add a soundtrack that sits under your voice.' },
  { title: 'Pay as you go', description: 'Buy credits when you need them. No subscription.' },
];

export default function HomePage() {
  return (
    <>
      <section className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:py-24">
        <Badge variant="secondary">Early access: in development</Badge>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Professional marketing videos from the clips on your phone
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{siteConfig.description}</p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/login">Get started</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="#how-it-works">See how it works</Link>
          </Button>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-16 border-t bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full">
                  <CardHeader>
                    <span className="text-sm font-medium text-muted-foreground">
                      Step {index + 1}
                    </span>
                    <CardTitle>{step.title}</CardTitle>
                    <CardDescription>{step.description}</CardDescription>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="scroll-mt-16 border-t">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight">
            Built for small businesses and creators
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardHeader>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
