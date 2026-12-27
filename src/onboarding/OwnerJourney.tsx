import React, { useState } from 'react';
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react';
import {
  ManagementStructure,
  PortfolioScaleTier,
  SA_PROVINCES,
} from '../foundation/orgSetup';
import {
  OWNER_STEPS,
  applyPortfolioScaleRecommendation,
  formatManagementStructureLabel,
  recommendConfigurationForPortfolio,
  validateOwnerStep,
} from './engine';
import { OnboardingLayout } from './OnboardingLayout';
import {
  JourneyProgressState,
  OwnerJourneyData,
  OwnerPortfolioPropertyDraft,
} from './types';

interface OwnerJourneyProps {
  progress: JourneyProgressState<OwnerJourneyData>;
  onUpdateData: (updater: (prev: OwnerJourneyData) => OwnerJourneyData) => void;
  onAdvance: (options?: { skipped?: boolean }) => void;
  onStepBack: () => void;
  onJumpToStep: (index: number) => void;
  onExitToSelector: () => void;
  onLaunchOwnerWorkspace: () => void;
}

const PROPERTY_TYPE_OPTIONS = [
  'Residential',
  'Student accommodation',
  'Commercial',
  'Mixed use',
  'Other',
] as const;

export function OwnerJourney({
  progress,
  onUpdateData,
  onAdvance,
  onStepBack,
  onJumpToStep,
  onExitToSelector,
  onLaunchOwnerWorkspace,
}: OwnerJourneyProps) {
  const { data, currentStepIndex } = progress;
  const [error, setError] = useState<string | null>(null);
  const [passwordValue, setPasswordValue] = useState(
    data.account.passwordConfigured ? '••••••••••••' : ''
  );

  // Step 4 property details draft
  const [propName, setPropName] = useState('');
  const [propType, setPropType] = useState<string>('Residential');
  const [propTypeMenuOpen, setPropTypeMenuOpen] = useState(false);
  const [customPropType, setCustomPropType] = useState('');
  const [propSuburb, setPropSuburb] = useState('');
  const [propCity, setPropCity] = useState('');
  const [propProvince, setPropProvince] = useState(data.organisation.province || 'Gauteng');
  const [propUnits, setPropUnits] = useState('');

  const effectiveTier: PortfolioScaleTier =
    data.businessProfile.scaleTier === 'solo' ? 'solo' : 'enterprise';
  const recommendation = recommendConfigurationForPortfolio(effectiveTier);

  const handleContinue = () => {
    const validationError = validateOwnerStep(currentStepIndex, data);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    if (currentStepIndex === 3) {
      onUpdateData((prev) => ({
        ...prev,
        portfolioSetup: { ...prev.portfolioSetup, deferredToLater: false },
        managementConfig: { ...prev.managementConfig, deferredToLater: false },
      }));
    }

    if (currentStepIndex === OWNER_STEPS.length - 1) {
      onLaunchOwnerWorkspace();
      return;
    }
    onAdvance();
  };

  const handleSkip = () => {
    setError(null);
    onUpdateData((prev) => ({
      ...prev,
      portfolioSetup: { ...prev.portfolioSetup, deferredToLater: true },
      managementConfig: { ...prev.managementConfig, deferredToLater: true },
    }));
    onAdvance({ skipped: true });
  };

  const handleBack = () => {
    setError(null);
    if (currentStepIndex === 0) {
      onExitToSelector();
      return;
    }
    onStepBack();
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedType = propType === 'Other' ? customPropType.trim() : propType;
    const parsedUnits = Number(propUnits);

    if (!propName.trim()) {
      setError('Enter a property name.');
      return;
    }
    if (!resolvedType) {
      setError('Specify the property type.');
      return;
    }
    if (!propSuburb.trim() || !propCity.trim()) {
      setError('Enter the suburb and city for this property.');
      return;
    }
    if (!Number.isFinite(parsedUnits) || parsedUnits < 1) {
      setError('Enter the number of units (at least 1).');
      return;
    }

    setError(null);
    const nextProp: OwnerPortfolioPropertyDraft = {
      id: `draft-prop-${Date.now()}`,
      name: propName.trim(),
      propertyType: resolvedType,
      suburb: propSuburb.trim(),
      city: propCity.trim(),
      province: propProvince || data.organisation.province || 'Gauteng',
      buildingCount: 1,
      unitCount: Math.floor(parsedUnits),
    };
    onUpdateData((prev) => ({
      ...prev,
      portfolioSetup: {
        ...prev.portfolioSetup,
        deferredToLater: false,
        properties: [...prev.portfolioSetup.properties, nextProp],
      },
    }));
    setPropName('');
    setPropSuburb('');
    setPropCity('');
    setPropUnits('');
    if (propType === 'Other') {
      setCustomPropType('');
    }
  };

  const renderStepContent = () => {
    // STEP 1: Essential account details
    if (currentStepIndex === 0) {
      return (
        <div className="space-y-4">
          <div>
            <label htmlFor="owner-full-name" className="block text-[13px] font-semibold text-black">
              Full name
            </label>
            <input
              id="owner-full-name"
              data-testid="owner-full-name"
              type="text"
              placeholder="e.g. Thabo Mokoena"
              value={data.account.fullName}
              onChange={(e) =>
                onUpdateData((prev) => ({
                  ...prev,
                  account: { ...prev.account, fullName: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[14px] text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="owner-email" className="block text-[13px] font-semibold text-black">
              Work email
            </label>
            <input
              id="owner-email"
              data-testid="owner-email"
              type="email"
              placeholder="name@company.co.za"
              value={data.account.email}
              onChange={(e) => {
                const val = e.target.value;
                onUpdateData((prev) => ({
                  ...prev,
                  account: { ...prev.account, email: val },
                  organisation: {
                    ...prev.organisation,
                    contactEmail: prev.organisation.contactEmail || val,
                  },
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[14px] text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="owner-password" className="block text-[13px] font-semibold text-black">
              Password
            </label>
            <input
              id="owner-password"
              data-testid="owner-password"
              type="password"
              placeholder="Minimum 8 characters"
              value={passwordValue}
              onChange={(e) => {
                const next = e.target.value;
                setPasswordValue(next);
                onUpdateData((prev) => ({
                  ...prev,
                  account: {
                    ...prev.account,
                    passwordConfigured: next.trim().length >= 8,
                  },
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[14px] text-black focus:border-black focus:outline-none"
            />
          </div>
        </div>
      );
    }

    // STEP 2: Essential organisation details
    if (currentStepIndex === 1) {
      return (
        <div className="space-y-4">
          <div>
            <label htmlFor="org-trading-name" className="block text-[13px] font-semibold text-black">
              Organisation name
            </label>
            <input
              id="org-trading-name"
              data-testid="owner-org-name"
              type="text"
              placeholder="e.g. Highveld Residential Group"
              value={data.organisation.tradingName}
              onChange={(e) => {
                const val = e.target.value;
                onUpdateData((prev) => ({
                  ...prev,
                  organisation: {
                    ...prev.organisation,
                    tradingName: val,
                    legalName: val,
                  },
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[14px] text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="org-province" className="block text-[13px] font-semibold text-black">
              Province
            </label>
            <select
              id="org-province"
              value={data.organisation.province}
              onChange={(e) => {
                const prov = e.target.value;
                setPropProvince(prov);
                onUpdateData((prev) => ({
                  ...prev,
                  organisation: { ...prev.organisation, province: prov },
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2 text-[14px] text-black focus:border-black focus:outline-none"
            >
              {SA_PROVINCES.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>
        </div>
      );
    }

    // STEP 3: Portfolio size (2 tiers) + light-yellow recommendation bar
    if (currentStepIndex === 2) {
      const tiers: Array<{ id: PortfolioScaleTier; title: string; subtitle: string }> = [
        { id: 'solo', title: '1 – 50 units', subtitle: 'Independent landlord' },
        {
          id: 'enterprise',
          title: '50 – 500+ units',
          subtitle: 'Multi-property owner or property group',
        },
      ];

      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tiers.map((tier) => {
              const selected = effectiveTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  data-testid={`scale-tier-${tier.id}`}
                  onClick={() =>
                    onUpdateData((prev) => applyPortfolioScaleRecommendation(prev, tier.id))
                  }
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    selected
                      ? 'border-black bg-[#F7F7F7] ring-1 ring-black'
                      : 'border-[#D4D8DF] bg-white hover:border-black'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-[15px] font-bold text-black tabular-nums">
                      {tier.title}
                    </div>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-black bg-black text-white'
                          : 'border-[#C4C9D2] bg-white'
                      }`}
                    >
                      {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[12.5px] leading-snug text-black">
                    {tier.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            data-testid="portfolio-recommendation-box"
            className="rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-4 py-3.5 text-[13px] text-black"
          >
            <div className="font-semibold text-black">
              Recommended: {recommendation.structureLabel}
            </div>
            <div className="mt-1 text-black">
              {recommendation.recommendedDepartments.join(' · ')}
            </div>
          </div>
        </div>
      );
    }

    // STEP 4: Optional property details & management structure
    if (currentStepIndex === 3) {
      const structures: Array<{ id: ManagementStructure; label: string }> = [
        { id: 'self_managed', label: 'Self-managed' },
        { id: 'small_team', label: 'Property team' },
        { id: 'enterprise', label: 'Enterprise' },
      ];

      return (
        <div className="space-y-5">
          <div>
            <div className="text-[13px] font-semibold text-black">Management structure</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {structures.map((item) => {
                const selected = data.managementConfig.managementStructure === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`owner-structure-${item.id}`}
                    onClick={() =>
                      onUpdateData((prev) => ({
                        ...prev,
                        managementConfig: {
                          ...prev.managementConfig,
                          managementStructure: item.id,
                          deferredToLater: false,
                        },
                      }))
                    }
                    className={`rounded-lg border px-3 py-2 text-center text-[13px] font-semibold text-black transition-colors ${
                      selected
                        ? 'border-black bg-[#F7F7F7] ring-1 ring-black'
                        : 'border-[#D4D8DF] bg-white hover:border-black'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#ECEEF2] pt-4">
            <div className="text-[13.5px] font-bold text-black">Property details</div>
            <form onSubmit={handleAddProperty} className="mt-3 space-y-3.5">
              {/* Name + Property type button */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="owner-prop-name" className="block text-[12.5px] font-semibold text-black">
                    Property name
                  </label>
                  <input
                    id="owner-prop-name"
                    type="text"
                    data-testid="owner-prop-name"
                    placeholder="e.g. The Houghton Residences"
                    value={propName}
                    onChange={(e) => setPropName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <span className="block text-[12.5px] font-semibold text-black">
                    Property type
                  </span>
                  <button
                    type="button"
                    data-testid="owner-prop-type-btn"
                    aria-expanded={propTypeMenuOpen}
                    onClick={() => setPropTypeMenuOpen((open) => !open)}
                    className="mt-1 flex w-full items-center justify-between rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-left text-[13.5px] text-black hover:border-black focus:border-black focus:outline-none"
                  >
                    <span className="truncate">{propType}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-black transition-transform ${
                        propTypeMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {propTypeMenuOpen && (
                    <div
                      data-testid="owner-prop-type-menu"
                      className="absolute left-0 right-0 z-20 mt-1 overflow-hidden rounded-lg border border-[#D4D8DF] bg-white shadow-lg"
                    >
                      {PROPERTY_TYPE_OPTIONS.map((option) => {
                        const isSelected = propType === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            data-testid={`prop-type-option-${option.toLowerCase().replace(/\s+/g, '-')}`}
                            onClick={() => {
                              setPropType(option);
                              setPropTypeMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-black hover:bg-[#FFF9DB] ${
                              isSelected ? 'bg-[#FFF9DB] font-semibold' : ''
                            }`}
                          >
                            <span>{option}</span>
                            {isSelected && <Check className="h-3.5 w-3.5 text-black" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {propType === 'Other' && (
                <div>
                  <label htmlFor="owner-prop-type-other" className="block text-[12.5px] font-semibold text-black">
                    Specify property type
                  </label>
                  <input
                    id="owner-prop-type-other"
                    data-testid="owner-prop-type-other"
                    type="text"
                    placeholder="Type property category"
                    value={customPropType}
                    onChange={(e) => setCustomPropType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {/* Location: Suburb, City, Province */}
              <div>
                <div className="text-[12.5px] font-semibold text-black">Location</div>
                <div className="mt-1 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    data-testid="owner-prop-suburb"
                    aria-label="Suburb"
                    placeholder="Suburb"
                    value={propSuburb}
                    onChange={(e) => setPropSuburb(e.target.value)}
                    className="rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                  />
                  <input
                    type="text"
                    data-testid="owner-prop-city"
                    aria-label="City"
                    placeholder="City"
                    value={propCity}
                    onChange={(e) => setPropCity(e.target.value)}
                    className="rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                  />
                  <select
                    aria-label="Province"
                    data-testid="owner-prop-province"
                    value={propProvince}
                    onChange={(e) => setPropProvince(e.target.value)}
                    className="rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                  >
                    {SA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Clearly labeled Number of units + Add button */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
                <div className="sm:w-44">
                  <label htmlFor="owner-prop-units" className="block text-[12.5px] font-semibold text-black">
                    Number of units
                  </label>
                  <input
                    id="owner-prop-units"
                    data-testid="owner-prop-units"
                    type="number"
                    min={1}
                    placeholder="e.g. 24"
                    value={propUnits}
                    onChange={(e) => setPropUnits(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black tabular-nums focus:border-black focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="owner-add-property-btn"
                  className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black bg-white px-4 py-2 text-[13px] font-semibold text-black hover:bg-[#F7F7F7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add property</span>
                </button>
              </div>
            </form>

            {data.portfolioSetup.properties.length > 0 && (
              <div className="mt-3 divide-y divide-[#ECEEF2] rounded-lg border border-[#E2E5EA]">
                {data.portfolioSetup.properties.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] text-black"
                  >
                    <span>
                      <strong className="font-semibold">{p.name}</strong>
                      {p.propertyType ? ` (${p.propertyType})` : ''} · {p.suburb}, {p.city},{' '}
                      {p.province} · {p.unitCount} units
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() =>
                        onUpdateData((prev) => ({
                          ...prev,
                          portfolioSetup: {
                            ...prev.portfolioSetup,
                            properties: prev.portfolioSetup.properties.filter((x) => x.id !== p.id),
                          },
                        }))
                      }
                      className="p-1 text-black hover:opacity-70"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // STEP 5: Review and launch
    const deferred =
      progress.skippedStepIds.includes('portfolio-team') || data.portfolioSetup.deferredToLater;

    return (
      <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#E2E5EA] text-[13.5px] text-black">
        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[12px] font-semibold text-black">Account</div>
            <div className="mt-0.5 text-black">
              {data.account.fullName} · {data.account.email}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToStep(0)}
            className="text-[12.5px] font-semibold text-black underline"
          >
            Edit
          </button>
        </div>

        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[12px] font-semibold text-black">Organisation</div>
            <div className="mt-0.5 text-black">
              {data.organisation.tradingName} · {data.organisation.province}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToStep(1)}
            className="text-[12.5px] font-semibold text-black underline"
          >
            Edit
          </button>
        </div>

        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[12px] font-semibold text-black">Setup</div>
            <div data-testid="review-portfolio-status" className="mt-0.5 text-black">
              {deferred
                ? 'Property details deferred — complete later'
                : `${formatManagementStructureLabel(data.managementConfig.managementStructure)} · ${
                    data.portfolioSetup.properties.length
                  } property(s) added`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToStep(3)}
            className="text-[12.5px] font-semibold text-black underline"
          >
            Edit
          </button>
        </div>
      </div>
    );
  };

  const isFinalStep = currentStepIndex === OWNER_STEPS.length - 1;

  return (
    <OnboardingLayout
      journeyId="owner"
      journeyLabel="Property business"
      steps={OWNER_STEPS}
      currentStepIndex={currentStepIndex}
      errorMessage={error}
      primaryLabel={isFinalStep ? 'Launch workspace' : 'Continue'}
      primaryVariant={isFinalStep ? 'yellow' : 'black'}
      onBack={handleBack}
      onContinue={handleContinue}
      onSkip={OWNER_STEPS[currentStepIndex]?.optional ? handleSkip : undefined}
      onReturnToSelector={onExitToSelector}
    >
      {renderStepContent()}
    </OnboardingLayout>
  );
}
