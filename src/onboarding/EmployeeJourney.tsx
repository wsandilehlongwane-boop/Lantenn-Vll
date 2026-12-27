import React, { useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { SETUP_CAPABILITIES } from '../foundation/orgSetup';
import {
  EMPLOYEE_STEPS,
  lookupEmployeeInvitation,
  validateEmployeeStep,
} from './engine';
import { OnboardingLayout } from './OnboardingLayout';
import { EmployeeJourneyData, JourneyProgressState } from './types';

interface EmployeeJourneyProps {
  progress: JourneyProgressState<EmployeeJourneyData>;
  onUpdateData: (updater: (prev: EmployeeJourneyData) => EmployeeJourneyData) => void;
  onAdvance: (options?: { skipped?: boolean }) => void;
  onStepBack: () => void;
  onExitToSelector: () => void;
  onEnterEmployeeWorkspace: () => void;
}

export function EmployeeJourney({
  progress,
  onUpdateData,
  onAdvance,
  onStepBack,
  onExitToSelector,
  onEnterEmployeeWorkspace,
}: EmployeeJourneyProps) {
  const { data, currentStepIndex } = progress;
  const [error, setError] = useState<string | null>(null);
  const [passwordValue, setPasswordValue] = useState(
    data.verification.passwordConfigured ? '••••••••••••' : ''
  );

  const invitation = data.acceptedInvitation;

  const handleVerifyInvitation = (codeToCheck: string) => {
    const matched = lookupEmployeeInvitation(codeToCheck);
    if (!matched) {
      setError('Enter your initials followed by a 4-digit invitation code (e.g. TM-4821).');
      onUpdateData((prev) => ({
        ...prev,
        invitationCode: codeToCheck,
        acceptedInvitation: null,
      }));
      return;
    }
    setError(null);
    onUpdateData((prev) => ({
      ...prev,
      invitationCode: matched.code,
      acceptedInvitation: matched,
      profile: {
        ...prev.profile,
        preferredName: prev.profile.preferredName || matched.employeeName,
      },
    }));
  };

  const handleContinue = () => {
    const validationError = validateEmployeeStep(currentStepIndex, data);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    if (currentStepIndex === EMPLOYEE_STEPS.length - 1) {
      onEnterEmployeeWorkspace();
      return;
    }
    onAdvance();
  };

  const handleBack = () => {
    setError(null);
    if (currentStepIndex === 0) {
      onExitToSelector();
      return;
    }
    onStepBack();
  };

  const capabilityLabels = (invitation?.permissions ?? []).map(
    (permId) => SETUP_CAPABILITIES.find((c) => c.id === permId)?.shortLabel ?? permId
  );

  const renderStepContent = () => {
    // STEP 1: Accept invitation (initials + 4-digit code, no sample cards)
    if (currentStepIndex === 0) {
      return (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="employee-invite-code"
              className="block text-[13px] font-semibold text-black"
            >
              Invitation code
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="employee-invite-code"
                data-testid="employee-invite-input"
                type="text"
                placeholder="e.g. TM-4821"
                value={data.invitationCode}
                onChange={(e) =>
                  onUpdateData((prev) => ({ ...prev, invitationCode: e.target.value }))
                }
                className="flex-1 rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 font-mono text-[13.5px] uppercase text-black focus:border-black focus:outline-none"
              />
              <button
                type="button"
                data-testid="verify-employee-invite-btn"
                onClick={() => handleVerifyInvitation(data.invitationCode)}
                className="rounded-lg border border-black bg-white px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#F7F7F7] whitespace-nowrap"
              >
                Verify
              </button>
            </div>
          </div>

          {invitation && (
            <div
              data-testid="employee-invite-matched"
              className="rounded-lg border border-[#F2C94C] bg-[#FFF9DB] p-3.5 text-[13.5px] text-black"
            >
              <div className="flex items-center gap-1.5 font-semibold text-black">
                <CheckCircle2 className="h-4 w-4 text-black" />
                <span>
                  {invitation.employeeName} · {invitation.jobPosition}
                </span>
              </div>
              <div className="mt-0.5 text-[12.5px] text-black">
                {invitation.organisationName} · {invitation.departmentName}
              </div>
            </div>
          )}
        </div>
      );
    }

    // STEP 2: Set up account (no verification code — already verified on Step 1)
    if (currentStepIndex === 1) {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-semibold text-black">Work email</label>
              <input
                type="email"
                readOnly
                value={invitation?.workEmail ?? ''}
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] px-3.5 py-2 text-[13.5px] text-black"
              />
            </div>

            <div>
              <label htmlFor="emp-mobile" className="block text-[13px] font-semibold text-black">
                Mobile number
              </label>
              <input
                id="emp-mobile"
                data-testid="employee-mobile-input"
                type="tel"
                placeholder="+27 82 000 0000"
                value={data.verification.mobilePhone}
                onChange={(e) =>
                  onUpdateData((prev) => ({
                    ...prev,
                    verification: { ...prev.verification, mobilePhone: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="emp-password" className="block text-[13px] font-semibold text-black">
              Password
            </label>
            <input
              id="emp-password"
              data-testid="employee-password-input"
              type="password"
              placeholder="Minimum 8 characters"
              value={passwordValue}
              onChange={(e) => {
                const next = e.target.value;
                setPasswordValue(next);
                onUpdateData((prev) => ({
                  ...prev,
                  verification: {
                    ...prev.verification,
                    passwordConfigured: next.trim().length >= 8,
                  },
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>
      );
    }

    // STEP 3: Confirm organisation & read-only role
    if (currentStepIndex === 2 && invitation) {
      const confirmed = data.organisationConfirmed && data.roleReviewed;
      return (
        <div className="space-y-4">
          <div
            data-testid="employee-readonly-notice"
            className="flex items-start gap-2 rounded-lg bg-[#F7F7F7] px-3.5 py-2.5 text-[12.5px] text-black"
          >
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-black" />
            <span>
              Permissions are set by your Organisation Owner and cannot be edited here.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 border-b border-[#ECEEF2] pb-4 text-[13.5px] text-black">
            <div>
              <div className="text-[12px] font-semibold text-black">Organisation</div>
              <div className="mt-0.5 text-black">{invitation.organisationName}</div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Role</div>
              <div className="mt-0.5 text-black">
                {invitation.jobPosition} · {invitation.departmentName}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Property scope</div>
              <div className="mt-0.5 text-black">
                {invitation.assignedPropertyNames.join(', ')}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Access (read-only)</div>
              <div data-testid="employee-permissions-list" className="mt-0.5 text-black">
                {capabilityLabels.join(' · ')}
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-[#F7F7F7] p-3.5">
            <input
              type="checkbox"
              data-testid="employee-confirm-role-checkbox"
              checked={confirmed}
              onChange={(e) =>
                onUpdateData((prev) => ({
                  ...prev,
                  organisationConfirmed: e.target.checked,
                  roleReviewed: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 accent-black"
            />
            <span className="text-[13.5px] font-medium text-black">
              I confirm my organisation and assigned role.
            </span>
          </label>
        </div>
      );
    }

    // STEP 4: Enter assigned workspace
    return (
      <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#E2E5EA] text-[13.5px] text-black">
        <div className="px-4 py-3">
          <div className="text-[12px] font-semibold text-black">Team member</div>
          <div className="mt-0.5 text-black">
            {invitation?.employeeName} · {invitation?.workEmail}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[12px] font-semibold text-black">Assigned workspace</div>
          <div className="mt-0.5 text-black">
            {invitation?.organisationName} · {invitation?.jobPosition} ({invitation?.departmentName})
          </div>
        </div>
      </div>
    );
  };

  return (
    <OnboardingLayout
      journeyId="employee"
      journeyLabel="Joining a team"
      steps={EMPLOYEE_STEPS}
      currentStepIndex={currentStepIndex}
      errorMessage={error}
      primaryLabel={
        currentStepIndex === EMPLOYEE_STEPS.length - 1 ? 'Enter workspace' : 'Continue'
      }
      onBack={handleBack}
      onContinue={handleContinue}
      onReturnToSelector={onExitToSelector}
    >
      {renderStepContent()}
    </OnboardingLayout>
  );
}
