import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronRight,
  FileSignature,
  Home,
  Inbox,
  Landmark,
  Megaphone,
  Menu,
  Search,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { LantennLogo } from '../../components/LantennLogo';
import { canAccessPage, getPageMeta, getVisibleNavGroups } from '../permissions';
import { DEMO_ROLE_HUBS, formatRoleName, parseCommandBarAction } from '../workflowEngine';
import { QuickActionKind } from './QuickActionModals';
import { EnterpriseState, NavGroupId, PageId, RouteState } from '../types';

const GROUP_ICONS: Record<NavGroupId, React.ComponentType<{ className?: string }>> = {
  home: Home,
  'my-work': CheckSquare,
  properties: Building2,
  tenants: Users,
  leasing: FileSignature,
  finance: Landmark,
  maintenance: Wrench,
  announcements: Megaphone,
  analytics: BarChart3,
  administration: Settings,
};

export interface BreadcrumbCrumb {
  label: string;
  page?: PageId;
  entityId?: string;
}

export function EnterpriseShell({
  state,
  route,
  breadcrumbs,
  onNavigate,
  onOpenQuickAction,
  onSwitchOrg,
  onSwitchUser,
  onToggleTeamMode,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  toast,
  onDismissToast,
  children,
}: {
  state: EnterpriseState;
  route: RouteState;
  breadcrumbs: BreadcrumbCrumb[];
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction?: (kind: QuickActionKind) => void;
  onSwitchOrg: (orgId: string) => void;
  onSwitchUser?: (employeeId: string) => void;
  onToggleTeamMode?: (enabled: boolean) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  toast: { message: string; tone: 'success' | 'info' | 'warning' } | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const teamMode = state.teamModeEnabled !== false;
  const visibleGroups = useMemo(() => getVisibleNavGroups(activeUser.roleId), [activeUser.roleId]);
  const currentMeta = getPageMeta(route.page);
  const isHome = route.page === 'home-dashboard';

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const mainRef = useRef<HTMLElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    setMobileNavOpen(false);
  }, [route.page, route.entityId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const commandResults = useMemo(
    () => parseCommandBarAction(state, searchQuery, activeUser.roleId),
    [state, searchQuery, activeUser.roleId]
  );

  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const pendingApprovalsCount = state.approvals.filter((a) => a.status === 'Pending').length;

  const renderRailNav = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main Navigation">
      <div className="space-y-1">
        {visibleGroups.map((group) => {
          const Icon = GROUP_ICONS[group.id];
          const isGroupActive = currentMeta.group === group.id;
          const targetPage = group.items[0]?.id ?? 'home-dashboard';

          if (isMobile) {
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => onNavigate(targetPage)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  isGroupActive
                    ? 'bg-[#142B6F] text-white'
                    : 'text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101D35]'
                }`}
              >
                <Icon className={`h-[18px] w-[18px] shrink-0 ${isGroupActive ? 'text-[#FFD601]' : 'text-[#5F6B7A]'}`} />
                <span>{group.label}</span>
              </button>
            );
          }

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => onNavigate(targetPage)}
              aria-label={group.label}
              className={`group flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-center transition-colors cursor-pointer ${
                isGroupActive
                  ? 'bg-[#142B6F] text-white'
                  : 'text-[#5F6B7A] hover:bg-[#F5F7FA] hover:text-[#101D35]'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                  isGroupActive ? 'text-[#FFD601]' : 'text-[#5F6B7A] group-hover:text-[#101D35]'
                }`}
              />
              <span className={`text-[11px] leading-tight whitespace-nowrap ${isGroupActive ? 'font-bold text-white' : 'font-medium'}`}>
                {group.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F5F6F8]">
      {/* Clean Workday-grade Top Utility Bar */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E0E0E0] bg-white px-4 lg:px-5">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475467] hover:bg-[#F3F5F9] lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Exact Uploaded Lantenn Logo */}
          <button
            type="button"
            onClick={() => onNavigate('home-dashboard')}
            aria-label="Lantenn Home"
            className="flex items-center cursor-pointer"
          >
            <LantennLogo variant="black" className="h-[20px] w-auto" />
          </button>
        </div>

        {/* Global Command / Action Search Bar (on inner pages; Home hosts the primary command bar) */}
        {!isHome ? (
          <div ref={searchRef} className="relative hidden md:block flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7686]" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder='Command or search — e.g. "Log maintenance Meridian 204"'
              aria-label="Command or search"
              className="h-9 w-full rounded-xl border border-[#DCE1EA] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#101D35] placeholder:text-[#6B7686] transition-all focus:border-[#142B6F] focus:bg-white focus:outline-none"
            />
            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-40 max-h-80 overflow-y-auto rounded-xl border border-[#E0E0E0] bg-white shadow-xl">
                {commandResults.length === 0 ? (
                  <div className="p-3.5 text-xs text-[#5F6B7A]">No matching commands or records for “{searchQuery}”.</div>
                ) : (
                  <div className="divide-y divide-[#F1F4F8]">
                    {commandResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          if (res.actionType === 'quick-action' && res.quickAction && onOpenQuickAction) {
                            onOpenQuickAction(res.quickAction);
                          } else if (res.page) {
                            onNavigate(res.page, res.entityId, res.subTab);
                          }
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#F5F7FA] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#101D35]">{res.title}</p>
                          <p className="truncate text-[11px] text-[#5F6B7A]">{res.detail}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-[#142B6F]">
                          {res.verb}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="hidden md:block flex-1" />
        )}

        {/* Right Utility Controls: Progressive Simplicity Toggle, Role Hub Switcher, Portfolio Selector, Notifications, Approvals */}
        <div className="flex items-center gap-2 shrink-0">
          {onToggleTeamMode && (
            <button
              type="button"
              onClick={() => onToggleTeamMode(!teamMode)}
              title="Toggle Single-Owner Mode vs Team / Multi-Role Mode"
              className={`hidden xl:inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                teamMode
                  ? 'border-[#142B6F] bg-[#142B6F] text-white'
                  : 'border-[#DCE1EA] bg-[#F8FAFC] text-[#334155] hover:border-[#142B6F]'
              }`}
            >
              <span>{teamMode ? 'Team Mode' : 'Single-Owner'}</span>
            </button>
          )}

          {teamMode && onSwitchUser && (
            <select
              aria-label="Switch Role Hub"
              value={state.activeUserId}
              onChange={(e) => onSwitchUser(e.target.value)}
              className="h-8 max-w-[175px] rounded-lg border border-[#DCE1EA] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#142B6F] focus:border-[#142B6F] focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="emp-exec-1">Portfolio Executive</option>
              {DEMO_ROLE_HUBS.map((hub) => (
                <option key={hub.employeeId} value={hub.employeeId}>
                  {hub.shortLabel}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Select portfolio"
            value={state.activeOrganisationId}
            onChange={(e) => onSwitchOrg(e.target.value)}
            className="hidden sm:block h-8 max-w-[195px] rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-xs font-medium text-[#101D35] focus:border-[#142B6F] focus:outline-none cursor-pointer"
          >
            {state.organisations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              aria-label={`Notifications (${unreadCount} unread)`}
              onClick={() => setNotifOpen((o) => !o)}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475467] hover:bg-[#F3F5F9] hover:text-[#101D35] cursor-pointer"
            >
              <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-10 z-40 w-[330px] overflow-hidden rounded-xl border border-[#E0E0E0] bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-[#EEF1F6] px-4 py-2.5">
                  <span className="text-xs font-bold text-[#101D35]">Notifications</span>
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[11px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 divide-y divide-[#F1F4F8] overflow-y-auto">
                  {state.notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onMarkNotificationRead(n.id);
                        onNavigate(n.linkedPage, n.linkedEntityId);
                        setNotifOpen(false);
                      }}
                      className={`block w-full px-4 py-3 text-left hover:bg-[#F8FAFC] cursor-pointer ${
                        n.read ? 'bg-white' : 'bg-[#FFFDF5]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#101D35]">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#5F6B7A]">{n.message}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Approvals Inbox */}
          {canAccessPage(activeUser.roleId, 'my-approvals') && (
            <button
              type="button"
              aria-label={`Approvals (${pendingApprovalsCount} pending)`}
              onClick={() => onNavigate('my-approvals')}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475467] hover:bg-[#F3F5F9] hover:text-[#101D35] cursor-pointer"
            >
              <Inbox className="h-[17px] w-[17px]" strokeWidth={1.8} />
              {pendingApprovalsCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5B81D] px-1 font-mono text-[10px] font-bold text-[#101D35]">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Layout: Clean Fixed White Left Rail + Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className="hidden lg:flex h-full w-[86px] shrink-0 flex-col border-r border-[#E0E0E0] bg-white"
          aria-label="Primary Navigation"
        >
          {renderRailNav(false)}
          <div className="border-t border-[#EEF1F6] px-2 py-2.5 flex flex-col items-center gap-1" title={`${activeUser.fullName} · ${formatRoleName(activeUser.roleId)}`}>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#142B6F] font-mono text-[11px] font-bold text-[#FFD601]">
              {activeUser.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </span>
            <span className="max-w-full truncate text-[10px] font-semibold text-[#5F6B7A]">
              {activeUser.fullName.split(' ')[0]}
            </span>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-[#101D35]/40" onClick={() => setMobileNavOpen(false)} />
            <aside className="relative z-10 flex h-full w-[248px] flex-col bg-white shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b border-[#E0E0E0] px-4">
                <LantennLogo variant="black" className="h-5 w-auto" />
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1.5 text-[#5F6B7A] hover:bg-[#F3F5F9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderRailNav(true)}
            </aside>
          </div>
        )}

        {/* Main Scrollable Viewport */}
        <main ref={mainRef} className="flex-1 overflow-y-auto bg-[#F5F6F8]">
          {!isHome && breadcrumbs.length > 2 && (
            <div className="border-b border-[#E6E9EF] bg-white px-5 py-2 lg:px-7">
              <div className="mx-auto flex max-w-[1360px] items-center gap-1.5 text-xs">
                {breadcrumbs.slice(1).map((crumb, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />}
                      {isLast || !crumb.page ? (
                        <span className="font-semibold text-[#101D35]">{crumb.label}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate(crumb.page!, crumb.entityId)}
                          className="text-[#5F6B7A] hover:text-[#142B6F] hover:underline cursor-pointer"
                        >
                          {crumb.label}
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-[1360px] px-4 py-5 lg:px-7">{children}</div>
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border border-[#142B6F] bg-[#101D35] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              toast.tone === 'success' ? 'bg-[#16A36A]' : toast.tone === 'warning' ? 'bg-[#F5B81D]' : 'bg-[#60A5FA]'
            }`}
          />
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Dismiss message"
            className="text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
