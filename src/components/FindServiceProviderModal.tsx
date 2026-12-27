import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bug,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  FileUp,
  Hammer,
  KeyRound,
  LayoutGrid,
  Lock,
  PaintRoller,
  ShieldCheck,
  Star,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  Contractor,
  ContractorReview,
  MaintenanceRequest,
  Property,
  ServiceCategory,
  Tenant,
} from '../types/lantenn';
import {
  SERVICE_CATEGORIES,
  buildContractorJobBrief,
  computeContractorTrustProfile,
  getMatchingContractors,
  mapMaintenanceCategoryToServiceCategory,
} from '../utils/serviceProviderEngine';

export interface StandaloneProviderRequestInput {
  serviceCategory: ServiceCategory;
  propertyId: string;
  unitLabel: string;
  title: string;
  description: string;
  preferredDate?: string;
  additionalNotes?: string;
  photoUrl?: string;
  photoCaption?: string;
  contractorIds: string[];
  landlordMessage?: string;
  shareTenantContactAuthorized: boolean;
  shareAccessNotesAuthorized: boolean;
}

interface FindServiceProviderModalProps {
  request?: MaintenanceRequest | null;
  properties: Property[];
  tenants: Tenant[];
  contractors: Contractor[];
  requests: MaintenanceRequest[];
  reviews: ContractorReview[];
  onClose: () => void;
  onInspectContractor: (contractor: Contractor) => void;
  onSendExistingRequest: (input: {
    requestId: string;
    contractorIds: string[];
    serviceCategory: ServiceCategory;
    landlordMessage?: string;
    shareTenantContactAuthorized: boolean;
    shareAccessNotesAuthorized: boolean;
  }) => void;
  onCreateStandaloneAndSend: (input: StandaloneProviderRequestInput) => void;
}

const CATEGORY_META: Record<
  ServiceCategory,
  { shortLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Plumbing: { shortLabel: 'Plumbing', icon: Droplets },
  Electrical: { shortLabel: 'Electrical', icon: Zap },
  Painting: { shortLabel: 'Painting', icon: PaintRoller },
  'General maintenance and repairs': { shortLabel: 'General', icon: Hammer },
  Cleaning: { shortLabel: 'Cleaning', icon: Waves },
  'Pest control': { shortLabel: 'Pest control', icon: Bug },
  Locksmiths: { shortLabel: 'Locksmiths', icon: KeyRound },
  'Appliance repairs': { shortLabel: 'Appliances', icon: Wind },
  Other: { shortLabel: 'All pros', icon: LayoutGrid },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function ContractorPortrait({
  contractor,
  className,
}: {
  contractor: Contractor;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  if (contractor.photoUrl && !failed) {
    return (
      <img
        src={contractor.photoUrl}
        alt={contractor.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover object-top ${className}`}
      />
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-[#EEF0F8] via-[#E3ECE5] to-[#D6E4D9] flex flex-col items-center justify-center text-[#142B6F] select-none p-4">
      <span className="text-2xl font-bold tracking-tight">
        {getInitials(contractor.businessName || contractor.name)}
      </span>
      <span className="text-xs text-[#5A6072] mt-1 text-center line-clamp-1">
        {contractor.trade}
      </span>
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  icon,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#111827] flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
        </div>
        <p className="text-xs text-[#5A6072] mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 cursor-pointer ${
          checked ? 'bg-[#142B6F]' : 'bg-[#D5DDD7]'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  );
}

export function FindServiceProviderModal({
  request,
  properties,
  tenants,
  contractors,
  requests,
  reviews,
  onClose,
  onInspectContractor,
  onSendExistingRequest,
  onCreateStandaloneAndSend,
}: FindServiceProviderModalProps) {
  const isStandalone = !request;

  const initialCategory: ServiceCategory = request
    ? request.serviceCategory ??
      mapMaintenanceCategoryToServiceCategory(request.category, request.title)
    : 'Painting';

  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory>(initialCategory);

  // Standalone brief fields (Airbnb grouped form on Step 2)
  const [propertyId, setPropertyId] = useState(request?.propertyId ?? properties[0]?.id ?? '');
  const [unitLabel, setUnitLabel] = useState(request?.unitLabel ?? 'Whole property');
  const [workTitle, setWorkTitle] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [mediaPreview, setMediaPreview] = useState<{ url: string; name: string } | null>(null);

  // Selection & outreach controls
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [landlordMessage, setLandlordMessage] = useState(
    'Please share your quotation and earliest available attendance time.'
  );
  const [shareTenantContact, setShareTenantContact] = useState(false);
  const [shareAccessNotes, setShareAccessNotes] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeProperty = properties.find((p) => p.id === (request?.propertyId ?? propertyId));
  const activeTenant = request?.tenantId
    ? tenants.find((t) => t.id === request.tenantId)
    : undefined;

  const alreadyContactedIds = useMemo(() => {
    if (!request) return new Set<string>();
    return new Set(
      (request.dispatches ?? [])
        .filter((d) => d.status === 'Sent' || d.status === 'Responded' || d.status === 'Accepted')
        .map((d) => d.contractorId)
    );
  }, [request]);

  const matchingContractors = useMemo(
    () =>
      getMatchingContractors(
        contractors,
        serviceCategory,
        activeProperty ? `${activeProperty.suburb} ${activeProperty.city}` : undefined
      ),
    [contractors, serviceCategory, activeProperty]
  );

  const selectedContractors = useMemo(
    () => contractors.filter((c) => selectedIds.includes(c.id)),
    [contractors, selectedIds]
  );

  const brief = useMemo(() => {
    if (!request) return null;
    return buildContractorJobBrief(request, activeProperty, activeTenant, {
      shareTenantContactAuthorized: shareTenantContact,
      shareAccessNotesAuthorized: shareAccessNotes,
      landlordMessage,
    });
  }, [request, activeProperty, activeTenant, shareTenantContact, shareAccessNotes, landlordMessage]);

  const toggleContractor = (id: string) => {
    if (alreadyContactedIds.has(id)) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setError('');
  };

  const handleProceedToConfirm = () => {
    if (selectedIds.length === 0) {
      setError('Choose at least one service provider to continue.');
      return;
    }
    setError('');
    setStep('confirm');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedIds.length === 0) {
      setError('Choose at least one service provider.');
      setStep('select');
      return;
    }

    if (request) {
      onSendExistingRequest({
        requestId: request.id,
        contractorIds: selectedIds,
        serviceCategory,
        landlordMessage: landlordMessage.trim() || undefined,
        shareTenantContactAuthorized: shareTenantContact,
        shareAccessNotesAuthorized: shareAccessNotes,
      });
      onClose();
      return;
    }

    if (!workDescription.trim() && !workTitle.trim()) {
      setError('Add a brief summary or description of the work so pros can quote accurately.');
      return;
    }

    onCreateStandaloneAndSend({
      serviceCategory,
      propertyId: propertyId || properties[0]?.id || '',
      unitLabel: unitLabel || 'Whole property',
      title:
        workTitle.trim() ||
        `${serviceCategory} — ${unitLabel || activeProperty?.name || 'Property'}`,
      description: workDescription.trim() || workTitle.trim(),
      preferredDate: preferredDate.trim() || undefined,
      additionalNotes: additionalNotes.trim() || undefined,
      photoUrl: mediaPreview?.url,
      photoCaption: mediaPreview?.name,
      contractorIds: selectedIds,
      landlordMessage: landlordMessage.trim() || undefined,
      shareTenantContactAuthorized: shareTenantContact,
      shareAccessNotesAuthorized: shareAccessNotes,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Find a service provider"
      className="fixed inset-0 z-50 bg-[#111827]/55 backdrop-blur-[4px] flex items-end sm:items-center justify-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[840px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-[0_24px_80px_rgba(17,24,39,0.22)] max-h-[92dvh] flex flex-col border border-[#DCD9E4]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Clean Header */}
        <div className="px-6 sm:px-8 pt-5 pb-4 border-b border-[#EBEFEE] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'confirm' && (
              <button
                type="button"
                onClick={() => {
                  setStep('select');
                  setError('');
                }}
                aria-label="Back to service providers"
                className="w-9 h-9 rounded-md hover:bg-[#F3F6F4] flex items-center justify-center text-[#111827] shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-xl sm:text-[22px] font-semibold tracking-tight text-[#111827] truncate">
                {step === 'select' ? 'Choose a service provider' : 'Confirm your request'}
              </h2>
              <p className="text-sm text-[#5A6072] truncate mt-0.5">
                {request
                  ? `${activeProperty?.name ?? 'Property'} · ${request.unitLabel} · ${request.title}`
                  : step === 'select'
                    ? 'Compare verified local pros and request free quotes'
                    : `${serviceCategory} · ${selectedIds.length} ${selectedIds.length === 1 ? 'pro' : 'pros'} selected`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close service provider finder"
            className="w-9 h-9 rounded-md hover:bg-[#F3F6F4] flex items-center justify-center text-[#111827] shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* STEP 1: Airbnb Icon Category Strip + Editorial Portrait Grid */}
        {step === 'select' && (
          <>
            {/* Horizontal Icon Category Rail (Airbnb pattern) */}
            <div className="border-b border-[#EBEFEE] px-6 sm:px-8 shrink-0 bg-[#FFFFFF]">
              <div
                role="tablist"
                aria-label="Service categories"
                className="flex items-center gap-6 overflow-x-auto no-scrollbar pt-3"
              >
                {SERVICE_CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const Icon = meta.icon;
                  const active = serviceCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setServiceCategory(cat);
                        setSelectedIds([]);
                        setError('');
                      }}
                      className={`pb-3 flex flex-col items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#111827] text-[#111827]'
                          : 'border-transparent text-[#6A7B70] hover:text-[#111827] hover:border-[#D6D2DF]'
                      }`}
                    >
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                      <span className="text-xs font-medium">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spacious Portrait Provider Grid */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-5">
              {error && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-md bg-[#FEF2F2] text-sm font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              {matchingContractors.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-base font-semibold text-[#111827]">
                    No {serviceCategory.toLowerCase()} pros listed yet
                  </p>
                  <p className="text-sm text-[#5A6072]">
                    Try &ldquo;All pros&rdquo; to browse every verified tradesperson on Lantenn.
                  </p>
                </div>
              ) : (
                <div
                  className={`grid grid-cols-1 gap-6 ${
                    matchingContractors.length === 1
                      ? 'sm:grid-cols-2'
                      : matchingContractors.length === 2
                        ? 'sm:grid-cols-2'
                        : 'sm:grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {matchingContractors.map((contractor) => {
                    const trust = computeContractorTrustProfile(contractor, requests, reviews);
                    const isSent = alreadyContactedIds.has(contractor.id);
                    const isSelected = selectedIds.includes(contractor.id);

                    return (
                      <div
                        key={contractor.id}
                        onClick={() => toggleContractor(contractor.id)}
                        className={`group flex flex-col gap-3 transition-opacity ${
                          isSent ? 'opacity-60' : 'cursor-pointer'
                        }`}
                      >
                        {/* Clean Editorial Portrait Frame */}
                        <div
                          className={`relative aspect-[4/3] rounded-lg overflow-hidden bg-[#F3F6F4] transition-all duration-150 ${
                            isSelected
                              ? 'ring-2 ring-[#142B6F] ring-offset-2'
                              : 'group-hover:shadow-md'
                          }`}
                        >
                          <ContractorPortrait
                            contractor={contractor}
                            className="transition-transform duration-300 group-hover:scale-[1.03]"
                          />

                          {/* Verified credential marker (only when backed by real verification docs) */}
                          {trust.isVerifiedWithDocs && (
                            <span className="absolute top-3 left-3 px-2 py-0.5 rounded-[4px] bg-[#FFFFFF]/92 backdrop-blur-xs text-[#111827] text-xs font-semibold inline-flex items-center gap-1 shadow-xs">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#142B6F]" strokeWidth={1.75} />
                              <span>Verified</span>
                            </span>
                          )}

                          {/* Tactile Selection Check Button */}
                          <button
                            type="button"
                            disabled={isSent}
                            aria-label={`Select ${contractor.name}`}
                            aria-pressed={isSelected}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleContractor(contractor.id);
                            }}
                            className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs ${
                              isSent
                                ? 'bg-[#FFFFFF]/90 text-[#5A6072]'
                                : isSelected
                                  ? 'bg-[#142B6F] text-[#FFD601] scale-105'
                                  : 'bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] text-[#111827] border border-[#111827]/10'
                            }`}
                          >
                            {isSelected || isSent ? (
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#6B7280]" />
                            )}
                          </button>

                          {isSent && (
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#111827]/75 to-transparent px-3 py-2 text-xs font-medium text-[#FFFFFF]">
                              Request already sent
                            </div>
                          )}
                        </div>

                        {/* Unboxed Clean Airbnb Metadata Beneath Photo */}
                        <div className="space-y-1 px-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-[15px] font-semibold text-[#111827] truncate">
                              {contractor.name}
                            </h3>
                            <span className="inline-flex items-center gap-1 text-sm font-medium text-[#111827] shrink-0 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-[#111827] text-[#111827]" />
                              <span>
                                {trust.averageOverallRating !== null
                                  ? trust.averageOverallRating.toFixed(1)
                                  : 'New'}
                              </span>
                            </span>
                          </div>

                          <p className="text-sm text-[#5A6072] truncate">
                            {contractor.areasServiced?.slice(0, 2).join(', ') || contractor.area}
                          </p>

                          <p className="text-sm text-[#5A6072] truncate">
                            {contractor.availabilityStatus || contractor.trade}
                          </p>

                          <div className="flex items-center gap-1.5 pt-0.5 text-xs text-[#6A7B70]">
                            <span>
                              {trust.completedLantennJobs}{' '}
                              {trust.completedLantennJobs === 1 ? 'completed job' : 'completed jobs'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectContractor(contractor);
                              }}
                              className="font-semibold text-[#111827] underline underline-offset-2 hover:text-[#142B6F] cursor-pointer"
                            >
                              View profile
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Clean Sticky Step 1 Footer */}
            <div className="px-6 sm:px-8 py-4 border-t border-[#EBEFEE] bg-[#FFFFFF] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {selectedContractors.length > 0 ? (
                  <>
                    <div className="flex -space-x-2 shrink-0">
                      {selectedContractors.slice(0, 3).map((c) => (
                        <div
                          key={c.id}
                          className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#FFFFFF] bg-[#F0EEF5]"
                        >
                          <ContractorPortrait contractor={c} className="" />
                        </div>
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] truncate">
                        {selectedContractors.length}{' '}
                        {selectedContractors.length === 1 ? 'pro selected' : 'pros selected'}
                      </div>
                      <div className="text-xs text-[#5A6072] truncate">
                        Free to request & compare quotes
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#5A6072]">
                    Select one or more pros to compare quotes
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleProceedToConfirm}
                className={`min-h-[42px] px-6 rounded-md text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedIds.length > 0
                    ? 'bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF]'
                    : 'bg-[#E6EBE7] text-[#6A7B70] hover:bg-[#DCE4DE]'
                }`}
              >
                Continue
              </button>
            </div>
          </>
        )}

        {/* STEP 2: Confirm your request Two-Column Layout */}
        {step === 'confirm' && (
          <form
            id="find-provider-form"
            onSubmit={handleSubmit}
            className="p-6 sm:p-8 overflow-y-auto"
          >
            {error && (
              <div
                role="alert"
                className="mb-5 px-4 py-3 rounded-md bg-[#FEF2F2] text-sm font-medium text-[#991B1B]"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Brief / Stacked Airbnb Form + Privacy Toggles */}
              <div className="lg:col-span-7 space-y-6">
                {brief ? (
                  <section className="pb-6 border-b border-[#EBEFEE] space-y-3">
                    <h3 className="text-base font-semibold text-[#111827]">Your job brief</h3>
                    <div className="flex items-start gap-4">
                      {brief.photos[0] && (
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F3F6F4] shrink-0">
                          <img
                            src={brief.photos[0].url}
                            alt={brief.issueTitle}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="text-[15px] font-semibold text-[#111827]">
                          {brief.issueTitle}
                        </div>
                        <div className="text-xs text-[#5A6072]">
                          {brief.propertyName} · {brief.unitLabel} · {brief.priority} priority
                        </div>
                        <p className="text-sm text-[#5A6072] leading-relaxed">
                          {brief.description}
                        </p>
                      </div>
                    </div>
                  </section>
                ) : (
                  /* Standalone Job: Iconic Airbnb Stacked Bordered Group */
                  <section className="space-y-3">
                    <h3 className="text-base font-semibold text-[#111827]">Job details</h3>
                    <div className="rounded-lg border border-[#D4D0DE] divide-y divide-[#E1DEE6] overflow-hidden bg-[#FFFFFF]">
                      <div className="grid grid-cols-2 divide-x divide-[#E1DEE6]">
                        <div className="px-3.5 py-2.5">
                          <label
                            htmlFor="sp-prop"
                            className="block text-xs font-medium text-[#5A6072]"
                          >
                            Property
                          </label>
                          <select
                            id="sp-prop"
                            value={propertyId}
                            onChange={(e) => {
                              setPropertyId(e.target.value);
                              setUnitLabel('Whole property');
                            }}
                            className="w-full mt-0.5 text-sm font-medium text-[#111827] bg-transparent outline-none cursor-pointer"
                          >
                            {properties.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="px-3.5 py-2.5">
                          <label
                            htmlFor="sp-unit"
                            className="block text-xs font-medium text-[#5A6072]"
                          >
                            Unit
                          </label>
                          <select
                            id="sp-unit"
                            value={unitLabel}
                            onChange={(e) => setUnitLabel(e.target.value)}
                            className="w-full mt-0.5 text-sm font-medium text-[#111827] bg-transparent outline-none cursor-pointer"
                          >
                            <option value="Whole property">Whole property</option>
                            {(activeProperty?.units ?? []).map((u) => (
                              <option key={u.id} value={u.label}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="px-3.5 py-2.5">
                        <label
                          htmlFor="sp-title"
                          className="block text-xs font-medium text-[#5A6072]"
                        >
                          Job summary
                        </label>
                        <input
                          id="sp-title"
                          type="text"
                          value={workTitle}
                          onChange={(e) => setWorkTitle(e.target.value)}
                          placeholder={`e.g. Repaint ${unitLabel === 'Whole property' ? 'unit' : unitLabel} before move-in`}
                          className="w-full mt-0.5 text-sm text-[#111827] placeholder:text-[#8E94A8] bg-transparent outline-none"
                        />
                      </div>

                      <div className="px-3.5 py-2.5">
                        <label
                          htmlFor="sp-desc"
                          className="block text-xs font-medium text-[#5A6072]"
                        >
                          Description of work
                        </label>
                        <textarea
                          id="sp-desc"
                          rows={2}
                          value={workDescription}
                          onChange={(e) => setWorkDescription(e.target.value)}
                          placeholder="Rooms, scope, materials, or areas needing attention..."
                          className="w-full mt-0.5 text-sm text-[#111827] placeholder:text-[#8E94A8] bg-transparent outline-none resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 divide-x divide-[#E1DEE6]">
                        <div className="px-3.5 py-2.5">
                          <label
                            htmlFor="sp-date"
                            className="block text-xs font-medium text-[#5A6072]"
                          >
                            Preferred date
                          </label>
                          <input
                            id="sp-date"
                            type="text"
                            value={preferredDate}
                            onChange={(e) => setPreferredDate(e.target.value)}
                            placeholder="Flexible"
                            className="w-full mt-0.5 text-sm text-[#111827] placeholder:text-[#8E94A8] bg-transparent outline-none"
                          />
                        </div>

                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block text-xs font-medium text-[#5A6072]">
                              Photo (optional)
                            </span>
                            <label
                              htmlFor="sp-photo"
                              className="mt-0.5 text-sm font-medium text-[#142B6F] hover:underline cursor-pointer inline-flex items-center gap-1.5 truncate max-w-full"
                            >
                              {mediaPreview ? (
                                <>
                                  <Camera className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{mediaPreview.name}</span>
                                </>
                              ) : (
                                <>
                                  <FileUp className="w-3.5 h-3.5 shrink-0" />
                                  <span>Add photo</span>
                                </>
                              )}
                              <input
                                id="sp-photo"
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                      setMediaPreview({ url: reader.result, name: f.name });
                                    }
                                  };
                                  reader.readAsDataURL(f);
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="sp-notes"
                        className="block text-xs font-medium text-[#5A6072] mb-1.5"
                      >
                        Access instructions (optional)
                      </label>
                      <input
                        id="sp-notes"
                        type="text"
                        value={additionalNotes}
                        onChange={(e) => setAdditionalNotes(e.target.value)}
                        placeholder="e.g. Keys are with the building caretaker"
                        className="w-full h-10 px-3.5 rounded-md border border-[#D4D0DE] focus:border-[#142B6F] text-sm text-[#111827] outline-none transition-colors"
                      />
                    </div>
                  </section>
                )}

                {/* Message to Pros */}
                <section className="space-y-2">
                  <label htmlFor="sp-msg" className="block text-base font-semibold text-[#111827]">
                    Message to pros
                  </label>
                  <textarea
                    id="sp-msg"
                    rows={2}
                    value={landlordMessage}
                    onChange={(e) => setLandlordMessage(e.target.value)}
                    placeholder="Share timing preferences or anything helpful for quoting..."
                    className="w-full p-3.5 rounded-md border border-[#D4D0DE] focus:border-[#142B6F] text-sm text-[#111827] outline-none transition-colors resize-none"
                  />
                </section>

                {/* Privacy Controls */}
                <section className="divide-y divide-[#EBEFEE] border-t border-[#EBEFEE]">
                  <ToggleSwitch
                    checked={shareAccessNotes}
                    onChange={setShareAccessNotes}
                    label="Share unit & access notes"
                    description="Helps contractors estimate time and materials accurately."
                  />
                  <ToggleSwitch
                    checked={shareTenantContact}
                    onChange={setShareTenantContact}
                    label="Share tenant contact before award"
                    description="Protected by default — tenant phone stays hidden until you choose a quote."
                    icon={<Lock className="w-3.5 h-3.5 text-[#5A6072]" strokeWidth={1.75} />}
                  />
                </section>
              </div>

              {/* Right Column: Reassuring Summary Card */}
              <aside className="lg:col-span-5 rounded-lg border border-[#DCD9E4] bg-[#FFFFFF] p-6 shadow-[0_1px_2px_rgba(17,24,39,0.03)] space-y-5">
                <div className="space-y-3">
                  <div className="text-sm font-semibold text-[#111827]">
                    Requesting quotes from
                  </div>
                  <div className="space-y-3">
                    {selectedContractors.map((c) => {
                      const trust = computeContractorTrustProfile(c, requests, reviews);
                      return (
                        <div key={c.id} className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full overflow-hidden bg-[#F0EEF5] shrink-0">
                            <ContractorPortrait contractor={c} className="" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#111827] truncate flex items-center gap-1">
                              <span className="truncate">{c.name}</span>
                              {trust.isVerifiedWithDocs && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#142B6F] shrink-0" />
                              )}
                            </div>
                            <div className="text-xs text-[#5A6072] truncate">
                              {trust.averageOverallRating !== null
                                ? `★ ${trust.averageOverallRating.toFixed(1)}`
                                : 'New'}{' '}
                              · {c.trade}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[#EBEFEE] pt-4 space-y-3 text-xs text-[#5A6072]">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#142B6F] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#111827]">Compare before you commit.</strong> Review
                      quotations and arrival times side-by-side inside this ticket.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#142B6F] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#111827]">You decide who gets the job.</strong> No
                      contractor is assigned until you explicitly accept.
                    </span>
                  </div>
                </div>

                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    className="w-full min-h-[44px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[15px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {selectedIds.length === 1
                      ? 'Request quote'
                      : `Request ${selectedIds.length} quotes`}
                  </button>
                  <p className="text-xs text-center text-[#6A7B70]">
                    No payment is charged now · Free to request quotes
                  </p>
                </div>
              </aside>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
