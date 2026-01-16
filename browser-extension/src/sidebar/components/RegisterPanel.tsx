import { Loader2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settings-store';

interface RegisterPanelProps {
  onSwitchToLogin: () => void;
}

export function RegisterPanel({ onSwitchToLogin }: RegisterPanelProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { backendUrl } = useSettingsStore();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate passwords match
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    // Validate password length
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          full_name: fullName || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Registration failed');
      }

      setSuccess(true);
      // Auto-switch to login after 2 seconds
      setTimeout(() => {
        onSwitchToLogin();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 bg-[var(--bg-primary)]">
        <div className="mb-6 text-center">
          <div className="mb-4 flex justify-center">
            <img src="/icons/icon-128.png" alt="Pydra" className="h-14 w-14" />
          </div>
          <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">
            Account Created!
          </h2>
          <p className="text-xs text-[var(--text-muted)]">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 bg-[var(--bg-primary)]">
      <div className="mb-6 text-center">
        <div className="mb-4 flex justify-center">
          <img src="/icons/icon-128.png" alt="Pydra" className="h-14 w-14" />
        </div>
        <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">Create Account</h2>
        <p className="text-xs text-[var(--text-muted)]">Sign up to start using LogFire</p>
      </div>

      <form onSubmit={handleRegister} className="w-full max-w-xs space-y-4">
        {error && (
          <div className="rounded-lg bg-[var(--accent-red)]/10 border border-[var(--accent-red)]/20 px-3 py-2 text-xs text-[var(--accent-red)]">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="fullName"
            className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Full Name <span className="text-[var(--text-muted)]">(optional)</span>
          </label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={cn(
              'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
            )}
            placeholder="John Doe"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={cn(
              'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
            )}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={cn(
              'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
            )}
            placeholder="Min. 8 characters"
          />
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className={cn(
              'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
            )}
            placeholder="Confirm your password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5',
            'bg-[var(--accent-cyan)] text-[var(--bg-primary)] font-medium',
            'hover:bg-[var(--accent-teal)] transition-colors',
            'disabled:opacity-50 disabled:cursor-not-allowed'
          )}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          <span>Create Account</span>
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
        Already have an account?{' '}
        <button onClick={onSwitchToLogin} className="text-[var(--accent-cyan)] hover:underline">
          Sign in
        </button>
      </p>
    </div>
  );
}
