import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import {
  Contractor,
  ContractorReview,
  MaintenanceRequest,
  Property,
  ServiceCategory,
} from '../types/lantenn';
import {
  computeContractorPerformance,
  formatShortTimestamp,
  isMaintenanceOpen,
} from '../utils/maintenanceEngine';
import {
  SERVICE_CATEGORIES,
  computeContractorTrustProfile,
  inferContractorServiceCategories,
} from '../utils/serviceProviderEngine';
import { formatZAR } from '../utils/portfolioMath';

export interface ContractorFormData {
  id?: string;
  name: string;
  businessName: string;
  trade: string;
  serviceCategories: ServiceCategory[];
  bio?: string;
  availabilityStatus?: string;
  phone: string;
  email: string;
  area: string;
  areasServiced: string[];
  verified: boolean;
}

interface ContractorModalProps {
  mode: 'form' | 'history';
  contractor?: Contractor | null;
  requests: MaintenanceRequest[];
  reviews: ContractorReview[];
  properties: Property[];
  onClose: () => void;
  onSave: (data: ContractorFormData) => void;
  onEdit?: (contractor: Contractor) => void;
  onAssignToRequest?: (requestId: string, contractorId: string) => void;
  onOpenRequest?: (requestId: string) => void;
}

const INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[#111827] text-sm outline-none transition-colors';

export function ContractorModal({
  mode,
  contractor,
  requests,
  reviews,
  properties,
  onClose,
  onSave,
  onEdit,
  onAssignToRequest,
  onOpenRequest,
}: ContractorModalProps) {
  const [name, setName] = useState(contractor?.name ?? '');
  const [businessName, setBusinessName] = useState(contractor?.businessName ?? contractor?.name ?? '');
  const [trade, setTrade] = useState(contractor?.trade ?? '');
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>(
    contractor ? inferContractorServiceCategories(contractor) : ['General maintenance and repairs']
  );
  const [bio, setBio] = useState(contractor?.bio ?? '');
  const [availabilityStatus, setAvailabilityStatus] = useState(
    contractor?.availabilityStatus ?? ''
  );
  const [phone, setPhone] = useState(contractor?.phone ?? '');
  const [email, setEmail] = useState(contractor?.email ?? '');
  const [areasText, setAreasText] = useState(
    contractor?.areasServiced?.join(', ') ?? contractor?.area ?? ''
  );
  const [verified, setVerified] = useState(contractor?.verified ?? false);
  const [error, setError] = useState('');
  const [assignReqId, setAssignReqId] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const propertyMap = new Map(properties.map((p) => [p.id, p]));
  const openRequests = requests.filter((r) => isMaintenanceOpen(r.stage));

  const toggleCategory = (cat: ServiceCategory) => {
    setServiceCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !trade.trim() || !phone.trim()) {
      setError('Enter contractor name, trade, and phone number.');
      return;
    }
    const parsedAreas = areasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSave({
      id: contractor?.id,
      name: name.trim(),
      businessName: businessName.trim() || name.trim(),
      trade: trade.trim(),
      serviceCategories,
      bio: bio.trim() || undefined,
      availabilityStatus: availabilityStatus.trim() || undefined,
      phone: phone.trim(),
      email: email.trim() || 'bookings@contractor.co.za',
      area: parsedAreas.join(', ') || 'Greater Johannesburg & Durban',
      areasServiced: parsedAreas.length > 0 ? parsedAreas : ['Greater Johannesburg & Durban'],
      verified,
    });
    onClose();
  };

  if (mode === 'history' && contractor) {
    const perf = computeContractorPerformance(contractor, requests);
    const trust = computeContractorTrustProfile(contractor, requests, reviews);
    const categories = inferContractorServiceCategories(contractor);
    const assignable = openRequests.filter((r) => r.contractorId !== contractor.id);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Contractor profile: ${contractor.name}`}
        className="fixed inset-0 z-[60] bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full sm:max-w-[620px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col border border-[#DCD9E4]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5 shrink-0" />

          <div className="px-5 sm:px-6 py-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {contractor.photoUrl ? (
                <img
                  src={contractor.photoUrl}
                  alt={contractor.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover object-top shrink-0 border border-[#E1DEE6]"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#F0EEF5] text-[#142B6F] font-bold text-sm flex items-center justify-center shrink-0">
                  {contractor.name
                    .split(' ')
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-bold text-[#111827] truncate">
                    {contractor.name}
                  </h2>
                  {trust.isVerifiedWithDocs && (
                    <span className="inline-flex items-center gap-1 text-[#142B6F] text-xs font-bold shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                      Verified
                    </span>
                  )}
                </div>
                <div className="text-sm text-[#5A6072] mt-0.5 truncate">
                  {contractor.businessName && contractor.businessName !== contractor.name
                    ? `${contractor.businessName} · `
                    : ''}
                  {contractor.trade}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(contractor)}
                  className="min-h-[34px] px-3.5 rounded-md border border-[#D4D0DE] hover:border-[#142B6F] text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close contractor history"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E8E6EE] flex items-center justify-center text-[#142B6F] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
            {contractor.bio && (
              <p className="text-sm text-[#111827] leading-relaxed">{contractor.bio}</p>
            )}

            {/* Contact, Categories & Availability */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-2 py-0.5 rounded-[4px] bg-[#F3F5F4] text-xs font-semibold text-[#111827]"
                  >
                    {cat}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-[#5A6072] pt-1">
                <a
                  href={`tel:${contractor.phone}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#142B6F] hover:underline"
                >
                  <Phone className="w-4 h-4" />
                  {contractor.phone}
                </a>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-[#8E94A8]" />
                  {contractor.email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#8E94A8]" />
                  {contractor.areasServiced?.join(', ') || contractor.area}
                </span>
                {contractor.availabilityStatus && (
                  <span className="inline-flex items-center gap-1.5 text-[#142B6F] font-medium">
                    <Clock className="w-4 h-4" />
                    {contractor.availabilityStatus}
                  </span>
                )}
              </div>
            </div>

            {/* Real Trust & Performance Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-md bg-[#F6F6F6] border border-[#E6E4EC] p-3.5">
                <div className="text-xs text-[#5A6072]">Rating</div>
                <div className="text-sm font-bold text-[#111827] mt-1 inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-[#C29500]" />
                  <span>{trust.ratingDisplay}</span>
                </div>
              </div>
              <div className="rounded-md bg-[#F6F6F6] border border-[#E6E4EC] p-3.5">
                <div className="text-xs text-[#5A6072]">Completed</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#142B6F] mt-0.5">
                  {trust.completedLantennJobs}
                </div>
              </div>
              <div className="rounded-md bg-[#F6F6F6] border border-[#E6E4EC] p-3.5">
                <div className="text-xs text-[#5A6072]">Open jobs</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                  {perf.outstandingJobs}
                </div>
              </div>
              <div className="rounded-md bg-[#F6F6F6] border border-[#E6E4EC] p-3.5">
                <div className="text-xs text-[#5A6072]">Total billed</div>
                <div className="text-base font-bold font-mono tabular-nums text-[#111827] mt-1">
                  {formatZAR(perf.totalBilled)}
                </div>
              </div>
            </div>

            {/* Supporting Verification Documents (only where present) */}
            {contractor.verificationDocs && contractor.verificationDocs.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#111827] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
                  <span>Verification records</span>
                </h3>
                <div className="rounded-md border border-[#DCD9E4] divide-y divide-[#EFEDF4]">
                  {contractor.verificationDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#111827]">{doc.title}</span>
                      <span className="text-[#5A6072] shrink-0">Verified {doc.verifiedAt}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Landlord Reviews */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#111827] flex items-center gap-1.5">
                <Star className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
                <span>Verified Lantenn reviews ({trust.reviewCount})</span>
              </h3>

              {trust.reviews.length === 0 ? (
                <div className="rounded-md bg-[#F6F6F6] p-4 text-xs text-[#5A6072]">
                  No verified reviews recorded yet. Reviews are collected only after completed Lantenn jobs.
                </div>
              ) : (
                <div className="space-y-2">
                  {trust.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-md border border-[#DCD9E4] bg-[#F9F8FB] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#111827]">
                          {rev.overallRating}/5 · {rev.jobTitle}
                        </span>
                        <span className="text-[#5A6072]">{rev.propertyName}</span>
                      </div>
                      <div className="text-[11px] text-[#5A6072]">
                        Quality {rev.qualityRating}/5 · Communication {rev.communicationRating}/5 ·
                        Reliability {rev.reliabilityRating}/5
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-[#111827] leading-relaxed">{rev.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Assign to Open Request */}
            {onAssignToRequest && assignable.length > 0 && (
              <div className="rounded-md border border-[#DCD9E4] bg-[#F9F8FB] p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#111827]">Assign to an open request</div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    aria-label="Choose open maintenance request"
                    value={assignReqId || assignable[0].id}
                    onChange={(e) => setAssignReqId(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm text-[#111827]"
                  >
                    {assignable.map((r) => (
                      <option key={r.id} value={r.id}>
                        {propertyMap.get(r.propertyId)?.name ?? 'Property'} · {r.unitLabel} — {r.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = assignReqId || assignable[0].id;
                      onAssignToRequest(targetId, contractor.id);
                      setAssignReqId('');
                    }}
                    className="h-9 px-4 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-xs font-bold cursor-pointer shrink-0"
                  >
                    Assign
                  </button>
                </div>
              </div>
            )}

            {/* Job History List */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#111827] flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
                <span>Job history ({perf.jobs.length})</span>
              </h3>

              {perf.jobs.length === 0 ? (
                <div className="rounded-md bg-[#F6F6F6] p-4 text-sm text-[#5A6072] text-center">
                  No jobs assigned yet.
                </div>
              ) : (
                <div className="divide-y divide-[#EFEDF4] border border-[#DCD9E4] rounded-md overflow-hidden">
                  {perf.jobs.map((job) => {
                    const prop = propertyMap.get(job.propertyId);
                    const cost = job.actualCost ?? job.approvedAmount ?? job.quotedAmount;
                    return (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => {
                          if (onOpenRequest) {
                            onClose();
                            onOpenRequest(job.id);
                          }
                        }}
                        className="w-full px-4 py-3 bg-[#FFFFFF] hover:bg-[#F7F6FA] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#111827] truncate">
                            {job.title}
                          </div>
                          <div className="text-xs text-[#5A6072] mt-0.5 truncate">
                            {prop?.name ?? 'Property'} · {job.unitLabel} ·{' '}
                            {formatShortTimestamp(job.timestamps?.reportedAt ?? job.submittedAt)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              job.stage === 'Completed' || job.stage === 'Closed'
                                ? 'text-[#142B6F]'
                                : 'text-[#111827]'
                            }`}
                          >
                            {job.stage}
                          </div>
                          {cost ? (
                            <div className="text-xs font-mono tabular-nums text-[#5A6072]">
                              {formatZAR(cost)}
                            </div>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 border-t border-[#EFEDF4] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-bold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Form Mode (Add or Edit Contractor)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={contractor ? `Edit contractor ${contractor.name}` : 'Add contractor'}
      className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[500px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col border border-[#DCD9E4]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5 shrink-0" />

        <div className="px-5 sm:px-6 py-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            {contractor ? 'Edit contractor' : 'Add contractor'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contractor form"
            className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E8E6EE] flex items-center justify-center text-[#142B6F] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-3.5 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="con-name" className="block text-xs font-semibold text-[#5A6072] mb-1">
              Contractor / display name
            </label>
            <input
              id="con-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CoolBreeze HVAC"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="con-biz" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Registered business name
              </label>
              <input
                id="con-biz"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. CoolBreeze (Pty) Ltd"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="con-trade" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Trade headline
              </label>
              <input
                id="con-trade"
                type="text"
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                placeholder="e.g. Plumbing & Geysers"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#5A6072] mb-1.5">
              Service categories
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_CATEGORIES.map((cat) => {
                const active = serviceCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F3F5F4] text-[#5A6072] hover:text-[#111827]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="con-phone" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Phone number
              </label>
              <input
                id="con-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 82 555 0144"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="con-email" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Email address
              </label>
              <input
                id="con-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dispatch@contractor.co.za"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="con-areas" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Areas serviced (comma separated)
              </label>
              <input
                id="con-areas"
                type="text"
                value={areasText}
                onChange={(e) => setAreasText(e.target.value)}
                placeholder="Umhlanga, Sandton"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="con-avail" className="block text-xs font-semibold text-[#5A6072] mb-1">
                Availability (optional)
              </label>
              <input
                id="con-avail"
                type="text"
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value)}
                placeholder="e.g. Same-day · Mon–Sat"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="con-bio" className="block text-xs font-semibold text-[#5A6072] mb-1">
              Brief service description
            </label>
            <input
              id="con-bio"
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short summary of residential services..."
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-sm font-semibold text-[#111827] cursor-pointer">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              className="w-4 h-4 accent-[#142B6F] rounded"
            />
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#142B6F]" />
              Verified contractor (credentials checked)
            </span>
          </label>

          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[42px] rounded-md border border-[#D4D0DE] text-sm font-semibold text-[#5A6072] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[42px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold cursor-pointer"
            >
              {contractor ? 'Save changes' : 'Save contractor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
