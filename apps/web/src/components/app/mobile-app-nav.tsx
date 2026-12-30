'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { Dialog } from 'radix-ui';
import { type ReactNode, useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { AppNav } from './app-nav';
import { APP_AREAS, type AppArea } from './nav-items';

/**
 * The app menu below the `lg` breakpoint: a full-height panel from the left
 * that traps focus, closes with Escape, and closes itself when a link is
 * followed. `account` is the signed-in person's menu, rendered on the server.
 */
export function MobileAppNav({ area, account }: { area: AppArea; account: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { label, home } = APP_AREAS[area];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="inline-flex size-11 items-center justify-center rounded-xl text-white ring-1 ring-white/15 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
        aria-label="Open menu"
      >
        <Menu aria-hidden="true" className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-950/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content className="pf-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(20rem,88vw)] flex-col p-4 text-white shadow-2xl ring-1 ring-white/10 outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-3 px-1">
            <Link
              href={home}
              onClick={close}
              className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
            >
              <Logo />
            </Link>
            <Dialog.Close
              className="inline-flex size-11 items-center justify-center rounded-xl ring-1 ring-white/15 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
              aria-label="Close menu"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">{label} menu</Dialog.Title>
          <Dialog.Description className="sr-only">
            Pages of the {label.toLowerCase()}
          </Dialog.Description>
          <div className="mt-8 flex-1 overflow-y-auto">
            <AppNav area={area} onNavigate={close} />
          </div>
          <div className="mt-4 border-t border-white/10 pt-4">{account}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
