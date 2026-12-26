import { Suspense } from 'react';
import { AuthLinks, FormNotice } from '@/components/auth/form-parts';
import { LoginForm } from '@/components/auth/login-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Sign in');

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <LoginFormWithNext searchParams={searchParams} />
        </Suspense>
        <AuthLinks
          links={[
            { href: '/forgot-password', label: 'Forgot your password?' },
            { href: '/register', label: 'New here? Create an account' },
          ]}
        />
      </CardContent>
    </Card>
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
