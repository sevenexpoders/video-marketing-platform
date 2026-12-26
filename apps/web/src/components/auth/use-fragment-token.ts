'use client';

import { useEffect, useState } from 'react';
import { takeFragmentToken } from '@/lib/auth/fragment-token';

export type FragmentToken =
  { status: 'reading' } | { status: 'missing' } | { status: 'found'; token: string };

/**
 * Takes the link token out of the address bar on the first render in the
 * browser and keeps it in React state: memory only, gone on reload. Nothing
 * here writes it to storage, a cookie, the DOM or the server-rendered HTML.
 */
export function useFragmentToken(): FragmentToken {
  const [state, setState] = useState<FragmentToken>({ status: 'reading' });
  useEffect(() => {
    const token = takeFragmentToken(window.location, window.history);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the browser address once
    setState(token ? { status: 'found', token } : { status: 'missing' });
  }, []);
  return state;
}
