import { AuthLinks } from '@/components/auth/form-parts';
import { RegisterForm } from '@/components/auth/register-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { accountPageMetadata } from '../account-page-metadata';

export const metadata = accountPageMetadata('Create an account');

export default function RegisterPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>We will send you an email to confirm your address.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <RegisterForm />
        <AuthLinks links={[{ href: '/login', label: 'Already have an account? Sign in' }]} />
      </CardContent>
    </Card>
  );
}
