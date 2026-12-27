import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  Filter,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export interface ProcessRibbonStage {
  id: string;
  label: string;
  count: number;
  amountLabel?: string;
  tone?: 'default' | 'warning' | 'danger' | 'success';
}

export interface WorkdayMetric {
  label: string;
  value: string;
  helper?: string;
  tone?: 'default' | 'navy' | 'warning' | 'danger' | 'success';
  onClick?: () => void;
}

export interface WorkdayPinnedRowData {
  id: string;
  recordName: string;
  recordSub?: string;
  buildingUnit: string;
  stepDisposition: string;
  stepTone?: 'default' | 'success' | 'warning' | 'danger' | 'navy';
  awaitingMeAction?: {
    label: string;
    primary?: boolean;
    onClick: () => void;
  };
  awaitingMeText?: string;
  awaitingActionCount: number;
  blockerNote?: string;
}

export interface WorkdayRightColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
  csvValue?: (row: T) => string | number;
  minWidthClass?: string;
}

export interface WorkdayInPlaceTab<T> {
  id: string;
  label: string;
  count?: number;
  columns: WorkdayRightColumn<T>[];
}

export interface WorkdaySavedFilter {
  id: string;
  label: string;
}

export interface WorkdayBulkAction {
  id: string;
  label: string;
  primary?: boolean;
  onExecute: (selectedIds: string[]) => void;
}

export function WorkdayWorkspace<T extends { id: string }>({
  title,
  scopeLabel,
  primaryAction,
  overflowActions,
  metrics,
  quickFilters,
  activeQuickFilter,
  onQuickFilterChange,
  ribbonStages,
  activeStageId,
  onStageChange,
  savedFilters,
  activeSavedFilter,
  onSavedFilterChange,
  topBanner,
  rows,
  getPinned,
  inPlaceTabs,
  defaultTabId,
  onRowClick,
  searchPlaceholder = 'Search records...',
  searchFields,
  bulkActions,
  exportFileName,
  emptyTitle = 'No records match this view',
  emptyDescription = 'Clear your stage or search filter to see all active records.',
}: {
  title: string;
  scopeLabel: string;
  primaryAction?: { label: string; onClick: () => void; icon?: React.ReactNode };
  overflowActions?: Array<{ label: string; onClick: () => void }>;
  metrics?: WorkdayMetric[];
  quickFilters?: Array<{ id: string; label: string; count?: number }>;
  activeQuickFilter?: string;
  onQuickFilterChange?: (id: string) => void;
  ribbonStages?: ProcessRibbonStage[];
  activeStageId?: string;
  onStageChange?: (stageId: string) => void;
  savedFilters?: WorkdaySavedFilter[];
  activeSavedFilter?: string;
  onSavedFilterChange?: (id: string) => void;
  topBanner?: React.ReactNode;
  rows: T[];
  getPinned: (row: T) => WorkdayPinnedRowData;
  inPlaceTabs: WorkdayInPlaceTab<T>[];
  defaultTabId?: string;
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  searchFields?: (row: T) => string[];
  bulkActions?: WorkdayBulkAction[];
  exportFileName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [activeTabId, setActiveTabId] = useState<string>(defaultTabId ?? inPlaceTabs[0]?.id ?? 'overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [compact, setCompact] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);

  const activeTab = inPlaceTabs.find((t) => t.id === activeTabId) ?? inPlaceTabs[0];

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !searchFields) return rows;
    return rows.filter((row) => searchFields(row).join(' ').toLowerCase().includes(q));
  }, [rows, searchQuery, searchFields]);

  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedIds.has(r.id));

  const toggleAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRows.map((r) => r.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeFilterCount =
    (activeStageId && activeStageId !== 'all' ? 1 : 0) +
    (activeQuickFilter && activeQuickFilter !== 'all' ? 1 : 0) +
    (activeSavedFilter && activeSavedFilter !== 'none' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const handleExportCsv = () => {
    if (!exportFileName || !activeTab) return;
    const headers = [
      'Record',
      'Building / Unit',
      'Step / Disposition',
      'Awaiting Action',
      ...activeTab.columns.map((c) => c.header),
    ]
      .map((h) => `"${h.replace(/"/g, '""')}"`)
      .join(',');

    const body = filteredRows
      .map((row) => {
        const p = getPinned(row);
        const cells = [
          p.recordName,
          p.buildingUnit,
          p.stepDisposition,
          String(p.awaitingActionCount),
          ...activeTab.columns.map((c) => String(c.csvValue ? c.csvValue(row) : '')),
        ];
        return cells
          .map((v) => `"${v.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`)
          .join(',');
      })
      .join('\n');

    const blob = new Blob([`${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportFileName}-${activeTab.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const stepToneStyle = (tone?: WorkdayPinnedRowData['stepTone']) => {
    switch (tone) {
      case 'success':
        return 'text-[#15803D]';
      case 'warning':
        return 'text-[#B45309]';
      case 'danger':
        return 'text-[#B91C1C]';
      case 'navy':
        return 'text-[#142B6F]';
      default:
        return 'text-[#334155]';
    }
  };

  const metricToneColor = (tone?: WorkdayMetric['tone']) => {
    switch (tone) {
      case 'success':
        return 'text-[#15803D]';
      case 'warning':
        return 'text-[#B45309]';
      case 'danger':
        return 'text-[#DC2626]';
      case 'navy':
        return 'text-[#142B6F]';
      default:
        return 'text-[#101D35]';
    }
  };

  return (
    <div className="space-y-4 pb-16">
      {/* 1. Workspace Header (Workday persistent workspace style) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#101D35]">{title}</h1>
            <span className="text-xs font-medium text-[#5F6B7A]">· {scopeLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {overflowActions && overflowActions.length > 0 && (
            <div className="relative">
              <button
                type="button"
                aria-label="More workspace actions"
                onClick={() => setOverflowOpen((o) => !o)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE1EA] bg-white text-[#475467] hover:border-[#142B6F] hover:text-[#101D35] cursor-pointer"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {overflowOpen && (
                <div className="absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white py-1 shadow-lg">
                  {overflowActions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => {
                        setOverflowOpen(false);
                        act.onClick();
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs font-medium text-[#101D35] hover:bg-[#F5F7FA] cursor-pointer"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] transition-colors hover:bg-[#E5A80F] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </button>
          )}
        </div>
      </div>

      {/* Optional operational / agent signal banner */}
      {topBanner}

      {/* 2. Compact Metric Summary Strip */}
      {metrics && metrics.length > 0 && (
        <div
          className={`grid gap-3 ${
            metrics.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : metrics.length === 5
              ? 'grid-cols-2 lg:grid-cols-5'
              : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {metrics.map((m) => {
            const inner = (
              <div className="flex h-full flex-col justify-between px-4 py-3.5 text-left">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">
                  {m.label}
                </span>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className={`font-mono text-xl font-bold tabular-nums ${metricToneColor(m.tone)}`}>
                    {m.value}
                  </span>
                  {m.helper && <span className="truncate text-[11px] text-[#6B7686]">{m.helper}</span>}
                </div>
              </div>
            );
            const cls = 'rounded-xl border border-[#E0E0E0] bg-white transition-colors';
            return m.onClick ? (
              <button
                key={m.label}
                type="button"
                onClick={m.onClick}
                className={`${cls} w-full hover:border-[#142B6F] cursor-pointer`}
              >
                {inner}
              </button>
            ) : (
              <div key={m.label} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Quick Filters + Horizontal Process Ribbon */}
      {(quickFilters || ribbonStages) && (
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-3.5 space-y-3">
          {quickFilters && onQuickFilterChange && (
            <div className="flex flex-wrap items-center gap-1.5">
              {quickFilters.map((qf) => {
                const active = activeQuickFilter === qf.id;
                return (
                  <button
                    key={qf.id}
                    type="button"
                    onClick={() => onQuickFilterChange(qf.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#142B6F] text-white'
                        : 'border border-[#DCE1EA] bg-white text-[#334155] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <span>{qf.label}</span>
                    {qf.count !== undefined && (
                      <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-[#FFD601]' : 'text-[#6B7686]'}`}>
                        {qf.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {ribbonStages && onStageChange && (
            <div className="flex items-stretch gap-1 overflow-x-auto pb-0.5" role="region" aria-label="Process stages">
              {ribbonStages.map((stage, idx) => {
                const isActive = activeStageId === stage.id;
                const countColor =
                  stage.tone === 'danger'
                    ? 'text-[#DC2626]'
                    : stage.tone === 'warning'
                    ? 'text-[#B45309]'
                    : stage.tone === 'success'
                    ? 'text-[#15803D]'
                    : 'text-[#101D35]';

                return (
                  <React.Fragment key={stage.id}>
                    <button
                      type="button"
                      onClick={() => onStageChange(stage.id)}
                      className={`group flex min-w-[126px] flex-1 flex-col justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#142B6F] bg-[#142B6F] text-white'
                          : 'border-[#E6E9EF] bg-[#FAFBFD] text-[#101D35] hover:border-[#142B6F] hover:bg-white'
                      }`}
                    >
                      <span
                        className={`truncate text-[11px] font-semibold ${
                          isActive ? 'text-white/85' : 'text-[#5F6B7A]'
                        }`}
                      >
                        {stage.label}
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span
                          className={`font-mono text-base font-bold tabular-nums ${
                            isActive ? 'text-[#FFD601]' : countColor
                          }`}
                        >
                          {stage.count}
                        </span>
                        {stage.amountLabel && (
                          <span
                            className={`font-mono text-[10px] tabular-nums ${
                              isActive ? 'text-white/80' : 'text-[#6B7686]'
                            }`}
                          >
                            {stage.amountLabel}
                          </span>
                        )}
                      </div>
                    </button>
                    {idx < ribbonStages.length - 1 && (
                      <div className="flex items-center px-0.5 text-[#CBD5E1]">
                        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. Main Persistent Grid Container (In-Place Tabs + Control Bar + Pinned Left Columns) */}
      <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
        {/* Top In-Place Tabs (swap ONLY right-side columns!) */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E6E9EF] bg-[#FAFBFD] px-3">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="In-place data views">
            {inPlaceTabs.map((tab) => {
              const active = tab.id === activeTab?.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#142B6F] after:absolute after:inset-x-1 after:bottom-0 after:h-[2.5px] after:bg-[#142B6F]'
                      : 'text-[#5F6B7A] hover:text-[#101D35]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="font-mono text-[11px] text-[#6B7686] tabular-nums">({tab.count})</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0 text-[11px] text-[#5F6B7A]">
            <span className="font-mono tabular-nums font-semibold text-[#101D35]">
              {filteredRows.length} items
            </span>
          </div>
        </div>

        {/* Filter & Control Strip */}
        <div className="flex flex-col gap-2.5 border-b border-[#EEF1F6] px-3.5 py-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {searchFields && (
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7686]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-[#DCE1EA] bg-[#F8FAFC] pl-8 pr-7 text-xs text-[#101D35] placeholder:text-[#8A94A6] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7686] hover:text-[#101D35] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5F6B7A]">
              <Filter className="h-3 w-3 text-[#6B7686]" />
              {activeFilterCount === 0
                ? 'No Filters Applied'
                : `${activeFilterCount} Filter${activeFilterCount === 1 ? '' : 's'} Applied`}
            </span>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onStageChange?.('all');
                  onQuickFilterChange?.('all');
                  onSavedFilterChange?.('none');
                }}
                className="text-[11px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {savedFilters && onSavedFilterChange && (
              <select
                aria-label="Saved Filters"
                value={activeSavedFilter ?? 'none'}
                onChange={(e) => onSavedFilterChange(e.target.value)}
                className="h-8 rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-xs font-medium text-[#101D35] focus:border-[#142B6F] focus:outline-none cursor-pointer"
              >
                <option value="none">Saved Filters</option>
                {savedFilters.map((sf) => (
                  <option key={sf.id} value={sf.id}>
                    {sf.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-xs font-medium text-[#334155] hover:bg-[#F5F7FA] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#5F6B7A]" />
              <span>{compact ? 'Compact' : 'Comfortable'}</span>
            </button>

            {exportFileName && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-xs font-semibold text-[#101D35] hover:bg-[#F5F7FA] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#5F6B7A]" />
                <span>Export</span>
              </button>
            )}
          </div>
        </div>

        {/* Persistent Pinned-Left Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-semibold text-[#5F6B7A]">
                {/* Pinned Left Columns Header */}
                <th className="sticky left-0 z-20 w-10 bg-[#FAFBFD] px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={allVisibleSelected}
                    onChange={toggleAll}
                    className="h-3.5 w-3.5 accent-[#142B6F] cursor-pointer"
                  />
                </th>
                <th className="sticky left-10 z-20 min-w-[152px] bg-[#FAFBFD] px-2.5 py-2.5 whitespace-nowrap">
                  Record
                </th>
                <th className="min-w-[140px] px-2.5 py-2.5 whitespace-nowrap">Building / Unit</th>
                <th className="min-w-[116px] px-2.5 py-2.5 whitespace-nowrap">Step / Disposition</th>
                <th className="min-w-[104px] px-2.5 py-2.5 whitespace-nowrap">Awaiting Me</th>
                <th className="min-w-[66px] border-r border-[#E2E6EE] px-2.5 py-2.5 text-right whitespace-nowrap">
                  Awaiting
                </th>

                {/* Swappable Right-Side In-Place Tab Columns */}
                {activeTab?.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-3 py-2.5 whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    } ${col.minWidthClass ?? 'min-w-[96px]'}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6 + (activeTab?.columns.length ?? 0)} className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-[#101D35]">{emptyTitle}</p>
                    <p className="mt-1 text-xs text-[#5F6B7A]">{emptyDescription}</p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const pinned = getPinned(row);
                  const checked = selectedIds.has(row.id);
                  const cellPad = compact ? 'py-2' : 'py-3';

                  return (
                    <tr
                      key={row.id}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`group transition-colors ${
                        checked
                          ? 'bg-[#FFFDF5]'
                          : onRowClick
                          ? 'bg-white hover:bg-[#F8FAFC] cursor-pointer'
                          : 'bg-white hover:bg-[#FAFBFD]'
                      }`}
                    >
                      {/* Checkbox (Pinned) */}
                      <td
                        className={`sticky left-0 z-10 px-3 ${cellPad} ${
                          checked ? 'bg-[#FFFDF5]' : 'bg-white group-hover:bg-[#F8FAFC]'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${pinned.recordName}`}
                          checked={checked}
                          onChange={() => toggleRow(row.id)}
                          className="h-3.5 w-3.5 accent-[#142B6F] cursor-pointer"
                        />
                      </td>

                      {/* Record Name (Pinned) */}
                      <td
                        className={`sticky left-10 z-10 px-3 ${cellPad} ${
                          checked ? 'bg-[#FFFDF5]' : 'bg-white group-hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-[#142B6F] group-hover:underline">
                            {pinned.recordName}
                          </span>
                          {pinned.recordSub && (
                            <span className="block truncate font-mono text-[11px] text-[#6B7686]">
                              {pinned.recordSub}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Building / Unit */}
                      <td className={`px-3 ${cellPad} text-[#334155]`}>
                        <span className="block truncate">{pinned.buildingUnit}</span>
                      </td>

                      {/* Step / Disposition */}
                      <td className={`px-3 ${cellPad}`}>
                        <span className={`font-semibold whitespace-nowrap ${stepToneStyle(pinned.stepTone)}`}>
                          {pinned.stepDisposition}
                        </span>
                        {pinned.blockerNote && (
                          <span className="block truncate text-[11px] text-[#B45309]">
                            {pinned.blockerNote}
                          </span>
                        )}
                      </td>

                      {/* Awaiting Me (Inline Action Button) */}
                      <td className={`px-3 ${cellPad}`} onClick={(e) => e.stopPropagation()}>
                        {pinned.awaitingMeAction ? (
                          <button
                            type="button"
                            onClick={pinned.awaitingMeAction.onClick}
                            className={`inline-flex h-7 items-center rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                              pinned.awaitingMeAction.primary
                                ? 'bg-[#F5B81D] text-[#101D35] hover:bg-[#E5A80F]'
                                : 'border border-[#DCE1EA] bg-white text-[#101D35] hover:border-[#142B6F]'
                            }`}
                          >
                            {pinned.awaitingMeAction.label}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#6B7686]">{pinned.awaitingMeText ?? '—'}</span>
                        )}
                      </td>

                      {/* Awaiting Action Count (Pinned Divider) */}
                      <td
                        className={`border-r border-[#E2E6EE] px-3 ${cellPad} text-right font-mono tabular-nums`}
                      >
                        <span
                          className={`font-semibold ${
                            pinned.awaitingActionCount > 0 ? 'text-[#B45309]' : 'text-[#94A3B8]'
                          }`}
                        >
                          {pinned.awaitingActionCount}
                        </span>
                      </td>

                      {/* Swappable Right-Side Columns */}
                      {activeTab?.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-3.5 ${cellPad} text-[#101D35] ${
                            col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                          }`}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Sticky Bottom Bulk-Action Bar */}
      {selectedIds.size > 0 && bulkActions && bulkActions.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[#142B6F] bg-[#101D35] px-4 py-2.5 text-white shadow-2xl"
        >
          <span className="font-mono text-xs font-bold tabular-nums text-[#FFD601]">
            {selectedIds.size} selected
          </span>
          <span className="h-4 w-px bg-white/20" />
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => {
                  act.onExecute(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }}
                className={`h-8 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  act.primary
                    ? 'bg-[#F5B81D] text-[#101D35] hover:bg-[#E5A80F]'
                    : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="ml-1 text-xs font-medium text-white/75 hover:text-white cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
