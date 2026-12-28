'use client';

import { usePathname } from 'next/navigation';
import { siteConfig } from '@/lib/site-config';

interface Headline {
  kicker: string;
  /** The second part is drawn in the gradient. */
  title: [string, string];
  body: string;
}

// Keep this honest: the product is in early access and video creation is not
// available yet, so nothing here may claim it is.
const HEADLINES: Record<string, Headline> = {
  '/login': {
    kicker: 'Welcome back',
    title: ['Pick up right', 'where you left off.'],
    body: `Sign in to your ${siteConfig.name} account. We are in early access, and video creation is on its way.`,
  },
  '/register': {
    kicker: 'Early access',
    title: ['Your phone already', 'has the footage.'],
    body: `${siteConfig.name} is being built to turn raw clips into captioned, vertical marketing videos, without hours of editing. Create your account to be there from the start.`,
  },
  '/forgot-password': {
    kicker: 'Password help',
    title: ['Lost the password?', 'Not the footage.'],
    body: 'Ask for a reset link, then choose a new password. It only takes a minute.',
  },
  '/check-email': {
    kicker: 'One more take',
    title: ['Your link is', 'on its way.'],
    body: 'Open the link in the email we sent to confirm your address.',
  },
  '/reset-password': {
    kicker: 'New password',
    title: ['A fresh start,', 'one new password.'],
    body: 'Setting a new password signs you out everywhere, so only you can get back in.',
  },
  '/verify-email': {
    kicker: 'Last step',
    title: ['Almost ready', 'to roll.'],
    body: 'Confirm your address with the password you chose when you registered.',
  },
};

const FALLBACK: Headline = {
  kicker: siteConfig.name,
  title: ['Turn raw videos into', 'marketing content.'],
  body: siteConfig.description,
};

/** The page's headline beside the form. Decorative copy: the form card holds the page's h1. */
export function AuthHeadline() {
  const { kicker, title, body } = HEADLINES[usePathname()] ?? FALLBACK;
  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm font-semibold tracking-widest text-white/60 uppercase">{kicker}</p>
      <p className="font-display text-4xl leading-[1.08] font-bold tracking-tight text-balance xl:text-5xl">
        {title[0]} <span className="pf-gradient-text-light">{title[1]}</span>
      </p>
      <p className="max-w-lg text-base leading-relaxed text-white/70">{body}</p>
    </div>
  );
}
