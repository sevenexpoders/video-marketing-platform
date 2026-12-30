'use client';

import { AppError } from '@/components/app/app-error';

/** Errors in the customer dashboard pages, shown inside its frame. */
export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppError reset={reset} homeHref="/dashboard" />;
}
