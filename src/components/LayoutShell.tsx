import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Plus, Search, X } from 'lucide-react';
import { LantennState, NavSection } from '../types/lantenn';
import { GlobalSearchItem, searchPortfolioGlobal } from '../utils/analyticsEngine';
import {
  AnalyticsIcon,
  CommunicationIcon,
  MaintenanceIcon,
  MenuDotsIcon,
  OverviewIcon,
  PropertiesIcon,
  QuickPlusIcon,
  RentWalletIcon,
  ReportsIcon,
  SettingsIcon,
  SignOutIcon,
  TenantsIcon,
} from './LantennIcons';
import { LantennLogo } from './LantennLogo';

interface LayoutShellProps {
  state: LantennState;
  activeSection: NavSection;
  breadcrumb?: string;
  onSelectSection: (section: NavSection) => void;
  onSelectSearchResult: (item: GlobalSearchItem) => void;
  onOpenQuickAdd: () => void;
  onSignOut: () => void;
  unreadMessagesCount: number;
  openMaintenanceCount: number;
  unpaidCount: number;
  todoCount: number;
  children: React.ReactNode;
}

const PRIMARY_NAV: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string; active?: boolean }>;
}[] = [
  { id: 'overview', label: 'Home', icon: OverviewIcon },
  { id: 'properties', label: 'Properties', icon: PropertiesIcon },
  { id: 'tenants', label: 'Tenants', icon: TenantsIcon },
  { id: 'rent', label: 'Rent', icon: RentWalletIcon },
  { id: 'finances', label: 'Finances', icon: ReportsIcon },
  { id: 'maintenance', label: 'Maintenance', icon: MaintenanceIcon },
  { id: 'analytics', label: 'Analytics', icon: AnalyticsIcon },
  { id: 'communication', label: 'Messages', icon: CommunicationIcon },
];

export function LayoutShell({
  state,
  activeSection,
  breadcrumb,
  onSelectSection,
  onSelectSearchResult,
  onOpenQuickAdd,
  onSignOut,
  unreadMessagesCount,
  openMaintenanceCount,
  unpaidCount,
  todoCount,
  children,
}: LayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topSearch, setTopSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const initialLetter = state.landlordName.trim().charAt(0).toUpperCase() || 'S';

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    setTopSearch('');
    setSearchFocused(false);
  }, [activeSection, breadcrumb]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(
    () => searchPortfolioGlobal(state, topSearch),
    [state, topSearch]
  );

  const handleMobileNav = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  const getCountHint = (id: NavSection): number => {
    if (id === 'rent') return unpaidCount;
    if (id === 'maintenance') return openMaintenanceCount;
    if (id === 'communication') return unreadMessagesCount;
    return 0;
  };

  const isMoreSectionActive =
    activeSection === 'finances' ||
    activeSection === 'tenants' ||
    activeSection === 'maintenance' ||
    activeSection === 'analytics' ||
    activeSection === 'communication' ||
    activeSection === 'settings';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#F5F5F8] text-[#111827] flex flex-col">
      {/* Workday-Style Full-Width White Top Bar — Lantenn Logo Far Left, Centered Search on Sub-Pages, Utility Actions Right */}
      <header className="shrink-0 h-[56px] w-full bg-[#FFFFFF] border-b border-[#E1DEE6] px-4 lg:px-5 flex items-center justify-between gap-4 z-40">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            aria-label="Go to Lantenn Home"
            className="flex items-center py-1 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#142B6F] cursor-pointer"
          >
            <LantennLogo variant="black" className="h-[20px] w-auto" />
          </button>
          {breadcrumb && (
            <div className="hidden md:flex items-center gap-2 text-xs text-[#5A6072] pl-2 border-l border-[#E1DEE6]">
              <span className="truncate max-w-[200px] font-medium text-[#111827]">
                {breadcrumb}
              </span>
            </div>
          )}
        </div>

        {/* Centered Global Search Bar on Sub-Pages (Home renders its own Workday centered search under the banner) */}
        {activeSection !== 'overview' ? (
          <div
            ref={searchContainerRef}
            className="hidden md:block relative flex-1 max-w-[440px]"
          >
            <div className="flex items-center gap-2.5 h-[36px] px-3 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus-within:bg-[#FFFFFF] focus-within:border-[#142B6F] focus-within:ring-2 focus-within:ring-[#142B6F]/10 transition-all">
              <Search strokeWidth={1.75} className="w-4 h-4 text-[#5A6072] shrink-0" />
              <input
                type="text"
                value={topSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setTopSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search properties, tenants, repairs, or actions"
                aria-label="Global portfolio search"
                className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
              />
              {topSearch && (
                <button
                  type="button"
                  onClick={() => setTopSearch('')}
                  aria-label="Clear search"
                  className="text-[#5A6072] hover:text-[#111827] cursor-pointer"
                >
                  <X strokeWidth={1.75} className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchFocused && topSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-[42px] bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_12px_28px_rgba(20,43,111,0.12)] py-1 z-50 overflow-hidden">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#5A6072]">
                    No matches for &ldquo;{topSearch}&rdquo;
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectSearchResult(item);
                        setTopSearch('');
                        setSearchFocused(false);
                      }}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F5F5F8] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[#111827] truncate">
                          {item.title}
                        </div>
                        <div className="text-[12px] text-[#5A6072] truncate">
                          {item.subtitle}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#142B6F] bg-[#EEF1F9] px-2 py-0.5 rounded-[4px] shrink-0">
                        {item.category}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Right Utility Icons — Workday Native Density */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="hidden sm:inline-flex items-center gap-1.5 h-[34px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer"
          >
            <Plus strokeWidth={2} className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            aria-label={todoCount > 0 ? `${todoCount} open tasks` : 'Tasks'}
            title={todoCount > 0 ? `${todoCount} open tasks` : 'All caught up'}
            className="relative w-9 h-9 rounded-md hover:bg-[#F5F5F8] text-[#374151] hover:text-[#142B6F] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Bell strokeWidth={1.65} className="w-[18px] h-[18px]" />
            {todoCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[15px] px-1 rounded-[4px] bg-[#FFD601] text-[#142B6F] text-[10px] font-extrabold tabular-nums flex items-center justify-center leading-none">
                {todoCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('communication')}
            aria-label={unreadMessagesCount > 0 ? `${unreadMessagesCount} unread messages` : 'Messages'}
            title="Messages"
            className={`relative w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              activeSection === 'communication'
                ? 'bg-[#EEF1F9] text-[#142B6F]'
                : 'hover:bg-[#F5F5F8] text-[#374151] hover:text-[#142B6F]'
            }`}
          >
            <CommunicationIcon active={activeSection === 'communication'} className="w-[19px] h-[19px]" />
            {unreadMessagesCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[15px] px-1 rounded-[4px] bg-[#142B6F] text-[#FFFFFF] text-[10px] font-bold tabular-nums flex items-center justify-center leading-none">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('settings')}
            aria-label={`${state.landlordName} profile and settings`}
            title={`${state.landlordName} · Settings`}
            className="w-8 h-8 ml-0.5 rounded-full bg-[#142B6F] hover:bg-[#0E2054] text-[#FFD601] text-xs font-extrabold flex items-center justify-center transition-colors cursor-pointer"
          >
            {initialLetter}
          </button>
        </div>
      </header>

      {/* Body Row: Narrow Workday Left Icon Rail (Desktop) + Scrollable Workspace */}
      <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden">
        <aside
          aria-label="Primary navigation"
          className="hidden lg:flex lg:flex-col lg:justify-between w-[84px] shrink-0 h-full bg-[#FFFFFF] border-r border-[#E1DEE6] py-2.5 px-1.5 select-none z-30 overflow-y-auto"
        >
          <nav className="space-y-0.5" aria-label="Main sections">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const countHint = getCountHint(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full py-2 px-1 rounded-md flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EEF1F9] text-[#142B6F] font-semibold'
                      : 'text-[#4B5563] hover:bg-[#F5F5F8] hover:text-[#111827] font-medium'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#142B6F]"
                    />
                  )}
                  <span className="relative flex items-center justify-center">
                    <Icon
                      active={isActive}
                      className={`w-[20px] h-[20px] ${
                        isActive ? 'text-[#142B6F]' : 'text-[#5A6072]'
                      }`}
                    />
                    {countHint > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-3 min-w-[16px] h-[15px] px-1 rounded-[4px] text-[9.5px] font-bold tabular-nums flex items-center justify-center leading-none ${
                          isActive
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#E6E3EE] text-[#142B6F]'
                        }`}
                      >
                        {countHint}
                      </span>
                    )}
                  </span>
                  <span className="text-[10.5px] leading-tight tracking-tight truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="pt-2.5 mt-2 border-t border-[#E1DEE6] space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectSection('settings')}
              aria-current={activeSection === 'settings' ? 'page' : undefined}
              className={`relative w-full py-2 px-1 rounded-md flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                activeSection === 'settings'
                  ? 'bg-[#EEF1F9] text-[#142B6F] font-semibold'
                  : 'text-[#4B5563] hover:bg-[#F5F5F8] hover:text-[#111827] font-medium'
              }`}
            >
              {activeSection === 'settings' && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#142B6F]"
                />
              )}
              <SettingsIcon
                active={activeSection === 'settings'}
                className={`w-[19px] h-[19px] ${
                  activeSection === 'settings' ? 'text-[#142B6F]' : 'text-[#5A6072]'
                }`}
              />
              <span className="text-[10.5px] leading-tight">Settings</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-2 px-1 rounded-md flex flex-col items-center justify-center gap-1 text-[#5A6072] hover:bg-[#F5F5F8] hover:text-[#111827] font-medium transition-colors cursor-pointer"
            >
              <SignOutIcon className="w-[19px] h-[19px] text-[#5A6072]" />
              <span className="text-[10.5px] leading-tight">Sign out</span>
            </button>
          </div>
        </aside>

        {/* Main Viewport Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
          <main
            ref={mainScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#F5F5F8]"
          >
            <div
              className={
                activeSection === 'overview'
                  ? 'w-full pb-10'
                  : 'w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-6 pb-10'
              }
            >
              {children}
            </div>
          </main>

          {/* Mobile Bottom Navigation Bar */}
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden shrink-0 relative z-40 h-[64px] bg-[#FFFFFF] border-t border-[#E1DEE6] px-2 grid grid-cols-5 items-center overflow-visible"
          >
            <button
              type="button"
              onClick={() => handleMobileNav('overview')}
              aria-current={activeSection === 'overview' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                activeSection === 'overview' ? 'text-[#142B6F]' : 'text-[#6B7280]'
              }`}
            >
              <OverviewIcon active={activeSection === 'overview'} className="w-[21px] h-[21px]" />
              <span
                className={`text-[11px] mt-1 leading-none ${
                  activeSection === 'overview' ? 'font-bold text-[#142B6F]' : 'font-medium'
                }`}
              >
                Home
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleMobileNav('properties')}
              aria-current={activeSection === 'properties' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                activeSection === 'properties' ? 'text-[#142B6F]' : 'text-[#6B7280]'
              }`}
            >
              <PropertiesIcon active={activeSection === 'properties'} className="w-[21px] h-[21px]" />
              <span
                className={`text-[11px] mt-1 leading-none ${
                  activeSection === 'properties' ? 'font-bold text-[#142B6F]' : 'font-medium'
                }`}
              >
                Properties
              </span>
            </button>

            <div className="flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={onOpenQuickAdd}
                aria-label="Quick Add"
                className="w-11 h-11 -mt-4 rounded-lg bg-[#FFD601] hover:bg-[#EBC400] active:scale-[0.96] text-[#142B6F] flex items-center justify-center shadow-[0_6px_14px_rgba(20,43,111,0.2)] border-[2px] border-[#FFFFFF] transition-transform cursor-pointer"
              >
                <QuickPlusIcon className="w-5 h-5" />
              </button>
              <span className="text-[11px] font-bold text-[#142B6F] mt-0.5 leading-none">Add</span>
            </div>

            <button
              type="button"
              onClick={() => handleMobileNav('rent')}
              aria-current={activeSection === 'rent' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                activeSection === 'rent' ? 'text-[#142B6F]' : 'text-[#6B7280]'
              }`}
            >
              <RentWalletIcon active={activeSection === 'rent'} className="w-[21px] h-[21px]" />
              <span
                className={`text-[11px] mt-1 leading-none ${
                  activeSection === 'rent' ? 'font-bold text-[#142B6F]' : 'font-medium'
                }`}
              >
                Rent
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-label="Open all sections menu"
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                isMoreSectionActive || mobileMenuOpen ? 'text-[#142B6F]' : 'text-[#6B7280]'
              }`}
            >
              <MenuDotsIcon
                active={isMoreSectionActive || mobileMenuOpen}
                className="w-[21px] h-[21px]"
              />
              <span
                className={`text-[11px] mt-1 leading-none ${
                  isMoreSectionActive || mobileMenuOpen ? 'font-bold text-[#142B6F]' : 'font-medium'
                }`}
              >
                More
              </span>
            </button>
          </nav>
        </div>
      </div>

      {/* Mobile More Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-[2px] flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="More sections"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full bg-[#FFFFFF] rounded-t-xl pt-3 pb-7 px-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#111827]">More</h2>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md bg-[#F5F5F8] text-[#142B6F] cursor-pointer"
              >
                <X strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'analytics' as NavSection,
                    label: 'Analytics',
                    caption: 'KPIs & trends',
                    icon: AnalyticsIcon,
                  },
                  {
                    id: 'tenants' as NavSection,
                    label: 'Tenants',
                    caption: 'Leases & profiles',
                    icon: TenantsIcon,
                  },
                  {
                    id: 'finances' as NavSection,
                    label: 'Finances',
                    caption: 'Profit & expenses',
                    icon: ReportsIcon,
                  },
                  {
                    id: 'maintenance' as NavSection,
                    label: 'Maintenance',
                    caption: 'Jobs & quotes',
                    icon: MaintenanceIcon,
                  },
                  {
                    id: 'communication' as NavSection,
                    label: 'Messages',
                    caption: 'WhatsApp inbox',
                    icon: CommunicationIcon,
                  },
                  {
                    id: 'settings' as NavSection,
                    label: 'Settings',
                    caption: 'Automation & banks',
                    icon: SettingsIcon,
                  },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const countHint = getCountHint(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMobileNav(item.id)}
                    className={`min-h-[58px] px-3.5 py-2.5 rounded-md border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F5F5F8] border-[#DCD9E4] text-[#111827] hover:bg-[#EEF1F9]'
                    }`}
                  >
                    <Icon
                      active={isActive}
                      className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#FFD601]' : 'text-[#142B6F]'}`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-tight">{item.label}</div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isActive ? 'text-[#FFD601]' : 'text-[#5A6072]'
                        }`}
                      >
                        {countHint > 0 ? `${countHint} active` : item.caption}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
