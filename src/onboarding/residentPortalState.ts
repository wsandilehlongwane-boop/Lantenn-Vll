import { TenantRegistrationRecord } from './types';

export interface ResidentPaymentEntry {
  id: string;
  date: string;
  reference: string;
  amountZar: number;
  method: 'Ozow Instant EFT';
  status: 'Paid';
}

export interface ProofOfPaymentPdf {
  fileName: string;
  uploadedAt: string;
  reference: string;
}

export type MaintenanceCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Appliances'
  | 'Locks & Access'
  | 'General';

export type MaintenanceRoom =
  | 'Kitchen'
  | 'Bathroom'
  | 'Bedroom'
  | 'Living area'
  | 'Balcony / Entrance';

export type AvailabilityWindow =
  | 'Morning (08:00–12:00)'
  | 'Afternoon (12:00–17:00)'
  | 'Anytime (08:00–17:00)';

export interface TicketTimelineUpdate {
  id: string;
  label: string;
  detail: string;
  timestamp: string;
  state: 'completed' | 'action_required' | 'pending';
}

export interface ResidentMaintenanceTicket {
  id: string;
  ticketNumber: string;
  barcodeDigits: string;
  issueTitle: string;
  category: MaintenanceCategory;
  room: MaintenanceRoom;
  description: string;
  urgency: 'Standard' | 'Urgent';
  availabilityDay: string;
  availabilityWindow: AvailabilityWindow;
  mediaAttachmentName?: string | null;
  status:
    | 'Ticket issued'
    | 'Approved by maintenance'
    | 'Contractor assigned'
    | 'Visit confirmed'
    | 'Completed';
  createdAt: string;
  contractor?: {
    companyName: string;
    technicianName: string;
    proposedSlots: string[];
    confirmedSlot: string | null;
  };
  updates: TicketTimelineUpdate[];
}

export interface ResidentMessageEntry {
  id: string;
  sender: 'resident' | 'management';
  subject: string;
  body: string;
  sentAt: string;
}

export type ResidentNotificationTarget =
  | { type: 'maintenance'; ticketId?: string }
  | { type: 'payments' }
  | { type: 'lease' }
  | { type: 'message' };

export interface ResidentNotificationItem {
  id: string;
  title: string;
  detail: string;
  date: string;
  read: boolean;
  target: ResidentNotificationTarget;
}

export interface ResidentPortalState {
  currentBalanceZar: number;
  rentPaidThisMonth: boolean;
  proofOfPaymentPdf: ProofOfPaymentPdf | null;
  payments: ResidentPaymentEntry[];
  tickets: ResidentMaintenanceTicket[];
  messages: ResidentMessageEntry[];
  notifications: ResidentNotificationItem[];
}

/**
 * Formats South African Rand with comma thousands separator and cents (e.g. R 14,500.00).
 */
export function formatSaCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const negative = safe < 0;
  const fixed = Math.abs(safe).toFixed(2);
  const [whole, cents] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}R ${withCommas}.${cents}`;
}

/**
 * Concise status label for a maintenance ticket.
 */
export function getTicketActionHeading(ticket: ResidentMaintenanceTicket): string {
  if (ticket.status === 'Contractor assigned' && ticket.contractor && !ticket.contractor.confirmedSlot) {
    return 'Confirm availability';
  }
  if (ticket.status === 'Visit confirmed') {
    return 'Visit confirmed';
  }
  if (ticket.status === 'Completed') {
    return 'Completed';
  }
  if (ticket.status === 'Approved by maintenance') {
    return 'Contractor dispatch';
  }
  return 'Awaiting approval';
}

function buildIssueTitle(room: MaintenanceRoom, description: string): string {
  const trimmed = description.trim();
  const short = trimmed.length > 40 ? `${trimmed.slice(0, 40).trim()}…` : trimmed;
  return `${room} · ${short}`;
}

export function createInitialResidentPortalState(
  record: TenantRegistrationRecord
): ResidentPortalState {
  const dueAmount = record.currentBalanceZar > 0 ? record.currentBalanceZar : record.monthlyRentZar;

  return {
    currentBalanceZar: dueAmount,
    rentPaidThisMonth: false,
    proofOfPaymentPdf: null,
    payments: [],
    tickets: [
      {
        id: 'ticket-seed-1',
        ticketNumber: 'MNT-2026-0418',
        barcodeDigits: '2026041840219',
        issueTitle: 'Kitchen · Cold water mixer tap dripping',
        category: 'Plumbing',
        room: 'Kitchen',
        description: 'Cold water mixer tap under kitchen sink dripping steadily into cupboard.',
        urgency: 'Standard',
        availabilityDay: 'Tomorrow',
        availabilityWindow: 'Morning (08:00–12:00)',
        mediaAttachmentName: null,
        status: 'Contractor assigned',
        createdAt: '25 Dec 2026 · 09:40',
        contractor: {
          companyName: 'Cape Flow Plumbing',
          technicianName: 'R. Jacobs',
          proposedSlots: ['Thu 26 Dec · 09:00–11:00', 'Fri 27 Dec · 13:00–15:00'],
          confirmedSlot: null,
        },
        updates: [
          {
            id: 'upd-1',
            label: 'Ticket issued',
            detail: 'Kitchen · Plumbing',
            timestamp: '09:40',
            state: 'completed',
          },
          {
            id: 'upd-2',
            label: 'Approved by maintenance',
            detail: 'Cleared for dispatch',
            timestamp: '10:05',
            state: 'completed',
          },
          {
            id: 'upd-3',
            label: 'Contractor assigned',
            detail: 'Cape Flow Plumbing',
            timestamp: '10:22',
            state: 'action_required',
          },
        ],
      },
      {
        id: 'ticket-seed-2',
        ticketNumber: 'MNT-2026-0392',
        barcodeDigits: '2026039240214',
        issueTitle: 'Bathroom · Extractor fan switch loose',
        category: 'Electrical',
        room: 'Bathroom',
        description: 'Wall switch for bathroom extractor fan is loose and only runs intermittently.',
        urgency: 'Standard',
        availabilityDay: 'This week',
        availabilityWindow: 'Afternoon (12:00–17:00)',
        mediaAttachmentName: null,
        status: 'Visit confirmed',
        createdAt: '18 Dec 2026 · 14:15',
        contractor: {
          companyName: 'SparkLine Electrical',
          technicianName: 'T. Mokoena',
          proposedSlots: ['Mon 29 Dec · 14:00–16:00'],
          confirmedSlot: 'Mon 29 Dec · 14:00–16:00',
        },
        updates: [
          {
            id: 'upd-s2-1',
            label: 'Ticket issued',
            detail: 'Bathroom · Electrical',
            timestamp: '14:15',
            state: 'completed',
          },
          {
            id: 'upd-s2-2',
            label: 'Approved by maintenance',
            detail: 'Cleared for dispatch',
            timestamp: '15:02',
            state: 'completed',
          },
          {
            id: 'upd-s2-3',
            label: 'Visit confirmed',
            detail: 'Mon 29 Dec · 14:00–16:00',
            timestamp: '16:10',
            state: 'completed',
          },
        ],
      },
    ],
    messages: [
      {
        id: 'msg-seed-1',
        sender: 'management',
        subject: `Welcome to ${record.propertyName}`,
        body: `Your resident portal for Unit ${record.unitNumber} is active. Message us here anytime.`,
        sentAt: 'Today',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Confirm availability — MNT-2026-0418',
        detail: 'Cape Flow Plumbing shared two available times.',
        date: 'Today',
        read: false,
        target: { type: 'maintenance', ticketId: 'ticket-seed-1' },
      },
      {
        id: 'notif-rent',
        title: `Rent due — ${formatSaCurrency(dueAmount)}`,
        detail: `Pay via Ozow or upload your proof of payment.`,
        date: 'Today',
        read: false,
        target: { type: 'payments' },
      },
      {
        id: 'notif-2',
        title: 'Lease linked to your account',
        detail: `${record.propertyName} · Unit ${record.unitNumber} (${record.leaseNumber})`,
        date: 'Today',
        read: true,
        target: { type: 'lease' },
      },
    ],
  };
}

export function recordResidentPayment(
  state: ResidentPortalState,
  input: { amountZar: number; unitNumber: string }
): ResidentPortalState {
  const cleanAmount = Math.max(0, Number(input.amountZar.toFixed(2)));
  if (cleanAmount <= 0) return state;

  const entry: ResidentPaymentEntry = {
    id: `pay-${Date.now()}`,
    date: new Date().toISOString().slice(0, 10),
    reference: `OZOW-${input.unitNumber}-${String(state.payments.length + 1).padStart(3, '0')}`,
    amountZar: cleanAmount,
    method: 'Ozow Instant EFT',
    status: 'Paid',
  };

  return {
    ...state,
    currentBalanceZar: 0,
    rentPaidThisMonth: true,
    payments: [entry, ...state.payments],
    notifications: [
      {
        id: `notif-pay-${Date.now()}`,
        title: 'Rent payment confirmed',
        detail: `${formatSaCurrency(cleanAmount)} received (${entry.reference})`,
        date: 'Just now',
        read: false,
        target: { type: 'payments' },
      },
      ...state.notifications,
    ],
  };
}

export function uploadResidentProofOfPayment(
  state: ResidentPortalState,
  input: { fileName: string; reference: string }
): ResidentPortalState {
  const cleanName = input.fileName.trim();
  if (!cleanName) return state;

  const nowTime = new Date().toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return {
    ...state,
    proofOfPaymentPdf: {
      fileName: cleanName,
      uploadedAt: `Today · ${nowTime}`,
      reference: input.reference,
    },
    notifications: [
      {
        id: `notif-pop-${Date.now()}`,
        title: 'Proof of payment submitted',
        detail: `${cleanName} uploaded for ${input.reference}.`,
        date: 'Just now',
        read: false,
        target: { type: 'payments' },
      },
      ...state.notifications,
    ],
  };
}

export function submitResidentMaintenanceTicket(
  state: ResidentPortalState,
  input: {
    category: MaintenanceCategory;
    room: MaintenanceRoom;
    description: string;
    urgency: 'Standard' | 'Urgent';
    availabilityDay: string;
    availabilityWindow: AvailabilityWindow;
    mediaAttachmentName?: string | null;
  }
): ResidentPortalState {
  const description = input.description.trim();
  if (!description) return state;

  const seq = 419 + state.tickets.length;
  const ticketNumber = `MNT-2026-0${seq}`;
  const barcodeDigits = `20260${seq}88210`;
  const ticketId = `ticket-${Date.now()}`;
  const nowTime = new Date().toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const ticket: ResidentMaintenanceTicket = {
    id: ticketId,
    ticketNumber,
    barcodeDigits,
    issueTitle: buildIssueTitle(input.room, description),
    category: input.category,
    room: input.room,
    description,
    urgency: input.urgency,
    availabilityDay: input.availabilityDay.trim() || 'Tomorrow',
    availabilityWindow: input.availabilityWindow,
    mediaAttachmentName: input.mediaAttachmentName?.trim() || null,
    status: 'Ticket issued',
    createdAt: `25 Dec 2026 · ${nowTime}`,
    updates: [
      {
        id: `upd-${Date.now()}-1`,
        label: 'Ticket issued',
        detail: `${input.room} · ${input.category}`,
        timestamp: nowTime,
        state: 'completed',
      },
      {
        id: `upd-${Date.now()}-2`,
        label: 'Awaiting maintenance approval',
        detail: `${input.availabilityDay} · ${input.availabilityWindow.split(' ')[0]}`,
        timestamp: nowTime,
        state: 'pending',
      },
    ],
  };

  return {
    ...state,
    tickets: [ticket, ...state.tickets],
    notifications: [
      {
        id: `notif-mnt-${Date.now()}`,
        title: `Ticket ${ticketNumber} issued`,
        detail: `${input.room} · ${input.category} sent to maintenance.`,
        date: 'Just now',
        read: false,
        target: { type: 'maintenance', ticketId },
      },
      ...state.notifications,
    ],
  };
}

export function confirmTicketContractorSlot(
  state: ResidentPortalState,
  ticketId: string,
  slot: string
): ResidentPortalState {
  const nowTime = new Date().toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  let updatedTicketNumber = '';

  const tickets = state.tickets.map((ticket) => {
    if (ticket.id !== ticketId || !ticket.contractor) return ticket;
    updatedTicketNumber = ticket.ticketNumber;

    const cleanedUpdates: TicketTimelineUpdate[] = ticket.updates.map((u) =>
      u.state === 'action_required' ? { ...u, state: 'completed' } : u
    );

    const hasConfirmedEntry = cleanedUpdates.some((u) => u.id.startsWith('upd-slot-'));
    const nextUpdates: TicketTimelineUpdate[] = hasConfirmedEntry
      ? cleanedUpdates.map((u) =>
          u.id.startsWith('upd-slot-')
            ? {
                ...u,
                detail: slot,
                timestamp: nowTime,
              }
            : u
        )
      : [
          ...cleanedUpdates,
          {
            id: `upd-slot-${Date.now()}`,
            label: 'Visit confirmed',
            detail: slot,
            timestamp: nowTime,
            state: 'completed',
          },
        ];

    return {
      ...ticket,
      status: 'Visit confirmed' as const,
      contractor: {
        ...ticket.contractor,
        confirmedSlot: slot,
      },
      updates: nextUpdates,
    };
  });

  if (!updatedTicketNumber) return state;

  return {
    ...state,
    tickets,
    notifications: [
      {
        id: `notif-slot-${Date.now()}`,
        title: `Visit confirmed — ${updatedTicketNumber}`,
        detail: `${slot} sent to maintenance team.`,
        date: 'Just now',
        read: false,
        target: { type: 'maintenance', ticketId },
      },
      ...state.notifications,
    ],
  };
}

export function sendResidentMessage(
  state: ResidentPortalState,
  input: { subject: string; body: string }
): ResidentPortalState {
  const body = input.body.trim();
  if (!body) return state;

  const msg: ResidentMessageEntry = {
    id: `msg-${Date.now()}`,
    sender: 'resident',
    subject: input.subject.trim() || 'General inquiry',
    body,
    sentAt: 'Just now',
  };

  return {
    ...state,
    messages: [msg, ...state.messages],
  };
}

export function markResidentNotificationRead(
  state: ResidentPortalState,
  notificationId: string
): ResidentPortalState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    ),
  };
}

export function getTimeOfDayGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
