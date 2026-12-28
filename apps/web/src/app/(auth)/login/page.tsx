import { LogIn } from 'lucide-react';
import { Suspense } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { AuthLinks, FormNotice } from '@/components/auth/form-parts';
import { LoginForm } from '@/components/auth/login-form';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Sign in');

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <AuthCard
      eyebrow="Welcome back"
      icon={<LogIn aria-hidden="true" />}
      title="Sign in"
      description="Good to see you again. Enter your email and password."
    >
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <LoginFormWithNext searchParams={searchParams} />
      </Suspense>
      <AuthLinks
        links={[
          { href: '/forgot-password', label: 'Forgot your password?' },
          { href: '/register', label: 'New here? Create an account' },
        ]}
      />
    </AuthCard>
  );
}

async function LoginFormWithNext({ searchParams }: Pick<PageProps<'/login'>, 'searchParams'>) {
  const { next, reset } = await searchParams;
  return (
    <div className="space-y-4">
      {reset === 'done' ? (
        <FormNotice>Your password was changed. Sign in with the new one.</FormNotice>
      ) : null}
      <LoginForm next={typeof next === 'string' ? next : undefined} />
    </div>
  );
}
