'use client';

import { useActionState } from 'react';
import { signIn, type SignInState } from '@/lib/auth/actions';
import { Field, FormError, SubmitButton } from './form-parts';
import { PasswordField } from './password-field';

/** `next` is the page to open after signing in. The server checks it. */
export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});

  return (
    <form action={action} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="username"
        required
        maxLength={320}
        defaultValue={state.email}
      />
      <PasswordField
        id="password"
        label="Password"
        autoComplete="current-password"
        required
        maxLength={128}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
