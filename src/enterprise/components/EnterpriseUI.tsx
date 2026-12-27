import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Info,
  Search,
  X,
} from 'lucide-react';
import { PageId } from '../types';

export interface BreadcrumbItem {
  label: string;
  page?: PageId;
  entityId?: string;
}

export function PageHeader({
  title,
  subtitle,
  primaryAction,
  secondaryActions,
  metaLine,
}: {
  title: string;
  subtitle?: string;
  primaryAction?: { label: string; onClick: () => void; icon?: React.ReactNode };
  secondaryActions?: Array<{ label: string; onClick: () => void; icon?: React.ReactNode }>;
  metaLine?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 pb-1 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#101D35]">{title}</h1>
          {metaLine && <span className="text-xs font-medium text-[#5F6B7A]">{metaLine}</span>}
        </div>
        {subtitle && <p className="mt-1 text-sm text-[#5F6B7A] max-w-2xl">{subtitle}</p>}
      </div>
      {(primaryAction || (secondaryActions && secondaryActions.length > 0)) && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {secondaryActions?.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DCE1EA] bg-white px-4 text-xs font-semibold text-[#101D35] transition-colors hover:border-[#C2CAD8] hover:bg-[#FAFBFD] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {act.icon}
              {act.label}
            </button>
          ))}
          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] shadow-[0_2px_10px_rgba(245,184,29,0.28)] transition-all hover:bg-[#E5A80F] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function StatusLabel({ label, tone }: { label: string; tone?: SemanticTone }) {
  const inferred: SemanticTone =
    tone ??
    (() => {
      const l = label.toLowerCase();
      if (
        l.includes('active') ||
        l.includes('occupied') ||
        l.includes('paid') ||
        l.includes('settled') ||
        l.includes('compliant') ||
        l.includes('approved') ||
        l.includes('completed') ||
        l.includes('verified') ||
        l.includes('resolved') ||
        l.includes('excellent') ||
        l.includes('preferred') ||
        l.includes('on track') ||
        l.includes('held in trust') ||
        l.includes('good')
      ) {
        return 'success';
      }
      if (
        l.includes('overdue') ||
        l.includes('emergency') ||
        l.includes('failed') ||
        l.includes('critical') ||
        l.includes('high risk') ||
        l.includes('rejected') ||
        l.includes('disputed') ||
        l.includes('action required') ||
        l.includes('declined') ||
        l.includes('suspended')
      ) {
        return 'danger';
      }
      if (
        l.includes('pending') ||
        l.includes('unallocated') ||
        l.includes('urgent') ||
        l.includes('expir') ||
        l.includes('due') ||
        l.includes('watch') ||
        l.includes('partial') ||
        l.includes('notice') ||
        l.includes('follow-up') ||
        l.includes('exception') ||
        l.includes('monitor') ||
        l.includes('awaiting')
      ) {
        return 'warning';
      }
      if (l.includes('progress') || l.includes('scheduled') || l.includes('draft') || l.includes('offered')) {
        return 'info';
      }
      return 'neutral';
    })();

  const styles: Record<SemanticTone, { text: string; icon: React.ReactNode }> = {
    success: { text: 'text-[#15803D]', icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A36A]" strokeWidth={2} /> },
    warning: { text: 'text-[#B45309]', icon: <Clock className="h-3.5 w-3.5 shrink-0 text-[#E5A80F]" strokeWidth={2} /> },
    danger: { text: 'text-[#B91C1C]', icon: <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#DC3545]" strokeWidth={2} /> },
    info: { text: 'text-[#2563EB]', icon: <Info className="h-3.5 w-3.5 shrink-0 text-[#4E80EE]" strokeWidth={2} /> },
    neutral: { text: 'text-[#5F6B7A]', icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" strokeWidth={1.8} /> },
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[inferred].text}`}>
      {styles[inferred].icon}
      <span>{label}</span>
    </span>
  );
}

export interface MetricItem {
  label: string;
  value: string;
  helper?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'blue';
  onClick?: () => void;
}

export function MetricStrip({ items, columns = 4 }: { items: MetricItem[]; columns?: 3 | 4 | 5 }) {
  const gridClass =
    columns === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : columns === 5
      ? 'grid-cols-2 lg:grid-cols-5'
      : 'grid-cols-2 lg:grid-cols-4';

  const valueColor: Record<NonNullable<MetricItem['tone']>, string> = {
    default: 'text-[#101D35]',
    success: 'text-[#15803D]',
    warning: 'text-[#B45309]',
    danger: 'text-[#DC3545]',
    blue: 'text-[#142B6F]',
  };

  return (
    <div className={`mb-6 grid ${gridClass} gap-3.5`}>
      {items.map((item) => {
        const inner = (
          <div className="flex h-full flex-col justify-between p-5 text-left">
            <span className="text-xs font-medium text-[#5F6B7A]">{item.label}</span>
            <span className={`mt-2 font-display text-2xl font-bold tracking-tight tabular-nums ${valueColor[item.tone ?? 'default']}`}>
              {item.value}
            </span>
            {item.helper && <span className="mt-1.5 text-xs text-[#6B7686]">{item.helper}</span>}
          </div>
        );

        const baseCls =
          'rounded-2xl border border-[#E8ECF2] bg-white shadow-[0_2px_10px_rgba(16,29,53,0.03)] transition-all';

        return item.onClick ? (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className={`${baseCls} w-full text-left hover:border-[#F5B81D] hover:shadow-[0_6px_18px_rgba(16,29,53,0.06)] cursor-pointer`}
          >
            {inner}
          </button>
        ) : (
          <div key={item.label} className={baseCls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function TabBar({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  activeTab: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-5 flex items-center gap-1 overflow-x-auto border-b border-[#E6E9EF]" role="tablist">
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? 'text-[#101D35] after:absolute after:inset-x-1 after:bottom-0 after:h-[3px] after:rounded-full after:bg-[#F5B81D]'
                : 'text-[#5F6B7A] hover:text-[#101D35]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-[#B47D00]' : 'text-[#94A3B8]'}`}>
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  csvValue?: (row: T) => string | number;
  widthClass?: string;
}

export interface TableFilterDef<T> {
  key: string;
  label: string;
  options: string[];
  getValue: (row: T) => string;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = 'Search records...',
  searchFields,
  filters,
  onRowClick,
  emptyTitle = 'No matching records found',
  emptyDescription = 'Adjust your search or active filters, or add a new record.',
  emptyAction,
  exportFileName,
  initialPageSize = 15,
  toolbarRight,
}: {
  rows: T[];
  columns: DataColumn<T>[];
  searchPlaceholder?: string;
  searchFields?: (row: T) => string[];
  filters?: TableFilterDef<T>[];
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: { label: string; onClick: () => void };
  exportFileName?: string;
  initialPageSize?: number;
  toolbarRight?: React.ReactNode;
}) {
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filters) {
        for (const f of filters) {
          const selected = activeFilters[f.key];
          if (selected && selected !== 'All' && f.getValue(row) !== selected) {
            return false;
          }
        }
      }
      if (q && searchFields) {
        const hay = searchFields(row).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, activeFilters, filters, searchFields]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    if (!exportFileName) return;
    const headers = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
    const body = sorted
      .map((row) =>
        columns
          .map((c) => {
            const raw = c.csvValue ? c.csvValue(row) : c.sortValue ? c.sortValue(row) : '';
            const safe = String(raw).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""');
            return `"${safe}"`;
          })
          .join(',')
      )
      .join('\n');
    const blob = new Blob([`${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportFileName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8ECF2] bg-white shadow-[0_2px_10px_rgba(16,29,53,0.03)]">
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-[#EEF1F6] px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {searchFields && (
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7686]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-9 w-full rounded-full border border-[#DCE1EA] bg-[#F8FAFC] pl-9 pr-8 text-xs text-[#101D35] placeholder:text-[#8A94A6] focus:border-[#F5B81D] focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear table search"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7686] hover:text-[#101D35] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          {filters?.map((f) => (
            <select
              key={f.key}
              aria-label={f.label}
              value={activeFilters[f.key] ?? 'All'}
              onChange={(e) => {
                setActiveFilters((prev) => ({ ...prev, [f.key]: e.target.value }));
                setPage(1);
              }}
              className="h-9 rounded-full border border-[#DCE1EA] bg-white px-3.5 text-xs font-medium text-[#101D35] focus:border-[#F5B81D] focus:outline-none cursor-pointer"
            >
              <option value="All">{f.label}: All</option>
              {f.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ))}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {toolbarRight}
          <span className="font-mono text-[11px] text-[#6B7686] tabular-nums">
            {sorted.length.toLocaleString('en-ZA')} items
          </span>
          {exportFileName && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE1EA] bg-white px-3.5 text-xs font-semibold text-[#101D35] hover:bg-[#F8FAFC] whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#5F6B7A]" />
              Export
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#EEF1F6] bg-[#FAFBFD] text-[11px] font-semibold text-[#5F6B7A]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'} ${col.widthClass ?? ''}`}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-[#101D35] cursor-pointer ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.header}</span>
                      {sortKey === col.key &&
                        (sortDir === 'asc' ? <ArrowUp className="h-3 w-3 text-[#D99B08]" /> : <ArrowDown className="h-3 w-3 text-[#D99B08]" />)}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F4F8]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center">
                  <p className="text-sm font-semibold text-[#101D35]">{emptyTitle}</p>
                  <p className="mt-1 text-xs text-[#5F6B7A]">{emptyDescription}</p>
                  {emptyAction && (
                    <button
                      type="button"
                      onClick={emptyAction.onClick}
                      className="mt-3 inline-flex h-9 items-center rounded-full bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                    >
                      {emptyAction.label}
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              paged.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-[#FFFDF5]' : 'hover:bg-[#FAFBFD]'
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 align-middle text-[#101D35] ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {sorted.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1F6] px-4 py-3 text-xs text-[#5F6B7A]">
          <div className="flex items-center gap-2">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded-lg border border-[#DCE1EA] bg-white px-2 text-xs text-[#101D35] cursor-pointer"
            >
              {[15, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] tabular-nums">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} of {sorted.length.toLocaleString('en-ZA')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#DCE1EA] bg-white px-3 text-xs font-medium text-[#101D35] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-mono text-[11px] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#DCE1EA] bg-white px-3 text-xs font-medium text-[#101D35] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  noPadding = false,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#E8ECF2] bg-white shadow-[0_2px_10px_rgba(16,29,53,0.03)]">
      <div className="flex items-center justify-between gap-3 border-b border-[#F1F4F8] px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#101D35]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-[#5F6B7A]">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export function InteractiveBarChart({
  data,
  height = 176,
  formatValue,
  onBarClick,
}: {
  data: Array<{ id: string; label: string; value: number; secondaryValue?: number; tone?: 'navy' | 'blue' | 'yellow' | 'success' | 'danger' }>;
  height?: number;
  formatValue: (v: number) => string;
  onBarClick?: (id: string) => void;
}) {
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0)));
  const colorMap = {
    navy: 'bg-[#142B6F] hover:bg-[#101D35]',
    blue: 'bg-[#5487F5] hover:bg-[#3B6EE0]',
    yellow: 'bg-[#F5B81D] hover:bg-[#E5A80F]',
    success: 'bg-[#16A36A] hover:bg-[#15803D]',
    danger: 'bg-[#DC3545] hover:bg-[#B91C1C]',
  };

  return (
    <div className="flex items-end gap-3 pt-4" style={{ height }}>
      {data.map((item) => {
        const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
        const secPct = item.secondaryValue !== undefined ? Math.max(6, Math.round((item.secondaryValue / maxVal) * 100)) : null;
        return (
          <button
            key={item.id}
            type="button"
            onClick={onBarClick ? () => onBarClick(item.id) : undefined}
            title={`${item.label}: ${formatValue(item.value)}`}
            className={`group flex h-full flex-1 flex-col items-center justify-end gap-1.5 ${onBarClick ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span className="font-mono text-[10px] font-medium text-[#5F6B7A] tabular-nums group-hover:text-[#101D35]">
              {formatValue(item.value)}
            </span>
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              {secPct !== null && (
                <div
                  className="w-3 rounded-t-md bg-[#E8ECF2] transition-opacity group-hover:opacity-85"
                  style={{ height: `${secPct}%` }}
                />
              )}
              <div
                className={`w-full max-w-[34px] rounded-t-lg transition-colors ${colorMap[item.tone ?? 'yellow']}`}
                style={{ height: `${pct}%` }}
              />
            </div>
            <span className="truncate text-[11px] font-medium text-[#5F6B7A] group-hover:text-[#101D35]">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function HorizontalProgressBar({
  label,
  valueText,
  pct,
  tone = 'blue',
  onClick,
}: {
  label: string;
  valueText: string;
  pct: number;
  tone?: 'blue' | 'navy' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}) {
  const fillMap = {
    blue: 'bg-[#F5B81D]',
    navy: 'bg-[#142B6F]',
    success: 'bg-[#16A36A]',
    warning: 'bg-[#F5B81D]',
    danger: 'bg-[#DC3545]',
  };
  const body = (
    <div className="w-full py-2 text-left">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#101D35] truncate">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-[#5F6B7A] tabular-nums shrink-0">{valueText}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F6]">
        <div className={`h-full rounded-full ${fillMap[tone]}`} style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
      </div>
    </div>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="block w-full rounded-xl px-2 transition-colors hover:bg-[#FAFBFD] cursor-pointer">
      {body}
    </button>
  ) : (
    body
  );
}

export function ModalShell({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D35]/40 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E6E9EF] bg-white shadow-2xl`}>
        <div className="flex items-start justify-between gap-3 border-b border-[#EEF1F6] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#101D35]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#5F6B7A]">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#5F6B7A] hover:bg-[#F3F5F9] hover:text-[#101D35] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
