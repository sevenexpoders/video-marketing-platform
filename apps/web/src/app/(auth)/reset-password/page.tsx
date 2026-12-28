import { LockKeyhole } from 'lucide-react';
import { AuthCard } from '@/components/auth/auth-card';
import { LinkPasswordForm } from '@/components/auth/link-password-form';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Choose a new password');

/** Opened from the reset email. Opening it uses nothing up. */
export default function ResetPasswordPage() {
  return (
    <AuthCard
      eyebrow="New password"
      icon={<LockKeyhole aria-hidden="true" />}
      title="Choose a new password"
      description={
        <>This signs you out on every device. Afterwards, sign in with the new password.</>
      }
    >
      <LinkPasswordForm kind="reset-password" />
    </AuthCard>
  );
}
