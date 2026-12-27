import { EnterpriseState } from '../enterprise/types';

export type FoundationSectionId =
  | 'home'
  | 'buildings'
  | 'tenants'
  | 'payments'
  | 'maintenance'
  | 'notices'
  | 'reports'
  | 'tasks'
  | 'saved'
  | 'settings';

export interface SubNavItem {
  id: string;
  label: string;
  description?: string;
}

export interface SuggestedLink {
  id: string;
  label: string;
  targetSection: FoundationSectionId;
  targetSubView?: string;
  externalStyle?: boolean;
}

export interface RailNavItem {
  id: FoundationSectionId;
  label: string;
  shortLabel: string;
  pinBottom?: boolean;
  flyoutTitle: string;
  flyoutLinks: SubNavItem[];
  hubTitle: string;
  hubWelcomeHeading: string;
  hubWelcomeCopy: string;
  hubPrimaryActionLabel: string;
  subNav: SubNavItem[];
  suggestedLinks: SuggestedLink[];
}

export interface HomeQuickPill {
  id: string;
  label: string;
  section: FoundationSectionId;
  subView?: string;
}

export interface FoundationTask {
  id: string;
  title: string;
  sourceLabel: string;
  relativeTime: string;
  dueDate: string; // YYYY/MM/DD
  section: FoundationSectionId;
  subView?: string;
  propertyName?: string;
  completed: boolean;
  priority: 'Urgent' | 'Normal';
}

export interface FoundationNotification {
  id: string;
  title: string;
  detail: string;
  timeAgo: string;
  category: 'Payments' | 'Maintenance' | 'Leasing' | 'Notices';
  section: FoundationSectionId;
  subView?: string;
  read: boolean;
}

export interface FoundationAnnouncement {
  id: string;
  title: string;
  summary: string;
  dateLabel: string;
  audience: string;
  imageUrl: string;
}

export interface ImportantDateItem {
  id: string;
  monthShort: string;
  dayNumber: string;
  title: string;
  subtitle: string;
  section: FoundationSectionId;
  subView?: string;
}

export interface SavedRecord {
  id: string;
  title: string;
  category: string;
  subtitle: string;
  section: FoundationSectionId;
  subView?: string;
}

export interface HubShowcaseCard {
  id: string;
  title: string;
  summary: string;
  meta1: string;
  meta2: string;
  meta3: string;
  ctaLabel: string;
  section: FoundationSectionId;
  subView?: string;
  savedItem: SavedRecord;
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Quick Actions' | 'Buildings' | 'Tenants' | 'Maintenance' | 'Tasks';
  section: FoundationSectionId;
  subView?: string;
}

export const HOME_QUICK_PILLS: HomeQuickPill[] = [
  { id: 'pill-buildings', label: 'My Buildings', section: 'buildings', subView: 'overview' },
  { id: 'pill-payments', label: 'Finance', section: 'payments', subView: 'overview' },
  { id: 'pill-maintenance', label: 'Maintenance', section: 'maintenance', subView: 'overview' },
  { id: 'pill-renewals', label: 'Lease Renewals', section: 'tenants', subView: 'renewals' },
  { id: 'pill-team', label: 'Team & Access', section: 'settings', subView: 'team-access' },
];

export const MORE_QUICK_PILLS: HomeQuickPill[] = [
  { id: 'pill-renewals', label: 'Lease Renewals', section: 'tenants', subView: 'renewals' },
  { id: 'pill-notices', label: 'Send Notice', section: 'notices', subView: 'compose' },
  { id: 'pill-reports', label: 'Monthly Reports', section: 'reports', subView: 'overview' },
  { id: 'pill-tasks', label: 'Task Centre', section: 'tasks', subView: 'pending' },
];

export const RAIL_NAV_ITEMS: RailNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    shortLabel: 'Home',
    flyoutTitle: 'Home',
    flyoutLinks: [
      { id: 'overview', label: 'My Dashboard' },
      { id: 'tasks', label: 'Task Centre' },
    ],
    hubTitle: 'Home',
    hubWelcomeHeading: 'Welcome',
    hubWelcomeCopy: 'Your daily overview across buildings, rent collection, and resident requests.',
    hubPrimaryActionLabel: 'Open Task Centre',
    subNav: [{ id: 'overview', label: 'Overview' }],
    suggestedLinks: [],
  },
  {
    id: 'buildings',
    label: 'Buildings',
    shortLabel: 'Buildings',
    flyoutTitle: 'Buildings',
    flyoutLinks: [
      { id: 'overview', label: 'Portfolio Overview' },
      { id: 'register', label: 'Building Register' },
      { id: 'units', label: 'Apartments & Units' },
      { id: 'inspections', label: 'Inspections' },
    ],
    hubTitle: 'Buildings',
    hubWelcomeHeading: 'Welcome to Buildings',
    hubWelcomeCopy:
      'Review every residential complex, apartment availability, and scheduled building inspection from one structured workspace.',
    hubPrimaryActionLabel: 'View Building Register',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'register', label: 'Building Register' },
      { id: 'units', label: 'Apartments' },
      { id: 'inspections', label: 'Inspections' },
    ],
    suggestedLinks: [
      { id: 'sl-b1', label: 'Portfolio Occupancy Summary', targetSection: 'reports', targetSubView: 'occupancy', externalStyle: true },
      { id: 'sl-b2', label: 'Open Maintenance by Building', targetSection: 'maintenance', targetSubView: 'overview' },
    ],
  },
  {
    id: 'tenants',
    label: 'Tenants',
    shortLabel: 'Tenants',
    flyoutTitle: 'Tenants',
    flyoutLinks: [
      { id: 'overview', label: 'Tenant Overview' },
      { id: 'directory', label: 'Resident Directory' },
      { id: 'renewals', label: 'Lease Renewals' },
      { id: 'applications', label: 'Applications' },
    ],
    hubTitle: 'Tenants',
    hubWelcomeHeading: 'Welcome to Tenants',
    hubWelcomeCopy:
      'Keep resident records, active leases, upcoming renewals, and new rental applications clear and easy to act on.',
    hubPrimaryActionLabel: 'Review Expiring Leases',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'directory', label: 'Resident Directory' },
      { id: 'renewals', label: 'Lease Renewals' },
      { id: 'applications', label: 'Applications' },
    ],
    suggestedLinks: [
      { id: 'sl-t1', label: 'Accounts in Arrears', targetSection: 'payments', targetSubView: 'arrears', externalStyle: true },
      { id: 'sl-t2', label: 'Send Resident Notice', targetSection: 'notices', targetSubView: 'compose' },
    ],
  },
  {
    id: 'payments',
    label: 'Payments',
    shortLabel: 'Payments',
    flyoutTitle: 'Payments',
    flyoutLinks: [
      { id: 'overview', label: 'Payments Overview' },
      { id: 'deposits', label: 'Unmatched Deposits' },
      { id: 'arrears', label: 'Late Rent' },
      { id: 'statements', label: 'Statements' },
    ],
    hubTitle: 'Payments',
    hubWelcomeHeading: 'Welcome to Payments',
    hubWelcomeCopy:
      'Track monthly rent collection, match incoming bank deposits quickly, and follow up on overdue accounts without clutter.',
    hubPrimaryActionLabel: 'Match Bank Deposits',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'deposits', label: 'Bank Deposits' },
      { id: 'arrears', label: 'Late Rent' },
      { id: 'statements', label: 'Statements' },
    ],
    suggestedLinks: [
      { id: 'sl-p1', label: 'Monthly Income Report', targetSection: 'reports', targetSubView: 'financial', externalStyle: true },
      { id: 'sl-p2', label: 'Pending Payment Approvals', targetSection: 'tasks', targetSubView: 'pending' },
    ],
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    shortLabel: 'Maintenance',
    flyoutTitle: 'Maintenance',
    flyoutLinks: [
      { id: 'overview', label: 'Maintenance Overview' },
      { id: 'open-tickets', label: 'Open Requests' },
      { id: 'quotes', label: 'Contractor Quotes' },
      { id: 'contractors', label: 'Contractors' },
    ],
    hubTitle: 'Maintenance',
    hubWelcomeHeading: 'Welcome to Maintenance',
    hubWelcomeCopy:
      'Stay ahead of open resident repairs, track how long each request has waited, and approve contractor quotes in one place.',
    hubPrimaryActionLabel: 'Review Waiting Quotes',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'open-tickets', label: 'Open Requests' },
      { id: 'quotes', label: 'Waiting Quotes' },
      { id: 'contractors', label: 'Contractors' },
    ],
    suggestedLinks: [
      { id: 'sl-m1', label: 'Building Inspections', targetSection: 'buildings', targetSubView: 'inspections', externalStyle: true },
      { id: 'sl-m2', label: 'Maintenance Cost Report', targetSection: 'reports', targetSubView: 'maintenance' },
    ],
  },
  {
    id: 'notices',
    label: 'Notices',
    shortLabel: 'Notices',
    flyoutTitle: 'Notices',
    flyoutLinks: [
      { id: 'overview', label: 'All Notices' },
      { id: 'compose', label: 'Create Notice' },
      { id: 'scheduled', label: 'Scheduled Updates' },
    ],
    hubTitle: 'Notices',
    hubWelcomeHeading: 'Welcome to Notices',
    hubWelcomeCopy:
      'Publish clear building announcements, utility schedules, and community updates to residents across selected properties.',
    hubPrimaryActionLabel: 'View Published Notices',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'compose', label: 'Published Updates' },
      { id: 'scheduled', label: 'Scheduled Notices' },
    ],
    suggestedLinks: [
      { id: 'sl-n1', label: 'Resident Directory', targetSection: 'tenants', targetSubView: 'directory', externalStyle: true },
      { id: 'sl-n2', label: 'Back to Home Feed', targetSection: 'home', targetSubView: 'overview' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    shortLabel: 'Reports',
    flyoutTitle: 'Reports',
    flyoutLinks: [
      { id: 'overview', label: 'Reports Overview' },
      { id: 'financial', label: 'Rent Collection' },
      { id: 'occupancy', label: 'Occupancy' },
      { id: 'maintenance', label: 'Maintenance Turnaround' },
    ],
    hubTitle: 'Reports',
    hubWelcomeHeading: 'Welcome to Reports',
    hubWelcomeCopy:
      'Clear portfolio summaries covering rent performance, building occupancy, and maintenance response times.',
    hubPrimaryActionLabel: 'Open Collection Summary',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'financial', label: 'Rent Collection' },
      { id: 'occupancy', label: 'Occupancy' },
      { id: 'maintenance', label: 'Maintenance' },
    ],
    suggestedLinks: [
      { id: 'sl-r1', label: 'Unmatched Bank Deposits', targetSection: 'payments', targetSubView: 'deposits', externalStyle: true },
      { id: 'sl-r2', label: 'Expiring Leases', targetSection: 'tenants', targetSubView: 'renewals' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    pinBottom: true,
    flyoutTitle: 'Settings',
    flyoutLinks: [
      { id: 'organisation', label: 'Organisation' },
      { id: 'properties', label: 'Properties & Units' },
      { id: 'departments', label: 'Departments' },
      { id: 'team-access', label: 'Employee Access' },
    ],
    hubTitle: 'Settings',
    hubWelcomeHeading: 'Organisation Settings',
    hubWelcomeCopy: 'Update your organisation, properties, departments, and team access anytime.',
    hubPrimaryActionLabel: 'Manage Team',
    subNav: [
      { id: 'organisation', label: 'Organisation' },
      { id: 'properties', label: 'Properties' },
      { id: 'buildings-units', label: 'Buildings & Units' },
      { id: 'management', label: 'Management' },
      { id: 'departments', label: 'Departments' },
      { id: 'team-access', label: 'Team & Access' },
      { id: 'preferences', label: 'Preferences' },
    ],
    suggestedLinks: [
      { id: 'sl-st1', label: 'Return to Home', targetSection: 'home', targetSubView: 'overview' },
    ],
  },
];

export function getRailItem(section: FoundationSectionId): RailNavItem {
  if (section === 'tasks') {
    return {
      id: 'tasks',
      label: 'Task Centre',
      shortLabel: 'Tasks',
      flyoutTitle: 'Task Centre',
      flyoutLinks: [
        { id: 'pending', label: 'Pending Tasks' },
        { id: 'completed', label: 'Completed' },
      ],
      hubTitle: 'Task Centre',
      hubWelcomeHeading: 'Your Task Centre',
      hubWelcomeCopy:
        'Review approvals, lease renewals, payment checks, and maintenance follow-ups waiting for your sign-off.',
      hubPrimaryActionLabel: 'Filter Pending',
      subNav: [
        { id: 'pending', label: 'Pending Tasks' },
        { id: 'completed', label: 'Completed' },
      ],
      suggestedLinks: [
        { id: 'sl-tk1', label: 'Back to Home', targetSection: 'home', targetSubView: 'overview' },
        { id: 'sl-tk2', label: 'Unmatched Deposits', targetSection: 'payments', targetSubView: 'deposits' },
      ],
    };
  }
  return RAIL_NAV_ITEMS.find((item) => item.id === section) ?? RAIL_NAV_ITEMS[0];
}

export function formatZarCompact(amount: number): string {
  if (amount >= 1_000_000) {
    return `R${(amount / 1_000_000).toFixed(2)}m`;
  }
  if (amount >= 1_000) {
    return `R${Math.round(amount / 1_000)}k`;
  }
  return `R${Math.round(amount).toLocaleString('en-ZA')}`;
}

export function formatZar(amount: number): string {
  return `R ${Math.round(amount).toLocaleString('en-ZA')}`;
}

export function buildFoundationSeed(state: EnterpriseState): {
  tasks: FoundationTask[];
  notifications: FoundationNotification[];
  announcements: FoundationAnnouncement[];
  importantDates: ImportantDateItem[];
  savedItems: SavedRecord[];
} {
  const tasks: FoundationTask[] = [
    {
      id: 'ft-1',
      title: 'Approve geyser replacement quote — The Meridian Precinct, Unit 402',
      sourceLabel: 'My Tasks',
      relativeTime: '2 hours ago',
      dueDate: '2026/12/27',
      section: 'maintenance',
      subView: 'quotes',
      propertyName: 'The Meridian Precinct',
      completed: false,
      priority: 'Urgent',
    },
    {
      id: 'ft-2',
      title: 'Match 11 incoming EFT rent deposits — December Rent Roll',
      sourceLabel: 'My Tasks',
      relativeTime: '4 hours ago',
      dueDate: '2026/12/27',
      section: 'payments',
      subView: 'deposits',
      propertyName: 'Highveld Portfolio',
      completed: false,
      priority: 'Urgent',
    },
    {
      id: 'ft-3',
      title: 'Review 6 lease renewals expiring in 30 days — Rosebank Exchange',
      sourceLabel: 'My Tasks',
      relativeTime: '1 day ago',
      dueDate: '2026/12/29',
      section: 'tenants',
      subView: 'renewals',
      propertyName: 'Rosebank Exchange Apartments',
      completed: false,
      priority: 'Normal',
    },
    {
      id: 'ft-4',
      title: 'Sign off annual fire compliance certificate — Menlyn Quarter Residences',
      sourceLabel: 'My Tasks',
      relativeTime: '1 day ago',
      dueDate: '2026/12/30',
      section: 'buildings',
      subView: 'inspections',
      propertyName: 'Menlyn Quarter Residences',
      completed: false,
      priority: 'Normal',
    },
    {
      id: 'ft-5',
      title: 'Confirm tenant application — Unit 108, Atlantic Promenade Flats',
      sourceLabel: 'My Tasks',
      relativeTime: '2 days ago',
      dueDate: '2026/12/31',
      section: 'tenants',
      subView: 'applications',
      propertyName: 'Atlantic Promenade Flats',
      completed: false,
      priority: 'Normal',
    },
  ];

  const notifications: FoundationNotification[] = [
    {
      id: 'fn-1',
      title: 'Quote received from Highveld Plumbing',
      detail: 'R 8 450 quote uploaded for Unit 402 geyser replacement at The Meridian Precinct.',
      timeAgo: '18 mins ago',
      category: 'Maintenance',
      section: 'maintenance',
      subView: 'quotes',
      read: false,
    },
    {
      id: 'fn-2',
      title: 'New bank statement batch imported',
      detail: '11 rent deposits totalling R 107 400 are ready to match to resident accounts.',
      timeAgo: '1 hour ago',
      category: 'Payments',
      section: 'payments',
      subView: 'deposits',
      read: false,
    },
    {
      id: 'fn-3',
      title: 'Lease renewal accepted',
      detail: 'Sipho Dlamini signed the 12-month renewal for Unit 204 at Rosebank Exchange.',
      timeAgo: '3 hours ago',
      category: 'Leasing',
      section: 'tenants',
      subView: 'renewals',
      read: false,
    },
    {
      id: 'fn-4',
      title: 'Scheduled generator maintenance notice sent',
      detail: 'Delivered to 32 residents at Menlyn Quarter Residences.',
      timeAgo: 'Yesterday',
      category: 'Notices',
      section: 'notices',
      subView: 'overview',
      read: true,
    },
  ];

  const announcements: FoundationAnnouncement[] = [
    {
      id: 'fa-1',
      title: 'January Rent Roll & Automated EFT Matching',
      summary:
        'December collections reached 82.2% across all 6 residential complexes. Please match remaining deposits before month-end close.',
      dateLabel: '25 Dec 2026',
      audience: 'All Portfolio Staff',
      imageUrl: '/assets/foundation/modern_sa_apartments.jpg',
    },
    {
      id: 'fa-2',
      title: 'Summer Storm Preventative Roof Checks',
      summary:
        'Gauteng and KZN building supervisors will complete gutter and waterproofing checks across 96 apartments this week.',
      dateLabel: '23 Dec 2026',
      audience: 'Operations & Maintenance',
      imageUrl: '/assets/foundation/modern_sa_apartments.jpg',
    },
    {
      id: 'fa-3',
      title: 'Q1 Lease Renewal Offers Ready for Review',
      summary:
        'Updated 2027 escalation schedules are prepared for 39 apartments approaching lease expiry.',
      dateLabel: '20 Dec 2026',
      audience: 'Leasing Team',
      imageUrl: '/assets/foundation/modern_sa_apartments.jpg',
    },
  ];

  const importantDates: ImportantDateItem[] = [
    {
      id: 'id-1',
      monthShort: 'DEC',
      dayNumber: '28',
      title: 'Month-End Rent Reconciliation Cutoff',
      subtitle: 'Payments · Highveld Portfolio',
      section: 'payments',
      subView: 'deposits',
    },
    {
      id: 'id-2',
      monthShort: 'JAN',
      dayNumber: '01',
      title: 'January Rent Billing Cycle Opens',
      subtitle: 'Payments · 91 Active Tenants',
      section: 'payments',
      subView: 'overview',
    },
    {
      id: 'id-3',
      monthShort: 'JAN',
      dayNumber: '05',
      title: 'Fire Safety Inspection — Menlyn Quarter',
      subtitle: 'Buildings · Pretoria',
      section: 'buildings',
      subView: 'inspections',
    },
  ];

  const firstProp = state.properties[0];
  const savedItems: SavedRecord[] = [
    {
      id: `save-prop-${firstProp?.id ?? 'prop-1'}`,
      title: firstProp?.name ?? 'The Meridian Precinct',
      category: 'Building',
      subtitle: `${firstProp?.suburb ?? 'Sandton'}, ${firstProp?.city ?? 'Johannesburg'}`,
      section: 'buildings',
      subView: 'register',
    },
    {
      id: 'save-deposits',
      title: 'December Unmatched Deposits',
      category: 'Payments',
      subtitle: '11 bank deposits ready to match',
      section: 'payments',
      subView: 'deposits',
    },
  ];

  return { tasks, notifications, announcements, importantDates, savedItems };
}

export function buildHubShowcaseCards(
  section: FoundationSectionId,
  state: EnterpriseState
): HubShowcaseCard[] {
  if (section === 'buildings') {
    return state.properties.map((prop) => {
      const units = state.units.filter((u) => u.propertyId === prop.id);
      const occupied = units.filter((u) => u.status === 'Occupied').length;
      const pct = units.length > 0 ? Math.round((occupied / units.length) * 100) : 0;
      return {
        id: prop.id,
        title: prop.name,
        summary: `${prop.propertyType} managed under ${prop.ownerName}.`,
        meta1: `${prop.suburb}, ${prop.city}`,
        meta2: `${occupied} of ${units.length} apartments occupied (${pct}%)`,
        meta3: prop.code,
        ctaLabel: 'View Building',
        section: 'buildings',
        subView: 'register',
        savedItem: {
          id: `save-prop-${prop.id}`,
          title: prop.name,
          category: 'Building',
          subtitle: `${prop.suburb}, ${prop.city}`,
          section: 'buildings',
          subView: 'register',
        },
      };
    });
  }

  if (section === 'tenants') {
    return state.tenants.slice(0, 6).map((tenant) => {
      const prop = state.properties.find((p) => p.id === tenant.currentPropertyId);
      const unit = state.units.find((u) => u.id === tenant.currentUnitId);
      return {
        id: tenant.id,
        title: tenant.fullName,
        summary: `${tenant.employer} · Resident since ${tenant.moveInDate}.`,
        meta1: `${prop?.name ?? 'Portfolio'}${unit ? ` · Unit ${unit.unitNumber}` : ''}`,
        meta2: tenant.accountBalance > 0 ? `${formatZar(tenant.accountBalance)} overdue` : 'Account up to date',
        meta3: tenant.accountCode,
        ctaLabel: 'View Resident',
        section: 'tenants',
        subView: 'directory',
        savedItem: {
          id: `save-ten-${tenant.id}`,
          title: tenant.fullName,
          category: 'Tenant',
          subtitle: `${prop?.name ?? 'Portfolio'}${unit ? ` · Unit ${unit.unitNumber}` : ''}`,
          section: 'tenants',
          subView: 'directory',
        },
      };
    });
  }

  if (section === 'payments') {
    return state.properties.map((prop) => {
      const charges = state.charges.filter((c) => c.propertyId === prop.id);
      const expected = charges.reduce((sum, c) => sum + c.amountDue, 0);
      const collected = charges.reduce((sum, c) => sum + c.amountAllocated, 0);
      const rate = expected > 0 ? Math.round((collected / expected) * 100) : 0;
      const lateCount = state.tenants.filter(
        (t) => t.currentPropertyId === prop.id && t.accountBalance > 0
      ).length;
      return {
        id: `pay-${prop.id}`,
        title: prop.name,
        summary: `December rent roll collection across ${prop.suburb}, ${prop.city}.`,
        meta1: `${formatZarCompact(collected)} collected of ${formatZarCompact(expected)}`,
        meta2: `${rate}% collected · ${lateCount} late accounts`,
        meta3: prop.code,
        ctaLabel: 'View Ledger',
        section: 'payments',
        subView: 'deposits',
        savedItem: {
          id: `save-pay-${prop.id}`,
          title: `${prop.name} Rent Roll`,
          category: 'Payments',
          subtitle: `${rate}% collected`,
          section: 'payments',
          subView: 'deposits',
        },
      };
    });
  }

  if (section === 'maintenance') {
    return state.workOrders.slice(0, 6).map((wo) => {
      const prop = state.properties.find((p) => p.id === wo.propertyId);
      const unit = state.units.find((u) => u.id === wo.unitId);
      return {
        id: wo.id,
        title: wo.title,
        summary: `${wo.category} request logged on ${wo.createdAt.slice(0, 10)}.`,
        meta1: `${prop?.name ?? 'Building'}${unit ? ` · Unit ${unit.unitNumber}` : ''}`,
        meta2: `${wo.status} · ${wo.priority}`,
        meta3: wo.workOrderNumber,
        ctaLabel: 'View Request',
        section: 'maintenance',
        subView: 'open-tickets',
        savedItem: {
          id: `save-wo-${wo.id}`,
          title: wo.title,
          category: 'Maintenance',
          subtitle: `${wo.workOrderNumber} · ${wo.status}`,
          section: 'maintenance',
          subView: 'open-tickets',
        },
      };
    });
  }

  if (section === 'notices') {
    return state.announcements.slice(0, 6).map((ann) => ({
      id: ann.id,
      title: ann.title,
      summary: ann.message,
      meta1: ann.audience,
      meta2: `Published ${ann.sentAt.slice(0, 10)}`,
      meta3: ann.category,
      ctaLabel: 'View Notice',
      section: 'notices',
      subView: 'compose',
      savedItem: {
        id: `save-ann-${ann.id}`,
        title: ann.title,
        category: 'Notice',
        subtitle: ann.audience,
        section: 'notices',
        subView: 'overview',
      },
    }));
  }

  // Reports
  return [
    {
      id: 'rep-collection',
      title: 'Monthly Rent Collection',
      summary: 'Collection rate, unmatched bank deposits, and arrears ageing across 6 buildings.',
      meta1: 'Highveld Residential Group',
      meta2: 'Updated today',
      meta3: 'RPT-FIN-01',
      ctaLabel: 'View Report',
      section: 'reports',
      subView: 'financial',
      savedItem: {
        id: 'save-rep-collection',
        title: 'Monthly Rent Collection Report',
        category: 'Report',
        subtitle: 'Financial summary',
        section: 'reports',
        subView: 'financial',
      },
    },
    {
      id: 'rep-occupancy',
      title: 'Portfolio Occupancy & Renewals',
      summary: 'Unit availability, vacancy days, and upcoming 90-day lease expiries.',
      meta1: '96 Residential Apartments',
      meta2: '94.8% Occupied',
      meta3: 'RPT-OCC-02',
      ctaLabel: 'View Report',
      section: 'reports',
      subView: 'occupancy',
      savedItem: {
        id: 'save-rep-occupancy',
        title: 'Portfolio Occupancy Report',
        category: 'Report',
        subtitle: '94.8% occupied',
        section: 'reports',
        subView: 'occupancy',
      },
    },
    {
      id: 'rep-maintenance',
      title: 'Maintenance Turnaround',
      summary: 'Open ticket ageing, waiting contractor quotes, and monthly repair spend.',
      meta1: 'All Trade Categories',
      meta2: '11 Open Requests',
      meta3: 'RPT-MNT-03',
      ctaLabel: 'View Report',
      section: 'reports',
      subView: 'maintenance',
      savedItem: {
        id: 'save-rep-maintenance',
        title: 'Maintenance Turnaround Report',
        category: 'Report',
        subtitle: '11 open requests',
        section: 'reports',
        subView: 'maintenance',
      },
    },
  ];
}

export function searchFoundation(
  rawQuery: string,
  state: EnterpriseState,
  tasks: FoundationTask[]
): SearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return HOME_QUICK_PILLS.map((pill) => ({
      id: pill.id,
      title: pill.label,
      subtitle: 'Quick jump',
      category: 'Quick Actions' as const,
      section: pill.section,
      subView: pill.subView,
    }));
  }

  const results: SearchResultItem[] = [];

  for (const item of RAIL_NAV_ITEMS) {
    if (item.label.toLowerCase().includes(q) || item.hubTitle.toLowerCase().includes(q)) {
      results.push({
        id: `nav-${item.id}`,
        title: item.label,
        subtitle: `Open ${item.hubTitle} workspace`,
        category: 'Quick Actions',
        section: item.id,
        subView: item.subNav[0]?.id,
      });
    }
  }

  for (const prop of state.properties) {
    if (
      prop.name.toLowerCase().includes(q) ||
      prop.suburb.toLowerCase().includes(q) ||
      prop.city.toLowerCase().includes(q) ||
      prop.code.toLowerCase().includes(q)
    ) {
      results.push({
        id: `prop-${prop.id}`,
        title: prop.name,
        subtitle: `${prop.suburb}, ${prop.city} · ${prop.code}`,
        category: 'Buildings',
        section: 'buildings',
        subView: 'register',
      });
    }
  }

  for (const tenant of state.tenants) {
    if (
      tenant.fullName.toLowerCase().includes(q) ||
      tenant.accountCode.toLowerCase().includes(q) ||
      tenant.email.toLowerCase().includes(q)
    ) {
      const prop = state.properties.find((p) => p.id === tenant.currentPropertyId);
      results.push({
        id: `ten-${tenant.id}`,
        title: tenant.fullName,
        subtitle: `${prop?.name ?? 'Portfolio'} · ${tenant.accountCode}`,
        category: 'Tenants',
        section: 'tenants',
        subView: 'directory',
      });
      if (results.filter((r) => r.category === 'Tenants').length >= 4) break;
    }
  }

  for (const wo of state.workOrders) {
    if (
      wo.title.toLowerCase().includes(q) ||
      wo.workOrderNumber.toLowerCase().includes(q) ||
      wo.category.toLowerCase().includes(q)
    ) {
      results.push({
        id: `wo-${wo.id}`,
        title: wo.title,
        subtitle: `${wo.workOrderNumber} · ${wo.status}`,
        category: 'Maintenance',
        section: 'maintenance',
        subView: 'open-tickets',
      });
      if (results.filter((r) => r.category === 'Maintenance').length >= 4) break;
    }
  }

  for (const task of tasks) {
    if (task.title.toLowerCase().includes(q) || (task.propertyName?.toLowerCase().includes(q) ?? false)) {
      results.push({
        id: `task-${task.id}`,
        title: task.title,
        subtitle: `Due ${task.dueDate} · ${task.completed ? 'Completed' : 'Pending'}`,
        category: 'Tasks',
        section: 'tasks',
        subView: task.completed ? 'completed' : 'pending',
      });
    }
  }

  return results.slice(0, 10);
}

export function toggleTaskCompleted(tasks: FoundationTask[], taskId: string): FoundationTask[] {
  return tasks.map((task) =>
    task.id === taskId ? { ...task, completed: !task.completed } : task
  );
}

export function getPendingTaskCount(tasks: FoundationTask[]): number {
  return tasks.filter((t) => !t.completed).length;
}

export function markNotificationRead(
  notifications: FoundationNotification[],
  notificationId: string
): FoundationNotification[] {
  return notifications.map((n) => (n.id === notificationId ? { ...n, read: true } : n));
}

export function markAllNotificationsRead(
  notifications: FoundationNotification[]
): FoundationNotification[] {
  return notifications.map((n) => ({ ...n, read: true }));
}

export function getUnreadNotificationCount(notifications: FoundationNotification[]): number {
  return notifications.filter((n) => !n.read).length;
}

export function toggleSavedRecord(saved: SavedRecord[], item: SavedRecord): SavedRecord[] {
  const exists = saved.some((s) => s.id === item.id);
  if (exists) {
    return saved.filter((s) => s.id !== item.id);
  }
  return [item, ...saved];
}
