import React from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { EMPLOYEE_STEPS, OWNER_STEPS, TENANT_STEPS, getResumeSummary } from './engine';
import { AllOnboardingState, OnboardingJourneyId } from './types';

export type EntryScreenMode = 'setup' | 'signin';

interface JourneySelectorProps {
  mode: EntryScreenMode;
  onboardingState: AllOnboardingState;
  onSelectJourney: (journeyId: OnboardingJourneyId) => void;
  onResetJourney: (journeyId: OnboardingJourneyId) => void;
  onToggleMode: (nextMode: EntryScreenMode) => void;
}

interface JourneyCardConfig {
  id: OnboardingJourneyId;
  title: string;
  description: string;
  defaultCta: string;
  artSrc: string;
  artAlt: string;
}

export function JourneySelector({
  mode,
  onboardingState,
  onSelectJourney,
  onResetJourney,
  onToggleMode,
}: JourneySelectorProps) {
  const isSignIn = mode === 'signin';

  const cards: JourneyCardConfig[] = isSignIn
    ? [
        {
          id: 'owner',
          title: 'Property owner or business',
          description: 'Sign in to manage your properties.',
          defaultCta: 'Sign in',
          artSrc: '/assets/journey-owner-art.png',
          artAlt: 'Property business owner character holding a house badge',
        },
        {
          id: 'employee',
          title: 'Team',
          description: 'Sign in to your organisation workspace.',
          defaultCta: 'Sign in',
          artSrc: '/assets/journey-employee-art.png',
          artAlt: 'Team member character wearing a safety helmet and vest',
        },
        {
          id: 'tenant',
          title: 'Resident',
          description: 'Sign in to your resident portal.',
          defaultCta: 'Sign in',
          artSrc: '/assets/journey-tenant-art.png',
          artAlt: 'Resident character holding a home tablet',
        },
      ]
    : [
        {
          id: 'owner',
          title: "I'm setting up a property business",
          description: 'For property owners and management businesses.',
          defaultCta: 'Get started',
          artSrc: '/assets/journey-owner-art.png',
          artAlt: 'Property business owner character holding a house badge',
        },
        {
          id: 'employee',
          title: "I'm joining a team",
          description: 'For people joining an existing organisation.',
          defaultCta: 'Continue',
          artSrc: '/assets/journey-employee-art.png',
          artAlt: 'Team member character wearing a safety helmet and vest',
        },
        {
          id: 'tenant',
          title: "I'm a resident",
          description: 'For people living in a Lantenn-managed property.',
          defaultCta: 'Continue',
          artSrc: '/assets/journey-tenant-art.png',
          artAlt: 'Resident character holding a home tablet',
        },
      ];

  const getSummary = (id: OnboardingJourneyId) => {
    if (id === 'owner') return getResumeSummary(onboardingState.owner, OWNER_STEPS);
    if (id === 'employee') return getResumeSummary(onboardingState.employee, EMPLOYEE_STEPS);
    return getResumeSummary(onboardingState.tenant, TENANT_STEPS);
  };

  return (
    <main
      data-testid="journey-selector-screen"
      className="flex-1 overflow-y-auto bg-white text-black"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[840px] flex-col justify-center px-4 pb-3 pt-1 sm:px-8 md:pb-4 md:pt-1">
        <div className="mx-auto max-w-[560px] text-center">
          <h1
            data-testid="entry-screen-heading"
            className="font-display text-[25px] font-bold leading-[1.1] tracking-[-0.03em] text-black md:text-[34px]"
          >
            {isSignIn ? 'Welcome back.' : "Let's get you set up."}
          </h1>
          <p className="mt-1 text-[13.5px] font-normal leading-snug text-black md:mt-1.5 md:text-[15.5px]">
            {isSignIn
              ? 'Choose how you would like to sign in.'
              : "First, tell us how you'll be using Lantenn."}
          </p>
        </div>

        {/* Three golden-yellow selectable journey cards — skinny horizontal rectangles on mobile, 3-column showcase on laptop */}
        <div
          data-testid="journey-cards-grid"
          className="mt-4 grid grid-cols-1 gap-3 md:mt-5 md:grid-cols-3 md:gap-5"
        >
          {cards.map((card) => {
            const summary = getSummary(card.id);
            const showResume = !isSignIn && summary.canResume;
            const showCompletedBar = !isSignIn && (summary.canResume || summary.isCompleted);

            const ctaText = isSignIn
              ? card.defaultCta
              : summary.canResume
              ? `Resume · Step ${summary.stepNumber} of ${summary.totalSteps}`
              : summary.isCompleted
              ? 'Review setup'
              : card.defaultCta;

            return (
              <div
                key={card.id}
                className="group relative flex flex-col overflow-hidden rounded-[20px] bg-[#FEC701] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.09)] md:rounded-[24px]"
              >
                <button
                  type="button"
                  data-testid={`journey-card-${card.id}`}
                  aria-label={`${card.title}: ${card.description}`}
                  onClick={() => onSelectJourney(card.id)}
                  className="flex min-h-[104px] flex-1 flex-row items-center text-left focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-black md:min-h-0 md:flex-col md:items-stretch"
                >
                  {/* Mascot illustration — compact fitted left tile on mobile, full top showcase on laptop */}
                  <div className="flex h-[104px] w-[108px] shrink-0 items-center justify-center overflow-hidden bg-[#FEC701] p-1.5 md:aspect-[455/340] md:h-auto md:w-full md:p-0">
                    <img
                      src={card.artSrc}
                      alt={card.artAlt}
                      width={455}
                      height={361}
                      loading="eager"
                      decoding="sync"
                      referrerPolicy="no-referrer"
                      className="block h-full w-full object-contain select-none pointer-events-none md:object-cover"
                    />
                  </div>

                  {/* Card copy and primary action row */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between py-3 pl-1.5 pr-4 md:px-5 md:pb-4 md:pt-1.5">
                    <div>
                      <h2 className="font-display text-[15.5px] font-bold leading-[1.18] tracking-[-0.02em] text-black md:text-[18px] md:leading-[1.2]">
                        {card.title}
                      </h2>
                      <p className="mt-1 text-[12px] leading-[1.32] text-black/90 md:mt-1 md:text-[13px] md:leading-[1.38] md:text-black">
                        {card.description}
                      </p>
                    </div>

                    <div className="mt-2 md:mt-3 md:pt-0.5">
                      {showResume && (
                        <div className="mb-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/15 md:mb-2">
                          <div
                            className="h-full rounded-full bg-black"
                            style={{
                              width: `${Math.round(
                                (summary.stepNumber / summary.totalSteps) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-black md:text-[13.5px]">
                        <span className="tabular-nums">{ctaText}</span>
                        <ArrowRight
                          className="h-[15px] w-[15px] shrink-0 text-black transition-transform duration-150 group-hover:translate-x-1 md:h-[16px] md:w-[16px]"
                          strokeWidth={2.2}
                        />
                      </div>
                    </div>
                  </div>
                </button>

                {showCompletedBar && (
                  <div className="flex items-center justify-between border-t border-black/12 bg-black/[0.04] px-4 py-1.5 text-[11px] font-medium text-black md:px-5 md:py-1.5 md:text-[11.5px]">
                    <span className="tabular-nums">
                      {summary.isCompleted ? 'Completed' : 'In progress'}
                    </span>
                    <button
                      type="button"
                      data-testid={`reset-journey-${card.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onResetJourney(card.id);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-black hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Quiet mode switch between First-time setup and Returning-user sign in */}
        <div className="mt-3.5 text-center md:mt-3.5">
          <button
            type="button"
            data-testid="toggle-entry-mode-btn"
            onClick={() => onToggleMode(isSignIn ? 'setup' : 'signin')}
            className="text-[13px] font-medium text-black/75 transition-colors hover:text-black hover:underline"
          >
            {isSignIn ? 'First time on Lantenn? Get set up' : 'Already set up? Sign in'}
          </button>
        </div>
      </div>
    </main>
  );
}
