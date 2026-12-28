import { Sparkles } from 'lucide-react';
import { AuthCard } from '@/components/auth/auth-card';
import { AuthLinks } from '@/components/auth/form-parts';
import { RegisterForm } from '@/components/auth/register-form';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Create an account');

export default function RegisterPage() {
  return (
    <AuthCard
      eyebrow="Early access"
      icon={<Sparkles aria-hidden="true" />}
      title="Create an account"
      description={<>We will send you an email to confirm your address.</>}
    >
      <RegisterForm />
      <AuthLinks links={[{ href: '/login', label: 'Already have an account? Sign in' }]} />
    </AuthCard>
  );
}
