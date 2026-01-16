import { Loader2, LogIn } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settings-store';

interface LoginPanelProps {
  onSwitchToRegister: () => void;
}

export function LoginPanel({ onSwitchToRegister }: LoginPanelProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { backendUrl, setAuthToken, setUser } = useSettingsStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          username: email,
          password: password,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Login failed');
      }

      const data = await response.json();
      setAuthToken(data.access_token);

      // Fetch user info
      const userResponse = await fetch(`${backendUrl}/api/v1/users/me`, {
        headers: {
          Authorization: `Bearer ${data.access_token}`,
        },
      });

      if (userResponse.ok) {
        const userData = await userResponse.json();
        setUser({
          id: userData.id,
          email: userData.email,
          name: userData.name,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 bg-[var(--bg-primary)]">
      <div className="mb-6 text-center">
        <div className="mb-4 flex justify-center">
          <img src="/icons/icon-128.png" alt="Pydra" className="h-14 w-14" />
        </div>
        <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">
          Login to LogFire
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Sign in to connect with your Logfire data
        </p>
      </div>

      <form onSubmit={handleLogin} className="w-full max-w-xs space-y-4">
        {error && (
          <div className="rounded-lg bg-[var(--accent-red)]/10 border border-[var(--accent-red)]/20 px-3 py-2 text-xs text-[var(--accent-red)]">
            {error}
          </div>
        )}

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
            placeholder="Your password"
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
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          <span>Sign In</span>
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
        Don't have an account?{' '}
        <button onClick={onSwitchToRegister} className="text-[var(--accent-cyan)] hover:underline">
          Create one
        </button>
      </p>
    </div>
  );
}
