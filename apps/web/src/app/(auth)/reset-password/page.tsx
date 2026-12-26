import { LinkPasswordForm } from '@/components/auth/link-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Choose a new password');

/** Opened from the reset email. Opening it uses nothing up. */
export default function ResetPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose a new password</CardTitle>
        <CardDescription>
          This signs you out on every device. Afterwards, sign in with the new password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <LinkPasswordForm kind="reset-password" />
      </CardContent>
    </Card>
  );
}
