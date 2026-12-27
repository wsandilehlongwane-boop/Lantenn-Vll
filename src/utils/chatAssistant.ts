import {
  BankAccountDetails,
  MaintenanceRequest,
  Property,
  RentInvoice,
  Tenant,
} from '../types/lantenn';
import { formatZAR, getBankAccountForProperty } from './portfolioMath';

export interface AfterHoursAssistantContext {
  tenant: Tenant | undefined;
  property: Property | undefined;
  invoices: RentInvoice[];
  maintenanceRequests: MaintenanceRequest[];
  bankAccounts: BankAccountDetails[];
  contractorsById: Map<string, string>;
  currentMonthLabel: string;
  landlordName: string;
}

export interface AfterHoursReplyResult {
  handled: boolean;
  topic: 'maintenance' | 'rent' | 'lease' | 'escalate';
  replyText: string;
  needsLandlordReply: boolean;
}

const MAINTENANCE_KEYWORDS = [
  'maintenance',
  'repair',
  'ticket',
  'plumber',
  'plumbing',
  'leak',
  'leaking',
  'drip',
  'dripping',
  'tap',
  'sink',
  'pipe',
  'geyser',
  'aircon',
  'air con',
  'cooling',
  'electric',
  'electrician',
  'light',
  'door',
  'window',
  'intercom',
  'contractor',
  'broken',
  'fix',
  'fixed',
];

const RENT_KEYWORDS = [
  'rent',
  'balance',
  'owe',
  'owed',
  'owing',
  'paid',
  'payment',
  'eft',
  'bank',
  'account',
  'reference',
  'invoice',
  'receipt',
  'pop',
  'proof',
  'due',
];

const LEASE_KEYWORDS = [
  'lease',
  'contract',
  'renew',
  'renewal',
  'expire',
  'expires',
  'end date',
  'ends',
  'deposit',
  'notice',
  'move out',
  'moving out',
  'agreement',
];

// Requests that require personal landlord judgement even if a keyword overlaps
const ESCALATION_OVERRIDE_KEYWORDS = [
  'pet',
  'dog',
  'cat',
  'discount',
  'reduce',
  'reduction',
  'sublet',
  'sub-let',
  'airbnb',
  'guest',
  'parking',
  'paint',
  'renovate',
  'neighbour',
  'neighbor',
  'noise',
  'complaint',
  'late extension',
  'extension',
  'payment plan',
  'installment',
  'instalment',
  'cancel',
  'break lease',
  'terminate',
];

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

export function evaluateAfterHoursReply(
  incomingText: string,
  ctx: AfterHoursAssistantContext
): AfterHoursReplyResult {
  const normalized = incomingText.trim().toLowerCase();
  const firstName = ctx.tenant?.fullName.split(' ')[0] || 'there';

  // Always hand off discretionary / out-of-scope requests to the landlord
  if (includesAny(normalized, ESCALATION_OVERRIDE_KEYWORDS)) {
    return {
      handled: false,
      topic: 'escalate',
      needsLandlordReply: true,
      replyText: `Hi ${firstName}, thanks for messaging on WhatsApp. Because it's after hours and this needs ${ctx.landlordName}'s personal approval, I've flagged your message so ${ctx.landlordName} can reply directly to you here.`,
    };
  }

  // 1. Maintenance ticket update
  if (includesAny(normalized, MAINTENANCE_KEYWORDS)) {
    const tenantTickets = ctx.maintenanceRequests.filter(
      (req) =>
        (ctx.tenant && req.tenantId === ctx.tenant.id) ||
        (ctx.tenant &&
          req.propertyId === ctx.tenant.propertyId &&
          req.unitLabel.toLowerCase() === ctx.tenant.unitLabel.toLowerCase())
    );
    const openTickets = tenantTickets.filter(
      (req) => req.stage !== 'Completed' && req.stage !== 'Closed'
    );

    if (openTickets.length > 0) {
      const latest = openTickets[0];
      const contractorName = latest.contractorId
        ? ctx.contractorsById.get(latest.contractorId)
        : undefined;
      const contractorLine = contractorName
        ? ` Assigned to ${contractorName}.`
        : ` ${ctx.landlordName} is assigning a contractor next.`;

      return {
        handled: true,
        topic: 'maintenance',
        needsLandlordReply: false,
        replyText: `Hi ${firstName} (after-hours update): Your ticket "${latest.title}" (${latest.unitLabel}) is currently "${latest.stage}".${contractorLine} Reply if it's an emergency and I'll alert ${ctx.landlordName}.`,
      };
    }

    return {
      handled: true,
      topic: 'maintenance',
      needsLandlordReply: false,
      replyText: `Hi ${firstName} (after-hours update): I don't see an open maintenance ticket for ${ctx.tenant?.unitLabel ?? 'your unit'} right now. Send a quick description and photo here and ${ctx.landlordName} will log it first thing.`,
    };
  }

  // 2. Rent balance, due date, reference, or bank details
  if (includesAny(normalized, RENT_KEYWORDS)) {
    const currentInv = ctx.invoices.find(
      (inv) =>
        ctx.tenant && inv.tenantId === ctx.tenant.id && inv.month === ctx.currentMonthLabel
    );
    const bank = ctx.property
      ? getBankAccountForProperty(ctx.property, ctx.bankAccounts)
      : ctx.bankAccounts[0];

    if (currentInv) {
      const remaining = Math.max(0, currentInv.amount - currentInv.amountPaid);
      if (remaining === 0) {
        return {
          handled: true,
          topic: 'rent',
          needsLandlordReply: false,
          replyText: `Hi ${firstName} (after-hours update): Your ${ctx.currentMonthLabel} rent of ${formatZAR(currentInv.amount)} (ref ${currentInv.reference}) is confirmed as Paid. Thank you!`,
        };
      }

      const bankSnippet = bank
        ? ` EFT to ${bank.bankName.split(' (')[0]} acc ${bank.accountNumber} (ref ${currentInv.reference}).`
        : ` Use reference ${currentInv.reference}.`;

      return {
        handled: true,
        topic: 'rent',
        needsLandlordReply: false,
        replyText: `Hi ${firstName} (after-hours update): Your ${ctx.currentMonthLabel} rent balance is ${formatZAR(remaining)} (due ${currentInv.dueDate}).${bankSnippet}`,
      };
    }

    return {
      handled: true,
      topic: 'rent',
      needsLandlordReply: false,
      replyText: `Hi ${firstName} (after-hours update): Your monthly rent is ${formatZAR(ctx.tenant?.monthlyRent ?? 0)}. Let me know if you need your latest invoice resent.`,
    };
  }

  // 3. Lease dates, renewal, or deposit details
  if (includesAny(normalized, LEASE_KEYWORDS) && ctx.tenant) {
    return {
      handled: true,
      topic: 'lease',
      needsLandlordReply: false,
      replyText: `Hi ${firstName} (after-hours update): Your ${ctx.tenant.unitLabel} lease runs from ${ctx.tenant.leaseStart} to ${ctx.tenant.leaseEnd} (${ctx.tenant.leaseStatus}). Your deposit of ${formatZAR(ctx.tenant.depositAmount)} is ${ctx.tenant.depositStatus.toLowerCase()}. ${ctx.landlordName} can send renewal terms whenever you're ready.`,
    };
  }

  // 4. Anything else outside simple portal queries -> escalate to landlord
  return {
    handled: false,
    topic: 'escalate',
    needsLandlordReply: true,
    replyText: `Hi ${firstName}, thanks for your WhatsApp message. It's currently after hours — I've passed this straight to ${ctx.landlordName} so they can reply to you directly.`,
  };
}
