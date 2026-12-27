import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileText,
  FileUp,
  Folder,
  Mail,
  MessageSquare,
  Phone,
  Search,
  Send,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { LantennState, Tenant, TenantsTab } from '../types/lantenn';
import {
  computeLeaseRenewalStatus,
  computeTenantPaymentSummary,
  filterTenantsByTab,
  formatZAR,
} from '../utils/portfolioMath';
import { maskPhoneNumber } from '../utils/securityCompliance';

interface TenantsLeasesViewProps {
  state: LantennState;
  activeTab: TenantsTab;
  selectedTenantId: string | null;
  onChangeTab: (tab: TenantsTab) => void;
  onSelectTenant: (tenantId: string | null) => void;
  onSignLease: (tenantId: string) => void;
  onToggleInspection: (tenantId: string) => void;
  onArchiveTenant: (tenantId: string) => void;
  onSetLeaseRenewalReminder: (tenantId: string, daysBefore: number, sendNow?: boolean) => void;
  onUploadExistingLease: (data: {
    tenantId: string;
    fileName: string;
    fileSize?: string;
    leaseStart?: string;
    leaseEnd?: string;
    markSigned: boolean;
  }) => void;
  onMessageTenant: (tenantId: string) => void;
  onAddTenant: () => void;
}

const TABS: { id: TenantsTab; label: string; mobileLabel: string }[] = [
  { id: 'all', label: 'Active', mobileLabel: 'Active' },
  { id: 'pending', label: 'To sign', mobileLabel: 'To sign' },
  { id: 'archived', label: 'Past', mobileLabel: 'Past' },
];

const RENEWAL_DAY_OPTIONS = [
  { value: 90, label: '90 days before' },
  { value: 60, label: '60 days before' },
  { value: 30, label: '30 days before' },
  { value: 0, label: 'Off' },
];

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'PDF';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function TenantsLeasesView({
  state,
  activeTab,
  selectedTenantId,
  onChangeTab,
  onSelectTenant,
  onSignLease,
  onToggleInspection,
  onArchiveTenant,
  onSetLeaseRenewalReminder,
  onUploadExistingLease,
  onMessageTenant,
  onAddTenant,
}: TenantsLeasesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolderPropertyId, setSelectedFolderPropertyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Lease renewal reminder modal state
  const [renewalTenant, setRenewalTenant] = useState<Tenant | null>(null);
  const [renewalDaysInput, setRenewalDaysInput] = useState<number>(60);

  // Upload existing lease modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTenantId, setUploadTenantId] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFileSize, setUploadFileSize] = useState('');
  const [uploadLeaseStart, setUploadLeaseStart] = useState('');
  const [uploadLeaseEnd, setUploadLeaseEnd] = useState('');
  const [uploadMarkSigned, setUploadMarkSigned] = useState(true);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (!uploadModalOpen && !renewalTenant) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (renewalTenant) setRenewalTenant(null);
      else if (uploadModalOpen) setUploadModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [uploadModalOpen, renewalTenant]);

  const normalizedTab: TenantsTab =
    activeTab === 'pending' || activeTab === 'archived' ? activeTab : 'all';

  const propertyMap = new Map(state.properties.map((p) => [p.id, p]));
  const selectedTenant = selectedTenantId
    ? state.tenants.find((t) => t.id === selectedTenantId) ?? null
    : null;

  const activeTenantsForUpload = state.tenants.filter((t) => t.lifecycle !== 'Archived');

  const openRenewalModal = (tenant: Tenant) => {
    setRenewalTenant(tenant);
    setRenewalDaysInput(
      tenant.renewalReminderDaysBefore ?? state.automationSettings.leaseRenewalNoticeDays ?? 60
    );
  };

  const openUploadModal = (preselectedTenantId?: string) => {
    const targetTenant =
      state.tenants.find((t) => t.id === preselectedTenantId) ??
      activeTenantsForUpload[0] ??
      state.tenants[0];
    setUploadTenantId(targetTenant?.id ?? '');
    setUploadLeaseStart(targetTenant?.leaseStart ?? '');
    setUploadLeaseEnd(targetTenant?.leaseEnd ?? '');
    setUploadFileName('');
    setUploadFileSize('');
    setUploadMarkSigned(true);
    setUploadError('');
    setUploadModalOpen(true);
  };

  const handleLeaseFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);
    setUploadFileSize(formatFileSize(file.size));
    setUploadError('');
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTenantId) {
      setUploadError('Select a tenant to link this lease to.');
      return;
    }
    if (!uploadFileName.trim()) {
      setUploadError('Choose a PDF, Word document, or scanned lease file to upload.');
      return;
    }
    const targetTenant = state.tenants.find((t) => t.id === uploadTenantId);
    onUploadExistingLease({
      tenantId: uploadTenantId,
      fileName: uploadFileName.trim(),
      fileSize: uploadFileSize || 'Uploaded file',
      leaseStart: uploadLeaseStart.trim() || undefined,
      leaseEnd: uploadLeaseEnd.trim() || undefined,
      markSigned: uploadMarkSigned,
    });
    setUploadModalOpen(false);
    setNotice(
      `Existing lease "${uploadFileName.trim()}" uploaded for ${targetTenant?.fullName ?? 'tenant'}.`
    );
  };

  const renderRenewalModal = () => {
    if (!renewalTenant) return null;
    const prop = propertyMap.get(renewalTenant.propertyId);
    const renewalInfo = computeLeaseRenewalStatus(renewalTenant.leaseEnd);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Set lease renewal reminder for ${renewalTenant.fullName}`}
        className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
        onClick={() => setRenewalTenant(null)}
      >
        <div
          className="w-full sm:max-w-[430px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5" />

          <div className="px-6 pt-5 pb-4 bg-[#142B6F] text-[#FFFFFF] flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 rounded-md bg-[#0E2054] text-[#FFD601] flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[#FFFFFF] truncate">
                  Renewal reminder
                </h2>
                <p className="text-sm text-[#C7D2EE] truncate">
                  {renewalTenant.fullName} · {prop?.name} ({renewalTenant.unitLabel})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRenewalTenant(null)}
              aria-label="Close lease renewal modal"
              className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 text-[#FFFFFF] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="p-4 rounded-md bg-[#F6F6F6] border border-[#E6E4EC] flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#5A6072]">Lease ends</div>
                <div className="text-base font-bold text-[#111827]">{renewalTenant.leaseEnd}</div>
              </div>
              {renewalInfo.badgeLabel && (
                <span className="px-2.5 py-0.5 rounded-[4px] bg-[#FFFBEB] border border-[#FFD601] text-xs font-bold text-[#142B6F]">
                  {renewalInfo.badgeLabel}
                </span>
              )}
            </div>

            <div>
              <div className="text-sm font-semibold text-[#5A6072] mb-2.5">
                Remind before lease ends
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {RENEWAL_DAY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRenewalDaysInput(opt.value)}
                    className={`min-h-[42px] px-3 rounded-md border text-sm font-bold transition-colors cursor-pointer ${
                      renewalDaysInput === opt.value
                        ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F6F6F6] border-[#D4D0DE] text-[#111827] hover:border-[#142B6F]/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSetLeaseRenewalReminder(renewalTenant.id, renewalDaysInput, false);
                  setNotice(
                    renewalDaysInput > 0
                      ? `Lease renewal reminder set for ${renewalTenant.fullName} (${renewalDaysInput} days before ${renewalTenant.leaseEnd}).`
                      : `Lease renewal reminder turned off for ${renewalTenant.fullName}.`
                  );
                  setRenewalTenant(null);
                }}
                className="w-full min-h-[44px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-[15px] font-bold transition-colors cursor-pointer"
              >
                Save reminder
              </button>

              <button
                type="button"
                onClick={() => {
                  onSetLeaseRenewalReminder(renewalTenant.id, renewalDaysInput || 60, true);
                  setNotice(
                    `Renewal reminder sent to ${renewalTenant.fullName} via WhatsApp & Email.`
                  );
                  setRenewalTenant(null);
                }}
                className="w-full min-h-[42px] rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F5F5F8] text-[#142B6F] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" strokeWidth={1.75} />
                <span>Send reminder now</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderUploadLeaseModal = () => {
    if (!uploadModalOpen) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Upload existing lease agreement"
        className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
        onClick={() => setUploadModalOpen(false)}
      >
        <div
          className="w-full sm:max-w-[460px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5" />

          <div className="px-6 pt-5 pb-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#111827]">Upload lease</h2>
            <button
              type="button"
              onClick={() => setUploadModalOpen(false)}
              aria-label="Close upload lease dialog"
              className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] flex items-center justify-center text-[#142B6F] shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <form onSubmit={handleUploadSubmit} className="p-6 space-y-4 overflow-y-auto">
            {uploadError && (
              <div
                role="alert"
                className="px-4 py-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm font-semibold text-[#991B1B]"
              >
                {uploadError}
              </div>
            )}

            <div>
              <label htmlFor="ul-tenant" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                Tenant
              </label>
              <select
                id="ul-tenant"
                value={uploadTenantId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setUploadTenantId(nextId);
                  const found = state.tenants.find((t) => t.id === nextId);
                  if (found) {
                    setUploadLeaseStart(found.leaseStart);
                    setUploadLeaseEnd(found.leaseEnd);
                  }
                }}
                className="w-full h-11 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[15px] text-[#111827] outline-none"
              >
                {state.tenants.map((t) => {
                  const prop = propertyMap.get(t.propertyId);
                  return (
                    <option key={t.id} value={t.id}>
                      {t.fullName} — {prop?.name ?? 'Property'} ({t.unitLabel})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                Lease document
              </span>
              <label
                htmlFor="ul-file-input"
                className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                  uploadFileName
                    ? 'border-[#142B6F] bg-[#F4F3F8]'
                    : 'border-[#CEC9D8] bg-[#F6F6F6] hover:border-[#142B6F] hover:bg-[#F4F3F8]'
                }`}
              >
                <span className="w-10 h-10 rounded-md bg-[#FFFFFF] border border-[#DCD9E4] text-[#142B6F] flex items-center justify-center">
                  <FileUp className="w-5 h-5" strokeWidth={1.75} />
                </span>
                {uploadFileName ? (
                  <>
                    <span className="text-[15px] font-bold text-[#111827] break-all">
                      {uploadFileName}
                    </span>
                    <span className="text-sm text-[#142B6F] font-semibold">
                      {uploadFileSize || 'Ready'} · Tap to replace
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[15px] font-bold text-[#111827]">
                      Choose signed lease file
                    </span>
                    <span className="text-sm text-[#5A6072]">
                      PDF, Word, or photo scan
                    </span>
                  </>
                )}
                <input
                  id="ul-file-input"
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={handleLeaseFileSelect}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ul-start" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  Start date
                </label>
                <input
                  id="ul-start"
                  type="text"
                  value={uploadLeaseStart}
                  onChange={(e) => setUploadLeaseStart(e.target.value)}
                  placeholder="01 Jan 2026"
                  className="w-full h-11 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[15px] text-[#111827] outline-none"
                />
              </div>
              <div>
                <label htmlFor="ul-end" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  End date
                </label>
                <input
                  id="ul-end"
                  type="text"
                  value={uploadLeaseEnd}
                  onChange={(e) => setUploadLeaseEnd(e.target.value)}
                  placeholder="31 Dec 2026"
                  className="w-full h-11 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[15px] text-[#111827] outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 text-[15px] font-semibold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={uploadMarkSigned}
                onChange={(e) => setUploadMarkSigned(e.target.checked)}
                className="w-5 h-5 accent-[#142B6F] rounded"
              />
              <span>Mark as signed</span>
            </label>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-[15px] font-bold transition-colors cursor-pointer"
            >
              Save lease
            </button>
          </form>
        </div>
      </div>
    );
  };

  /* =========================================================================
     TENANT PROFILE DETAIL VIEW
     ========================================================================= */
  if (selectedTenant) {
    const property = propertyMap.get(selectedTenant.propertyId);
    const tenantInvoices = state.invoices.filter((inv) => inv.tenantId === selectedTenant.id);
    const tenantMaintenance = state.maintenanceRequests.filter(
      (m) => m.tenantId === selectedTenant.id
    );
    const paymentSummary = computeTenantPaymentSummary(selectedTenant);
    const renewalInfo = computeLeaseRenewalStatus(selectedTenant.leaseEnd);
    const isTerminated = selectedTenant.lifecycle === 'Archived';

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              onSelectTenant(null);
              setNotice(null);
            }}
            className="inline-flex items-center gap-2 min-h-[40px] text-sm font-semibold text-[#142B6F] hover:text-[#0E2054] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <a
              href={`tel:${selectedTenant.phone}`}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-sm font-semibold text-[#142B6F] hover:bg-[#F5F5F8] transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4" strokeWidth={1.75} />
              <span>Call</span>
            </a>
            <button
              type="button"
              onClick={() => onMessageTenant(selectedTenant.id)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-sm font-semibold text-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-[#FFD601]" strokeWidth={1.75} />
              <span>WhatsApp</span>
            </button>
            {!isTerminated && (
              <button
                type="button"
                onClick={() => {
                  onArchiveTenant(selectedTenant.id);
                  setNotice(`${selectedTenant.fullName} moved to Terminated.`);
                }}
                className="min-h-[38px] px-3.5 rounded-md border border-[#E5C5C5] bg-[#FFFFFF] text-sm font-semibold text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer whitespace-nowrap"
              >
                Terminate
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-medium text-[#111827]">
            {notice}
          </div>
        )}

        {/* Tenant Profile Summary */}
        <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="text-sm text-[#5A6072]">
                {property?.name ?? 'Property'} <span aria-hidden="true">·</span> {selectedTenant.unitLabel}
              </div>
              <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold text-[#111827]">
                {selectedTenant.fullName}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#5A6072]">
                <a href={`tel:${selectedTenant.phone}`} className="inline-flex items-center gap-1.5 hover:text-[#142B6F]">
                  <Phone className="w-4 h-4" strokeWidth={1.75} />
                  <span>{maskPhoneNumber(selectedTenant.phone)}</span>
                </a>
                <a href={`mailto:${selectedTenant.email}`} className="inline-flex items-center gap-1.5 hover:text-[#142B6F]">
                  <Mail className="w-4 h-4" strokeWidth={1.75} />
                  <span>{selectedTenant.email}</span>
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isTerminated && (
                <button
                  type="button"
                  onClick={() => openRenewalModal(selectedTenant)}
                  className="inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-md bg-[#F0EEF5] hover:bg-[#FFD601] text-[#142B6F] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {selectedTenant.renewalReminderSent
                      ? 'Renewal sent'
                      : selectedTenant.renewalReminderDaysBefore
                        ? `Renewal · ${selectedTenant.renewalReminderDaysBefore}d before`
                        : 'Set renewal reminder'}
                  </span>
                </button>
              )}

              {selectedTenant.leaseStatus === 'Pending Signature' && (
                <button
                  type="button"
                  onClick={() => {
                    onSignLease(selectedTenant.id);
                    setNotice('Lease marked signed and tenant activated.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Mark lease signed
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#EFEDF4]">
            <div>
              <div className="text-sm text-[#5A6072]">Monthly rent</div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111827]">
                {formatZAR(selectedTenant.monthlyRent)}
              </div>
            </div>
            <div>
              <div className="text-sm text-[#5A6072]">Deposit</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#111827]">
                {formatZAR(selectedTenant.depositAmount)}
              </div>
              <div className="text-sm text-[#5A6072]">{selectedTenant.depositStatus}</div>
            </div>
            <div>
              <div className="text-sm text-[#5A6072]">Lease</div>
              <div
                className={`mt-0.5 text-[15px] font-bold ${
                  isTerminated
                    ? 'text-[#991B1B]'
                    : selectedTenant.leaseStatus === 'Active'
                      ? 'text-[#142B6F]'
                      : 'text-[#111827]'
                }`}
              >
                {isTerminated ? 'Terminated' : selectedTenant.leaseStatus}
              </div>
              <div className="text-sm text-[#5A6072]">
                Ends {selectedTenant.leaseEnd}
                {renewalInfo.badgeLabel ? ` · ${renewalInfo.badgeLabel}` : ''}
              </div>
            </div>
            <div>
              <div className="text-sm text-[#5A6072]">On-time record</div>
              <div className="mt-0.5 text-lg font-bold text-[#111827] font-mono tabular-nums">
                {paymentSummary.percentage}%
              </div>
              <div className="text-sm text-[#5A6072]">
                {selectedTenant.onTimeMonths}/{selectedTenant.totalMonths} months
              </div>
            </div>
          </div>
        </section>

        {/* Inspection, Files & History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFEDF4]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#111827]">Move-in inspection</h2>
                <p className="text-xs text-[#5A6072]">Signed unit handover record</p>
              </div>
              <button
                type="button"
                onClick={() => onToggleInspection(selectedTenant.id)}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-md border border-[#D4D0DE] text-xs font-semibold text-[#111827] hover:bg-[#F5F5F8] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2
                  className={`w-4 h-4 ${
                    selectedTenant.moveInInspectionComplete ? 'text-[#142B6F]' : 'text-[#8E94A8]'
                  }`}
                  strokeWidth={1.75}
                />
                <span>{selectedTenant.moveInInspectionComplete ? 'Completed' : 'Mark complete'}</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-bold text-[#111827]">Documents</h3>
                <button
                  type="button"
                  onClick={() => openUploadModal(selectedTenant.id)}
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-md bg-[#F0EEF5] hover:bg-[#FFD601] text-xs font-bold text-[#142B6F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Upload lease</span>
                </button>
              </div>
              <div className="divide-y divide-[#EFEDF4]">
                {selectedTenant.documents.map((doc) => (
                  <div key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#142B6F] shrink-0" strokeWidth={1.75} />
                      <div className="min-w-0">
                        <div className="text-sm text-[#111827] truncate">{doc.name}</div>
                        {(doc.source === 'Uploaded' || doc.fileSize) && (
                          <div className="text-[11px] font-semibold text-[#142B6F]">
                            {doc.source === 'Uploaded' ? 'Uploaded' : doc.category}
                            {doc.fileSize ? ` · ${doc.fileSize}` : ''}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-[#5A6072] whitespace-nowrap">{doc.date}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#111827]">Recent rent</h2>
              <div className="mt-2 divide-y divide-[#EFEDF4]">
                {tenantInvoices.length === 0 ? (
                  <p className="py-2 text-sm text-[#5A6072]">No rent invoices yet.</p>
                ) : (
                  tenantInvoices.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-[#111827]">{inv.month}</div>
                        <div className="text-xs text-[#5A6072] font-mono">{inv.reference}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold font-mono tabular-nums text-[#111827]">
                          {formatZAR(inv.amount)}
                        </div>
                        <div
                          className={`text-xs font-semibold ${
                            inv.status === 'Paid' ? 'text-[#142B6F]' : 'text-[#991B1B]'
                          }`}
                        >
                          {inv.status}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {tenantMaintenance.length > 0 && (
              <div className="pt-3 border-t border-[#EFEDF4]">
                <h2 className="text-sm sm:text-base font-bold text-[#111827]">Maintenance</h2>
                <div className="mt-2 divide-y divide-[#EFEDF4]">
                  {tenantMaintenance.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[#111827] truncate">{m.title}</span>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          m.stage === 'Completed' ? 'text-[#142B6F]' : 'text-[#5A6072]'
                        }`}
                      >
                        {m.stage}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {renderRenewalModal()}
        {renderUploadLeaseModal()}
      </div>
    );
  }

  /* =========================================================================
     FOLDER-FIRST TENANTS LIST (Grouped by Property — Zero Endless Scrolling!)
     ========================================================================= */
  const filteredTenants = filterTenantsByTab(
    state.tenants,
    normalizedTab,
    searchQuery,
    state.properties
  );

  const isSearching = searchQuery.trim().length > 0;
  const showPropertyFolders =
    normalizedTab === 'all' && !isSearching && selectedFolderPropertyId === null;

  const displayedTenants =
    normalizedTab === 'all' && !isSearching && selectedFolderPropertyId
      ? filteredTenants.filter((t) => t.propertyId === selectedFolderPropertyId)
      : filteredTenants;

  const selectedFolderProperty = selectedFolderPropertyId
    ? propertyMap.get(selectedFolderPropertyId) ?? null
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111827] leading-tight">
            Tenants & Leases
          </h1>
          <p className="text-sm sm:text-[15px] text-[#5A6072] mt-0.5">
            By property
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openUploadModal()}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F5F5F8] hover:border-[#142B6F] text-[#142B6F] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
            <span>Upload lease</span>
          </button>

          <button
            type="button"
            onClick={onAddTenant}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-md bg-[#142B6F] text-[#FFFFFF] hover:bg-[#0E2054] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#FFD601]" strokeWidth={1.75} />
            <span>Add tenant</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-semibold text-[#111827] flex items-center justify-between gap-3"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-sm font-bold text-[#142B6F] hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workday Underline Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E1DEE6]">
        <div
          role="tablist"
          aria-label="Tenants and leases filters"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const count = filterTenantsByTab(state.tenants, tab.id, '', state.properties).length;
            const isSelected = normalizedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  onChangeTab(tab.id);
                  setSelectedFolderPropertyId(null);
                }}
                className={`pb-3 text-[14px] whitespace-nowrap border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                    : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
                }`}
              >
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="tabular-nums text-[12.5px]">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0 pb-2">
          <Search className="w-4 h-4 text-[#5A6072] absolute left-3 top-[10px] pointer-events-none" strokeWidth={1.75} />
          <label htmlFor="tenant-search" className="sr-only">
            Search tenants or properties
          </label>
          <input
            id="tenant-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tenant or unit"
            className="w-full h-9 pl-9 pr-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-[13.5px] text-[#111827] outline-none focus:border-[#142B6F]"
          />
        </div>
      </div>

      {/* VIEW A: PROPERTY FOLDERS (Zero-Scroll Overview of All Properties) */}
      {showPropertyFolders && (
        <section aria-label="Tenant folders by property" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {state.properties.map((property) => {
            const folderTenants = filteredTenants.filter((t) => t.propertyId === property.id);
            const renewingCount = folderTenants.filter(
              (t) => computeLeaseRenewalStatus(t.leaseEnd).isExpiringSoon
            ).length;
            const pendingCount = folderTenants.filter(
              (t) => t.leaseStatus === 'Pending Signature'
            ).length;

            return (
              <button
                key={property.id}
                type="button"
                onClick={() => setSelectedFolderPropertyId(property.id)}
                className="group bg-[#FFFFFF] hover:bg-[#F7F6FA] rounded-lg border border-[#DCD9E4] hover:border-[#142B6F]/50 shadow-[0_1px_2px_rgba(17,24,39,0.03)] px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <span className="w-10 h-10 rounded-md bg-[#F0EEF5] group-hover:bg-[#FFD601]/30 text-[#142B6F] flex items-center justify-center shrink-0 transition-colors">
                    <Folder className="w-5 h-5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold text-[#111827] truncate">
                      {property.name}
                    </div>
                    <div className="text-sm text-[#5A6072] truncate mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>
                        {folderTenants.length} {folderTenants.length === 1 ? 'tenant' : 'tenants'} ·{' '}
                        {property.suburb}
                      </span>
                      {renewingCount > 0 && (
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#FFFBEB] border border-[#FFD601] text-xs font-bold text-[#142B6F] whitespace-nowrap">
                          {renewingCount} renewing
                        </span>
                      )}
                      {pendingCount > 0 && (
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#F0EEF5] text-xs font-bold text-[#142B6F] whitespace-nowrap">
                          {pendingCount} awaiting signature
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-[#8E94A8] group-hover:text-[#142B6F] shrink-0" strokeWidth={1.75} />
              </button>
            );
          })}
        </section>
      )}

      {/* VIEW B: INSIDE A PROPERTY FOLDER (or Pending / Terminated / Search Results) */}
      {!showPropertyFolders && (
        <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEDF4] overflow-hidden">
          {selectedFolderProperty && (
            <div className="px-4 sm:px-5 py-3.5 bg-[#F7F6FA] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedFolderPropertyId(null)}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#142B6F] hover:text-[#0E2054] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                <span>All properties</span>
              </button>
              <span className="text-sm font-bold text-[#111827] truncate">
                {selectedFolderProperty.name} ({displayedTenants.length})
              </span>
            </div>
          )}

          {displayedTenants.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-base font-bold text-[#111827]">No matching tenants</p>
              <p className="text-sm text-[#5A6072] mt-1">Try another folder or clear your search.</p>
            </div>
          ) : (
            displayedTenants.map((tenant) => {
              const property = propertyMap.get(tenant.propertyId);
              const isTerminated = tenant.lifecycle === 'Archived';
              const renewalInfo = computeLeaseRenewalStatus(tenant.leaseEnd);

              return (
                <div
                  key={tenant.id}
                  className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F6FA] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTenant(tenant.id)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15px] sm:text-base font-bold text-[#111827]">
                        {tenant.fullName}
                      </span>
                      {!isTerminated && renewalInfo.badgeLabel && (
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#FFFBEB] border border-[#FFD601] text-xs font-bold text-[#142B6F] whitespace-nowrap">
                          {renewalInfo.badgeLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-[#5A6072] mt-0.5">
                      {selectedFolderProperty ? tenant.unitLabel : `${property?.name ?? 'Property'} · ${tenant.unitLabel}`}
                      {' · '}
                      Ends {tenant.leaseEnd}
                    </div>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <div className="sm:text-right mr-1">
                      <div className="text-[15px] sm:text-base font-bold font-mono tabular-nums text-[#111827]">
                        {formatZAR(tenant.monthlyRent)}
                      </div>
                      <div
                        className={`text-xs sm:text-[13px] font-semibold ${
                          isTerminated
                            ? 'text-[#991B1B]'
                            : tenant.leaseStatus === 'Active'
                              ? 'text-[#142B6F]'
                              : 'text-[#111827]'
                        }`}
                      >
                        {isTerminated ? 'Terminated' : tenant.leaseStatus}
                      </div>
                    </div>

                    {tenant.leaseStatus === 'Pending Signature' ? (
                      <button
                        type="button"
                        onClick={() => onSignLease(tenant.id)}
                        className="min-h-[38px] px-3.5 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Mark signed
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        {!isTerminated && (
                          <button
                            type="button"
                            onClick={() => openRenewalModal(tenant)}
                            aria-label={`Set lease renewal reminder for ${tenant.fullName}`}
                            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              tenant.renewalReminderSent
                                ? 'bg-[#EEF1F9] text-[#142B6F]'
                                : tenant.renewalReminderDaysBefore
                                  ? 'bg-[#FFFBEB] border border-[#FFD601] text-[#142B6F]'
                                  : 'bg-[#F0EEF5] hover:bg-[#FFD601] text-[#142B6F]'
                            }`}
                          >
                            <Bell className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                            <span>
                              {tenant.renewalReminderSent
                                ? 'Sent'
                                : tenant.renewalReminderDaysBefore
                                  ? `${tenant.renewalReminderDaysBefore}d`
                                  : 'Renewal'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onMessageTenant(tenant.id)}
                          aria-label={`Message ${tenant.fullName}`}
                          className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#FFD601] text-[#142B6F] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectTenant(tenant.id)}
                          aria-label={`Open profile for ${tenant.fullName}`}
                          className="w-8 h-8 rounded-md bg-[#F0EEF5] hover:bg-[#142B6F] text-[#142B6F] hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {renderRenewalModal()}
      {renderUploadLeaseModal()}
    </div>
  );
}
