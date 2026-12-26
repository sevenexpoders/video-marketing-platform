'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { type AccountFormState, registerAccount } from '@/lib/auth/account-actions';
import { Field, FormError, PASSWORD_HINT } from './form-parts';

export function RegisterForm() {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(registerAccount, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field
        id="name"
        label="Name (optional)"
        autoComplete="name"
        maxLength={120}
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
      />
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
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={128}
        hint={PASSWORD_HINT}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
