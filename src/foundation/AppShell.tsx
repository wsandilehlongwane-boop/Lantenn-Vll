import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Home,
  Inbox,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { LantennLogo } from '../components/LantennLogo';
import { EnterpriseState } from '../enterprise/types';
import { DepartmentIcon } from './CustomDepartmentView';
import { DepartmentBlueprint } from './departmentEngine';
import { ManagedEmployee, getAllowedNavForEmployee } from './employeeAccess';
import {
  FoundationNotification,
  FoundationSectionId,
  FoundationTask,
  RAIL_NAV_ITEMS,
  getPendingTaskCount,
  getUnreadNotificationCount,
} from './navigation';
import { DueDateTag } from './ReusableCards';
import { UniversalSearch } from './UniversalSearch';

export function SectionIcon({
  section,
  className = 'h-5 w-5',
}: {
  section: FoundationSectionId;
  className?: string;
}) {
  switch (section) {
    case 'home':
      return <Home className={className} strokeWidth={1.7} />;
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
    case 'tasks':
      return <Inbox className={className} strokeWidth={1.7} />;
    case 'saved':
      return <Bookmark className={className} strokeWidth={1.7} />;
    case 'settings':
      return <Settings className={className} strokeWidth={1.7} />;
  }
}

interface FlyoutModel {
  title: string;
  links: Array<{ id: string; label: string }>;
  coreSection?: FoundationSectionId;
  customDeptId?: string;
}

interface AppShellProps {
  activeSection: FoundationSectionId;
  activeCustomDeptId: string | null;
  departments: DepartmentBlueprint[];
  managedEmployees: ManagedEmployee[];
  activeEmployee: ManagedEmployee;
  activePortfolio: string;
  organisationName: string;
  enterpriseState: EnterpriseState;
  tasks: FoundationTask[];
  notifications: FoundationNotification[];
  savedCount: number;
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
  onSelectCustomDepartment: (deptId: string, subView?: string) => void;
  onSwitchEmployee: (empId: string) => void;
  onToggleTask: (taskId: string) => void;
  onMarkNotificationRead: (notificationId: string) => void;
  onMarkAllNotificationsRead: () => void;
  onChangePortfolio: (portfolioName: string) => void;
  onCycleLoginGreeting: () => void;
  onReplaySetup: () => void;
  onSignOut: () => void;
  onResetDemo: () => void;
  children: React.ReactNode;
}

type ActivePanel = 'notifications' | 'tasks' | 'profile' | null;

const PORTFOLIO_OPTIONS = [
  'All 6 Buildings (96 Units)',
  'Gauteng North Portfolio',
  'Cape Metro Portfolio',
  'KZN Coastal Portfolio',
];

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppShell({
  activeSection,
  activeCustomDeptId,
  departments,
  managedEmployees,
  activeEmployee,
  activePortfolio,
  organisationName,
  enterpriseState,
  tasks,
  notifications,
  savedCount,
  onNavigate,
  onSelectCustomDepartment,
  onSwitchEmployee,
  onToggleTask,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onChangePortfolio,
  onCycleLoginGreeting,
  onReplaySetup,
  onSignOut,
  onResetDemo,
  children,
}: AppShellProps) {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');
  const [taskTab, setTaskTab] = useState<'pending' | 'completed'>('pending');
  const [hoveredFlyout, setHoveredFlyout] = useState<FlyoutModel | null>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(64);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const hoverTimeoutRef = useRef<number | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = getUnreadNotificationCount(notifications);
  const pendingTaskCount = getPendingTaskCount(tasks);

  const allowedNav = useMemo(
    () => getAllowedNavForEmployee(activeEmployee, departments),
    [activeEmployee, departments]
  );

  const enabledCoreMap = useMemo(() => {
    const map = new Map<FoundationSectionId, DepartmentBlueprint>();
    for (const d of departments) {
      if (d.isCore && d.coreSectionId) {
        map.set(d.coreSectionId, d);
      }
    }
    return map;
  }, [departments]);

  const primaryCoreRailItems = useMemo(
    () =>
      RAIL_NAV_ITEMS.filter((item) => {
        if (item.pinBottom) return false;
        if (!allowedNav.allowedCoreSections.has(item.id)) return false;
        const coreDept = enabledCoreMap.get(item.id);
        if (coreDept && !coreDept.enabled) return false;
        return true;
      }),
    [allowedNav, enabledCoreMap]
  );

  const customRailDepartments = useMemo(
    () =>
      departments.filter(
        (d) => !d.isCore && d.enabled && allowedNav.allowedCustomDepartmentIds.has(d.id)
      ),
    [departments, allowedNav]
  );

  const bottomRailItems = useMemo(
    () =>
      RAIL_NAV_ITEMS.filter(
        (item) => item.pinBottom && allowedNav.allowedCoreSections.has(item.id)
      ),
    [allowedNav]
  );

  const activeSwitchableEmployees = useMemo(
    () => managedEmployees.filter((e) => e.status === 'Active'),
    [managedEmployees]
  );

  const ownerEmployee = useMemo(
    () => managedEmployees.find((e) => e.isOwner) ?? managedEmployees[0],
    [managedEmployees]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePanel(null);
        setHoveredFlyout(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        activePanel === 'profile' &&
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setActivePanel(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [activePanel]);

  const openFlyout = (model: FlyoutModel, e: React.MouseEvent<HTMLButtonElement>) => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (model.links.length <= 1) {
      setHoveredFlyout(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clampedTop = Math.min(Math.max(rect.top - 8, 60), window.innerHeight - 260);
    setFlyoutTop(clampedTop);
    setHoveredFlyout(model);
  };

  const handleRailLeave = () => {
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredFlyout(null);
    }, 180);
  };

  const handleFlyoutEnter = () => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  const visibleNotifications =
    notifTab === 'unread' ? notifications.filter((n) => !n.read) : notifications;
  const visibleTasks =
    taskTab === 'pending'
      ? tasks.filter((t) => !t.completed)
      : tasks.filter((t) => t.completed);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F5F6F8] text-[#1D2533]">
      {/* Top Global White Header */}
      <header className="relative z-40 flex h-14 shrink-0 items-center justify-between border-b border-[#DCE1E8] bg-white px-3 md:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#333F4F] hover:bg-[#F5F6F8] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate('home', 'overview');
              setActivePanel(null);
            }}
            aria-label="Lantenn Home"
            className="flex items-center rounded-lg py-1 pr-2 focus:outline-none"
          >
            <LantennLogo variant="black" className="h-[22px]" />
          </button>
        </div>

        {/* Centered Pill Universal Search on Inner Department Pages */}
        {(activeSection !== 'home' || activeCustomDeptId !== null) && (
          <div className="mx-4 hidden flex-1 justify-center md:flex">
            <UniversalSearch
              variant="header"
              enterpriseState={enterpriseState}
              tasks={tasks}
              onNavigate={(sec, sub) => {
                onNavigate(sec, sub);
                setActivePanel(null);
              }}
            />
          </div>
        )}

        {/* Right Utility Icons matching Workday header */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {allowedNav.allowedCoreSections.has('notices') && (
            <button
              type="button"
              onClick={() => {
                onNavigate('notices', 'overview');
                setActivePanel(null);
              }}
              aria-label="Notices and Updates"
              title="Notices"
              className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                activeSection === 'notices' && !activeCustomDeptId
                  ? 'bg-[#EEF5FF] text-[#142B6F]'
                  : 'text-[#333F4F] hover:bg-[#F5F6F8]'
              }`}
            >
              <MessageSquare className="h-[19px] w-[19px]" strokeWidth={1.7} />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setActivePanel((p) => (p === 'notifications' ? null : 'notifications'))
            }
            aria-label={`Notifications (${unreadCount} unread)`}
            data-testid="header-notifications-btn"
            className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              activePanel === 'notifications'
                ? 'bg-[#EEF5FF] text-[#142B6F]'
                : 'text-[#333F4F] hover:bg-[#F5F6F8]'
            }`}
          >
            <Bell className="h-[19px] w-[19px]" strokeWidth={1.7} />
            {unreadCount > 0 && (
              <span
                data-testid="notifications-badge"
                className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-bold leading-none text-white tabular-nums"
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'tasks' ? null : 'tasks'))}
            aria-label={`Task Centre (${pendingTaskCount} pending)`}
            data-testid="header-tasks-btn"
            className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              activePanel === 'tasks' || activeSection === 'tasks'
                ? 'bg-[#EEF5FF] text-[#142B6F]'
                : 'text-[#333F4F] hover:bg-[#F5F6F8]'
            }`}
          >
            <Inbox className="h-[19px] w-[19px]" strokeWidth={1.7} />
            {pendingTaskCount > 0 && (
              <span
                data-testid="tasks-badge"
                className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-bold leading-none text-white tabular-nums"
              >
                {pendingTaskCount}
              </span>
            )}
          </button>

          <div ref={profileRef} className="relative ml-1">
            <button
              type="button"
              onClick={() => setActivePanel((p) => (p === 'profile' ? null : 'profile'))}
              aria-label="Open profile menu"
              data-testid="header-profile-btn"
              className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 transition-colors ${
                activePanel === 'profile'
                  ? 'border-[#142B6F]'
                  : 'border-transparent hover:border-[#C8E0FF]'
              }`}
            >
              {activeEmployee.isOwner ? (
                <img
                  src="/assets/aistudio/image_7ce5dd7c.png"
                  alt={activeEmployee.fullName}
                  className="h-full w-full scale-[1.32] object-cover object-[50%_26%]"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-[#142B6F] text-[12px] font-bold text-white">
                  {getInitials(activeEmployee.fullName)}
                </span>
              )}
            </button>

            {activePanel === 'profile' && (
              <div
                data-testid="profile-menu-popover"
                className="flyout-shadow absolute right-0 top-[calc(100%+10px)] z-50 w-[304px] overflow-hidden rounded-2xl border border-[#DCE1E8] bg-white"
              >
                <div className="border-b border-[#E8ECF2] px-5 py-4">
                  <div className="flex items-center gap-3">
                    {activeEmployee.isOwner ? (
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-[#DCE1E8]">
                        <img
                          src="/assets/aistudio/image_7ce5dd7c.png"
                          alt={activeEmployee.fullName}
                          className="h-full w-full scale-[1.32] object-cover object-[50%_26%]"
                        />
                      </div>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#142B6F] text-[14px] font-bold text-white">
                        {getInitials(activeEmployee.fullName)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-display text-[14px] font-bold text-[#1D2533]">
                        {activeEmployee.fullName}
                      </div>
                      <div className="truncate text-[12px] text-[#5B6777]">
                        {activeEmployee.jobPosition} · {activeEmployee.departmentName}
                      </div>
                      <div className="truncate text-[11px] text-[#7C8798]">
                        {organisationName}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Switch Account / View As Employee */}
                <div className="border-b border-[#E8ECF2] px-3 py-2.5">
                  <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                    Switch Account
                  </div>
                  <div className="max-h-[144px] space-y-0.5 overflow-y-auto">
                    {activeSwitchableEmployees.map((emp) => {
                      const isCurrent = emp.id === activeEmployee.id;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          data-testid={`switch-account-${emp.id}`}
                          onClick={() => {
                            onSwitchEmployee(emp.id);
                            setActivePanel(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                            isCurrent
                              ? 'bg-[#EEF5FF] font-semibold text-[#142B6F]'
                              : 'text-[#1D2533] hover:bg-[#F5F6F8]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{emp.fullName}</div>
                            <div className="truncate text-[11px] text-[#5B6777]">
                              {emp.jobPosition}
                            </div>
                          </div>
                          {isCurrent && <Check className="h-3.5 w-3.5 shrink-0 text-[#142B6F]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeEmployee.isOwner && (
                  <div className="border-b border-[#E8ECF2] px-5 py-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                      Active Portfolio Scope
                    </label>
                    <select
                      value={activePortfolio}
                      onChange={(e) => onChangePortfolio(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-1.5 text-[13px] font-medium text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    >
                      {PORTFOLIO_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="py-1.5">
                  {allowedNav.allowedCoreSections.has('settings') && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('settings', 'organisation');
                          setActivePanel(null);
                        }}
                        className="flex w-full items-center justify-between px-5 py-2.5 text-[13px] font-medium text-[#1D2533] hover:bg-[#F5F6F8]"
                      >
                        <span>Organisation Settings</span>
                        <ChevronRight className="h-4 w-4 text-[#7C8798]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('settings', 'team-access');
                          setActivePanel(null);
                        }}
                        className="flex w-full items-center justify-between px-5 py-2.5 text-[13px] font-medium text-[#1D2533] hover:bg-[#F5F6F8]"
                      >
                        <span>Team & Access</span>
                        <ChevronRight className="h-4 w-4 text-[#7C8798]" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('tasks', 'pending');
                      setActivePanel(null);
                    }}
                    className="flex w-full items-center justify-between px-5 py-2.5 text-[13px] font-medium text-[#1D2533] hover:bg-[#F5F6F8]"
                  >
                    <span>Task Centre</span>
                    <span className="rounded-full bg-[#EEF5FF] px-2 py-0.5 text-[11px] font-semibold text-[#142B6F] tabular-nums">
                      {pendingTaskCount}
                    </span>
                  </button>
                </div>

                <div className="space-y-1 border-t border-[#E8ECF2] px-3 py-2">
                  <button
                    type="button"
                    data-testid="cycle-login-greeting-btn"
                    onClick={() => {
                      onCycleLoginGreeting();
                      onNavigate('home', 'overview');
                      setActivePanel(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#142B6F] hover:bg-[#EEF5FF]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Preview Next Login Greeting</span>
                  </button>
                  {activeEmployee.isOwner && (
                    <>
                      <button
                        type="button"
                        data-testid="replay-setup-btn"
                        onClick={() => {
                          onReplaySetup();
                          setActivePanel(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#333F4F] hover:bg-[#F5F6F8]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Replay First-Time Setup</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetDemo();
                          setActivePanel(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#5B6777] hover:bg-[#F5F6F8] hover:text-[#1D2533]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Sample Portfolio</span>
                      </button>
                    </>
                  )}
                  <div className="my-1 border-t border-[#E8ECF2]" />
                  <button
                    type="button"
                    data-testid="profile-signout-btn"
                    onClick={() => {
                      setActivePanel(null);
                      onSignOut();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#5B6777] transition-colors hover:bg-[#FEF2F2] hover:text-[#B42318]"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.85} />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Compact, clearly-labelled Sign out control */}
          <button
            type="button"
            data-testid="owner-header-signout-btn"
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
            className="ml-1 inline-flex h-8 items-center gap-1 rounded-full bg-[#F5F6F8] px-2 text-[11.5px] font-medium text-[#5B6777] transition-colors hover:bg-[#FEE4E2] hover:text-[#B42318] sm:px-2.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-[14px] w-[14px]" strokeWidth={2} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      {/* Body Container: Slim Left Navigation Rail + Main Page Content */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Slim Left Navigation Rail */}
        <aside
          aria-label="Primary navigation"
          onMouseLeave={handleRailLeave}
          className="relative z-30 hidden w-[76px] shrink-0 flex-col justify-between border-r border-[#DCE1E8] bg-white py-3 md:flex"
        >
          <nav className="flex flex-col items-center gap-1.5 overflow-y-auto px-1">
            {primaryCoreRailItems.map((item) => {
              const isActive = activeCustomDeptId === null && activeSection === item.id;
              const displayLabel =
                item.id === 'payments' ? 'Finance' : item.shortLabel;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`rail-${item.id}`}
                  onMouseEnter={(e) =>
                    openFlyout(
                      {
                        title: item.id === 'payments' ? 'Finance' : item.flyoutTitle,
                        links: item.flyoutLinks,
                        coreSection: item.id,
                      },
                      e
                    )
                  }
                  onClick={() => {
                    onNavigate(item.id, item.subNav[0]?.id);
                    setHoveredFlyout(null);
                    setActivePanel(null);
                  }}
                  className="group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-center transition-colors focus:outline-none"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                      isActive
                        ? 'bg-[#C8E0FF] text-[#142B6F]'
                        : 'text-[#333F4F] group-hover:bg-[#F1F5FA] group-hover:text-[#142B6F]'
                    }`}
                  >
                    <SectionIcon section={item.id} className="h-[19px] w-[19px]" />
                  </span>
                  <span
                    className={`max-w-[66px] truncate text-[10.5px] leading-tight ${
                      isActive
                        ? 'font-semibold text-[#1D2533]'
                        : 'font-medium text-[#5B6777] group-hover:text-[#1D2533]'
                    }`}
                  >
                    {displayLabel}
                  </span>
                </button>
              );
            })}

            {/* Dynamic Custom Department Rail Tabs (e.g. Cleaning, Security, Parking) */}
            {customRailDepartments.map((dept) => {
              const isActive = activeCustomDeptId === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  data-testid={`rail-custom-${dept.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  onMouseEnter={(e) =>
                    openFlyout(
                      {
                        title: dept.name,
                        links: dept.subNav,
                        customDeptId: dept.id,
                      },
                      e
                    )
                  }
                  onClick={() => {
                    onSelectCustomDepartment(dept.id, dept.subNav[0]?.id);
                    setHoveredFlyout(null);
                    setActivePanel(null);
                  }}
                  className="group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-center transition-colors focus:outline-none"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                      isActive
                        ? 'bg-[#C8E0FF] text-[#142B6F]'
                        : 'text-[#333F4F] group-hover:bg-[#F1F5FA] group-hover:text-[#142B6F]'
                    }`}
                  >
                    <DepartmentIcon iconKey={dept.iconKey} className="h-[19px] w-[19px]" />
                  </span>
                  <span
                    className={`max-w-[66px] truncate text-[10.5px] leading-tight ${
                      isActive
                        ? 'font-semibold text-[#1D2533]'
                        : 'font-medium text-[#5B6777] group-hover:text-[#1D2533]'
                    }`}
                  >
                    {dept.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Pinned Bottom Rail Items (Settings + Sign out) */}
          <div className="flex flex-col items-center gap-1.5 border-t border-[#E8ECF2] px-1 pt-2.5">
            {bottomRailItems.map((item) => {
              const isActive = activeCustomDeptId === null && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`rail-${item.id}`}
                  onMouseEnter={(e) =>
                    item.flyoutLinks.length > 1
                      ? openFlyout(
                          {
                            title: item.flyoutTitle,
                            links: item.flyoutLinks,
                            coreSection: item.id,
                          },
                          e
                        )
                      : setHoveredFlyout(null)
                  }
                  onClick={() => {
                    onNavigate(item.id, item.subNav[0]?.id);
                    setHoveredFlyout(null);
                    setActivePanel(null);
                  }}
                  className="group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-center transition-colors focus:outline-none"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                      isActive
                        ? 'bg-[#C8E0FF] text-[#142B6F]'
                        : 'text-[#333F4F] group-hover:bg-[#F1F5FA] group-hover:text-[#142B6F]'
                    }`}
                  >
                    <SectionIcon section={item.id} className="h-[19px] w-[19px]" />
                  </span>
                  <span
                    className={`max-w-[66px] truncate text-[10.5px] leading-tight ${
                      isActive
                        ? 'font-semibold text-[#1D2533]'
                        : 'font-medium text-[#5B6777] group-hover:text-[#1D2533]'
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              data-testid="rail-signout-btn"
              onClick={onSignOut}
              className="group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-center transition-colors focus:outline-none"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[#5B6777] transition-colors group-hover:bg-[#EEF5FF] group-hover:text-[#142B6F]">
                <LogOut className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </span>
              <span className="max-w-[66px] truncate text-[10.5px] font-medium leading-tight text-[#5B6777] group-hover:text-[#142B6F]">
                Sign out
              </span>
            </button>
          </div>
        </aside>

        {/* Workday-Style Floating Flyout Submenu Card */}
        {hoveredFlyout && (
          <div
            data-testid="rail-flyout-menu"
            onMouseEnter={handleFlyoutEnter}
            onMouseLeave={handleRailLeave}
            style={{ top: `${flyoutTop}px` }}
            className="flyout-shadow fixed left-[80px] z-50 hidden min-w-[228px] rounded-2xl border border-[#DCE1E8] bg-white px-5 py-4 md:block"
          >
            <div className="font-display text-[15px] font-bold text-[#1D2533]">
              {hoveredFlyout.title}
            </div>
            <div className="mt-3 flex flex-col gap-1">
              {hoveredFlyout.links.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    if (hoveredFlyout.customDeptId) {
                      onSelectCustomDepartment(hoveredFlyout.customDeptId, link.id);
                    } else if (hoveredFlyout.coreSection) {
                      const targetSection =
                        hoveredFlyout.coreSection === 'home' && link.id === 'tasks'
                          ? 'tasks'
                          : hoveredFlyout.coreSection;
                      const targetSub =
                        hoveredFlyout.coreSection === 'home' && link.id === 'tasks'
                          ? 'pending'
                          : link.id;
                      onNavigate(targetSection, targetSub);
                    }
                    setHoveredFlyout(null);
                  }}
                  className="rounded-lg px-2 py-2 text-left text-[14px] font-normal text-[#333F4F] transition-colors hover:bg-[#EEF5FF] hover:text-[#142B6F]"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-[#0C1A4B]/30 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 flex h-full w-[272px] flex-col bg-white shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b border-[#DCE1E8] px-4">
                <LantennLogo variant="black" className="h-[20px]" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-[#5B6777] hover:bg-[#F5F6F8]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-3">
                {primaryCoreRailItems.map((item) => {
                  const isActive = activeCustomDeptId === null && activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id, item.subNav[0]?.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors ${
                        isActive
                          ? 'bg-[#EEF5FF] font-semibold text-[#142B6F]'
                          : 'font-medium text-[#333F4F] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      <SectionIcon section={item.id} className="h-[18px] w-[18px]" />
                      <span>{item.id === 'payments' ? 'Finance' : item.label}</span>
                    </button>
                  );
                })}
                {customRailDepartments.map((dept) => {
                  const isActive = activeCustomDeptId === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => {
                        onSelectCustomDepartment(dept.id, dept.subNav[0]?.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors ${
                        isActive
                          ? 'bg-[#EEF5FF] font-semibold text-[#142B6F]'
                          : 'font-medium text-[#333F4F] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      <DepartmentIcon iconKey={dept.iconKey} className="h-[18px] w-[18px]" />
                      <span>{dept.name}</span>
                    </button>
                  );
                })}
                <div className="my-2 border-t border-[#E8ECF2]" />
                {bottomRailItems.map((item) => {
                  const isActive = activeCustomDeptId === null && activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id, item.subNav[0]?.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors ${
                        isActive
                          ? 'bg-[#EEF5FF] font-semibold text-[#142B6F]'
                          : 'font-medium text-[#333F4F] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      <SectionIcon section={item.id} className="h-[18px] w-[18px]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-testid="mobile-signout-btn"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-[#333F4F] transition-colors hover:bg-[#EEF5FF] hover:text-[#142B6F]"
                >
                  <LogOut className="h-[18px] w-[18px] text-[#5B6777]" strokeWidth={1.9} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Surface */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Employee Scoped View Strip (only when viewing as non-owner employee) */}
          {!activeEmployee.isOwner && ownerEmployee && (
            <div
              data-testid="employee-view-banner"
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#C8E0FF] bg-[#142B6F] px-4 py-2 text-[12.5px] text-white"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{activeEmployee.fullName}</span>
                <span className="text-white/70">·</span>
                <span className="text-white/90">
                  {activeEmployee.jobPosition} · {activeEmployee.departmentName}
                </span>
              </div>
              <button
                type="button"
                data-testid="return-to-owner-btn"
                onClick={() => onSwitchEmployee(ownerEmployee.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#142B6F] hover:bg-[#EEF5FF]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Owner</span>
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        </main>

        {/* Notification Centre Slide-Over Drawer */}
        {activePanel === 'notifications' && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-[#0C1A4B]/20"
              onClick={() => setActivePanel(null)}
            />
            <aside
              data-testid="notification-centre-drawer"
              className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-[#DCE1E8] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#1D2533]">
                    Notifications
                  </h2>
                  <p className="text-[12px] text-[#7C8798]">
                    {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  aria-label="Close notifications"
                  className="rounded-lg p-1.5 text-[#5B6777] hover:bg-[#F5F6F8]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNotifTab('all')}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      notifTab === 'all'
                        ? 'bg-[#142B6F] text-white'
                        : 'text-[#5B6777] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('unread')}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      notifTab === 'unread'
                        ? 'bg-[#142B6F] text-white'
                        : 'text-[#5B6777] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[12px] font-semibold text-[#142B6F] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="flex-1 divide-y divide-[#E8ECF2] overflow-y-auto">
                {visibleNotifications.length === 0 ? (
                  <div className="px-6 py-14 text-center text-[13px] text-[#7C8798]">
                    No unread notifications right now.
                  </div>
                ) : (
                  visibleNotifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        onMarkNotificationRead(notif.id);
                        onNavigate(notif.section, notif.subView);
                        setActivePanel(null);
                      }}
                      className={`flex w-full items-start gap-3 px-6 py-4 text-left transition-colors hover:bg-[#F8F9FB] ${
                        !notif.read ? 'bg-[#F5F9FF]/60' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !notif.read ? 'bg-[#142B6F]' : 'bg-transparent'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                            {notif.category}
                          </span>
                          <span className="text-[11px] text-[#7C8798]">{notif.timeAgo}</span>
                        </div>
                        <div className="mt-1 text-[14px] font-semibold text-[#1D2533]">
                          {notif.title}
                        </div>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-[#5B6777]">
                          {notif.detail}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Task Centre Slide-Over Drawer */}
        {activePanel === 'tasks' && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-[#0C1A4B]/20"
              onClick={() => setActivePanel(null)}
            />
            <aside
              data-testid="task-centre-drawer"
              className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-[#DCE1E8] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#1D2533]">
                    Task Centre
                  </h2>
                  <p className="text-[12px] text-[#7C8798] tabular-nums">
                    {pendingTaskCount} items waiting for your action
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  aria-label="Close Task Centre"
                  className="rounded-lg p-1.5 text-[#5B6777] hover:bg-[#F5F6F8]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskTab('pending')}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      taskTab === 'pending'
                        ? 'bg-[#142B6F] text-white'
                        : 'text-[#5B6777] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    Pending ({pendingTaskCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskTab('completed')}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      taskTab === 'completed'
                        ? 'bg-[#142B6F] text-white'
                        : 'text-[#5B6777] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    Completed ({tasks.length - pendingTaskCount})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('tasks', taskTab);
                    setActivePanel(null);
                  }}
                  className="text-[12px] font-semibold text-[#142B6F] hover:underline"
                >
                  Open full view
                </button>
              </div>

              <div className="flex-1 divide-y divide-[#E8ECF2] overflow-y-auto">
                {visibleTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <CheckCircle2 className="h-8 w-8 text-[#16A34A]" strokeWidth={1.6} />
                    <p className="mt-3 text-[14px] font-semibold text-[#1D2533]">
                      {taskTab === 'pending' ? 'All tasks completed' : 'No completed tasks yet'}
                    </p>
                  </div>
                ) : (
                  visibleTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-start gap-3 px-6 py-4 transition-colors hover:bg-[#F8F9FB]"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={task.completed ? 'Mark task pending' : 'Complete task'}
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          task.completed
                            ? 'border-[#16A34A] bg-[#16A34A] text-white'
                            : 'border-[#94A3B8] bg-white hover:border-[#142B6F]'
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(task.section, task.subView);
                          setActivePanel(null);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <DueDateTag label={task.dueDate} />
                        <div
                          className={`mt-1.5 text-[14px] leading-snug ${
                            task.completed
                              ? 'text-[#7C8798] line-through'
                              : 'font-medium text-[#1D2533]'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-1 text-[12px] text-[#7C8798]">
                          {task.sourceLabel} · {task.relativeTime}
                        </div>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
