import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
} from 'lucide-react';
import { EnterpriseState } from '../enterprise/types';
import { SectionIcon } from './AppShell';
import { DepartmentBlueprint } from './departmentEngine';
import { ManagedEmployee } from './employeeAccess';
import {
  FirstTimeSetupFlow,
  ONBOARDING_STEPS,
  OnboardingStepId,
} from './FirstTimeSetupFlow';
import {
  FoundationSectionId,
  FoundationTask,
  HubShowcaseCard,
  SavedRecord,
  buildHubShowcaseCards,
  formatZar,
  getRailItem,
} from './navigation';
import { OrgSetupState } from './orgSetup';
import { PortfolioKpiBento } from './PortfolioKpiBento';
import {
  DueDateTag,
  FoundationCard,
  FoundationFooter,
  HorizontalCardCarousel,
  HubWelcomeBanner,
} from './ReusableCards';

interface DepartmentHubViewProps {
  section: FoundationSectionId;
  subView: string;
  enterpriseState: EnterpriseState;
  tasks: FoundationTask[];
  savedItems: SavedRecord[];
  activePortfolio: string;
  setupState: OrgSetupState;
  departments: DepartmentBlueprint[];
  employees: ManagedEmployee[];
  activeEmployeeId: string;
  onSelectSubView: (subView: string) => void;
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSave: (item: SavedRecord) => void;
  onUpdateSetup: (updater: (prev: OrgSetupState) => OrgSetupState) => void;
  onUpdateEnterprise: (updater: (prev: EnterpriseState) => EnterpriseState) => void;
  onUpdateDepartments: (updater: (prev: DepartmentBlueprint[]) => DepartmentBlueprint[]) => void;
  onInviteEmployee: (emp: ManagedEmployee) => void;
  onActivateEmployee: (empId: string) => void;
  onRemoveEmployee: (empId: string) => void;
  onOpenEmployeeHome: (empId: string) => void;
  onReplaySetup: () => void;
}

export function DepartmentHubView({
  section,
  subView,
  enterpriseState,
  tasks,
  savedItems,
  activePortfolio,
  setupState,
  departments,
  employees,
  activeEmployeeId,
  onSelectSubView,
  onNavigate,
  onToggleTask,
  onToggleSave,
  onUpdateSetup,
  onUpdateEnterprise,
  onUpdateDepartments,
  onInviteEmployee,
  onActivateEmployee,
  onRemoveEmployee,
  onOpenEmployeeHome,
  onReplaySetup,
}: DepartmentHubViewProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [suggestedOpen, setSuggestedOpen] = useState(true);
  const [emailDigest, setEmailDigest] = useState(true);
  const [urgentAlerts, setUrgentAlerts] = useState(true);

  const railMeta = useMemo(() => getRailItem(section), [section]);
  const showcaseCards = useMemo(
    () => buildHubShowcaseCards(section, enterpriseState),
    [section, enterpriseState]
  );
  const savedIds = useMemo(() => new Set(savedItems.map((s) => s.id)), [savedItems]);

  const activeSubView = subView || railMeta.subNav[0]?.id || 'overview';
  const activeSubLabel =
    railMeta.subNav.find((s) => s.id === activeSubView)?.label ?? 'Overview';

  const carouselTitle =
    section === 'buildings'
      ? 'Active Residential Buildings'
      : section === 'tenants'
      ? 'Recent Resident Accounts'
      : section === 'payments'
      ? 'December Rent Roll by Building'
      : section === 'maintenance'
      ? 'Open Maintenance Requests'
      : section === 'notices'
      ? 'Recent Resident Notices'
      : 'Featured Portfolio Reports';

  const handleSelectShowcaseCard = (card: HubShowcaseCard) => {
    onSelectSubView(card.subView ?? railMeta.subNav[1]?.id ?? 'overview');
  };

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-[#F8F9FB]">
      {/* Workday Collapsible Secondary Left Sidebar */}
      {sidebarOpen ? (
        <aside
          data-testid="hub-secondary-sidebar"
          className="hidden w-[228px] shrink-0 flex-col border-r border-[#DCE1E8] bg-white lg:flex"
        >
          <div className="flex items-center justify-between px-4 py-5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF5FF] text-[#142B6F]">
                <SectionIcon section={section} className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate font-display text-[15px] font-bold text-[#1D2533]">
                {railMeta.hubTitle}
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
              {railMeta.subNav.map((item) => {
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

            {railMeta.suggestedLinks.length > 0 && (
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
                    {railMeta.suggestedLinks.map((link) => (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => onNavigate(link.targetSection, link.targetSubView)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-[#333F4F] transition-colors hover:bg-[#F5F6F8] hover:text-[#142B6F]"
                      >
                        <span className="truncate">{link.label}</span>
                        {link.externalStyle && (
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#7C8798]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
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

      {/* Main Scrollable Hub Canvas */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1060px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Mobile Sub-Navigation Pills */}
          <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
            {railMeta.subNav.map((item) => {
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

          {/* Dedicated Task Centre View */}
          {section === 'tasks' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1D2533]">
                  Task Centre
                </h1>
                <p className="mt-1 text-[14px] text-[#5B6777]">
                  {activeSubView === 'completed'
                    ? 'Completed approvals and routine actions.'
                    : 'Items ready for your review across Highveld Residential Group.'}
                </p>
              </div>

              <FoundationCard padding="none">
                <div className="divide-y divide-[#E8ECF2]">
                  {tasks
                    .filter((t) =>
                      activeSubView === 'completed' ? t.completed : !t.completed
                    )
                    .map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-4 px-6 py-4 transition-colors hover:bg-[#F8F9FB]"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          aria-label={task.completed ? 'Mark pending' : 'Mark complete'}
                          className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            task.completed
                              ? 'border-[#16A34A] bg-[#16A34A] text-white'
                              : 'border-[#94A3B8] bg-white hover:border-[#142B6F]'
                          }`}
                        >
                          {task.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <DueDateTag label={task.dueDate} />
                          <div
                            className={`mt-1.5 text-[14px] font-medium ${
                              task.completed
                                ? 'text-[#7C8798] line-through'
                                : 'text-[#1D2533]'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="mt-1 text-[12px] text-[#7C8798]">
                            {task.propertyName} · {task.relativeTime}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(task.section, task.subView)}
                          className="shrink-0 rounded-full border border-[#DCE1E8] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#1D2533] hover:border-[#142B6F] hover:text-[#142B6F]"
                        >
                          Open
                        </button>
                      </div>
                    ))}
                </div>
              </FoundationCard>
            </div>
          )}

          {/* Dedicated Saved Items View */}
          {section === 'saved' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1D2533]">
                  Saved Items
                </h1>
                <p className="mt-1 text-[14px] text-[#5B6777]">
                  Quick bookmarks you have pinned across buildings, rent rolls, and requests.
                </p>
              </div>

              {savedItems.length === 0 ? (
                <FoundationCard className="py-12 text-center">
                  <Bookmark className="mx-auto h-7 w-7 text-[#7C8798]" strokeWidth={1.6} />
                  <p className="mt-3 text-[15px] font-semibold text-[#1D2533]">
                    No saved items yet
                  </p>
                  <p className="mt-1 text-[13px] text-[#5B6777]">
                    Click the bookmark icon on any card to keep it handy here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('buildings', 'overview')}
                    className="mt-4 rounded-full bg-[#142B6F] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                  >
                    Browse Buildings
                  </button>
                </FoundationCard>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {savedItems.map((item) => (
                    <FoundationCard key={item.id} className="flex items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onNavigate(item.section, item.subView)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                          {item.category}
                        </span>
                        <h3 className="mt-1 font-display text-[16px] font-bold text-[#1D2533] hover:text-[#142B6F]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[13px] text-[#5B6777]">{item.subtitle}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSave(item)}
                        aria-label={`Remove ${item.title}`}
                        className="rounded-lg p-2 text-[#7C8798] hover:bg-[#F5F6F8] hover:text-[#D92D20]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </FoundationCard>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dedicated Settings View — Full Organisation Setup & Team Administration */}
          {section === 'settings' && (
            <div className="space-y-6">
              {activeSubView === 'preferences' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-display text-[24px] font-bold tracking-tight text-[#1D2533]">
                      Preferences
                    </h1>
                    <button
                      type="button"
                      onClick={onReplaySetup}
                      className="rounded-full border border-[#DCE1E8] bg-white px-4 py-2 text-[13px] font-semibold text-[#142B6F] hover:border-[#142B6F] hover:bg-[#EEF5FF]"
                    >
                      Replay First-Time Setup
                    </button>
                  </div>

                  <FoundationCard>
                    <h2 className="font-display text-[15px] font-bold text-[#1D2533]">
                      Notifications
                    </h2>
                    <div className="mt-4 space-y-4">
                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <span className="text-[14px] font-semibold text-[#1D2533]">
                          Daily Portfolio Digest
                        </span>
                        <input
                          type="checkbox"
                          checked={emailDigest}
                          onChange={(e) => setEmailDigest(e.target.checked)}
                          className="h-4 w-4 accent-[#142B6F]"
                        />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <span className="text-[14px] font-semibold text-[#1D2533]">
                          Urgent Maintenance Alerts
                        </span>
                        <input
                          type="checkbox"
                          checked={urgentAlerts}
                          onChange={(e) => setUrgentAlerts(e.target.checked)}
                          className="h-4 w-4 accent-[#142B6F]"
                        />
                      </label>
                    </div>
                  </FoundationCard>
                </>
              ) : (
                <FirstTimeSetupFlow
                  mode="settings"
                  initialStep={
                    (ONBOARDING_STEPS.find((s) => s.id === activeSubView)?.id ??
                      'organisation') as OnboardingStepId
                  }
                  setupState={setupState}
                  enterpriseState={enterpriseState}
                  departments={departments}
                  employees={employees}
                  activeEmployeeId={activeEmployeeId}
                  onUpdateSetup={onUpdateSetup}
                  onUpdateEnterprise={onUpdateEnterprise}
                  onUpdateDepartments={onUpdateDepartments}
                  onInviteEmployee={onInviteEmployee}
                  onActivateEmployee={onActivateEmployee}
                  onRemoveEmployee={onRemoveEmployee}
                  onOpenEmployeeHome={onOpenEmployeeHome}
                />
              )}
            </div>
          )}

          {/* Standard Workday Department Hub Frame (Buildings, Tenants, Payments, Maintenance, Notices, Reports) */}
          {section !== 'tasks' && section !== 'saved' && section !== 'settings' && (
            <div className="space-y-8">
              <HubWelcomeBanner
                imageUrl="/assets/foundation/modern_sa_apartments.jpg"
                imageAlt="Modern South African residential apartment building"
                heading={railMeta.hubWelcomeHeading}
                description={railMeta.hubWelcomeCopy}
                actionLabel={railMeta.hubPrimaryActionLabel}
                onAction={() => onSelectSubView(railMeta.subNav[1]?.id ?? 'overview')}
              />

              {(section === 'reports' ||
                section === 'payments' ||
                section === 'buildings' ||
                section === 'tenants' ||
                section === 'maintenance') && (
                <PortfolioKpiBento
                  context={section}
                  enterpriseState={enterpriseState}
                  employees={employees}
                  onNavigate={onNavigate}
                />
              )}

              <HorizontalCardCarousel
                title={carouselTitle}
                cards={showcaseCards}
                savedIds={savedIds}
                onToggleSave={onToggleSave}
                onSelectCard={handleSelectShowcaseCard}
              />

              {/* Clean Stage 1 Foundation Preview List for the Active Sub-View */}
              <FoundationCard padding="none">
                <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                  <div>
                    <h3 className="font-display text-[16px] font-bold text-[#1D2533]">
                      {activeSubLabel}
                    </h3>
                    <p className="text-[12px] text-[#7C8798]">{activePortfolio}</p>
                  </div>
                  <span className="text-[12px] font-medium text-[#5B6777] tabular-nums">
                    {section === 'buildings'
                      ? `${enterpriseState.properties.length} buildings · ${enterpriseState.units.length} apartments`
                      : section === 'tenants'
                      ? `${enterpriseState.tenants.filter((t) => t.status === 'Active').length} active residents`
                      : section === 'payments'
                      ? `${enterpriseState.payments.length} recent deposits`
                      : section === 'maintenance'
                      ? `${enterpriseState.workOrders.length} tracked requests`
                      : section === 'notices'
                      ? `${enterpriseState.announcements.length} notices`
                      : 'Live portfolio metrics'}
                  </span>
                </div>

                <div className="divide-y divide-[#E8ECF2]">
                  {section === 'buildings' &&
                    enterpriseState.properties.map((prop) => {
                      const units = enterpriseState.units.filter((u) => u.propertyId === prop.id);
                      const occupied = units.filter((u) => u.status === 'Occupied').length;
                      return (
                        <div
                          key={prop.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#1D2533]">{prop.name}</div>
                            <div className="truncate text-[12px] text-[#7C8798]">
                              {prop.streetAddress}, {prop.suburb} · {prop.city}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-4 text-[13px] tabular-nums">
                            <span className="font-medium text-[#333F4F]">
                              {occupied}/{units.length} Occupied
                            </span>
                            <ChevronRight className="h-4 w-4 text-[#7C8798]" />
                          </div>
                        </div>
                      );
                    })}

                  {section === 'tenants' &&
                    enterpriseState.tenants.slice(0, 6).map((tenant) => {
                      const prop = enterpriseState.properties.find(
                        (p) => p.id === tenant.currentPropertyId
                      );
                      return (
                        <div
                          key={tenant.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#1D2533]">
                              {tenant.fullName}
                            </div>
                            <div className="truncate text-[12px] text-[#7C8798]">
                              {prop?.name ?? 'Portfolio'} · {tenant.accountCode}
                            </div>
                          </div>
                          <div className="shrink-0 text-[13px] font-semibold tabular-nums">
                            {tenant.accountBalance > 0 ? (
                              <span className="text-[#D92D20]">
                                {formatZar(tenant.accountBalance)} overdue
                              </span>
                            ) : (
                              <span className="text-[#16A34A]">Paid up</span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                  {section === 'payments' &&
                    enterpriseState.payments.slice(0, 6).map((payment) => {
                      const prop = enterpriseState.properties.find(
                        (p) => p.id === payment.propertyId
                      );
                      return (
                        <div
                          key={payment.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#1D2533]">
                              {payment.reference}
                            </div>
                            <div className="truncate text-[12px] text-[#7C8798]">
                              {prop?.name ?? 'Portfolio'} · {payment.receivedDate}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3 tabular-nums">
                            <span className="text-[13px] font-semibold text-[#1D2533]">
                              {formatZar(payment.amount)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                payment.settlementStatus === 'Settled & Confirmed'
                                  ? 'bg-[#DCFCE7] text-[#166534]'
                                  : 'bg-[#FEF3C7] text-[#92400E]'
                              }`}
                            >
                              {payment.settlementStatus === 'Settled & Confirmed'
                                ? 'Matched'
                                : 'Needs match'}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                  {section === 'maintenance' &&
                    enterpriseState.workOrders.slice(0, 6).map((wo) => {
                      const prop = enterpriseState.properties.find((p) => p.id === wo.propertyId);
                      return (
                        <div
                          key={wo.id}
                          className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#1D2533]">{wo.title}</div>
                            <div className="truncate text-[12px] text-[#7C8798]">
                              {prop?.name ?? 'Building'} · Logged {wo.createdAt.slice(0, 10)} · {wo.workOrderNumber}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#142B6F]">
                            {wo.status}
                          </span>
                        </div>
                      );
                    })}

                  {section === 'notices' &&
                    enterpriseState.announcements.slice(0, 5).map((ann) => (
                      <div
                        key={ann.id}
                        className="flex items-center justify-between gap-4 px-6 py-3.5 text-[14px] hover:bg-[#F8F9FB]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#1D2533]">{ann.title}</div>
                          <div className="truncate text-[12px] text-[#7C8798]">
                            {ann.audience} · {ann.sentAt.slice(0, 10)}
                          </div>
                        </div>
                        <span className="shrink-0 text-[12px] font-medium text-[#5B6777]">
                          {ann.category}
                        </span>
                      </div>
                    ))}

                  {section === 'reports' && (
                    <div className="px-6 py-4 text-[13.5px] text-[#4B5563]">
                      Live metrics across {enterpriseState.properties.length} residential properties
                      and {enterpriseState.units.length} apartments.
                    </div>
                  )}
                </div>
              </FoundationCard>
            </div>
          )}
        </div>

        <FoundationFooter />
      </div>
    </div>
  );
}
