import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  LayoutGrid,
  List,
  MoreHorizontal,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { formatZar } from '../service';
import { AuditEvent, DocumentRecord } from '../types';

export interface ProfileSectionItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function DualAxisProfile({
  entityName,
  entityIdLabel,
  entitySubline,
  initials,
  statusLabel,
  backLabel,
  onBack,
  primaryAction,
  overflowActions,
  sections,
  activeSectionId,
  onSectionChange,
  subTabs,
  activeSubTabId,
  onSubTabChange,
  children,
}: {
  entityName: string;
  entityIdLabel: string;
  entitySubline: string;
  initials: string;
  statusLabel?: string;
  backLabel: string;
  onBack: () => void;
  primaryAction?: { label: string; onClick: () => void };
  overflowActions?: Array<{ label: string; onClick: () => void }>;
  sections: ProfileSectionItem[];
  activeSectionId: string;
  onSectionChange: (id: string) => void;
  subTabs?: Array<{ id: string; label: string; count?: number }>;
  activeSubTabId?: string;
  onSubTabChange?: (id: string) => void;
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
      <div className="flex flex-col lg:flex-row">
        {/* Secondary Left Sub-Nav (Workday Worker Profile Pattern) */}
        <aside className="w-full shrink-0 border-b border-[#E6E9EF] bg-[#FAFBFD] lg:w-[236px] lg:border-b-0 lg:border-r">
          <div className="border-b border-[#E6E9EF] p-4">
            <button
              type="button"
              onClick={onBack}
              className="mb-3 text-[11px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
            >
              ← {backLabel}
            </button>

            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#142B6F] font-display text-sm font-bold text-[#FFD601]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-bold text-[#101D35]">{entityName}</h1>
                  <p className="truncate font-mono text-[11px] text-[#5F6B7A]">{entityIdLabel}</p>
                </div>
              </div>

              {overflowActions && overflowActions.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Entity actions"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCE1EA] bg-white text-[#475467] hover:text-[#101D35] cursor-pointer"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 top-8 z-30 w-44 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white py-1 shadow-lg">
                      {overflowActions.map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            act.onClick();
                          }}
                          className="block w-full px-3 py-2 text-left text-xs font-medium text-[#101D35] hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <p className="mt-2.5 text-[11px] text-[#5F6B7A]">{entitySubline}</p>
            {statusLabel && (
              <p className="mt-1 text-[11px] font-semibold text-[#15803D]">{statusLabel}</p>
            )}

            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="mt-3 h-8 w-full rounded-lg bg-[#F5B81D] px-3 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
              >
                {primaryAction.label}
              </button>
            )}
          </div>

          {/* Left Section Rail */}
          <nav className="flex overflow-x-auto p-2 lg:block lg:space-y-0.5" aria-label="Profile sections">
            {sections.map((sec) => {
              const active = sec.id === activeSectionId;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onSectionChange(sec.id)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors lg:w-full cursor-pointer ${
                    active
                      ? 'bg-[#142B6F] text-white'
                      : 'text-[#475467] hover:bg-[#EEF2F7] hover:text-[#101D35]'
                  }`}
                >
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    {sec.icon}
                    <span>{sec.label}</span>
                  </span>
                  {sec.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#FFD601]' : 'text-[#6B7686]'
                      }`}
                    >
                      {sec.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Content Canvas with Top Horizontal Sub-Tabs */}
        <div className="min-w-0 flex-1 bg-white">
          {subTabs && subTabs.length > 0 && onSubTabChange && (
            <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E6E9EF] px-5">
              {subTabs.map((tab) => {
                const active = tab.id === activeSubTabId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSubTabChange(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-[#142B6F] after:absolute after:inset-x-1 after:bottom-0 after:h-[2.5px] after:bg-[#142B6F]'
                        : 'text-[#5F6B7A] hover:text-[#101D35]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="font-mono text-[11px] text-[#6B7686] tabular-nums">
                        ({tab.count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="p-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Workday Monthly Totals Band ("Tenant Cost" vs "Owner / Building Cost" + View as Grid toggle)
 */
export function MonthlyTotalsBand({
  leftLabel,
  leftAmountZar,
  rightLabel,
  rightAmountZar,
  viewAsGrid,
  onToggleView,
}: {
  leftLabel: string;
  leftAmountZar: number;
  rightLabel: string;
  rightAmountZar: number;
  viewAsGrid: boolean;
  onToggleView: () => void;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E0E0E0] bg-[#FAFBFD] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">
            {leftLabel}
          </p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#101D35] tabular-nums">
            {formatZar(leftAmountZar, true)}
            <span className="ml-1 text-[11px] font-normal text-[#6B7686]">/ mo</span>
          </p>
        </div>
        <div className="hidden sm:block h-8 w-px bg-[#DCE1EA]" />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">
            {rightLabel}
          </p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#142B6F] tabular-nums">
            {formatZar(rightAmountZar, true)}
            <span className="ml-1 text-[11px] font-normal text-[#6B7686]">/ mo</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleView}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE1EA] bg-white px-3 text-xs font-semibold text-[#101D35] hover:border-[#142B6F] cursor-pointer self-start sm:self-auto"
      >
        {viewAsGrid ? <List className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />}
        <span>{viewAsGrid ? 'View as Cards' : 'View as Grid'}</span>
      </button>
    </div>
  );
}

export interface ServiceCoverageCardItem {
  id: string;
  title: string;
  provider: string;
  monthlyCostZar: number;
  ownerShareZar: number;
  coverageSummary: string;
  allocationDetail: string;
  status: string;
}

/**
 * Workday 3-Card Horizontal Service & Coverage Row (or grid toggle)
 */
export function ServiceCoverageRow({
  items,
  asGrid = false,
}: {
  items: ServiceCoverageCardItem[];
  asGrid?: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (asGrid) {
    return (
      <div className="overflow-x-auto rounded-xl border border-[#E0E0E0]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-semibold text-[#5F6B7A]">
              <th className="px-3.5 py-2.5">Service / Coverage</th>
              <th className="px-3.5 py-2.5">Provider</th>
              <th className="px-3.5 py-2.5">Coverage / Allocation</th>
              <th className="px-3.5 py-2.5 text-right">Tenant / mo</th>
              <th className="px-3.5 py-2.5 text-right">Building / mo</th>
              <th className="px-3.5 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF1F6]">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-[#FAFBFD]">
                <td className="px-3.5 py-2.5 font-semibold text-[#101D35]">{item.title}</td>
                <td className="px-3.5 py-2.5 text-[#5F6B7A]">{item.provider}</td>
                <td className="px-3.5 py-2.5 text-[#334155]">{item.coverageSummary}</td>
                <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums">
                  {formatZar(item.monthlyCostZar, true)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono text-[#142B6F] tabular-nums">
                  {formatZar(item.ownerShareZar, true)}
                </td>
                <td className="px-3.5 py-2.5 font-medium text-[#15803D]">{item.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
      {items.map((item) => {
        const isOpen = expandedId === item.id;
        return (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-[#E0E0E0] bg-white p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-[#101D35]">{item.title}</h3>
                <span className="text-[11px] font-semibold text-[#15803D]">{item.status}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#5F6B7A]">{item.provider}</p>

              <div className="mt-3 flex items-baseline justify-between border-t border-[#F1F4F8] pt-3">
                <span className="text-[11px] text-[#5F6B7A]">Cost / Month</span>
                <span className="font-mono text-sm font-bold text-[#101D35] tabular-nums">
                  {formatZar(item.monthlyCostZar, true)}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#334155]">{item.coverageSummary}</p>

              {isOpen && (
                <div className="mt-2.5 rounded-lg bg-[#F8FAFC] p-2.5 text-[11px] text-[#475467]">
                  <p>{item.allocationDetail}</p>
                  <p className="mt-1 font-mono text-[#142B6F]">
                    Building Share: {formatZar(item.ownerShareZar, true)}/mo
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpandedId(isOpen ? null : item.id)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
            >
              <span>{isOpen ? 'Hide Details' : 'View Details'}</span>
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Workday Document Vault ("Personal Documents" table with collapsible Reviewed Documents)
 */
export function DocumentVaultTable({
  documents,
  exportFileName = 'lantenn-documents',
}: {
  documents: DocumentRecord[];
  exportFileName?: string;
}) {
  const [search, setSearch] = useState('');
  const [reviewedOpen, setReviewedOpen] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((d) =>
      [d.title, d.category, d.businessProcess ?? '', d.comment ?? '', d.fileName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [documents, search]);

  const unreviewed = filtered.filter((d) => !d.reviewed && d.status !== 'Verified');
  const reviewed = filtered.filter((d) => d.reviewed || d.status === 'Verified');

  const exportCsv = () => {
    const headers = 'Document,Document Category,Business Process,Comment,File Name,Upload Date';
    const body = filtered
      .map((d) =>
        [
          d.title,
          d.category,
          d.businessProcess ?? 'Standard Record',
          d.comment ?? '',
          d.fileName ?? `${d.id}.pdf`,
          d.uploadedAt,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([`${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTable = (rows: DocumentRecord[]) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-semibold text-[#5F6B7A]">
            <th className="px-3.5 py-2.5">Document</th>
            <th className="px-3.5 py-2.5">Document Category</th>
            <th className="px-3.5 py-2.5">Business Process</th>
            <th className="px-3.5 py-2.5">Comment</th>
            <th className="px-3.5 py-2.5">File Name</th>
            <th className="px-3.5 py-2.5 text-right">Upload Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF1F6]">
          {rows.map((d) => (
            <tr key={d.id} className="hover:bg-[#FAFBFD]">
              <td className="px-3.5 py-2.5 font-semibold text-[#142B6F]">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#5F6B7A]" />
                  <span>{d.title}</span>
                </span>
              </td>
              <td className="px-3.5 py-2.5 text-[#334155] whitespace-nowrap">{d.category}</td>
              <td className="px-3.5 py-2.5 text-[#334155]">{d.businessProcess ?? 'Portfolio Record'}</td>
              <td className="px-3.5 py-2.5 text-[#5F6B7A] max-w-[240px] truncate">{d.comment ?? d.status}</td>
              <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#475467]">
                {d.fileName ?? `${d.id}.pdf`}
              </td>
              <td className="px-3.5 py-2.5 text-right font-mono text-[#5F6B7A] tabular-nums whitespace-nowrap">
                {d.uploadedAt}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-bold text-[#101D35]">Documents</h3>
          <span className="font-mono text-xs text-[#5F6B7A] tabular-nums">{filtered.length} items</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7686]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter documents..."
              className="h-8 rounded-lg border border-[#DCE1EA] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-xs font-semibold text-[#101D35] hover:bg-[#F5F7FA] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#5F6B7A]" />
            Export
          </button>
        </div>
      </div>

      {/* Pending / Unreviewed Section */}
      {unreviewed.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#F5B81D] bg-white">
          <div className="flex items-center justify-between border-b border-[#F5E3B3] bg-[#FFFBEB] px-3.5 py-2">
            <span className="text-xs font-bold text-[#101D35]">
              Awaiting Review ({unreviewed.length})
            </span>
          </div>
          {renderTable(unreviewed)}
        </div>
      )}

      {/* Collapsible Reviewed Documents Section */}
      <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
        <button
          type="button"
          onClick={() => setReviewedOpen((o) => !o)}
          className="flex w-full items-center justify-between border-b border-[#E6E9EF] bg-[#FAFBFD] px-3.5 py-2.5 text-left text-xs font-bold text-[#101D35] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            {reviewedOpen ? <ChevronDown className="h-4 w-4 text-[#5F6B7A]" /> : <ChevronRight className="h-4 w-4 text-[#5F6B7A]" />}
            <span>Reviewed Documents ({reviewed.length})</span>
          </span>
          <span className="text-[11px] font-medium text-[#5F6B7A]">Verified archive</span>
        </button>
        {reviewedOpen &&
          (reviewed.length > 0 ? (
            renderTable(reviewed)
          ) : (
            <p className="p-4 text-xs text-[#5F6B7A]">No reviewed documents matching this filter.</p>
          ))}
      </div>
    </div>
  );
}

/**
 * Workday Human + Agent Audit Trail Table
 */
export function AuditHistoryTable({ events }: { events: AuditEvent[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
      <div className="flex items-center justify-between border-b border-[#E6E9EF] bg-[#FAFBFD] px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#101D35]">
          <ShieldCheck className="h-4 w-4 text-[#142B6F]" />
          <span>System of Record Audit Trail</span>
        </span>
        <span className="font-mono text-[11px] text-[#5F6B7A] tabular-nums">{events.length} entries</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-semibold text-[#5F6B7A]">
              <th className="px-3.5 py-2.5">Timestamp</th>
              <th className="px-3.5 py-2.5">Actor & Mode</th>
              <th className="px-3.5 py-2.5">Tool / Policy</th>
              <th className="px-3.5 py-2.5">Action & Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF1F6]">
            {events.map((ev) => (
              <tr key={ev.id} className="hover:bg-[#FAFBFD]">
                <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#5F6B7A] whitespace-nowrap tabular-nums">
                  {ev.timestamp}
                </td>
                <td className="px-3.5 py-2.5">
                  <span className="block font-semibold text-[#101D35]">{ev.actorName}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      ev.actorType === 'Autonomous Agent'
                        ? 'text-[#142B6F]'
                        : ev.actorType === 'Delegated Human'
                        ? 'text-[#B45309]'
                        : 'text-[#5F6B7A]'
                    }`}
                  >
                    {ev.actorType ?? 'Human'}
                    {ev.delegatedBy ? ` · on behalf of ${ev.delegatedBy}` : ''}
                  </span>
                </td>
                <td className="px-3.5 py-2.5">
                  <span className="block font-mono text-[11px] text-[#334155]">
                    {ev.toolUsed ?? ev.module}
                  </span>
                  {ev.policyName && (
                    <span className="block text-[11px] text-[#5F6B7A]">{ev.policyName}</span>
                  )}
                </td>
                <td className="px-3.5 py-2.5 text-[#334155]">
                  <span className="font-mono text-[11px] font-semibold text-[#101D35]">{ev.action}</span>
                  <span className="block text-[#5F6B7A]">{ev.details}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
