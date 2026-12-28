'use client';

import Link from 'next/link';
import { type FormEvent, useState, useTransition } from 'react';
import {
  type AccountFormState,
  type LinkSubmission,
  resetPassword,
  verifyEmail,
} from '@/lib/auth/account-actions';
import { MESSAGES } from '@/lib/auth/api-errors';
import { FormError, PASSWORD_HINT, SubmitButton } from './form-parts';
import { PasswordField } from './password-field';
import { useFragmentToken } from './use-fragment-token';

const ACTIONS = { 'verify-email': verifyEmail, 'reset-password': resetPassword } as const;

const COPY = {
  'verify-email': {
    label: 'Password',
    autoComplete: 'current-password',
    submit: 'Verify and sign in',
    pending: 'Verifying…',
    retryHref: '/check-email',
    retryLabel: 'Send a new verification email',
  },
  'reset-password': {
    label: 'New password',
    autoComplete: 'new-password',
    submit: 'Set new password',
    pending: 'Saving…',
    retryHref: '/forgot-password',
    retryLabel: 'Send a new reset link',
  },
} as const;

/**
 * The password form behind an emailed link. The link's token comes from the
 * URL fragment through useFragmentToken: it lives in this component's memory
 * and is passed to the Server Action as an argument. It is never put in a
 * form field, storage or the page's HTML.
 */
export function LinkPasswordForm({ kind }: { kind: keyof typeof ACTIONS }) {
  const link = useFragmentToken();
  const [state, setState] = useState<AccountFormState>({});
  const [pending, startTransition] = useTransition();
  const copy = COPY[kind];

  if (link.status === 'reading') {
    return <p className="text-muted-foreground">Opening your link…</p>;
  }
  if (link.status === 'missing') {
    return (
      <div className="space-y-3">
        <FormError>
          This page needs the link from your email. For your safety the link is removed from the
          address bar as soon as it opens, so reloading the page cannot reuse it. Open the link in
          your email again, or ask for a new one.
        </FormError>
        <Link
          href={copy.retryHref}
          className="text-sm font-medium text-brand-violet underline underline-offset-4"
        >
          {copy.retryLabel}
        </Link>
      </div>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem('password');
    const password = field instanceof HTMLInputElement ? field.value : '';
    const submission: LinkSubmission = { token: link.token, password };
    startTransition(async () => {
      // On success the action redirects; otherwise it explains what went wrong.
      setState(await ACTIONS[kind](submission));
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <PasswordField
        id="password"
        label={copy.label}
        autoComplete={copy.autoComplete}
        required
        maxLength={128}
        {...(kind === 'reset-password' ? { minLength: 12, hint: PASSWORD_HINT } : {})}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      {state.error === MESSAGES.invalidLink ? (
        <Link
          href={copy.retryHref}
          className="text-sm font-medium text-brand-violet underline underline-offset-4"
        >
          {copy.retryLabel}
        </Link>
      ) : null}
      <SubmitButton pending={pending} pendingLabel={copy.pending}>
        {copy.submit}
      </SubmitButton>
    </form>
  );
}
