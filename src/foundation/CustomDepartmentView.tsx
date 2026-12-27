import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Briefcase,
  Building2,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Link2,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Shield,
  Sparkles,
  Trees,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { EnterpriseState } from '../enterprise/types';
import {
  DepartmentBlueprint,
  DepartmentIconKey,
  buildCustomDepartmentCards,
} from './departmentEngine';
import { FoundationSectionId, SavedRecord } from './navigation';
import {
  FoundationCard,
  FoundationFooter,
  HorizontalCardCarousel,
  HubWelcomeBanner,
} from './ReusableCards';

export function DepartmentIcon({
  iconKey,
  className = 'h-5 w-5',
}: {
  iconKey: DepartmentIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'buildings':
      return <Building2 className={className} strokeWidth={1.7} />;
    case 'tenants':
      return <Users className={className} strokeWidth={1.7} />;
    case 'payments':
      return <CreditCard className={className} strokeWidth={1.7} />;
    case 'maintenance':
      return <Wrench className={className} strokeWidth={1.7} />;
    case 'notices':
      return <Megaphone className={className} strokeWidth={1.7} />;
    case 'reports':
      return <BarChart3 className={className} strokeWidth={1.7} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.7} />;
    case 'shield':
      return <Shield className={className} strokeWidth={1.7} />;
    case 'trees':
      return <Trees className={className} strokeWidth={1.7} />;
    case 'car':
      return <Car className={className} strokeWidth={1.7} />;
    case 'concierge':
      return <BellRing className={className} strokeWidth={1.7} />;
    case 'zap':
      return <Zap className={className} strokeWidth={1.7} />;
    case 'scale':
      return <Scale className={className} strokeWidth={1.7} />;
    default:
      return <Briefcase className={className} strokeWidth={1.7} />;
  }
}

interface CustomDepartmentViewProps {
  department: DepartmentBlueprint;
  subView: string;
  enterpriseState: EnterpriseState;
  savedItems: SavedRecord[];
  activePortfolio: string;
  onSelectSubView: (subView: string) => void;
  onNavigateCore: (section: FoundationSectionId, subView?: string) => void;
  onToggleSave: (item: SavedRecord) => void;
}

export function CustomDepartmentView({
  department,
  subView,
  enterpriseState,
  savedItems,
  activePortfolio,
  onSelectSubView,
  onNavigateCore,
  onToggleSave,
}: CustomDepartmentViewProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [suggestedOpen, setSuggestedOpen] = useState(true);
  const [completedIndices, setCompletedIndices] = useState<Record<number, boolean>>({});

  const activeSubView = subView || department.subNav[0]?.id || 'overview';
  const activeSubLabel =
    department.subNav.find((s) => s.id === activeSubView)?.label ?? 'Overview';

  const showcaseCards = useMemo(
    () => buildCustomDepartmentCards(department, enterpriseState),
    [department, enterpriseState]
  );
  const savedIds = useMemo(() => new Set(savedItems.map((s) => s.id)), [savedItems]);

  const toggleChecklistRow = (idx: number) => {
    setCompletedIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div
      data-testid={`custom-dept-view-${department.id}`}
      className="flex h-full min-h-0 w-full overflow-hidden bg-[#F8F9FB]"
    >
      {/* Collapsible Secondary Left Sidebar */}
      {sidebarOpen ? (
        <aside
          data-testid="custom-dept-secondary-sidebar"
          className="hidden w-[228px] shrink-0 flex-col border-r border-[#DCE1E8] bg-white lg:flex"
        >
          <div className="flex items-center justify-between px-4 py-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF5FF] text-[#142B6F]">
                <DepartmentIcon iconKey={department.iconKey} className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate font-display text-[15px] font-bold text-[#1D2533]">
                {department.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[#5B6777] hover:bg-[#F5F6F8] hover:text-[#1D2533]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 pb-4">
            <div className="space-y-1">
              {department.subNav.map((item) => {
                const isSelected = activeSubView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSubView(item.id)}
                    className={`relative flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-[13.5px] transition-colors ${
                      isSelected
                        ? 'bg-[#EEF5FF] font-semibold text-[#142B6F]'
                        : 'font-medium text-[#333F4F] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[#142B6F]" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t border-[#E8ECF2] pt-4">
              <button
                type="button"
                onClick={() => setSuggestedOpen((o) => !o)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-[13px] font-bold text-[#1D2533]"
              >
                <span className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-[#5B6777]" />
                  <span>Suggested Links</span>
                </span>
                {suggestedOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#5B6777]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#5B6777]" />
                )}
              </button>

              {suggestedOpen && (
                <div className="mt-1.5 space-y-1 pl-7 pr-2">
                  <button
                    type="button"
                    onClick={() => onNavigateCore('buildings', 'overview')}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-[#333F4F] transition-colors hover:bg-[#F5F6F8] hover:text-[#142B6F]"
                  >
                    <span className="truncate">Buildings Register</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#7C8798]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateCore('settings', 'team-access')}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-[#333F4F] transition-colors hover:bg-[#F5F6F8] hover:text-[#142B6F]"
                  >
                    <span className="truncate">Assign Staff</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateCore('settings', 'departments')}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-[#333F4F] transition-colors hover:bg-[#F5F6F8] hover:text-[#142B6F]"
                  >
                    <span className="truncate">Manage Departments</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        </aside>
      ) : (
        <div className="hidden border-r border-[#DCE1E8] bg-white px-2 py-4 lg:block">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Expand sidebar"
            className="rounded-lg p-2 text-[#5B6777] hover:bg-[#F5F6F8] hover:text-[#1D2533]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Scrollable Custom Department Canvas */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1060px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Mobile Sub-Navigation Pills */}
          <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
            {department.subNav.map((item) => {
              const isSelected = activeSubView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSubView(item.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#142B6F] text-white'
                      : 'border border-[#DCE1E8] bg-white text-[#333F4F]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-8">
            <HubWelcomeBanner
              imageUrl="/assets/foundation/modern_sa_apartments.jpg"
              imageAlt="Modern South African residential apartment building"
              heading={department.name}
              description={`${department.workQueueTitle} across ${enterpriseState.properties.length} residential properties.`}
              actionLabel={`Open ${department.subNav[1]?.label ?? 'Schedule'}`}
              onAction={() => onSelectSubView(department.subNav[1]?.id ?? 'overview')}
            />

            <HorizontalCardCarousel
              title={department.workQueueTitle}
              cards={showcaseCards}
              savedIds={savedIds}
              onToggleSave={onToggleSave}
              onSelectCard={() => onSelectSubView(department.subNav[1]?.id ?? 'overview')}
            />

            {/* Tailored Department Operations Checklist */}
            <FoundationCard padding="none">
              <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                <div>
                  <h3 className="font-display text-[16px] font-bold text-[#1D2533]">
                    {activeSubLabel}
                  </h3>
                  <p className="text-[12px] text-[#7C8798]">{activePortfolio}</p>
                </div>
                <span className="text-[12px] font-medium text-[#5B6777] tabular-nums">
                  {department.defaultTasks.length} tracked items
                </span>
              </div>

              <div className="divide-y divide-[#E8ECF2]">
                {department.defaultTasks.map((task, idx) => {
                  const done = Boolean(completedIndices[idx]);
                  return (
                    <div
                      key={`${department.id}-task-${idx}`}
                      className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleChecklistRow(idx)}
                          aria-label={done ? `Mark ${task.title} pending` : `Complete ${task.title}`}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            done
                              ? 'border-[#16A34A] bg-[#16A34A] text-white'
                              : 'border-[#94A3B8] bg-white hover:border-[#142B6F]'
                          }`}
                        >
                          {done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`truncate font-semibold ${
                              done ? 'text-[#7C8798] line-through' : 'text-[#1D2533]'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="truncate text-[12px] text-[#7C8798]">{task.cadence}</div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          done
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#EEF5FF] text-[#142B6F]'
                        }`}
                      >
                        {done ? 'Done' : task.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </FoundationCard>
          </div>
        </div>

        <FoundationFooter />
      </div>
    </div>
  );
}
