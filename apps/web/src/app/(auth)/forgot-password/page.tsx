import { KeyRound } from 'lucide-react';
import { AuthCard } from '@/components/auth/auth-card';
import { EmailRequestForm } from '@/components/auth/email-request-form';
import { AuthLinks } from '@/components/auth/form-parts';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Reset your password');

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      eyebrow="Password help"
      icon={<KeyRound aria-hidden="true" />}
      title="Reset your password"
      description={<>We will email you a link to choose a new password. It works for 30 minutes.</>}
    >
      <EmailRequestForm kind="forgot-password" submitLabel="Send reset link" />
      <AuthLinks links={[{ href: '/login', label: 'Back to sign in' }]} />
    </AuthCard>
  );
}
