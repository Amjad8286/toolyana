'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { TextField } from '@/components/ui/fields';
import { useAccount } from './AccountProvider';

const COPY = {
  signin: {
    title: 'Sign in',
    description: 'Welcome back to Toolyana.',
    submit: 'Sign in',
    pending: 'Signing in…',
  },
  signup: {
    title: 'Create your account',
    description: 'Keep your favourite tools and settings in one place.',
    submit: 'Create account',
    pending: 'Creating account…',
  },
} as const;

const linkClass = 'font-semibold text-accent underline-offset-2 hover:underline';

/** The sign-in and sign-up form. Success opens the dashboard; errors show above the button. */
export function AuthCard({ mode }: { mode: 'signin' | 'signup' }) {
  const { session, adapter } = useAccount();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const signup = mode === 'signup';
  const copy = COPY[mode];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      if (signup) await adapter.signUp({ name, email, password });
      else await adapter.signIn({ email, password });
      router.push('/account/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-fg">{copy.title}</h1>
      <p className="mt-1.5 text-pretty text-fg-muted">{copy.description}</p>

      {/* While a sign-in is finishing, the session already exists: keep the form until the dashboard opens. */}
      {session && !pending ? (
        <div className="mt-6 space-y-4">
          <Alert tone="success" title="You're signed in">
            Signed in as {session.user.email}.
          </Alert>
          <ButtonLink href="/account/" block size="lg">
            Go to your account
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-4">
          {signup && (
            <TextField
              id="auth-name"
              label="Name"
              value={name}
              onChange={setName}
              autoComplete="name"
              required
            />
          )}
          <TextField
            id="auth-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            required
          />
          <TextField
            id="auth-password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 8 : undefined}
            hint={signup ? 'At least 8 characters.' : undefined}
            required
          />
          {error && <Alert tone="danger">{error}</Alert>}
          <Button type="submit" size="lg" block disabled={pending}>
            {pending ? copy.pending : copy.submit}
          </Button>
          <p className="text-center text-xs leading-5 text-fg-subtle">
            Preview: any email and password work, and nothing leaves this browser.
          </p>
          {signup && (
            <>
              <div aria-hidden="true" className="flex items-center gap-3 text-xs text-fg-subtle">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
              <Button variant="outline" block disabled>
                Continue with Google
                <span className="font-normal">· coming later</span>
              </Button>
              <p className="text-center text-xs leading-5 text-fg-subtle">
                By creating an account you agree to the{' '}
                <Link href="/terms/" className={linkClass}>
                  Terms
                </Link>{' '}
                and the{' '}
                <Link href="/privacy/" className={linkClass}>
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}
        </form>
      )}

      <p className="mt-6 border-t border-line pt-5 text-center text-sm text-fg-muted">
        {signup ? 'Already have an account?' : 'New to Toolyana?'}{' '}
        <Link href={signup ? '/signin/' : '/signup/'} className={linkClass}>
          {signup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
