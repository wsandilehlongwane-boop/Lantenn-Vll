import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { validateSignInCredentials } from './engine';
import { OnboardingJourneyId } from './types';

interface SignInCardProps {
  role: OnboardingJourneyId;
  onBack: () => void;
  onSignInSuccess: (credentials: { email: string; role: OnboardingJourneyId }) => void;
  onSwitchToSetup: () => void;
}

const ROLE_COPY: Record<
  OnboardingJourneyId,
  {
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
  }
> = {
  owner: {
    subtitle: 'Property owner or business',
    emailLabel: 'Work email',
    emailPlaceholder: 'name@company.co.za',
  },
  employee: {
    subtitle: 'Team',
    emailLabel: 'Work email',
    emailPlaceholder: 'name@company.co.za',
  },
  tenant: {
    subtitle: 'Resident',
    emailLabel: 'Email',
    emailPlaceholder: 'name@email.co.za',
  },
};

export function SignInCard({
  role,
  onBack,
  onSignInSuccess,
  onSwitchToSetup,
}: SignInCardProps) {
  // Intentionally empty by default — never pre-fill sign-in credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = ROLE_COPY[role];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateSignInCredentials(email, password);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onSignInSuccess({ email: email.trim(), role });
  };

  return (
    <main className="flex-1 overflow-y-auto bg-white text-black">
      <div className="mx-auto flex w-full max-w-[540px] flex-col px-5 pb-5 pt-5 sm:px-6 sm:pt-7">
        <div className="mb-4">
          <div className="text-[12.5px] font-semibold text-black">{copy.subtitle}</div>
          <h1 className="mt-1 font-display text-[24px] font-bold tracking-[-0.02em] text-[#EAB308] sm:text-[26px]">
            Sign in
          </h1>
        </div>

        <section
          data-testid={`signin-card-${role}`}
          className="rounded-xl border border-[#E2E5EA] bg-white p-5 sm:p-5"
        >
          {error && (
            <div
              role="alert"
              data-testid="signin-error"
              className="mb-3.5 flex items-start gap-2.5 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3.5 py-2 text-[13px] font-medium text-black"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98A00]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div>
              <label htmlFor="signin-email" className="block text-[13px] font-semibold text-black">
                {copy.emailLabel}
              </label>
              <input
                id="signin-email"
                data-testid="signin-email-input"
                type="email"
                autoComplete="email"
                placeholder={copy.emailPlaceholder}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[16px] text-black focus:border-black focus:outline-none sm:text-[14px]"
              />
            </div>

            <div>
              <label
                htmlFor="signin-password"
                className="block text-[13px] font-semibold text-black"
              >
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="signin-password"
                  data-testid="signin-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full rounded-lg border border-[#D4D8DF] bg-white py-2 pl-3.5 pr-10 text-[16px] text-black focus:border-black focus:outline-none sm:text-[14px]"
                />
                <button
                  type="button"
                  data-testid="signin-toggle-password-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-black/55 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-[#ECEEF2] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                data-testid="signin-back-btn"
                onClick={onBack}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D8DF] bg-white px-4 py-2 text-[13.5px] font-semibold text-black transition-colors hover:border-black hover:bg-[#F7F7F7] whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="submit"
                data-testid="signin-submit-btn"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#FEC701] px-5 py-2 text-[13.5px] font-bold text-black transition-colors hover:bg-[#EBB800] whitespace-nowrap"
              >
                <span>Sign in</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onSwitchToSetup}
            className="text-[13px] font-medium text-black/70 hover:text-black hover:underline"
          >
            New to Lantenn? Set up an account
          </button>
        </div>
      </div>
    </main>
  );
}
