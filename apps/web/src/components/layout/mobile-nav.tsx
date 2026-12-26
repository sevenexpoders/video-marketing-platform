'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site-config';
import { MAIN_NAV } from './nav-links';
import { NavLink } from './nav-link';

/**
 * The menu on small screens: a full-height panel that traps focus, closes
 * with Escape, and closes itself when a link is followed.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="inline-flex size-10 items-center justify-center rounded-lg text-white ring-1 ring-white/15 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60 md:hidden"
        aria-label="Open menu"
      >
        <Menu aria-hidden="true" className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-950/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-ink-950 p-6 text-white shadow-2xl ring-1 ring-white/10 outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right motion-reduce:animate-none">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              onClick={close}
              className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Logo />
            </Link>
            <Dialog.Close
              className="inline-flex size-10 items-center justify-center rounded-lg ring-1 ring-white/15 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60"
              aria-label="Close menu"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          <Dialog.Description className="sr-only">
            Pages of the {siteConfig.name} website
          </Dialog.Description>
          <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
            {MAIN_NAV.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                onClick={close}
                className="rounded-lg px-3 py-3 text-lg font-medium text-white/85 outline-none hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-3">
            <Link
              href={siteConfig.cta.primary.href}
              onClick={close}
              className="pf-gradient pf-cta inline-flex h-12 items-center justify-center rounded-xl font-semibold text-white outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/40"
            >
              {siteConfig.cta.primary.label}
            </Link>
            <Link
              href={siteConfig.cta.signIn.href}
              onClick={close}
              className="inline-flex h-12 items-center justify-center rounded-xl font-semibold text-white ring-1 ring-white/20 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {siteConfig.cta.signIn.label}
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
