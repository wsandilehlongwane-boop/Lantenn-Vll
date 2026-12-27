import React, { useEffect, useMemo, useState } from 'react';
import { Camera, CheckCircle2, Lock, Send, Wrench, X } from 'lucide-react';
import {
  Contractor,
  MaintenanceRequest,
  Property,
  Tenant,
} from '../types/lantenn';
import {
  buildContractorJobBrief,
  getContractorVisibleDispatches,
} from '../utils/serviceProviderEngine';
import { formatShortTimestamp } from '../utils/maintenanceEngine';
import { formatZAR } from '../utils/portfolioMath';

interface ContractorResponseModalProps {
  contractors: Contractor[];
  initialContractorId?: string;
  initialRequestId?: string;
  requests: MaintenanceRequest[];
  properties: Property[];
  tenants: Tenant[];
  onClose: () => void;
  onSubmitResponse: (input: {
    requestId: string;
    contractorId: string;
    interested: boolean;
    available: boolean;
    estimatedAttendance?: string;
    quotedAmount?: number;
    contractorNotes?: string;
  }) => { ok: boolean; error?: string };
}

const INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[#111827] text-sm outline-none';

export function ContractorResponseModal({
  contractors,
  initialContractorId,
  initialRequestId,
  requests,
  properties,
  tenants,
  onClose,
  onSubmitResponse,
}: ContractorResponseModalProps) {
  const defaultContractorId = useMemo(() => {
    if (initialContractorId) return initialContractorId;
    const withDispatch = contractors.find(
      (c) => getContractorVisibleDispatches(requests, c.id).length > 0
    );
    return withDispatch?.id ?? contractors[0]?.id ?? '';
  }, [initialContractorId, contractors, requests]);

  const [activeContractorId, setActiveContractorId] = useState(defaultContractorId);
  const [selectedRequestId, setSelectedRequestId] = useState<string>(initialRequestId ?? '');
  const [interested, setInterested] = useState(true);
  const [available, setAvailable] = useState(true);
  const [quoteAmount, setQuoteAmount] = useState('');
  const [estimatedAttendance, setEstimatedAttendance] = useState('Today, 15:00');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const propertyMap = useMemo(
    () => new Map(properties.map((p) => [p.id, p])),
    [properties]
  );
  const tenantMap = useMemo(
    () => new Map(tenants.map((t) => [t.id, t])),
    [tenants]
  );

  // Access-controlled: strictly only jobs dispatched to activeContractorId
  const visibleJobs = useMemo(
    () => getContractorVisibleDispatches(requests, activeContractorId),
    [requests, activeContractorId]
  );

  const activeEntry = useMemo(() => {
    if (selectedRequestId) {
      const found = visibleJobs.find((item) => item.request.id === selectedRequestId);
      if (found) return found;
    }
    return visibleJobs[0] ?? null;
  }, [visibleJobs, selectedRequestId]);

  const activeBrief = useMemo(() => {
    if (!activeEntry) return null;
    const { request, dispatch } = activeEntry;
    return buildContractorJobBrief(
      request,
      propertyMap.get(request.propertyId),
      request.tenantId ? tenantMap.get(request.tenantId) : undefined,
      {
        shareTenantContactAuthorized: dispatch.shareTenantContactAuthorized,
        shareAccessNotesAuthorized: dispatch.shareAccessNotesAuthorized,
        landlordMessage: dispatch.landlordMessage,
      }
    );
  }, [activeEntry, propertyMap, tenantMap]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!activeEntry) return;

    const parsedAmount = Number(quoteAmount);
    if (interested && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      setFeedback({ tone: 'error', text: 'Enter your quotation amount in Rand.' });
      return;
    }

    const res = onSubmitResponse({
      requestId: activeEntry.request.id,
      contractorId: activeContractorId,
      interested,
      available,
      estimatedAttendance: interested ? estimatedAttendance.trim() : undefined,
      quotedAmount: interested ? parsedAmount : undefined,
      contractorNotes: notes.trim() || undefined,
    });

    if (!res.ok) {
      setFeedback({ tone: 'error', text: res.error ?? 'Could not submit response.' });
      return;
    }

    setFeedback({
      tone: 'ok',
      text: interested
        ? 'Quotation sent to landlord for review.'
        : 'Response sent — landlord notified you are unavailable.',
    });
    setQuoteAmount('');
    setNotes('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Contractor job response"
      className="fixed inset-0 z-[55] bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[600px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col border border-[#DCD9E4]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#111827] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
              <span>Contractor Job Inbox</span>
            </h2>
            <p className="text-xs text-[#5A6072] mt-0.5">
              Contractors only see maintenance requests specifically sent to them.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contractor inbox"
            className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E8E6EE] flex items-center justify-center text-[#142B6F] shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {/* Contractor Switcher */}
          <div>
            <label htmlFor="cr-contractor" className="block text-xs font-semibold text-[#5A6072] mb-1">
              Viewing incoming requests as
            </label>
            <select
              id="cr-contractor"
              value={activeContractorId}
              onChange={(e) => {
                setActiveContractorId(e.target.value);
                setSelectedRequestId('');
                setFeedback(null);
              }}
              className={INPUT_CLASS}
            >
              {contractors.map((c) => {
                const count = getContractorVisibleDispatches(requests, c.id).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({count} {count === 1 ? 'request' : 'requests'})
                  </option>
                );
              })}
            </select>
          </div>

          {visibleJobs.length === 0 ? (
            <div className="rounded-md bg-[#F6F6F6] p-6 text-center text-sm text-[#5A6072]">
              No maintenance requests have been dispatched to this contractor yet.
            </div>
          ) : (
            <>
              {/* Select among sent jobs if multiple */}
              {visibleJobs.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {visibleJobs.map(({ request, dispatch }) => {
                    const isSel = activeEntry?.request.id === request.id;
                    return (
                      <button
                        key={dispatch.id}
                        type="button"
                        onClick={() => {
                          setSelectedRequestId(request.id);
                          setFeedback(null);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                          isSel
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#F3F5F4] text-[#5A6072] hover:text-[#111827]'
                        }`}
                      >
                        {request.unitLabel}: {request.title} ({dispatch.status})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Scoped Job Brief */}
              {activeEntry && activeBrief && (() => {
                const { request, dispatch } = activeEntry;
                const isClosedOut =
                  dispatch.status === 'Not Selected' ||
                  dispatch.status === 'Accepted' ||
                  Boolean(request.contractorId && request.contractorId !== activeContractorId);

                return (
                  <div className="space-y-4">
                    <div className="rounded-lg bg-[#F6F8F6] border border-[#DCD9E4] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5A6072]">
                        <span className="font-bold text-[#142B6F]">
                          {activeBrief.serviceCategory} · {activeBrief.priority}
                        </span>
                        <span>Sent {formatShortTimestamp(dispatch.sentAt)}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#111827]">
                        {activeBrief.propertyName} · {activeBrief.unitLabel} — {activeBrief.issueTitle}
                      </h3>
                      <p className="text-sm text-[#111827] leading-relaxed">
                        {activeBrief.description}
                      </p>

                      {activeBrief.landlordMessage && (
                        <div className="text-xs text-[#5A6072] pt-1">
                          <strong className="text-[#111827]">Landlord note:</strong>{' '}
                          {activeBrief.landlordMessage}
                        </div>
                      )}

                      {activeBrief.accessNotes && (
                        <div className="text-xs text-[#5A6072]">
                          <strong className="text-[#111827]">Access notes:</strong>{' '}
                          {activeBrief.accessNotes}
                        </div>
                      )}

                      {activeBrief.tenantContact ? (
                        <div className="text-xs text-[#142B6F] font-semibold">
                          Tenant contact (authorised): {activeBrief.tenantContact.name} ·{' '}
                          {activeBrief.tenantContact.phone}
                        </div>
                      ) : (
                        <div className="text-xs text-[#6B7280] inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Tenant contact details shared after landlord awards the job
                        </div>
                      )}

                      {activeBrief.photos.length > 0 && (
                        <div className="flex items-center gap-2 pt-2">
                          {activeBrief.photos.map((p, idx) => (
                            <div
                              key={idx}
                              className="w-20 h-16 rounded-xl overflow-hidden border border-[#E1DEE6] bg-[#111827]"
                            >
                              <img
                                src={p.url}
                                alt={p.caption || activeBrief.issueTitle}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                          <span className="text-xs text-[#5A6072] inline-flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5" />
                            Attached photo
                          </span>
                        </div>
                      )}
                    </div>

                    {feedback && (
                      <div
                        role="alert"
                        className={`px-4 py-2.5 rounded-md text-xs font-semibold ${
                          feedback.tone === 'ok'
                            ? 'bg-[#F0EEF5] text-[#142B6F]'
                            : 'bg-[#FEF2F2] text-[#991B1B]'
                        }`}
                      >
                        {feedback.text}
                      </div>
                    )}

                    {dispatch.status === 'Accepted' ? (
                      <div className="rounded-md bg-[#F0EEF5] p-4 text-sm font-semibold text-[#142B6F] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>
                          Job awarded to you ({dispatch.quotedAmount ? formatZAR(dispatch.quotedAmount) : 'Quote approved'}).
                        </span>
                      </div>
                    ) : isClosedOut ? (
                      <div className="rounded-md bg-[#F6F6F6] p-4 text-sm text-[#5A6072]">
                        This opportunity has been awarded to another contractor and is no longer available.
                      </div>
                    ) : (
                      <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setInterested(true)}
                            aria-pressed={interested}
                            className={`min-h-[40px] rounded-md text-sm font-bold cursor-pointer ${
                              interested
                                ? 'bg-[#142B6F] text-[#FFFFFF]'
                                : 'bg-[#F6F6F6] border border-[#D4D0DE] text-[#5A6072]'
                            }`}
                          >
                            Submit quotation
                          </button>
                          <button
                            type="button"
                            onClick={() => setInterested(false)}
                            aria-pressed={!interested}
                            className={`min-h-[40px] rounded-md text-sm font-bold cursor-pointer ${
                              !interested
                                ? 'bg-[#142B6F] text-[#FFFFFF]'
                                : 'bg-[#F6F6F6] border border-[#D4D0DE] text-[#5A6072]'
                            }`}
                          >
                            Unavailable / Decline
                          </button>
                        </div>

                        {interested && (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="cr-quote" className="block text-xs font-semibold text-[#5A6072] mb-1">
                                  Quotation amount (R)
                                </label>
                                <input
                                  id="cr-quote"
                                  type="number"
                                  min={1}
                                  value={quoteAmount}
                                  onChange={(e) => setQuoteAmount(e.target.value)}
                                  placeholder="e.g. 850"
                                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                                />
                              </div>
                              <div>
                                <label htmlFor="cr-eta" className="block text-xs font-semibold text-[#5A6072] mb-1">
                                  Estimated attendance time
                                </label>
                                <input
                                  id="cr-eta"
                                  type="text"
                                  value={estimatedAttendance}
                                  onChange={(e) => setEstimatedAttendance(e.target.value)}
                                  placeholder="e.g. Today, 15:00"
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>

                            <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={available}
                                onChange={(e) => setAvailable(e.target.checked)}
                                className="w-4 h-4 accent-[#142B6F] rounded"
                              />
                              <span>Confirm technician availability for the quoted time</span>
                            </label>
                          </>
                        )}

                        <div>
                          <label htmlFor="cr-notes" className="block text-xs font-semibold text-[#5A6072] mb-1">
                            Additional information or questions (optional)
                          </label>
                          <textarea
                            id="cr-notes"
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Scope included, parts warranty, or access questions..."
                            className="w-full p-3 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-sm text-[#111827] outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full min-h-[44px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Send className="w-4 h-4" strokeWidth={1.75} />
                          <span>{interested ? 'Send quotation to landlord' : 'Send decline'}</span>
                        </button>
                      </form>
                    )}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
