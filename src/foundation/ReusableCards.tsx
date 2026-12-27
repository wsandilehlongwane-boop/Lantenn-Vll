import React, { useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
} from 'lucide-react';
import { LantennLogo } from '../components/LantennLogo';
import {
  FoundationSectionId,
  HubShowcaseCard,
  ImportantDateItem,
  SavedRecord,
} from './navigation';

interface FoundationCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'default' | 'none';
}

export function FoundationCard({
  children,
  className = '',
  padding = 'default',
}: FoundationCardProps) {
  return (
    <section
      className={`rounded-2xl border border-[#DCE1E8] bg-white ${
        padding === 'default' ? 'p-6' : ''
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function DueDateTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-[5px] bg-[#DDF0FF] px-2 py-0.5 text-[11px] font-semibold tracking-tight text-[#142B6F] tabular-nums">
      Due {label}
    </span>
  );
}

interface HubWelcomeBannerProps {
  imageUrl: string;
  imageAlt: string;
  heading: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

export function HubWelcomeBanner({
  imageUrl,
  imageAlt,
  heading,
  description,
  actionLabel,
  onAction,
}: HubWelcomeBannerProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCE1E8] bg-white">
      <div className="flex flex-col md:flex-row">
        <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#142B6F] md:h-auto md:w-[34%] md:min-h-[176px]">
          <img
            src={imageUrl}
            alt={imageAlt}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex flex-1 flex-col justify-center px-6 py-6 md:px-8">
          <h2 className="font-display text-[18px] font-bold tracking-tight text-[#1D2533]">
            {heading}
          </h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#5B6777]">
            {description}
          </p>
          <div className="mt-4">
            <button
              type="button"
              onClick={onAction}
              className="text-[13px] font-semibold text-[#142B6F] underline decoration-[#142B6F]/40 underline-offset-4 transition-colors hover:text-[#0C1A4B] hover:decoration-[#142B6F]"
            >
              {actionLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface HorizontalCardCarouselProps {
  title: string;
  cards: HubShowcaseCard[];
  savedIds: Set<string>;
  onToggleSave: (item: SavedRecord) => void;
  onSelectCard: (card: HubShowcaseCard) => void;
}

export function HorizontalCardCarousel({
  title,
  cards,
  savedIds,
  onToggleSave,
  onSelectCard,
}: HorizontalCardCarouselProps) {
  const pageSize = 3;
  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  const [page, setPage] = useState(0);

  const safePage = page >= totalPages ? 0 : page;
  const visibleCards = cards.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const handleNext = () => setPage((p) => (p + 1) % totalPages);
  const handlePrev = () => setPage((p) => (p - 1 + totalPages) % totalPages);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-[17px] font-bold tracking-tight text-[#1D2533]">
          {title}
        </h3>
        {totalPages > 1 && (
          <span className="text-[12px] font-medium text-[#7C8798] tabular-nums">
            Page {safePage + 1} of {totalPages}
          </span>
        )}
      </div>

      <div className="relative">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {visibleCards.map((card) => (
              <article
                key={card.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#DCE1E8] bg-white p-6 transition-colors hover:border-[#B6C4D8]"
              >
                <div>
                  <h4 className="font-display text-[16px] font-bold leading-snug text-[#1D2533]">
                    {card.title}
                  </h4>
                  <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#5B6777]">
                    {card.summary}
                  </p>

                  <div className="mt-5 space-y-2.5 text-[13px] text-[#333F4F]">
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-4 w-4 shrink-0 text-[#142B6F]" strokeWidth={1.7} />
                      <span className="truncate">{card.meta1}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 shrink-0 text-[#142B6F]" strokeWidth={1.7} />
                      <span className="truncate tabular-nums">{card.meta2}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-[#142B6F]" strokeWidth={1.7} />
                      <span className="truncate font-mono text-[12px] text-[#5B6777]">
                        {card.meta3}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectCard(card)}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1D2533] transition-colors hover:text-[#142B6F]"
                  >
                    <span>{card.ctaLabel}</span>
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </article>
          ))}
        </div>

        {totalPages > 1 && (
          <>
            {safePage > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous cards"
                className="flyout-shadow absolute -left-3.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#DCE1E8] bg-white text-[#1D2533] transition-colors hover:border-[#142B6F] hover:text-[#142B6F] md:flex"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next cards"
              className="flyout-shadow absolute -right-3.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#DCE1E8] bg-white text-[#1D2533] transition-colors hover:border-[#142B6F] hover:text-[#142B6F] md:flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPage(idx)}
              aria-label={`Show slide ${idx + 1}`}
              className={`h-2.5 w-2.5 rounded-full transition-colors ${
                idx === safePage
                  ? 'bg-[#142B6F]'
                  : 'border border-[#94A3B8] bg-white hover:border-[#142B6F]'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface ImportantDateRowProps {
  item: ImportantDateItem;
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
}

export function ImportantDateRow({ item, onNavigate }: ImportantDateRowProps) {
  return (
    <button
      type="button"
      onClick={() => onNavigate(item.section, item.subView)}
      className="group flex w-full items-center gap-4 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[#F5F6F8]"
    >
      <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-[#F5F6F8] py-1.5 text-center group-hover:bg-white">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5B6777]">
          {item.monthShort}
        </span>
        <span className="font-display text-[17px] font-bold leading-tight text-[#1D2533] tabular-nums">
          {item.dayNumber}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-[#1D2533] group-hover:text-[#142B6F]">
            {item.title}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#5B6777] transition-transform group-hover:translate-x-0.5 group-hover:text-[#142B6F]" />
        </div>
        <p className="mt-0.5 truncate text-[12px] text-[#7C8798]">{item.subtitle}</p>
      </div>
    </button>
  );
}

export function FoundationFooter() {
  return (
    <footer className="mt-14 pb-10 pt-4">
      <div className="mx-auto max-w-[1060px] px-4">
        <div className="flex items-center gap-6">
          <div className="h-px flex-1 bg-[#DCE1E8]" />
          <div className="flex items-center justify-center rounded-full bg-white px-4 py-1.5 shadow-[0_1px_4px_rgba(16,29,53,0.06)]">
            <LantennLogo variant="black" className="h-[18px]" />
          </div>
          <div className="h-px flex-1 bg-[#DCE1E8]" />
        </div>
        <p className="mt-4 text-center text-[12px] text-[#7C8798]">
          © 2026 Lantenn. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
