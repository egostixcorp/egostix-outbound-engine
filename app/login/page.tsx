import type { Metadata } from 'next';
import LoginForm from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Team Sync Login',
  description:
    'Sign in to your shared Egostix Supabase workspace to sync leads, templates, sent history, and follow-ups across your team.',
};

export default function LoginPage() {
  return <LoginForm />;
}
