import { EmailRequestForm } from '@/components/auth/email-request-form';
import { AuthLinks } from '@/components/auth/form-parts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Reset your password');

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset your password</CardTitle>
        <CardDescription>
          We will email you a link to choose a new password. It works for 30 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <EmailRequestForm kind="forgot-password" submitLabel="Send reset link" />
        <AuthLinks links={[{ href: '/login', label: 'Back to sign in' }]} />
      </CardContent>
    </Card>
  );
}
