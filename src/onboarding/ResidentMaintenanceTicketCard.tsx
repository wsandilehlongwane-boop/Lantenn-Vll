import React from 'react';
import { Calendar, Check, CheckCircle2, ChevronRight, Clock, Paperclip } from 'lucide-react';
import {
  ResidentMaintenanceTicket,
  getTicketActionHeading,
} from './residentPortalState';

interface ResidentMaintenanceTicketCardProps {
  ticket: ResidentMaintenanceTicket;
  totalTickets: number;
  onConfirmSlot: (ticketId: string, slot: string) => void;
  onOpenStack?: () => void;
}

const BARCODE_WIDTHS = [
  2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 2, 3, 1, 1, 2,
  1, 3, 2, 1, 2, 1, 3, 1, 2, 1, 2,
];

export function ResidentMaintenanceTicketCard({
  ticket,
  totalTickets,
  onConfirmSlot,
  onOpenStack,
}: ResidentMaintenanceTicketCardProps) {
  const statusLabel = getTicketActionHeading(ticket);
  const hasStack = totalTickets > 1 && Boolean(onOpenStack);

  // Deterministic SVG barcode bars
  let xCursor = 10;
  const barcodeRects = BARCODE_WIDTHS.map((w, idx) => {
    const rect = { x: xCursor, width: w * 1.85, isBar: idx % 2 === 0 };
    xCursor += w * 2.2;
    return rect;
  });
  const barcodeTotalWidth = xCursor + 10;

  return (
    <div className="mx-auto w-full max-w-[336px] sm:max-w-[344px]">
      {/* Desktop shows "Track tickets" heading; mobile already shows the "Track tickets" tab above, so only the quiet switch link shows on mobile */}
      <div
        className={`mb-1.5 flex items-baseline gap-2 px-0.5 ${
          hasStack ? 'justify-end md:justify-between' : 'hidden md:flex md:justify-between'
        }`}
      >
        <h2
          data-testid="maintenance-ticket-action-heading"
          className="hidden font-display text-[16.5px] font-bold tracking-[-0.02em] text-black md:block"
        >
          Track tickets
        </h2>

        {hasStack && (
          <button
            type="button"
            data-testid="maintenance-stack-trigger"
            onClick={onOpenStack}
            className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-black/75 transition-colors hover:text-black"
          >
            <span className="tabular-nums">All tickets ({totalTickets})</span>
            <ChevronRight className="h-3.5 w-3.5 text-[#E5B200]" strokeWidth={2.5} />
          </button>
        )}
      </div>

      {/* Physical stacked deck — earlier tickets peek cleanly behind the front ticket */}
      <div className={`relative ${hasStack ? 'pt-2.5' : ''}`}>
        {hasStack && totalTickets >= 3 && (
          <button
            type="button"
            aria-label={`View all ${totalTickets} maintenance tickets`}
            onClick={onOpenStack}
            className="absolute left-5 right-5 top-0 z-0 h-6 rounded-t-[18px] border border-[#E5E7EB] bg-[#F1F3F8] transition-transform hover:-translate-y-0.5"
          />
        )}
        {hasStack && (
          <button
            type="button"
            aria-label={`Open ticket stack (${totalTickets} tickets)`}
            onClick={onOpenStack}
            className="absolute left-2.5 right-2.5 top-1 z-[1] h-6 rounded-t-[20px] border border-[#E2E6EE] bg-[#FAFAFC] shadow-xs transition-transform hover:-translate-y-0.5"
          />
        )}

        <article
          data-testid={`maintenance-ticket-${ticket.ticketNumber}`}
          className="relative z-10 w-full drop-shadow-[0_8px_20px_rgba(11,31,75,0.07)]"
        >
          <div className="relative overflow-hidden rounded-t-[20px] bg-white text-black">
            {/* Calm, compact header */}
            <div className="px-4 pb-2 pt-2.5 text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-[#FFCB02]">
                <img
                  src="/assets/resident-icon-maintenance.png"
                  alt="Maintenance ticket icon"
                  width={460}
                  height={380}
                  className="h-6 w-6 object-contain select-none pointer-events-none"
                />
              </div>
              <h3 className="mt-1 font-display text-[14.5px] font-bold tracking-[-0.02em] text-black">
                {ticket.issueTitle}
              </h3>
              <p className="text-[11px] font-medium text-[#6B7280]">{statusLabel}</p>
            </div>

            {/* Perforation 1 with semicircular punch notches */}
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="absolute -left-2.5 h-5 w-5 rounded-full bg-[#F6F7FB]"
              />
              <div className="mx-4 w-full border-t-[1.5px] border-dashed border-[#E2E6EE]" />
              <span
                aria-hidden="true"
                className="absolute -right-2.5 h-5 w-5 rounded-full bg-[#F6F7FB]"
              />
            </div>

            {/* Essential ticket body — clean, scannable, fits without scroll */}
            <div className="space-y-2 px-4 py-2.5">
              {/* Single crisp metadata row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#8C93A4]">
                    Ticket ID
                  </div>
                  <div className="font-mono text-[12px] font-bold text-black tabular-nums">
                    {ticket.ticketNumber}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#8C93A4]">
                    Area
                  </div>
                  <div className="text-[12px] font-bold text-black">
                    {ticket.room} · {ticket.category}
                  </div>
                </div>
              </div>

              {ticket.mediaAttachmentName && (
                <div className="flex items-center gap-1.5 text-[11px] text-[#4B5563]">
                  <Paperclip className="h-3 w-3 shrink-0 text-[#E5B200]" strokeWidth={2.2} />
                  <span className="truncate">{ticket.mediaAttachmentName}</span>
                </div>
              )}

              {/* Simplified 1-line progress timeline */}
              <ol
                data-testid={`ticket-timeline-${ticket.ticketNumber}`}
                className="space-y-1.5 border-t border-[#F0F2F5] pt-2"
              >
                {ticket.updates.map((step, index) => {
                  const isLast = index === ticket.updates.length - 1;
                  return (
                    <li key={step.id} className="relative flex items-center gap-2">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[7px] top-3.5 h-[12px] w-[1.5px] bg-[#E5E7EB]"
                        />
                      )}
                      <span
                        className={`flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full ${
                          step.state === 'completed'
                            ? 'bg-[#FEC701] text-black'
                            : step.state === 'action_required'
                            ? 'border-2 border-[#E5B200] bg-[#FFF9DB] text-[#B88600]'
                            : 'border border-[#CBD5E1] bg-white text-[#9CA3AF]'
                        }`}
                      >
                        {step.state === 'completed' ? (
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        ) : (
                          <Clock className="h-2.5 w-2.5" strokeWidth={2.5} />
                        )}
                      </span>
                      <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                        <span className="truncate text-[11.5px] font-semibold text-black">
                          {step.label}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#8C93A4] tabular-nums">
                          {step.timestamp}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Interactive contractor availability confirmation directly inside the ticket */}
              {ticket.contractor && (
                <div
                  data-testid={`ticket-contractor-box-${ticket.ticketNumber}`}
                  className={`rounded-xl border p-2 ${
                    ticket.contractor.confirmedSlot
                      ? 'border-[#D1FAE5] bg-[#F0FDF4]'
                      : 'border-[#F2C94C] bg-[#FFF9DB]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-black">
                    <Calendar className="h-3 w-3 shrink-0 text-[#E5B200]" strokeWidth={2.3} />
                    <span>{ticket.contractor.companyName}</span>
                  </div>

                  {ticket.contractor.confirmedSlot ? (
                    <div
                      data-testid={`ticket-slot-confirmed-${ticket.ticketNumber}`}
                      className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#166534]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#E5B200]" />
                      <span>Confirmed · {ticket.contractor.confirmedSlot}</span>
                    </div>
                  ) : (
                    <div className="mt-1 space-y-1">
                      {ticket.contractor.proposedSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          data-testid={`confirm-slot-btn-${ticket.ticketNumber}`}
                          onClick={() => onConfirmSlot(ticket.id, slot)}
                          className="flex min-h-[30px] w-full items-center justify-between rounded-lg border border-[#E5B200]/50 bg-white px-2.5 py-1 text-left text-[11px] font-semibold text-black transition-colors hover:border-[#0B1F4B]"
                        >
                          <span className="tabular-nums">{slot}</span>
                          <span className="text-[10.5px] font-bold text-[#0B1F4B]">Confirm</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Perforation 2 above barcode */}
            <div className="relative flex items-center">
              <div className="mx-4 w-full border-t-[1.5px] border-dashed border-[#E2E6EE]" />
            </div>

            {/* Compact Ticket Barcode */}
            <div className="px-4 pb-2 pt-1.5 text-center">
              <svg
                aria-label={`Ticket barcode ${ticket.barcodeDigits}`}
                viewBox={`0 0 ${barcodeTotalWidth} 24`}
                className="mx-auto h-[22px] w-[152px] max-w-full"
              >
                {barcodeRects.map((bar, i) =>
                  bar.isBar ? (
                    <rect
                      key={i}
                      x={bar.x}
                      y={1}
                      width={bar.width}
                      height={22}
                      fill="#111827"
                    />
                  ) : null
                )}
              </svg>
              <div className="mt-0.5 font-mono text-[9px] tracking-[0.22em] text-[#4B5563] tabular-nums">
                {ticket.barcodeDigits}
              </div>
            </div>
          </div>

          {/* Scalloped ticket-stub bottom edge */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 10"
            preserveAspectRatio="none"
            className="block h-[9px] w-full"
          >
            <path
              d="M0,0 L400,0 L400,10 C394,10 391,2.5 385,2.5 C379,2.5 376,10 370,10 C364,10 361,2.5 355,2.5 C349,2.5 346,10 340,10 C334,10 331,2.5 325,2.5 C319,2.5 316,10 310,10 C304,10 301,2.5 295,2.5 C289,2.5 286,10 280,10 C274,10 271,2.5 265,2.5 C259,2.5 256,10 250,10 C244,10 241,2.5 235,2.5 C229,2.5 226,10 220,10 C214,10 211,2.5 205,2.5 C199,2.5 196,10 190,10 C184,10 181,2.5 175,2.5 C169,2.5 166,10 160,10 C154,10 151,2.5 145,2.5 C139,2.5 136,10 130,10 C124,10 121,2.5 115,2.5 C109,2.5 106,10 100,10 C94,10 91,2.5 85,2.5 C79,2.5 76,10 70,10 C64,10 61,2.5 55,2.5 C49,2.5 46,10 40,10 C34,10 31,2.5 25,2.5 C19,2.5 16,10 10,10 C4,10 2,2.5 0,2.5 Z"
              fill="#FFFFFF"
            />
          </svg>
        </article>
      </div>
    </div>
  );
}
