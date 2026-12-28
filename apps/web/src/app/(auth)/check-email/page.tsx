import { MailCheck } from 'lucide-react';
import { AuthCard } from '@/components/auth/auth-card';
import { EmailRequestForm } from '@/components/auth/email-request-form';
import { AuthLinks } from '@/components/auth/form-parts';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Check your email');

/** Shown after registering. Says the same whether or not the address has an account. */
export default function CheckEmailPage() {
  return (
    <AuthCard
      eyebrow="Check your inbox"
      icon={<MailCheck aria-hidden="true" />}
      title="Check your email"
      description={
        <>
          If this address can receive email from us, a message with a link is on its way. Open the
          link to continue. Verification links work for 24 hours.
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        Nothing after a few minutes? Check your spam folder, or ask for a new verification email.
      </p>
      <EmailRequestForm kind="resend-verification" submitLabel="Send a new verification email" />
      <AuthLinks
        links={[
          { href: '/login', label: 'Back to sign in' },
          { href: '/forgot-password', label: 'Forgot your password?' },
        ]}
      />
    </AuthCard>
  );
}
