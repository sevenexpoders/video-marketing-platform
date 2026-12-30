'use client';

import { AppError } from '@/components/app/app-error';

/** Errors in the admin pages, shown inside its frame. */
export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppError reset={reset} homeHref="/admin" />;
}
