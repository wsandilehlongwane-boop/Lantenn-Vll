import React from 'react';
import { AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import { getJourneyProgressPercent } from './engine';
import { JourneyStepMeta, OnboardingJourneyId } from './types';

interface OnboardingLayoutProps {
  journeyId: OnboardingJourneyId;
  journeyLabel: string;
  steps: JourneyStepMeta[];
  currentStepIndex: number;
  errorMessage?: string | null;
  primaryLabel?: string;
  primaryVariant?: 'black' | 'yellow';
  onBack: () => void;
  onContinue: () => void;
  onSkip?: () => void;
  onReturnToSelector: () => void;
  children: React.ReactNode;
}

export function OnboardingLayout({
  journeyId,
  steps,
  currentStepIndex,
  errorMessage,
  primaryLabel,
  primaryVariant = 'black',
  onBack,
  onContinue,
  onSkip,
  children,
}: OnboardingLayoutProps) {
  const currentStep = steps[currentStepIndex] ?? steps[0];
  const stepNumber = currentStepIndex + 1;
  const totalSteps = steps.length;
  const progressPercent = getJourneyProgressPercent(currentStepIndex, totalSteps);
  const isFinalStep = currentStepIndex === totalSteps - 1;

  return (
    <main
      data-testid={`onboarding-journey-${journeyId}`}
      className="flex-1 overflow-y-auto bg-white text-black"
    >
      {/* Consistent top anchor so cards stay at the exact same vertical level regardless of card height */}
      <div
        key={currentStep.id}
        className="animate-onboarding-step mx-auto flex w-full max-w-[540px] flex-col px-4 pb-10 pt-8 sm:px-6 sm:pb-12 sm:pt-12"
      >
        {/* Step meta & golden-yellow onboarding card heading */}
        <div className="mb-4">
          <div className="flex items-center justify-between gap-2 text-[12.5px] text-black">
            <div className="flex items-center gap-2">
              <span
                data-testid="onboarding-step-counter"
                className="font-semibold text-black tabular-nums"
              >
                Step {stepNumber} of {totalSteps}
              </span>
              {currentStep.optional && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Optional</span>
                </>
              )}
            </div>
            <span className="font-mono text-[12px] text-black tabular-nums">
              {progressPercent}%
            </span>
          </div>

          <h1
            data-testid="onboarding-step-heading"
            className="mt-1 font-display text-[22px] font-bold tracking-tight text-[#EAB308] sm:text-[24px]"
          >
            {currentStep.title}
          </h1>
        </div>

        {/* Compact Primary Card */}
        <section
          data-testid={`step-card-${currentStep.id}`}
          className="rounded-xl border border-[#E2E5EA] bg-white p-5 sm:p-6"
        >
          {errorMessage && (
            <div
              role="alert"
              data-testid="onboarding-step-error"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3.5 py-2.5 text-[13px] font-medium text-black"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98A00]" />
              <span>{errorMessage}</span>
            </div>
          )}

          {children}

          {/* Anchored Footer Navigation */}
          <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-[#ECEEF2] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              data-testid="onboarding-back-btn"
              onClick={onBack}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D8DF] bg-white px-4 py-2 text-[13.5px] font-semibold text-black transition-colors hover:border-black hover:bg-[#F7F7F7] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{currentStepIndex === 0 ? 'All journeys' : 'Back'}</span>
            </button>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {currentStep.optional && onSkip && (
                <button
                  type="button"
                  data-testid="onboarding-skip-step-btn"
                  onClick={onSkip}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg px-3.5 py-2 text-[13.5px] font-semibold text-black transition-colors hover:bg-[#F3F4F6] whitespace-nowrap"
                >
                  Skip for now
                </button>
              )}

              <button
                type="button"
                data-testid="onboarding-continue-btn"
                onClick={onContinue}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-5 py-2 text-[13.5px] font-semibold transition-colors whitespace-nowrap ${
                  primaryVariant === 'yellow'
                    ? 'bg-[#FEC701] font-bold text-black hover:bg-[#EBB800]'
                    : 'bg-black text-white hover:bg-neutral-800'
                }`}
              >
                <span>{primaryLabel ?? (isFinalStep ? 'Complete' : 'Continue')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
