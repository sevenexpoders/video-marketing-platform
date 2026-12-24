import type { Metadata } from 'next';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Sign in' };

/** Placeholder: the sign-in form arrives with the authentication milestone. */
export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>
          Accounts are not available yet. Sign-in and registration are coming in the next release.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
