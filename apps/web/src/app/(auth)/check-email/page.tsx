import { EmailRequestForm } from '@/components/auth/email-request-form';
import { AuthLinks } from '@/components/auth/form-parts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Check your email');

/** Shown after registering. Says the same whether or not the address has an account. */
export default function CheckEmailPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Check your email</CardTitle>
        <CardDescription>
          If this address can receive email from us, a message with a link is on its way. Open the
          link to continue. Verification links work for 24 hours.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Nothing after a few minutes? Check your spam folder, or ask for a new verification email.
        </p>
        <EmailRequestForm kind="resend-verification" submitLabel="Send a new verification email" />
        <Separator />
        <AuthLinks
          links={[
            { href: '/login', label: 'Back to sign in' },
            { href: '/forgot-password', label: 'Forgot your password?' },
          ]}
        />
      </CardContent>
    </Card>
  );
}
