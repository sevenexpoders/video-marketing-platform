import { AuthLinks } from '@/components/auth/form-parts';
import { LinkPasswordForm } from '@/components/auth/link-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Verify your email');

/** Opened from the verification email. Opening it uses nothing up. */
export default function VerifyEmailPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Verify your email</CardTitle>
        <CardDescription>
          Enter the password you chose when you registered. Then you are signed in.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <LinkPasswordForm kind="verify-email" />
        <AuthLinks
          links={[{ href: '/forgot-password', label: "Don't know the password? Reset it" }]}
        />
      </CardContent>
    </Card>
  );
}
