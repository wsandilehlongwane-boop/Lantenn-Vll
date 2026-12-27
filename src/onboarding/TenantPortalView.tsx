import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileText,
  Home,
  LogOut,
  Upload,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { LantennLogo } from '../components/LantennLogo';
import { JourneyProgressState, TenantJourneyData } from './types';
import { PREVIEW_TENANT_REFERENCES } from './engine';
import { LeaseAgreementModal } from './LeaseAgreementModal';
import { ResidentMaintenanceTicketCard } from './ResidentMaintenanceTicketCard';
import {
  AvailabilityWindow,
  MaintenanceCategory,
  MaintenanceRoom,
  ResidentNotificationItem,
  confirmTicketContractorSlot,
  createInitialResidentPortalState,
  formatSaCurrency,
  getTicketActionHeading,
  getTimeOfDayGreeting,
  markResidentNotificationRead,
  recordResidentPayment,
  sendResidentMessage,
  submitResidentMaintenanceTicket,
  uploadResidentProofOfPayment,
} from './residentPortalState';

interface TenantPortalViewProps {
  tenantProgress: JourneyProgressState<TenantJourneyData>;
  onSignOut: () => void;
}

type BottomTab = 'home' | 'payments' | 'maintenance' | 'profile';
type HomeActionView = null | 'message';
type MobileMaintenancePane = 'form' | 'tickets';

function ResidentFooter() {
  return (
    <footer
      data-testid="resident-footer"
      className="mt-auto flex shrink-0 flex-col items-center justify-center gap-1 py-2 text-[10.5px] font-medium text-[#6B7280]"
    >
      <LantennLogo variant="black" className="h-[13px] w-auto opacity-85" />
      <span>© 2026 Lantenn. All rights reserved.</span>
    </footer>
  );
}

export function TenantPortalView({ tenantProgress, onSignOut }: TenantPortalViewProps) {
  const data = tenantProgress.data;
  const record = data.matchedRecord ?? PREVIEW_TENANT_REFERENCES[0];

  const [portalState, setPortalState] = useState(() =>
    createInitialResidentPortalState(record)
  );
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [activeAction, setActiveAction] = useState<HomeActionView>(null);
  const [leaseModalOpen, setLeaseModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Payment state (reference copy + PDF proof of payment)
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [referenceCopied, setReferenceCopied] = useState(false);
  const proofPdfInputRef = useRef<HTMLInputElement | null>(null);

  // Compact contractor-ready maintenance form state (with photo/video support)
  const [ticketCategory, setTicketCategory] = useState<MaintenanceCategory>('Plumbing');
  const [ticketRoom, setTicketRoom] = useState<MaintenanceRoom>('Kitchen');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketUrgency, setTicketUrgency] = useState<'Standard' | 'Urgent'>('Standard');
  const [availabilityDay, setAvailabilityDay] = useState('Tomorrow');
  const [availabilityWindow, setAvailabilityWindow] =
    useState<AvailabilityWindow>('Morning (08:00–12:00)');
  const [ticketMediaName, setTicketMediaName] = useState<string | null>(null);
  const ticketMediaInputRef = useRef<HTMLInputElement | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);

  // Ticket stack selection & mobile editorial tab switcher
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketStackOpen, setTicketStackOpen] = useState(false);
  const [mobileMaintenancePane, setMobileMaintenancePane] =
    useState<MobileMaintenancePane>('form');

  // Message state
  const [messageSubject, setMessageSubject] = useState('General inquiry');
  const [messageBody, setMessageBody] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const [messageSuccess, setMessageSuccess] = useState<string | null>(null);

  const residentFullName = data.verification.fullName.trim() || record.tenantName;
  const residentFirstName = useMemo(
    () => residentFullName.split(' ')[0] || 'Resident',
    [residentFullName]
  );
  const greetingPrefix = useMemo(() => getTimeOfDayGreeting(new Date().getHours()), []);
  const unreadCount = portalState.notifications.filter((n) => !n.read).length;

  const fixedDueAmount = portalState.rentPaidThisMonth ? 0 : portalState.currentBalanceZar;

  // Front ticket defaults to index 0 (always the latest submitted ticket)
  const activeTicketIndex = useMemo(() => {
    if (!selectedTicketId) return 0;
    const idx = portalState.tickets.findIndex((t) => t.id === selectedTicketId);
    return idx >= 0 ? idx : 0;
  }, [portalState.tickets, selectedTicketId]);

  const activeTicket = portalState.tickets[activeTicketIndex] ?? null;

  const handleOpenTab = (tab: BottomTab) => {
    setActiveTab(tab);
    setActiveAction(null);
    setPaymentSuccess(null);
    setTicketError(null);
    setTicketSuccess(null);
    setMessageError(null);
    setMessageSuccess(null);
  };

  // Pressing a specific notification navigates straight to the matching page/ticket/modal
  const handleSelectNotification = (item: ResidentNotificationItem) => {
    setPortalState((prev) => markResidentNotificationRead(prev, item.id));
    setNotificationsOpen(false);
    setPaymentSuccess(null);
    setTicketError(null);
    setTicketSuccess(null);
    setMessageError(null);
    setMessageSuccess(null);

    if (item.target.type === 'maintenance') {
      setActiveTab('maintenance');
      setActiveAction(null);
      setSelectedTicketId(item.target.ticketId ?? null);
      setMobileMaintenancePane('tickets');
    } else if (item.target.type === 'payments') {
      setActiveTab('payments');
      setActiveAction(null);
    } else if (item.target.type === 'lease') {
      setLeaseModalOpen(true);
    } else if (item.target.type === 'message') {
      setActiveTab('home');
      setActiveAction('message');
    }
  };

  const handleCopyReference = async () => {
    try {
      await navigator.clipboard?.writeText(record.leaseNumber);
    } catch {
      // Clipboard fallback ignored cleanly in restricted iframes
    }
    setReferenceCopied(true);
    window.setTimeout(() => setReferenceCopied(false), 1800);
  };

  const handleOzowPay = () => {
    if (fixedDueAmount <= 0) return;
    setPortalState((prev) =>
      recordResidentPayment(prev, {
        amountZar: fixedDueAmount,
        unitNumber: record.unitNumber,
      })
    );
    setPaymentSuccess(`${formatSaCurrency(fixedDueAmount)} confirmed via Ozow.`);
  };

  const handleProofPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPortalState((prev) =>
        uploadResidentProofOfPayment(prev, {
          fileName: file.name,
          reference: record.leaseNumber,
        })
      );
      setPaymentSuccess(`Proof of payment submitted (${file.name}).`);
      e.target.value = '';
    }
  };

  const handleTicketMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setTicketMediaName(file.name);
      e.target.value = '';
    }
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketDescription.trim()) {
      setTicketError('Describe the issue so a contractor knows what to bring.');
      return;
    }
    setTicketError(null);
    setPortalState((prev) =>
      submitResidentMaintenanceTicket(prev, {
        category: ticketCategory,
        room: ticketRoom,
        description: ticketDescription,
        urgency: ticketUrgency,
        availabilityDay,
        availabilityWindow,
        mediaAttachmentName: ticketMediaName,
      })
    );
    setSelectedTicketId(null);
    setTicketDescription('');
    setTicketMediaName(null);
    setTicketSuccess('Ticket issued and placed at the front.');
    setMobileMaintenancePane('tickets');
  };

  const handleConfirmSlot = (ticketId: string, slot: string) => {
    setPortalState((prev) => confirmTicketContractorSlot(prev, ticketId, slot));
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) {
      setMessageError('Enter a message before sending.');
      return;
    }
    setMessageError(null);
    setPortalState((prev) =>
      sendResidentMessage(prev, {
        subject: messageSubject,
        body: messageBody,
      })
    );
    setMessageBody('');
    setMessageSuccess('Message sent to your property team.');
  };

  const actionTiles = [
    {
      id: 'payment' as const,
      label: 'Make payment',
      iconSrc: '/assets/resident-icon-payment.png',
      iconAlt: 'Lantenn character holding phone with payment confirmation',
      onClick: () => handleOpenTab('payments'),
    },
    {
      id: 'maintenance' as const,
      label: 'Submit maintenance request',
      iconSrc: '/assets/resident-icon-maintenance.png',
      iconAlt: 'Lantenn construction character holding a wrench',
      onClick: () => {
        setMobileMaintenancePane('form');
        handleOpenTab('maintenance');
      },
    },
    {
      id: 'message' as const,
      label: 'Send message',
      iconSrc: '/assets/resident-icon-message.png',
      iconAlt: 'Lantenn support character with resident on laptop',
      onClick: () => {
        setMessageSuccess(null);
        setMessageError(null);
        setActiveAction('message');
      },
    },
    {
      id: 'lease' as const,
      label: 'View lease terms',
      iconSrc: '/assets/resident-icon-lease.png',
      iconAlt: 'Lantenn character holding lease document',
      onClick: () => setLeaseModalOpen(true),
    },
  ];

  const isHomeGrid = activeTab === 'home' && activeAction === null;
  const isMaintenanceView = activeTab === 'maintenance' && activeAction === null;

  return (
    <div
      data-testid="tenant-portal-destination"
      className="flex h-full w-full flex-col overflow-hidden bg-[#F6F7FB] text-black"
    >
      {/* Main content area — designed so every core tab fits cleanly without unnecessary scrolling */}
      <main
        className={`flex flex-1 flex-col pb-[58px] ${
          isHomeGrid ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        {isHomeGrid ? (
          <div className="flex h-full flex-col">
            {/* Straight Navy Blue Top Banner with White Lantenn Logo */}
            <div
              data-testid="resident-navy-header"
              className="relative shrink-0 bg-[#0B1F4B] pb-15 pt-5 text-white sm:pb-16 sm:pt-5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.08]"
              >
                <Home className="absolute left-[10%] top-[44%] h-7 w-7 -rotate-12 text-white" />
                <Banknote className="absolute left-[38%] top-[16%] h-6 w-6 -rotate-12 text-white" />
                <Wrench className="absolute right-[12%] top-[46%] h-7 w-7 rotate-12 text-white" />
              </div>

              <div className="relative z-10 mx-auto max-w-[460px] px-5 text-center">
                <div className="mb-2.5 flex justify-center">
                  <LantennLogo variant="white" className="h-[18px] w-auto sm:h-[20px]" />
                </div>
                <h1
                  data-testid="resident-portal-greeting"
                  className="font-display text-[21px] font-bold tracking-[-0.02em] text-white sm:text-[24px]"
                >
                  {greetingPrefix} {residentFirstName}
                </h1>
                <p className="mt-1 text-[13.5px] font-medium text-white/90 sm:text-[14.5px]">
                  What would you like to do today?
                </p>
              </div>
            </div>

            {/* 2x2 Action Cards + 5th Notifications Button overlapping straight navy edge */}
            <div className="relative z-20 mx-auto -mt-10 w-full max-w-[440px] px-5 sm:-mt-11">
              <div
                data-testid="resident-action-grid"
                className="grid grid-cols-2 gap-3 sm:gap-3.5"
              >
                {actionTiles.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    data-testid={`resident-action-${tile.id}`}
                    onClick={tile.onClick}
                    className="group flex min-h-[126px] flex-col items-center justify-center rounded-[18px] bg-white px-3 py-3 text-center shadow-[0_6px_22px_rgba(11,31,75,0.07)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(11,31,75,0.11)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F4B] sm:min-h-[136px] sm:px-4 sm:py-3.5"
                  >
                    <div className="mb-2 flex h-[66px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#FFCB02] sm:h-[72px] sm:w-[90px]">
                      <img
                        src={tile.iconSrc}
                        alt={tile.iconAlt}
                        width={460}
                        height={380}
                        loading="eager"
                        decoding="sync"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain select-none pointer-events-none transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </div>
                    <span className="text-[12.5px] font-semibold leading-snug text-[#111827] sm:text-[13px]">
                      {tile.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* 5th Home Button: Notifications */}
              <button
                type="button"
                data-testid="resident-action-notifications"
                onClick={() => setNotificationsOpen(true)}
                className="mt-3 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[16px] bg-white px-4 py-2 text-left shadow-[0_6px_20px_rgba(11,31,75,0.07)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(11,31,75,0.11)] active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF9DB]">
                    <Bell className="h-[18px] w-[18px] text-[#E5B200]" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#111827]">Notifications</div>
                    <div className="truncate text-[11.5px] text-[#6B7280]">
                      {unreadCount > 0
                        ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
                        : 'All caught up'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {unreadCount > 0 && (
                    <span
                      data-testid="resident-notifications-badge"
                      className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FEC701] px-1.5 text-[11px] font-bold text-black tabular-nums"
                    >
                      {unreadCount}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-[#E5B200]" strokeWidth={2.4} />
                </div>
              </button>
            </div>

            <ResidentFooter />
          </div>
        ) : (
          /* Clean, focused sub-screens sized for zero unnecessary scroll */
          <div
            className={`mx-auto flex w-full flex-1 flex-col px-4 pb-1 pt-3 sm:px-6 sm:pt-3.5 ${
              isMaintenanceView ? 'max-w-[920px]' : 'max-w-[500px]'
            }`}
          >
            {/* Sub-view Header */}
            <div className={`${isMaintenanceView ? 'mb-2' : 'mb-3.5'} flex items-center gap-2.5`}>
              {activeAction !== null && (
                <button
                  type="button"
                  data-testid="resident-subview-back"
                  onClick={() => setActiveAction(null)}
                  aria-label="Back to Home"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E5EA] bg-white hover:border-[#FEC701]"
                >
                  <ArrowLeft className="h-4 w-4 text-[#E5B200]" strokeWidth={2.4} />
                </button>
              )}
              <div className="min-w-0">
                {activeTab !== 'maintenance' && activeTab !== 'payments' && (
                  <div className="text-[11.5px] font-semibold text-black/55">
                    {record.propertyName} · Unit {record.unitNumber}
                  </div>
                )}
                <h1
                  data-testid="resident-subview-heading"
                  className="font-display text-[20px] font-bold tracking-[-0.02em] text-black sm:text-[21px]"
                >
                  {activeTab === 'payments'
                    ? 'Payments'
                    : activeTab === 'maintenance'
                    ? 'Maintenance'
                    : activeAction === 'message'
                    ? 'Send message'
                    : 'Profile'}
                </h1>
              </div>
            </div>

            {/* Mobile-only minimal editorial underline tabs for Maintenance */}
            {isMaintenanceView && (
              <div
                role="tablist"
                aria-label="Maintenance sections"
                className="mb-2.5 grid grid-cols-2 border-b border-[#E5E7EB] md:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileMaintenancePane === 'form'}
                  data-testid="mobile-mnt-tab-form"
                  onClick={() => setMobileMaintenancePane('form')}
                  className={`relative pb-2 text-center text-[13px] font-semibold transition-colors ${
                    mobileMaintenancePane === 'form' ? 'text-black' : 'text-[#8C93A4]'
                  }`}
                >
                  Log issue
                  {mobileMaintenancePane === 'form' && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-4 right-4 h-[2.5px] rounded-full bg-[#FEC701]"
                    />
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileMaintenancePane === 'tickets'}
                  data-testid="mobile-mnt-tab-tickets"
                  onClick={() => setMobileMaintenancePane('tickets')}
                  className={`relative pb-2 text-center text-[13px] font-semibold transition-colors ${
                    mobileMaintenancePane === 'tickets' ? 'text-black' : 'text-[#8C93A4]'
                  }`}
                >
                  Track tickets ({portalState.tickets.length})
                  {mobileMaintenancePane === 'tickets' && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-4 right-4 h-[2.5px] rounded-full bg-[#FEC701]"
                    />
                  )}
                </button>
              </div>
            )}

            {/* PAYMENTS TAB — Fixed SA Rand rent, copy reference icon, Ozow, clean "or", PDF proof of payment */}
            {activeTab === 'payments' && activeAction === null && (
              <section
                data-testid="resident-payments-card"
                className="rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_4px_16px_rgba(11,31,75,0.04)]"
              >
                <div className="flex items-baseline justify-between gap-3 border-b border-[#F0F2F5] pb-3.5">
                  <div>
                    <div className="text-[11.5px] font-medium text-black/60">Monthly rent</div>
                    <div
                      data-testid="resident-fixed-rent"
                      className="mt-0.5 font-display text-[24px] font-bold tracking-tight text-black tabular-nums"
                    >
                      {formatSaCurrency(record.monthlyRentZar)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11.5px] font-medium text-black/60">Amount due</div>
                    <div
                      data-testid="resident-amount-due"
                      className="mt-0.5 font-display text-[17px] font-bold text-black tabular-nums"
                    >
                      {formatSaCurrency(fixedDueAmount)}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-3 text-[13px] text-black">
                  <div>
                    <div className="text-[11px] font-medium text-black/60">Reference</div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        data-testid="resident-payment-reference"
                        className="font-mono font-semibold text-black"
                      >
                        {record.leaseNumber}
                      </span>
                      <button
                        type="button"
                        data-testid="resident-copy-reference-btn"
                        aria-label={referenceCopied ? 'Reference copied' : 'Copy reference'}
                        title={referenceCopied ? 'Copied' : 'Copy reference'}
                        onClick={handleCopyReference}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#E5B200] transition-colors hover:bg-[#FFF9DB]"
                      >
                        {referenceCopied ? (
                          <Check className="h-4 w-4 text-[#E5B200]" strokeWidth={2.5} />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#E5B200]" strokeWidth={2.2} />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-medium text-black/60">Due date</div>
                    <div className="mt-0.5 font-semibold text-black">
                      Day {record.dueDayOfMonth} of each month
                    </div>
                  </div>
                </div>

                {paymentSuccess && (
                  <div
                    data-testid="resident-payment-success"
                    className="mt-3.5 flex items-center gap-2 rounded-xl border border-[#F2C94C] bg-[#FFF9DB] px-3 py-2 text-[12.5px] font-medium text-black"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5B200]" />
                    <span className="truncate">{paymentSuccess}</span>
                  </div>
                )}

                <div className="mt-4">
                  <button
                    type="button"
                    data-testid="resident-ozow-pay-btn"
                    disabled={fixedDueAmount <= 0}
                    onClick={handleOzowPay}
                    className={`flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2 text-[14px] font-bold transition-colors ${
                      fixedDueAmount <= 0
                        ? 'cursor-default bg-[#F3F4F6] text-black/50'
                        : 'bg-[#FEC701] text-black hover:bg-[#EBB800]'
                    }`}
                  >
                    {fixedDueAmount <= 0
                      ? 'Rent paid for this month'
                      : `Pay ${formatSaCurrency(fixedDueAmount)} with Ozow`}
                  </button>
                </div>

                {/* Clean minimalist "or" divider */}
                <div className="my-3.5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#E5E7EB]" />
                  <span className="text-[12px] font-medium text-[#8C93A4]">or</span>
                  <div className="h-px flex-1 bg-[#E5E7EB]" />
                </div>

                {/* Submit PDF Proof of Payment */}
                <div>
                  <input
                    ref={proofPdfInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    data-testid="resident-proof-pdf-input"
                    onChange={handleProofPdfChange}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFC] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[#E5B200]" strokeWidth={2.2} />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-black">
                          Proof of payment (PDF)
                        </div>
                        <div
                          data-testid="resident-proof-pdf-status"
                          className="truncate text-[11.5px] text-[#6B7280]"
                        >
                          {portalState.proofOfPaymentPdf
                            ? `${portalState.proofOfPaymentPdf.fileName} · ${portalState.proofOfPaymentPdf.uploadedAt}`
                            : 'Upload bank EFT slip'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="resident-upload-proof-btn"
                      onClick={() => proofPdfInputRef.current?.click()}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D4D8DF] bg-white px-3 py-1.5 text-[12px] font-semibold text-black transition-colors hover:border-[#FEC701]"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#E5B200]" strokeWidth={2.3} />
                      <span>{portalState.proofOfPaymentPdf ? 'Replace' : 'Upload PDF'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* MAINTENANCE TAB — Side-by-side on desktop, clean editorial tabs on mobile, zero scroll */}
            {isMaintenanceView && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-start">
                {/* LEFT COLUMN: Compact form ("What would you like us to look at?") with Photo/Video */}
                <div
                  className={mobileMaintenancePane === 'form' ? 'block' : 'hidden md:block'}
                >
                  <div className="mb-2 px-0.5">
                    <h2
                      data-testid="maintenance-form-heading"
                      className="font-display text-[17px] font-bold tracking-[-0.02em] text-black"
                    >
                      What would you like us to look at?
                    </h2>
                  </div>

                  <section className="rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-[0_4px_16px_rgba(11,31,75,0.04)] sm:p-5">
                    {ticketError && (
                      <div
                        role="alert"
                        className="mb-3 flex items-center gap-2 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3 py-2 text-[12px] font-medium text-black"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 text-[#E5B200]" />
                        <span>{ticketError}</span>
                      </div>
                    )}
                    {ticketSuccess && (
                      <div
                        data-testid="resident-ticket-success"
                        className="mb-3 flex items-center gap-2 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3 py-2 text-[12px] font-medium text-black"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5B200]" />
                        <span>{ticketSuccess}</span>
                      </div>
                    )}

                    <form onSubmit={handleSubmitTicket} className="space-y-3">
                      {/* Row 1: Issue type + Room side by side */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="res-ticket-cat"
                            className="block text-[12px] font-semibold text-black"
                          >
                            Issue type
                          </label>
                          <select
                            id="res-ticket-cat"
                            value={ticketCategory}
                            onChange={(e) =>
                              setTicketCategory(e.target.value as MaintenanceCategory)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-2.5 py-2 text-[13px] text-black focus:border-black focus:outline-none"
                          >
                            <option value="Plumbing">Plumbing</option>
                            <option value="Electrical">Electrical</option>
                            <option value="Appliances">Appliances</option>
                            <option value="Locks & Access">Locks &amp; Access</option>
                            <option value="General">General</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="res-ticket-room"
                            className="block text-[12px] font-semibold text-black"
                          >
                            Room
                          </label>
                          <select
                            id="res-ticket-room"
                            value={ticketRoom}
                            onChange={(e) =>
                              setTicketRoom(e.target.value as MaintenanceRoom)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-2.5 py-2 text-[13px] text-black focus:border-black focus:outline-none"
                          >
                            <option value="Kitchen">Kitchen</option>
                            <option value="Bathroom">Bathroom</option>
                            <option value="Bedroom">Bedroom</option>
                            <option value="Living area">Living area</option>
                            <option value="Balcony / Entrance">Balcony / Entrance</option>
                          </select>
                        </div>
                      </div>

                      {/* Row 2: Description */}
                      <div>
                        <label
                          htmlFor="res-ticket-desc"
                          className="block text-[12px] font-semibold text-black"
                        >
                          Describe the issue
                        </label>
                        <textarea
                          id="res-ticket-desc"
                          data-testid="resident-ticket-description"
                          rows={2}
                          placeholder="What stopped working, leaks, or details the contractor needs"
                          value={ticketDescription}
                          onChange={(e) => {
                            setTicketDescription(e.target.value);
                            if (ticketError) setTicketError(null);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13px] text-black focus:border-black focus:outline-none"
                        />
                      </div>

                      {/* Row 3: Preferred day + Availability */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="res-avail-day"
                            className="block text-[12px] font-semibold text-black"
                          >
                            Preferred day
                          </label>
                          <select
                            id="res-avail-day"
                            data-testid="resident-availability-day"
                            value={availabilityDay}
                            onChange={(e) => setAvailabilityDay(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-2.5 py-2 text-[13px] text-black focus:border-black focus:outline-none"
                          >
                            <option value="Today">Today</option>
                            <option value="Tomorrow">Tomorrow</option>
                            <option value="This week">This week</option>
                            <option value="Weekend">Weekend</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="res-avail-window"
                            className="block text-[12px] font-semibold text-black"
                          >
                            Your availability
                          </label>
                          <select
                            id="res-avail-window"
                            data-testid="resident-availability-window"
                            value={availabilityWindow}
                            onChange={(e) =>
                              setAvailabilityWindow(e.target.value as AvailabilityWindow)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-2.5 py-2 text-[13px] text-black focus:border-black focus:outline-none"
                          >
                            <option value="Morning (08:00–12:00)">Morning · 08–12</option>
                            <option value="Afternoon (12:00–17:00)">Afternoon · 12–17</option>
                            <option value="Anytime (08:00–17:00)">Anytime · 08–17</option>
                          </select>
                        </div>
                      </div>

                      {/* Row 4: Urgency + Photo/Video upload side by side */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <div className="text-[12px] font-semibold text-black">Urgency</div>
                          <div className="mt-1 grid grid-cols-2 gap-1.5">
                            {(['Standard', 'Urgent'] as const).map((level) => (
                              <button
                                key={level}
                                type="button"
                                onClick={() => setTicketUrgency(level)}
                                className={`min-h-[38px] rounded-lg border px-2 py-1 text-[12px] font-semibold text-black transition-colors ${
                                  ticketUrgency === level
                                    ? 'border-[#E5B200] bg-[#FFF9DB]'
                                    : 'border-[#D4D8DF] bg-white hover:border-black'
                                }`}
                              >
                                {level}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-[12px] font-semibold text-black">
                            Photo or video
                          </div>
                          <input
                            ref={ticketMediaInputRef}
                            type="file"
                            accept="image/*,video/*"
                            data-testid="resident-ticket-media-input"
                            onChange={handleTicketMediaChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            data-testid="resident-ticket-media-btn"
                            onClick={() => ticketMediaInputRef.current?.click()}
                            className="mt-1 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D4D8DF] bg-[#FAFAFC] px-2.5 py-1 text-[12px] font-semibold text-black transition-colors hover:border-[#FEC701]"
                          >
                            <Camera
                              className="h-3.5 w-3.5 shrink-0 text-[#E5B200]"
                              strokeWidth={2.2}
                            />
                            <span className="truncate">
                              {ticketMediaName ? ticketMediaName : 'Add photo / video'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        data-testid="resident-ticket-submit"
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#FEC701] px-4 py-2 text-[13.5px] font-bold text-black hover:bg-[#EBB800]"
                      >
                        Submit ticket
                      </button>
                    </form>
                  </section>
                </div>

                {/* RIGHT COLUMN: Track tickets — simplified scalloped stub with stacked deck */}
                <div
                  className={mobileMaintenancePane === 'tickets' ? 'block' : 'hidden md:block'}
                >
                  {activeTicket && (
                    <ResidentMaintenanceTicketCard
                      ticket={activeTicket}
                      totalTickets={portalState.tickets.length}
                      onConfirmSlot={handleConfirmSlot}
                      onOpenStack={
                        portalState.tickets.length > 1
                          ? () => setTicketStackOpen(true)
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>
            )}

            {/* SEND MESSAGE */}
            {activeAction === 'message' && (
              <div className="space-y-3.5">
                <section className="rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-[0_4px_16px_rgba(11,31,75,0.04)] sm:p-5">
                  {messageError && (
                    <div
                      role="alert"
                      className="mb-3 flex items-center gap-2 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3 py-2 text-[12.5px] font-medium text-black"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#E5B200]" />
                      <span>{messageError}</span>
                    </div>
                  )}
                  {messageSuccess && (
                    <div
                      data-testid="resident-message-success"
                      className="mb-3 flex items-center gap-2 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3 py-2 text-[12.5px] font-medium text-black"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5B200]" />
                      <span>{messageSuccess}</span>
                    </div>
                  )}

                  <form onSubmit={handleSendMessage} className="space-y-3">
                    <div>
                      <label
                        htmlFor="res-msg-subject"
                        className="block text-[12.5px] font-semibold text-black"
                      >
                        Topic
                      </label>
                      <select
                        id="res-msg-subject"
                        value={messageSubject}
                        onChange={(e) => setMessageSubject(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                      >
                        <option value="General inquiry">General inquiry</option>
                        <option value="Lease & billing">Lease &amp; billing</option>
                        <option value="Building access">Building access</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="res-msg-body"
                        className="block text-[12.5px] font-semibold text-black"
                      >
                        Message
                      </label>
                      <textarea
                        id="res-msg-body"
                        data-testid="resident-message-input"
                        rows={2}
                        placeholder="Write to your property manager"
                        value={messageBody}
                        onChange={(e) => {
                          setMessageBody(e.target.value);
                          if (messageError) setMessageError(null);
                        }}
                        className="mt-1 w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-[13.5px] text-black focus:border-black focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      data-testid="resident-message-submit"
                      className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#FEC701] px-4 py-2 text-[13.5px] font-bold text-black hover:bg-[#EBB800]"
                    >
                      Send message
                    </button>
                  </form>
                </section>

                <section className="rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-[0_4px_16px_rgba(11,31,75,0.04)]">
                  <h2 className="text-[13.5px] font-bold text-black">Recent messages</h2>
                  <div className="mt-2 divide-y divide-[#F0F2F5]">
                    {portalState.messages.slice(0, 3).map((m) => (
                      <div key={m.id} className="py-2.5 text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-black">{m.subject}</span>
                          <span className="text-[11px] text-black/55">{m.sentAt}</span>
                        </div>
                        <p className="mt-0.5 text-[12.5px] text-black/75">{m.body}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && activeAction === null && (
              <section className="rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_4px_16px_rgba(11,31,75,0.04)]">
                <div className="grid grid-cols-1 gap-3 text-[13.5px] sm:grid-cols-2">
                  <div>
                    <div className="text-[11.5px] font-medium text-black/60">Resident</div>
                    <div className="mt-0.5 font-semibold text-black">{residentFullName}</div>
                  </div>
                  <div>
                    <div className="text-[11.5px] font-medium text-black/60">Email</div>
                    <div className="mt-0.5 font-semibold text-black">
                      {data.verification.email || record.tenantEmail}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] font-medium text-black/60">Residence</div>
                    <div className="mt-0.5 font-semibold text-black">
                      {record.propertyName} · Unit {record.unitNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] font-medium text-black/60">Lease period</div>
                    <div className="mt-0.5 font-semibold text-black tabular-nums">
                      {record.leaseStart} – {record.leaseEnd}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 border-t border-[#F0F2F5] pt-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setLeaseModalOpen(true)}
                    className="flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-[#D4D8DF] bg-white px-4 py-2 text-[13.5px] font-semibold text-black hover:border-[#FEC701]"
                  >
                    View lease agreement
                  </button>
                  <button
                    type="button"
                    data-testid="resident-sign-out-btn"
                    onClick={onSignOut}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B1F4B] px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-[#132F6B]"
                  >
                    <LogOut className="h-4 w-4 text-[#FEC701]" strokeWidth={2.2} />
                    <span>Sign out</span>
                  </button>
                </div>
              </section>
            )}

            <ResidentFooter />
          </div>
        )}
      </main>

      {/* Fixed Bottom 4-Tab Bar with consistent Lantenn yellow active icons */}
      <nav
        aria-label="Resident navigation"
        data-testid="resident-bottom-nav"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E6E8EF] bg-white"
      >
        <div className="mx-auto grid h-[56px] max-w-[520px] grid-cols-4 items-center">
          {(
            [
              { id: 'home', label: 'Home', Icon: Home },
              { id: 'payments', label: 'Payments', Icon: Banknote },
              { id: 'maintenance', label: 'Maintenance', Icon: Wrench },
              { id: 'profile', label: 'Profile', Icon: User },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive =
              activeTab === id && (id !== 'home' || activeAction === null);
            return (
              <button
                key={id}
                type="button"
                data-testid={`resident-tab-${id}`}
                onClick={() => handleOpenTab(id)}
                className="relative flex h-full min-h-[44px] flex-col items-center justify-center gap-1 transition-colors"
              >
                <Icon
                  className={`h-[19px] w-[19px] transition-colors ${
                    isActive ? 'text-[#E5B200]' : 'text-[#9CA3AF]'
                  }`}
                  strokeWidth={isActive ? 2.4 : 1.9}
                />
                <span
                  className={`text-[10.5px] font-semibold leading-none ${
                    isActive ? 'text-black' : 'text-[#8C93A4]'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Ticket Stack Picker Popup — click any submitted ticket to view its progress */}
      {ticketStackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Track tickets"
          data-testid="maintenance-ticket-stack-modal"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[1px] sm:items-center"
        >
          <div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F0F2F5] px-5 py-3.5">
              <h2 className="font-display text-[16px] font-bold text-black">Track tickets</h2>
              <button
                type="button"
                aria-label="Close ticket stack"
                onClick={() => setTicketStackOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-black hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4 text-[#E5B200]" strokeWidth={2.4} />
              </button>
            </div>
            <div className="max-h-[60vh] divide-y divide-[#F0F2F5] overflow-y-auto p-2">
              {portalState.tickets.map((t, idx) => {
                const isSelected = idx === activeTicketIndex;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`stack-ticket-item-${t.ticketNumber}`}
                    onClick={() => {
                      setSelectedTicketId(t.id);
                      setTicketStackOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition-colors ${
                      isSelected ? 'bg-[#FFF9DB]' : 'hover:bg-[#F8F9FB]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-bold text-black">
                        {t.issueTitle}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#6B7280]">
                        <span className="font-mono tabular-nums">{t.ticketNumber}</span>
                        <span>·</span>
                        <span className="font-semibold text-[#0B1F4B]">
                          {getTicketActionHeading(t)}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#E5B200]" strokeWidth={2.4} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Actionable Notifications Modal — pressing any notification takes you directly to that screen */}
      {notificationsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          data-testid="resident-notifications-drawer"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[1px] sm:items-center"
        >
          <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F0F2F5] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#E5B200]" strokeWidth={2.3} />
                <h2 className="font-display text-[16px] font-bold text-black">Notifications</h2>
              </div>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setNotificationsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-black hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4 text-[#E5B200]" strokeWidth={2.4} />
              </button>
            </div>
            <div className="max-h-[60vh] divide-y divide-[#F0F2F5] overflow-y-auto p-2">
              {portalState.notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`notification-item-${item.id}`}
                  onClick={() => handleSelectNotification(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition-colors hover:bg-[#FFF9DB]/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!item.read && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full bg-[#FEC701]"
                        />
                      )}
                      <span
                        className={`truncate text-[13.5px] ${
                          item.read ? 'font-medium text-black/75' : 'font-bold text-black'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[12px] text-black/65">{item.detail}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[11px] text-black/50">{item.date}</span>
                    <ChevronRight className="h-4 w-4 text-[#E5B200]" strokeWidth={2.3} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Read-only signed Lease Agreement modal */}
      {leaseModalOpen && (
        <LeaseAgreementModal
          record={{ ...record, leaseStatus: 'signed' }}
          residentName={residentFullName}
          residentEmail={data.verification.email || record.tenantEmail}
          residentPhone={data.verification.mobilePhone || record.tenantPhone}
          leaseDocument={{
            ...data.leaseDocument,
            signed: true,
          }}
          mode="view"
          onClose={() => setLeaseModalOpen(false)}
          onUpdateResidentDetails={() => {}}
          onCompleteSignature={() => {}}
        />
      )}
    </div>
  );
}
