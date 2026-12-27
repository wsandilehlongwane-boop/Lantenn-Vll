import { EnterpriseState } from '../enterprise/types';
import { FoundationSectionId, HubShowcaseCard } from './navigation';

export type DepartmentIconKey =
  | 'buildings'
  | 'tenants'
  | 'payments'
  | 'maintenance'
  | 'notices'
  | 'reports'
  | 'sparkles'
  | 'shield'
  | 'trees'
  | 'car'
  | 'concierge'
  | 'zap'
  | 'scale'
  | 'briefcase';

export interface DepartmentBlueprint {
  id: string;
  name: string;
  shortLabel: string;
  isCore: boolean;
  coreSectionId?: FoundationSectionId;
  enabled: boolean;
  iconKey: DepartmentIconKey;
  domainCategory:
    | 'core'
    | 'cleaning'
    | 'security'
    | 'landscaping'
    | 'parking'
    | 'concierge'
    | 'utilities'
    | 'legal'
    | 'general';
  subNav: Array<{ id: string; label: string }>;
  suggestedPositions: string[];
  workQueueTitle: string;
  defaultTasks: Array<{ title: string; status: string; cadence: string }>;
}

export function createCoreDepartments(): DepartmentBlueprint[] {
  return [
    {
      id: 'dept-buildings',
      name: 'Buildings',
      shortLabel: 'Buildings',
      isCore: true,
      coreSectionId: 'buildings',
      enabled: true,
      iconKey: 'buildings',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'register', label: 'Building Register' },
        { id: 'units', label: 'Apartments' },
        { id: 'inspections', label: 'Inspections' },
      ],
      suggestedPositions: ['Property Manager', 'Building Supervisor', 'Portfolio Director'],
      workQueueTitle: 'Active Residential Buildings',
      defaultTasks: [],
    },
    {
      id: 'dept-tenants',
      name: 'Tenants',
      shortLabel: 'Tenants',
      isCore: true,
      coreSectionId: 'tenants',
      enabled: true,
      iconKey: 'tenants',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'directory', label: 'Resident Directory' },
        { id: 'renewals', label: 'Lease Renewals' },
        { id: 'applications', label: 'Applications' },
      ],
      suggestedPositions: ['Leasing Specialist', 'Resident Relations Officer', 'Property Manager'],
      workQueueTitle: 'Resident Accounts',
      defaultTasks: [],
    },
    {
      id: 'dept-finance',
      name: 'Finance',
      shortLabel: 'Finance',
      isCore: true,
      coreSectionId: 'payments',
      enabled: true,
      iconKey: 'payments',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'deposits', label: 'Bank Deposits' },
        { id: 'arrears', label: 'Late Rent' },
        { id: 'statements', label: 'Statements' },
      ],
      suggestedPositions: ['Credit Controller', 'Finance Controller', 'Rent Administrator'],
      workQueueTitle: 'Rent Collection',
      defaultTasks: [],
    },
    {
      id: 'dept-maintenance',
      name: 'Maintenance',
      shortLabel: 'Maintenance',
      isCore: true,
      coreSectionId: 'maintenance',
      enabled: true,
      iconKey: 'maintenance',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'open-tickets', label: 'Open Requests' },
        { id: 'quotes', label: 'Waiting Quotes' },
        { id: 'contractors', label: 'Contractors' },
      ],
      suggestedPositions: ['Maintenance Coordinator', 'Facilities Manager', 'Site Technician'],
      workQueueTitle: 'Open Requests',
      defaultTasks: [],
    },
    {
      id: 'dept-notices',
      name: 'Notices',
      shortLabel: 'Notices',
      isCore: true,
      coreSectionId: 'notices',
      enabled: true,
      iconKey: 'notices',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'compose', label: 'Published Updates' },
        { id: 'scheduled', label: 'Scheduled Notices' },
      ],
      suggestedPositions: ['Communications Coordinator', 'Property Manager'],
      workQueueTitle: 'Published Notices',
      defaultTasks: [],
    },
    {
      id: 'dept-reports',
      name: 'Reports',
      shortLabel: 'Reports',
      isCore: true,
      coreSectionId: 'reports',
      enabled: true,
      iconKey: 'reports',
      domainCategory: 'core',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'financial', label: 'Rent Collection' },
        { id: 'occupancy', label: 'Occupancy' },
        { id: 'maintenance', label: 'Maintenance' },
      ],
      suggestedPositions: ['Portfolio Analyst', 'Finance Controller'],
      workQueueTitle: 'Portfolio Reports',
      defaultTasks: [],
    },
  ];
}

function slugifyDepartment(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `custom-${base || 'dept'}`;
}

export function analyzeCustomDepartment(rawName: string): DepartmentBlueprint {
  const cleanName = rawName.trim();
  const lower = cleanName.toLowerCase();
  const shortLabel = cleanName.length > 11 ? cleanName.split(/\s+/)[0].slice(0, 11) : cleanName;
  const id = `${slugifyDepartment(cleanName)}-${Date.now().toString(36).slice(-4)}`;

  if (/clean|housekeep|janitor|sanit|hygien|laundry/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'sparkles',
      domainCategory: 'cleaning',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'schedules', label: 'Daily Schedules' },
        { id: 'turnovers', label: 'Unit Turnovers' },
        { id: 'supplies', label: 'Supplies & Teams' },
      ],
      suggestedPositions: ['Cleaning Supervisor', 'Housekeeping Lead', 'Turnover Coordinator'],
      workQueueTitle: 'Cleaning & Turnover Schedule',
      defaultTasks: [
        { title: 'Lobby, lifts & corridors morning clean', status: 'In Progress', cadence: 'Daily · 07:00' },
        { title: 'Move-out deep clean — Vacant apartments', status: 'Scheduled', cadence: 'Due Today' },
        { title: 'Basement parking & refuse room washdown', status: 'Scheduled', cadence: 'Weekly · Fri' },
        { title: 'Consumables & cleaning stock restock check', status: 'Ready', cadence: 'Every Monday' },
      ],
    };
  }

  if (/secur|guard|access|patrol|cctv|gate|safety/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'shield',
      domainCategory: 'security',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'roster', label: 'Guard Roster' },
        { id: 'access', label: 'Access Control' },
        { id: 'incidents', label: 'Incident Log' },
      ],
      suggestedPositions: ['Security Manager', 'Access Controller', 'Site Guard Supervisor'],
      workQueueTitle: 'Security & Access Operations',
      defaultTasks: [
        { title: 'Day / Night gate shift handover log', status: 'Active', cadence: '06:00 & 18:00' },
        { title: 'Biometric & tag access sync for new move-ins', status: 'Pending', cadence: '3 residents' },
        { title: 'Perimeter CCTV & electric fence health check', status: 'Completed', cadence: 'Daily' },
        { title: 'Visitor code & contractor sign-in audit', status: 'Scheduled', cadence: 'Weekly' },
      ],
    };
  }

  if (/garden|landscap|ground|pool|exterior|estate/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'trees',
      domainCategory: 'landscaping',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'grounds', label: 'Grounds Schedule' },
        { id: 'irrigation', label: 'Irrigation & Pool' },
        { id: 'vendors', label: 'Service Teams' },
      ],
      suggestedPositions: ['Grounds Supervisor', 'Estate Caretaker'],
      workQueueTitle: 'Grounds & Exterior Schedule',
      defaultTasks: [
        { title: 'Courtyard landscaping & indigenous beds trim', status: 'Scheduled', cadence: 'Tues & Thu' },
        { title: 'Automated irrigation timer & leak check', status: 'Completed', cadence: 'Weekly' },
        { title: 'Communal rooftop deck & braai area prep', status: 'Ready', cadence: 'Fridays' },
      ],
    };
  }

  if (/park|garage|bay|vehicle|fleet|basement/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'car',
      domainCategory: 'parking',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'bays', label: 'Bay Allocation' },
        { id: 'visitors', label: 'Visitor Permits' },
        { id: 'tags', label: 'Boom & Remotes' },
      ],
      suggestedPositions: ['Parking Administrator', 'Building Supervisor'],
      workQueueTitle: 'Parking Bay Allocation',
      defaultTasks: [
        { title: 'Basement bay allocation for new lease move-ins', status: 'Pending', cadence: '2 requests' },
        { title: 'Visitor parking bay overflow check', status: 'Active', cadence: 'Daily' },
        { title: 'Boom gate & licence-disc scanner check', status: 'Completed', cadence: 'Weekly' },
      ],
    };
  }

  if (/concierge|front desk|reception|hospitality|parcel|deliver/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'concierge',
      domainCategory: 'concierge',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'parcels', label: 'Parcels & Couriers' },
        { id: 'amenities', label: 'Amenity Bookings' },
        { id: 'desk', label: 'Front Desk Log' },
      ],
      suggestedPositions: ['Concierge Lead', 'Front Desk Coordinator'],
      workQueueTitle: 'Resident Desk & Deliveries',
      defaultTasks: [
        { title: 'Courier parcels awaiting resident collection', status: 'Active', cadence: '6 parcels' },
        { title: 'Boardroom & lounge resident bookings', status: 'Scheduled', cadence: 'Today' },
        { title: 'Move-in welcome pack preparation', status: 'Ready', cadence: '2 upcoming' },
      ],
    };
  }

  if (/utilit|water|power|solar|energy|meter|electric|generator/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'zap',
      domainCategory: 'utilities',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'meters', label: 'Meter Readings' },
        { id: 'backup', label: 'Solar & Generators' },
        { id: 'recoveries', label: 'Utility Recoveries' },
      ],
      suggestedPositions: ['Utilities Coordinator', 'Energy & Metering Specialist'],
      workQueueTitle: 'Utilities & Metering',
      defaultTasks: [
        { title: 'Monthly smart water & electricity meter import', status: 'Scheduled', cadence: '25th monthly' },
        { title: 'Backup generator diesel & inverter battery check', status: 'Completed', cadence: 'Weekly' },
        { title: 'Municipal bulk bill recovery reconciliation', status: 'Pending', cadence: 'Month-end' },
      ],
    };
  }

  if (/legal|compli|audit|govern|risk|contract/.test(lower)) {
    return {
      id,
      name: cleanName,
      shortLabel,
      isCore: false,
      enabled: true,
      iconKey: 'scale',
      domainCategory: 'legal',
      subNav: [
        { id: 'overview', label: 'Overview' },
        { id: 'compliance', label: 'Certificates' },
        { id: 'notices', label: 'Legal Notices' },
        { id: 'policies', label: 'Lease Templates' },
      ],
      suggestedPositions: ['Compliance Officer', 'Legal Administrator'],
      workQueueTitle: 'Compliance & Legal Register',
      defaultTasks: [
        { title: 'Annual fire & lift compliance certificate renewals', status: 'Pending', cadence: '2 due soon' },
        { title: 'Rental Housing Act lease addendum review', status: 'Active', cadence: 'Q1 2027' },
        { title: 'POPIA resident data retention check', status: 'Completed', cadence: 'Quarterly' },
      ],
    };
  }

  return {
    id,
    name: cleanName,
    shortLabel,
    isCore: false,
    enabled: true,
    iconKey: 'briefcase',
    domainCategory: 'general',
    subNav: [
      { id: 'overview', label: 'Overview' },
      { id: 'schedule', label: 'Active Work' },
      { id: 'buildings', label: 'By Building' },
      { id: 'team', label: 'Assigned Team' },
    ],
    suggestedPositions: [`${cleanName} Manager`, `${cleanName} Coordinator`],
    workQueueTitle: `${cleanName} Operations`,
    defaultTasks: [
      { title: `${cleanName} building checklist review`, status: 'Active', cadence: 'Daily' },
      { title: `${cleanName} weekly quality sign-off`, status: 'Scheduled', cadence: 'Weekly' },
      { title: `${cleanName} resource & vendor allocation`, status: 'Ready', cadence: 'Monthly' },
    ],
  };
}

export function buildCustomDepartmentCards(
  dept: DepartmentBlueprint,
  state: EnterpriseState
): HubShowcaseCard[] {
  return state.properties.slice(0, 6).map((prop, idx) => {
    const unitCount = state.units.filter((u) => u.propertyId === prop.id).length;
    const vacantCount = state.units.filter(
      (u) => u.propertyId === prop.id && u.status === 'Vacant'
    ).length;

    let summary = `${dept.name} coverage across ${prop.name}.`;
    let meta2 = `${unitCount} apartments covered`;

    if (dept.domainCategory === 'cleaning') {
      summary = `Common areas, lifts & ${vacantCount > 0 ? `${vacantCount} apartment turnover cleans` : 'scheduled deep cleans'}.`;
      meta2 = idx % 2 === 0 ? 'Daily 07:00 · Team on site' : 'Turnover clean scheduled';
    } else if (dept.domainCategory === 'security') {
      summary = `24/7 access control, biometric gate monitoring & shift handovers.`;
      meta2 = 'All access points active';
    } else if (dept.domainCategory === 'landscaping') {
      summary = `Courtyard greenery, irrigation checks & exterior upkeep.`;
      meta2 = 'Weekly service scheduled';
    } else if (dept.domainCategory === 'parking') {
      summary = `Resident bay assignments, visitor permits & access remotes.`;
      meta2 = `${unitCount} bays tracked`;
    } else if (dept.domainCategory === 'concierge') {
      summary = `Front desk, parcel reception & resident amenity bookings.`;
      meta2 = 'Desk open · 07:00–19:00';
    } else if (dept.domainCategory === 'utilities') {
      summary = `Sub-metering, backup power readiness & monthly utility recoveries.`;
      meta2 = 'Smart meters online';
    } else if (dept.domainCategory === 'legal') {
      summary = `Building safety certificates, lease addenda & statutory compliance.`;
      meta2 = 'Compliant';
    }

    return {
      id: `${dept.id}-${prop.id}`,
      title: prop.name,
      summary,
      meta1: `${prop.suburb}, ${prop.city}`,
      meta2,
      meta3: prop.code,
      ctaLabel: `Open ${dept.shortLabel}`,
      section: 'buildings',
      subView: dept.subNav[1]?.id ?? 'overview',
      savedItem: {
        id: `save-${dept.id}-${prop.id}`,
        title: `${prop.name} · ${dept.name}`,
        category: dept.name,
        subtitle: `${prop.suburb}, ${prop.city}`,
        section: 'buildings',
        subView: 'overview',
      },
    };
  });
}
