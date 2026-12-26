'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  type AccountFormState,
  requestPasswordReset,
  resendVerificationEmail,
} from '@/lib/auth/account-actions';
import { Field, FormError, FormNotice } from './form-parts';

const ACTIONS = {
  'resend-verification': resendVerificationEmail,
  'forgot-password': requestPasswordReset,
} as const;

interface EmailRequestFormProps {
  kind: keyof typeof ACTIONS;
  submitLabel: string;
}

/** Asks for an email with a link. The answer is the same for every address. */
export function EmailRequestForm({ kind, submitLabel }: EmailRequestFormProps) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(ACTIONS[kind], {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        maxLength={320}
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <FormError>{state.error}</FormError>
      <FormNotice>{state.notice}</FormNotice>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Sending…' : submitLabel}
      </Button>
    </form>
  );
}
