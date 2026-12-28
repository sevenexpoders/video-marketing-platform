import { BadgeCheck } from 'lucide-react';
import { AuthCard } from '@/components/auth/auth-card';
import { AuthLinks } from '@/components/auth/form-parts';
import { LinkPasswordForm } from '@/components/auth/link-password-form';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Verify your email');

/** Opened from the verification email. Opening it uses nothing up. */
export default function VerifyEmailPage() {
  return (
    <AuthCard
      eyebrow="Last step"
      icon={<BadgeCheck aria-hidden="true" />}
      title="Verify your email"
      description={<>Enter the password you chose when you registered. Then you are signed in.</>}
    >
      <LinkPasswordForm kind="verify-email" />
      <AuthLinks
        links={[{ href: '/forgot-password', label: "Don't know the password? Reset it" }]}
      />
    </AuthCard>
  );
}
