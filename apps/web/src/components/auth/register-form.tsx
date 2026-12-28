'use client';

import { useActionState } from 'react';
import { type AccountFormState, registerAccount } from '@/lib/auth/account-actions';
import { Field, FormError, PASSWORD_HINT, SubmitButton } from './form-parts';
import { PasswordField } from './password-field';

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
      <PasswordField
        id="password"
        label="Password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={128}
        hint={PASSWORD_HINT}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}
