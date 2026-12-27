import React, { useEffect, useRef, useState } from 'react';
import { LantennLogo } from '../components/LantennLogo';
import {
  EMPLOYEE_STEPS,
  OWNER_STEPS,
  TENANT_STEPS,
  advanceJourneyStep,
  completeJourney,
  createInitialOnboardingState,
  getJourneyProgressPercent,
  hasCompletedAnyOnboarding,
  stepBackJourney,
} from './engine';
import { EmployeeJourney } from './EmployeeJourney';
import { EntryScreenMode, JourneySelector } from './JourneySelector';
import { OwnerJourney } from './OwnerJourney';
import { SignInCard } from './SignInCard';
import { TenantJourney } from './TenantJourney';
import {
  AllOnboardingState,
  EmployeeJourneyData,
  OnboardingJourneyId,
  OwnerJourneyData,
  TenantJourneyData,
} from './types';

interface OnboardingCoordinatorProps {
  state: AllOnboardingState;
  initialMode?: EntryScreenMode;
  onChangeState: (updater: (prev: AllOnboardingState) => AllOnboardingState) => void;
  onLaunchOwner: (data: OwnerJourneyData) => void;
  onLaunchEmployee: (data: EmployeeJourneyData) => void;
  onLaunchTenant: (data: TenantJourneyData) => void;
  onSignIn: (credentials: { email: string; role: OnboardingJourneyId }) => void;
}

const SETUP_HEADER_LABELS: Record<OnboardingJourneyId, string> = {
  owner: 'Property business',
  employee: 'Joining a team',
  tenant: 'Resident',
};

const SIGNIN_HEADER_LABELS: Record<OnboardingJourneyId, string> = {
  owner: 'Property owner or business',
  employee: 'Team',
  tenant: 'Resident',
};

export function OnboardingCoordinator({
  state,
  initialMode,
  onChangeState,
  onLaunchOwner,
  onLaunchEmployee,
  onLaunchTenant,
  onSignIn,
}: OnboardingCoordinatorProps) {
  const [entryMode, setEntryMode] = useState<EntryScreenMode>(() => {
    if (initialMode) return initialMode;
    return hasCompletedAnyOnboarding(state) ? 'signin' : 'setup';
  });

  // Active sign-in role when in 'signin' mode
  const [activeSignInRole, setActiveSignInRole] = useState<OnboardingJourneyId | null>(null);

  // Target visual journey drives the persistent header logo slide immediately on click,
  // while content fades out briefly (150ms) before swapping to avoid any harsh visual glitch.
  const currentActiveRole = entryMode === 'signin' ? activeSignInRole : state.activeJourney;
  const [targetJourney, setTargetJourney] = useState<OnboardingJourneyId | null>(
    currentActiveRole
  );
  const [isLeaving, setIsLeaving] = useState(false);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialMode) {
      setEntryMode(initialMode);
      setActiveSignInRole(null);
    }
  }, [initialMode]);

  useEffect(() => {
    setTargetJourney(entryMode === 'signin' ? activeSignInRole : state.activeJourney);
  }, [entryMode, activeSignInRole, state.activeJourney]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  // Preload mascot images once so Screen 1 artwork is always decoded in memory
  useEffect(() => {
    const urls = [
      '/assets/journey-owner-art.png',
      '/assets/journey-employee-art.png',
      '/assets/journey-tenant-art.png',
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const transitionToJourney = (
    nextJourney: OnboardingJourneyId | null,
    overrideMode?: EntryScreenMode
  ) => {
    const effectiveMode = overrideMode ?? entryMode;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }

    setTargetJourney(nextJourney);
    setIsLeaving(true);

    transitionTimerRef.current = window.setTimeout(() => {
      if (overrideMode) {
        setEntryMode(overrideMode);
      }
      if (effectiveMode === 'signin') {
        setActiveSignInRole(nextJourney);
        if (nextJourney === null && state.activeJourney !== null) {
          onChangeState((prev) => ({ ...prev, activeJourney: null }));
        }
      } else {
        setActiveSignInRole(null);
        onChangeState((prev) => {
          if (nextJourney === null) {
            return {
              ...prev,
              activeJourney: null,
            };
          }
          return {
            ...prev,
            activeJourney: nextJourney,
            [nextJourney]: {
              ...prev[nextJourney],
              started: true,
              updatedAt: new Date().toISOString(),
            },
          };
        });
      }
      setIsLeaving(false);
      transitionTimerRef.current = null;
    }, 150);
  };

  const handleSelectJourney = (journeyId: OnboardingJourneyId) => {
    transitionToJourney(journeyId);
  };

  const handleExitToSelector = () => {
    transitionToJourney(null);
  };

  const handleResetJourney = (journeyId: OnboardingJourneyId) => {
    const fresh = createInitialOnboardingState();
    onChangeState((prev) => ({
      ...prev,
      [journeyId]: fresh[journeyId],
    }));
  };

  const headerJourney = targetJourney;
  const isInJourneyHeader = headerJourney !== null;
  const headerLabels = entryMode === 'signin' ? SIGNIN_HEADER_LABELS : SETUP_HEADER_LABELS;
  const headerLabel = headerJourney ? headerLabels[headerJourney] : '';

  const getProgressPercentFor = (journeyId: OnboardingJourneyId | null): number => {
    if (entryMode === 'signin') return 0;
    if (journeyId === 'owner') {
      return getJourneyProgressPercent(state.owner.currentStepIndex, OWNER_STEPS.length);
    }
    if (journeyId === 'employee') {
      return getJourneyProgressPercent(state.employee.currentStepIndex, EMPLOYEE_STEPS.length);
    }
    if (journeyId === 'tenant') {
      return getJourneyProgressPercent(state.tenant.currentStepIndex, TENANT_STEPS.length);
    }
    return 0;
  };

  const progressPercent = getProgressPercentFor(headerJourney);
  const showProgressBar = entryMode === 'setup' && isInJourneyHeader;

  const renderActiveContent = () => {
    if (entryMode === 'signin' && activeSignInRole) {
      return (
        <SignInCard
          role={activeSignInRole}
          onBack={handleExitToSelector}
          onSignInSuccess={onSignIn}
          onSwitchToSetup={() => transitionToJourney(activeSignInRole, 'setup')}
        />
      );
    }

    if (state.activeJourney === 'owner') {
      return (
        <OwnerJourney
          progress={state.owner}
          onUpdateData={(updater) =>
            onChangeState((prev) => ({
              ...prev,
              owner: {
                ...prev.owner,
                started: true,
                updatedAt: new Date().toISOString(),
                data: updater(prev.owner.data),
              },
            }))
          }
          onAdvance={(options) =>
            onChangeState((prev) => ({
              ...prev,
              owner: advanceJourneyStep(prev.owner, OWNER_STEPS, options),
            }))
          }
          onStepBack={() =>
            onChangeState((prev) => ({
              ...prev,
              owner: stepBackJourney(prev.owner),
            }))
          }
          onJumpToStep={(index) =>
            onChangeState((prev) => ({
              ...prev,
              owner: {
                ...prev.owner,
                currentStepIndex: Math.max(0, Math.min(OWNER_STEPS.length - 1, index)),
                updatedAt: new Date().toISOString(),
              },
            }))
          }
          onExitToSelector={handleExitToSelector}
          onLaunchOwnerWorkspace={() => {
            const snapshot = state.owner.data;
            onChangeState((prev) => ({
              ...prev,
              activeJourney: null,
              owner: completeJourney(prev.owner, OWNER_STEPS),
            }));
            onLaunchOwner(snapshot);
          }}
        />
      );
    }

    if (state.activeJourney === 'employee') {
      return (
        <EmployeeJourney
          progress={state.employee}
          onUpdateData={(updater) =>
            onChangeState((prev) => ({
              ...prev,
              employee: {
                ...prev.employee,
                started: true,
                updatedAt: new Date().toISOString(),
                data: updater(prev.employee.data),
              },
            }))
          }
          onAdvance={(options) =>
            onChangeState((prev) => ({
              ...prev,
              employee: advanceJourneyStep(prev.employee, EMPLOYEE_STEPS, options),
            }))
          }
          onStepBack={() =>
            onChangeState((prev) => ({
              ...prev,
              employee: stepBackJourney(prev.employee),
            }))
          }
          onExitToSelector={handleExitToSelector}
          onEnterEmployeeWorkspace={() => {
            const snapshot = state.employee.data;
            onChangeState((prev) => ({
              ...prev,
              activeJourney: null,
              employee: completeJourney(prev.employee, EMPLOYEE_STEPS),
            }));
            onLaunchEmployee(snapshot);
          }}
        />
      );
    }

    if (state.activeJourney === 'tenant') {
      return (
        <TenantJourney
          progress={state.tenant}
          onUpdateData={(updater) =>
            onChangeState((prev) => ({
              ...prev,
              tenant: {
                ...prev.tenant,
                started: true,
                updatedAt: new Date().toISOString(),
                data: updater(prev.tenant.data),
              },
            }))
          }
          onAdvance={(options) =>
            onChangeState((prev) => ({
              ...prev,
              tenant: advanceJourneyStep(prev.tenant, TENANT_STEPS, options),
            }))
          }
          onStepBack={() =>
            onChangeState((prev) => ({
              ...prev,
              tenant: stepBackJourney(prev.tenant),
            }))
          }
          onExitToSelector={handleExitToSelector}
          onEnterTenantPortal={() => {
            const snapshot = state.tenant.data;
            onChangeState((prev) => ({
              ...prev,
              activeJourney: null,
              tenant: completeJourney(prev.tenant, TENANT_STEPS),
            }));
            onLaunchTenant(snapshot);
          }}
        />
      );
    }

    return null;
  };

  const showingSelector =
    entryMode === 'signin' ? activeSignInRole === null : state.activeJourney === null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white text-black">
      {/* Persistent top bar: Lantenn logo starts centered on Screen 1 and glides smoothly to the left when entering a journey or sign-in */}
      <header
        className={`relative flex h-12 shrink-0 items-center bg-white px-6 transition-colors duration-300 sm:px-9 ${
          isInJourneyHeader ? 'border-b border-[#E5E7EB]' : 'border-b border-transparent'
        }`}
      >
        <button
          type="button"
          data-testid="onboarding-logo-home-btn"
          onClick={() => {
            if (isInJourneyHeader) handleExitToSelector();
          }}
          aria-label={isInJourneyHeader ? 'Return to selection' : 'Lantenn'}
          className={`absolute top-1/2 -translate-y-1/2 inline-flex shrink-0 items-center transition-[left,translate,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black ${
            isInJourneyHeader
              ? 'left-6 translate-x-0 cursor-pointer sm:left-9'
              : 'left-1/2 -translate-x-1/2 cursor-default'
          }`}
        >
          <LantennLogo variant="black" className="h-[20px] shrink-0" />
        </button>

        <span
          data-testid="onboarding-header-journey-label"
          aria-hidden={!isInJourneyHeader}
          className={`ml-auto text-[13px] font-medium text-black transition-all duration-300 ease-out ${
            isInJourneyHeader
              ? 'translate-x-0 opacity-100'
              : 'pointer-events-none translate-x-2 opacity-0'
          }`}
        >
          {headerLabel}
        </span>
      </header>

      {/* Smooth yellow progress track strictly visible inside an active onboarding journey */}
      <div
        role="progressbar"
        aria-label={headerLabel ? `${headerLabel} progress` : 'Onboarding progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPercent}
        data-testid={headerJourney ? `progress-bar-${headerJourney}` : 'progress-bar-idle'}
        className={`h-1.5 w-full shrink-0 overflow-hidden bg-[#EFEFEF] transition-opacity duration-300 ease-out ${
          showProgressBar ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          data-testid={headerJourney ? `progress-fill-${headerJourney}` : 'progress-fill-idle'}
          className="h-full bg-[#FEC701] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Persistent selector layer + active content layer prevents image reload/collapse glitches */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          aria-hidden={!showingSelector}
          className={`absolute inset-0 flex flex-col transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showingSelector && !isLeaving
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-2 opacity-0'
          }`}
        >
          <JourneySelector
            mode={entryMode}
            onboardingState={state}
            onSelectJourney={handleSelectJourney}
            onResetJourney={handleResetJourney}
            onToggleMode={(nextMode) => setEntryMode(nextMode)}
          />
        </div>

        {!showingSelector && (
          <div
            key={`${entryMode}-${currentActiveRole}`}
            className={`absolute inset-0 flex flex-col transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLeaving
                ? 'pointer-events-none translate-y-2 opacity-0'
                : 'animate-onboarding-view opacity-100'
            }`}
          >
            {renderActiveContent()}
          </div>
        )}
      </div>
      <footer className="flex shrink-0 flex-col items-center justify-center gap-0.5 border-t border-[#F0F2F5] bg-white py-1.5 text-[10px] font-medium text-[#6B7280]">
        <LantennLogo variant="black" className="h-[12px] w-auto opacity-85" />
        <span>© 2026 Lantenn. All rights reserved.</span>
      </footer>
    </div>
  );
}
