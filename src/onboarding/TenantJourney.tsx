import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, FileText } from 'lucide-react';
import { formatZar } from '../foundation/navigation';
import {
  TENANT_STEPS,
  lookupTenantReference,
  validateTenantStep,
} from './engine';
import { LeaseAgreementModal } from './LeaseAgreementModal';
import { OnboardingLayout } from './OnboardingLayout';
import { JourneyProgressState, TenantJourneyData } from './types';

interface TenantJourneyProps {
  progress: JourneyProgressState<TenantJourneyData>;
  onUpdateData: (updater: (prev: TenantJourneyData) => TenantJourneyData) => void;
  onAdvance: (options?: { skipped?: boolean }) => void;
  onStepBack: () => void;
  onExitToSelector: () => void;
  onEnterTenantPortal: () => void;
}

export function TenantJourney({
  progress,
  onUpdateData,
  onAdvance,
  onStepBack,
  onExitToSelector,
  onEnterTenantPortal,
}: TenantJourneyProps) {
  const { data, currentStepIndex } = progress;
  const [error, setError] = useState<string | null>(null);
  const [leaseModalOpen, setLeaseModalOpen] = useState(false);
  const [passwordValue, setPasswordValue] = useState(
    data.verification.passwordConfigured ? '••••••••••••' : ''
  );

  const record = data.matchedRecord;

  const handleVerifyReference = (refCode: string) => {
    const matched = lookupTenantReference(refCode);
    if (!matched) {
      setError('Enter your initials followed by a 4-digit reference code (e.g. LN-4021).');
      onUpdateData((prev) => ({
        ...prev,
        registrationReference: refCode,
        matchedRecord: null,
      }));
      return;
    }
    setError(null);
    onUpdateData((prev) => {
      const switchedRecord = prev.matchedRecord?.referenceCode !== matched.referenceCode;
      return {
        ...prev,
        registrationReference: matched.referenceCode,
        matchedRecord: matched,
        unitConfirmed: switchedRecord ? false : prev.unitConfirmed,
        tenancyLinked: switchedRecord ? false : prev.tenancyLinked,
        leaseDocument: switchedRecord
          ? {
              idNumber: '',
              emergencyContact: '',
              signed: matched.leaseStatus === 'signed',
              signedAt: null,
              signerName: '',
              signatureDataUrl: null,
            }
          : {
              ...prev.leaseDocument,
              signed: prev.leaseDocument.signed || matched.leaseStatus === 'signed',
            },
        verification: {
          ...prev.verification,
          fullName: switchedRecord ? matched.tenantName : prev.verification.fullName || matched.tenantName,
          email: switchedRecord ? matched.tenantEmail : prev.verification.email || matched.tenantEmail,
          mobilePhone: switchedRecord ? matched.tenantPhone : prev.verification.mobilePhone || matched.tenantPhone,
        },
      };
    });
  };

  const handleContinue = () => {
    const validationError = validateTenantStep(currentStepIndex, data);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    if (currentStepIndex === TENANT_STEPS.length - 1) {
      onEnterTenantPortal();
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

  const renderStepContent = () => {
    // STEP 1: Enter invitation or registration reference (initials + 4 digits)
    if (currentStepIndex === 0) {
      return (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="tenant-ref-input"
              className="block text-[13px] font-semibold text-black"
            >
              Registration reference
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="tenant-ref-input"
                data-testid="tenant-ref-input"
                type="text"
                placeholder="e.g. LN-4021"
                value={data.registrationReference}
                onChange={(e) =>
                  onUpdateData((prev) => ({ ...prev, registrationReference: e.target.value }))
                }
                className="flex-1 rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 font-mono text-[13.5px] uppercase text-black focus:border-black focus:outline-none"
              />
              <button
                type="button"
                data-testid="verify-tenant-ref-btn"
                onClick={() => handleVerifyReference(data.registrationReference)}
                className="rounded-lg border border-black bg-white px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#F7F7F7] whitespace-nowrap"
              >
                Verify
              </button>
            </div>
          </div>

          {record && (
            <div
              data-testid="tenant-ref-matched"
              className="rounded-lg border border-[#F2C94C] bg-[#FFF9DB] p-3.5 text-[13.5px] text-black"
            >
              <div className="flex items-center gap-1.5 font-semibold text-black">
                <CheckCircle2 className="h-4 w-4 text-black" />
                <span>
                  {record.propertyName} · Unit {record.unitNumber}
                </span>
              </div>
              <div className="mt-0.5 text-[12.5px] text-black">
                Lease {record.leaseNumber} · {record.organisationName}
              </div>
            </div>
          )}
        </div>
      );
    }

    // STEP 2: Set up account (no verification code — reference already verified on Step 1)
    if (currentStepIndex === 1) {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-full-name" className="block text-[13px] font-semibold text-black">
                Full name
              </label>
              <input
                id="tenant-full-name"
                data-testid="tenant-full-name"
                type="text"
                value={data.verification.fullName}
                onChange={(e) =>
                  onUpdateData((prev) => ({
                    ...prev,
                    verification: { ...prev.verification, fullName: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tenant-email" className="block text-[13px] font-semibold text-black">
                Email
              </label>
              <input
                id="tenant-email"
                data-testid="tenant-email"
                type="email"
                value={data.verification.email}
                onChange={(e) =>
                  onUpdateData((prev) => ({
                    ...prev,
                    verification: { ...prev.verification, email: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-mobile" className="block text-[13px] font-semibold text-black">
                Mobile number
              </label>
              <input
                id="tenant-mobile"
                data-testid="tenant-mobile"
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

            <div>
              <label htmlFor="tenant-password" className="block text-[13px] font-semibold text-black">
                Password
              </label>
              <input
                id="tenant-password"
                data-testid="tenant-password-input"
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
        </div>
      );
    }

    // STEP 3: Confirm and link residence (with Lease Agreement link: View or View and sign)
    if (currentStepIndex === 2 && record) {
      const linked = data.unitConfirmed && data.tenancyLinked;
      const needsSignature =
        record.leaseStatus === 'pending_signature' && !data.leaseDocument.signed;

      return (
        <div className="space-y-4">
          {/* Lease agreement link */}
          <div
            data-testid="lease-agreement-banner"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-[13px] text-black ${
              needsSignature
                ? 'border-[#F2C94C] bg-[#FFF9DB]'
                : 'border-[#E2E5EA] bg-[#FAFAFA]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-black" />
              <div>
                <div className="font-semibold text-black">Lease agreement</div>
                <div className="text-[12px] text-black">
                  {needsSignature ? 'Signature required' : 'Signed copy on file'}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="open-lease-agreement-btn"
              onClick={() => {
                setError(null);
                setLeaseModalOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12.5px] font-bold text-black transition-colors ${
                needsSignature
                  ? 'bg-[#FEC701] hover:bg-[#EBB800]'
                  : 'border border-black bg-white hover:bg-[#F3F4F6]'
              }`}
            >
              <span>{needsSignature ? 'View and sign' : 'View lease agreement'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 border-b border-[#ECEEF2] pb-4 text-[13.5px] text-black">
            <div>
              <div className="text-[12px] font-semibold text-black">Property</div>
              <div className="mt-0.5 text-black">{record.propertyName}</div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Residence</div>
              <div className="mt-0.5 text-black">
                {record.buildingName} · Unit {record.unitNumber}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Lease term</div>
              <div className="mt-0.5 font-mono text-[13px] text-black tabular-nums">
                {record.leaseStart} – {record.leaseEnd}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-black">Monthly rent</div>
              <div className="mt-0.5 font-mono text-[13px] font-semibold text-black tabular-nums">
                {formatZar(record.monthlyRentZar)}
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-[#F7F7F7] p-3.5">
            <input
              type="checkbox"
              data-testid="tenant-link-tenancy-checkbox"
              checked={linked}
              onChange={(e) =>
                onUpdateData((prev) => ({
                  ...prev,
                  unitConfirmed: e.target.checked,
                  tenancyLinked: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 accent-black"
            />
            <span className="text-[13.5px] font-medium text-black">
              Confirm and link Unit {record.unitNumber} at {record.propertyName}.
            </span>
          </label>
        </div>
      );
    }

    // STEP 4: Enter resident portal
    return (
      <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#E2E5EA] text-[13.5px] text-black">
        <div className="px-4 py-3">
          <div className="text-[12px] font-semibold text-black">Resident</div>
          <div className="mt-0.5 text-black">
            {data.verification.fullName} · {data.verification.email}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[12px] font-semibold text-black">Linked residence</div>
          <div className="mt-0.5 text-black">
            {record?.propertyName} · Unit {record?.unitNumber} ({record?.leaseNumber})
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <OnboardingLayout
        journeyId="tenant"
        journeyLabel="Resident"
        steps={TENANT_STEPS}
        currentStepIndex={currentStepIndex}
        errorMessage={error}
        primaryLabel={
          currentStepIndex === TENANT_STEPS.length - 1 ? 'Enter resident portal' : 'Continue'
        }
        primaryVariant={currentStepIndex === TENANT_STEPS.length - 1 ? 'yellow' : 'black'}
        onBack={handleBack}
        onContinue={handleContinue}
        onReturnToSelector={onExitToSelector}
      >
        {renderStepContent()}
      </OnboardingLayout>

      {leaseModalOpen && record && (
        <LeaseAgreementModal
          record={record}
          residentName={data.verification.fullName}
          residentEmail={data.verification.email}
          residentPhone={data.verification.mobilePhone}
          leaseDocument={data.leaseDocument}
          mode={
            record.leaseStatus === 'pending_signature' && !data.leaseDocument.signed
              ? 'sign'
              : 'view'
          }
          onUpdateResidentDetails={(patch) =>
            onUpdateData((prev) => ({
              ...prev,
              verification: {
                ...prev.verification,
                fullName: patch.fullName,
                email: patch.email,
                mobilePhone: patch.mobilePhone,
              },
              leaseDocument: {
                ...prev.leaseDocument,
                idNumber: patch.idNumber,
                emergencyContact: patch.emergencyContact,
              },
            }))
          }
          onCompleteSignature={(sig) =>
            onUpdateData((prev) => ({
              ...prev,
              leaseDocument: {
                ...prev.leaseDocument,
                idNumber: sig.idNumber,
                emergencyContact: sig.emergencyContact,
                signed: true,
                signedAt: sig.signedAt,
                signerName: sig.signerName,
                signatureDataUrl: sig.signatureDataUrl,
              },
            }))
          }
          onClose={() => setLeaseModalOpen(false)}
        />
      )}
    </>
  );
}
