import { NavGroupId, PageId, PermissionKey, RoleDefinition, RoleId } from './types';

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  portfolio_executive: {
    id: 'portfolio_executive',
    name: 'Portfolio Manager',
    description: 'Full access across buildings, tenants, leases, payments, maintenance, announcements, and reports.',
    scopeSummary: 'All 6 buildings · 96 apartments',
    permissions: [
      'view_portfolio_financials',
      'reconcile_payments',
      'approve_quotations',
      'approve_leases',
      'create_records',
      'view_tenant_pii',
      'manage_maintenance',
      'view_analytics',
      'export_reports',
    ],
    allowedGroups: ['home', 'properties', 'tenants', 'leasing', 'finance', 'maintenance', 'announcements', 'analytics', 'my-work'],
  },
  finance_manager: {
    id: 'finance_manager',
    name: 'Finance Manager',
    description: 'Rent payments, matching, late rent, deposits, and building expenses.',
    scopeSummary: 'Payments · Late Rent · Deposits · Reports',
    permissions: [
      'view_portfolio_financials',
      'reconcile_payments',
      'approve_quotations',
      'create_records',
      'view_tenant_pii',
      'view_analytics',
      'export_reports',
    ],
    allowedGroups: ['home', 'properties', 'tenants', 'leasing', 'finance', 'announcements', 'analytics', 'my-work'],
  },
  property_manager: {
    id: 'property_manager',
    name: 'Property Manager',
    description: 'Day-to-day management of buildings, tenants, leases, inspections, and maintenance.',
    scopeSummary: 'Buildings · Tenants · Maintenance · Notices',
    permissions: [
      'view_portfolio_financials',
      'approve_leases',
      'create_records',
      'view_tenant_pii',
      'manage_maintenance',
      'view_analytics',
      'export_reports',
    ],
    allowedGroups: ['home', 'properties', 'tenants', 'leasing', 'finance', 'maintenance', 'announcements', 'analytics', 'my-work'],
  },
  maintenance_manager: {
    id: 'maintenance_manager',
    name: 'Maintenance Manager',
    description: 'Maintenance tickets, service providers, quotes, and inspections.',
    scopeSummary: 'Maintenance · Service Providers · Inspections',
    permissions: [
      'approve_quotations',
      'create_records',
      'manage_maintenance',
      'view_analytics',
      'export_reports',
    ],
    allowedGroups: ['home', 'properties', 'maintenance', 'announcements', 'analytics', 'my-work'],
  },
  building_supervisor: {
    id: 'building_supervisor',
    name: 'Building Supervisor',
    description: 'On-site inspections and maintenance verification.',
    scopeSummary: 'Buildings · Inspections · Maintenance',
    permissions: ['create_records', 'manage_maintenance'],
    allowedGroups: ['home', 'properties', 'maintenance', 'announcements', 'my-work'],
  },
  administrator: {
    id: 'administrator',
    name: 'Administrator',
    description: 'Full access including team settings and activity log.',
    scopeSummary: 'All Modules & Settings',
    permissions: [
      'view_portfolio_financials',
      'reconcile_payments',
      'approve_quotations',
      'approve_leases',
      'create_records',
      'view_tenant_pii',
      'manage_maintenance',
      'view_analytics',
      'manage_admin',
      'export_reports',
    ],
    allowedGroups: [
      'home',
      'properties',
      'tenants',
      'leasing',
      'finance',
      'maintenance',
      'announcements',
      'analytics',
      'administration',
      'my-work',
    ],
  },
  external_contractor: {
    id: 'external_contractor',
    name: 'Service Provider',
    description: 'Assigned maintenance tickets and quotes only.',
    scopeSummary: 'Assigned Tickets only',
    permissions: ['submit_contractor_quotes'],
    allowedGroups: ['home', 'maintenance'],
  },
  property_owner: {
    id: 'property_owner',
    name: 'Property Owner',
    description: 'Read-only view of owned buildings, rent, and reports.',
    scopeSummary: 'Owned buildings · Rent · Reports',
    permissions: ['view_portfolio_financials', 'view_analytics', 'export_reports'],
    allowedGroups: ['home', 'properties', 'finance', 'analytics'],
  },
};

export interface NavItemConfig {
  id: PageId;
  label: string;
  group: NavGroupId;
  requiredPermissions?: PermissionKey[];
  hideFromRoles?: RoleId[];
}

export interface NavGroupConfig {
  id: NavGroupId;
  label: string;
  items: NavItemConfig[];
}

/**
 * Ultra-simple 7-item plain-English navigation.
 * - Removed redundant "My Tasks" (items already live in Home, Maintenance, Payments, Approvals)
 * - Merged "Leases" directly under "Tenants"
 * - Added "Announcements" for simple tenant broadcasts
 * - Replaced jargon ("Directory", "Analytics", "Reconciliation", "Work Orders") with plain everyday words
 */
export const ENTERPRISE_NAV: NavGroupConfig[] = [
  {
    id: 'home',
    label: 'Home',
    items: [{ id: 'home-dashboard', label: 'Home', group: 'home' }],
  },
  {
    id: 'properties',
    label: 'Buildings',
    items: [{ id: 'property-register', label: 'Buildings', group: 'properties' }],
  },
  {
    id: 'tenants',
    label: 'Tenants',
    items: [
      { id: 'tenant-directory', label: 'Tenants', group: 'tenants', requiredPermissions: ['view_tenant_pii'] },
    ],
  },
  {
    id: 'finance',
    label: 'Payments',
    items: [
      { id: 'finance-overview', label: 'Payments', group: 'finance', requiredPermissions: ['view_portfolio_financials'] },
    ],
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    items: [{ id: 'work-order-register', label: 'Maintenance', group: 'maintenance' }],
  },
  {
    id: 'announcements',
    label: 'Notices',
    items: [{ id: 'announcements', label: 'Announcements', group: 'announcements' }],
  },
  {
    id: 'analytics',
    label: 'Reports',
    items: [
      { id: 'analytics-overview', label: 'Reports', group: 'analytics', requiredPermissions: ['view_analytics'] },
    ],
  },
  {
    id: 'administration',
    label: 'Settings',
    items: [
      { id: 'system-settings', label: 'Settings', group: 'administration', requiredPermissions: ['manage_admin'] },
    ],
  },
];

const SECONDARY_PAGE_META: Record<string, { group: NavGroupId; parentPage: PageId; label: string }> = {
  // Approvals / Notifications / Calendar (accessible from Home & top bar)
  'my-approvals': { group: 'home', parentPage: 'home-dashboard', label: 'Approvals' },
  'my-tasks': { group: 'home', parentPage: 'home-dashboard', label: 'Approvals' },
  'task-details': { group: 'home', parentPage: 'home-dashboard', label: 'Details' },
  notifications: { group: 'home', parentPage: 'home-dashboard', label: 'Notifications' },
  calendar: { group: 'home', parentPage: 'home-dashboard', label: 'Dates' },

  // Buildings
  'property-overview': { group: 'properties', parentPage: 'property-register', label: 'Buildings' },
  'building-management': { group: 'properties', parentPage: 'property-register', label: 'Buildings' },
  'unit-register': { group: 'properties', parentPage: 'property-register', label: 'Apartments' },
  'property-documents': { group: 'properties', parentPage: 'property-register', label: 'Documents' },
  'property-profile': { group: 'properties', parentPage: 'property-register', label: 'Building' },
  'unit-profile': { group: 'properties', parentPage: 'unit-register', label: 'Apartment' },
  inspections: { group: 'properties', parentPage: 'property-register', label: 'Inspections' },
  'inspection-details': { group: 'properties', parentPage: 'inspections', label: 'Inspection' },

  // Tenants (includes Leases & Renewals!)
  'tenant-profile': { group: 'tenants', parentPage: 'tenant-directory', label: 'Tenant' },
  'tenant-applications': { group: 'tenants', parentPage: 'tenant-directory', label: 'Applications' },
  'tenant-onboarding': { group: 'tenants', parentPage: 'tenant-directory', label: 'Applications' },
  'tenant-communication': { group: 'tenants', parentPage: 'tenant-directory', label: 'Messages' },
  'complaints-queries': { group: 'tenants', parentPage: 'tenant-directory', label: 'Questions' },
  'tenant-portal': { group: 'tenants', parentPage: 'tenant-directory', label: 'Tenant Portal' },
  'lease-register': { group: 'tenants', parentPage: 'tenant-directory', label: 'Leases' },
  'create-lease': { group: 'tenants', parentPage: 'lease-register', label: 'New Lease' },
  'lease-profile': { group: 'tenants', parentPage: 'lease-register', label: 'Lease' },
  'lease-renewals': { group: 'tenants', parentPage: 'tenant-directory', label: 'Renewals' },
  'rental-escalations': { group: 'tenants', parentPage: 'lease-renewals', label: 'Rent Increases' },
  'move-in-out': { group: 'tenants', parentPage: 'tenant-directory', label: 'Move-In / Move-Out' },
  'deposit-management': { group: 'tenants', parentPage: 'tenant-directory', label: 'Deposits' },

  // Payments
  'reconciliation-centre': { group: 'finance', parentPage: 'finance-overview', label: 'Match Payments' },
  'arrears-management': { group: 'finance', parentPage: 'finance-overview', label: 'Late Rent' },
  expenses: { group: 'finance', parentPage: 'finance-overview', label: 'Expenses' },
  'rental-income': { group: 'finance', parentPage: 'finance-overview', label: 'Rent Collected' },
  'payment-register': { group: 'finance', parentPage: 'finance-overview', label: 'All Payments' },
  'tenant-statements': { group: 'finance', parentPage: 'arrears-management', label: 'Statements' },
  'deposit-ledger': { group: 'finance', parentPage: 'finance-overview', label: 'Deposits' },
  budgets: { group: 'finance', parentPage: 'expenses', label: 'Budgets' },
  'financial-reports': { group: 'finance', parentPage: 'finance-overview', label: 'Reports' },

  // Maintenance (RedRabbit-inspired)
  'maintenance-overview': { group: 'maintenance', parentPage: 'work-order-register', label: 'Maintenance' },
  'work-order-details': { group: 'maintenance', parentPage: 'work-order-register', label: 'Ticket' },
  'contractor-directory': { group: 'maintenance', parentPage: 'work-order-register', label: 'Service Providers' },
  'contractor-profile': { group: 'maintenance', parentPage: 'contractor-directory', label: 'Service Provider' },
  'quotations-approvals': { group: 'maintenance', parentPage: 'work-order-register', label: 'Quotes' },
  'preventative-maintenance': { group: 'maintenance', parentPage: 'work-order-register', label: 'Scheduled Upkeep' },
  'asset-register': { group: 'maintenance', parentPage: 'work-order-register', label: 'Equipment' },
  'maintenance-reports': { group: 'maintenance', parentPage: 'work-order-register', label: 'Reports' },

  // Reports
  'opportunity-centre': { group: 'analytics', parentPage: 'analytics-overview', label: 'Opportunities' },
  'revenue-intelligence': { group: 'analytics', parentPage: 'analytics-overview', label: 'Rent Report' },
  'occupancy-intelligence': { group: 'analytics', parentPage: 'analytics-overview', label: 'Occupancy Report' },
  'maintenance-intelligence': { group: 'analytics', parentPage: 'analytics-overview', label: 'Maintenance Report' },
  'tenant-intelligence': { group: 'analytics', parentPage: 'analytics-overview', label: 'Tenant Report' },
  'operational-intelligence': { group: 'analytics', parentPage: 'analytics-overview', label: 'Operations Report' },
  'property-benchmarking': { group: 'analytics', parentPage: 'analytics-overview', label: 'Building Comparison' },
  forecasting: { group: 'analytics', parentPage: 'analytics-overview', label: 'Forecast' },

  // Settings
  'user-management': { group: 'administration', parentPage: 'system-settings', label: 'Team' },
  'roles-permissions': { group: 'administration', parentPage: 'system-settings', label: 'Permissions' },
  'organisation-structure': { group: 'administration', parentPage: 'system-settings', label: 'Portfolio' },
  'approval-workflows': { group: 'administration', parentPage: 'system-settings', label: 'Approval Rules' },
  'audit-trail': { group: 'administration', parentPage: 'system-settings', label: 'Activity Log' },
  'compliance-centre': { group: 'administration', parentPage: 'system-settings', label: 'Compliance' },
  integrations: { group: 'administration', parentPage: 'system-settings', label: 'Integrations' },
};

export function hasPermission(roleId: RoleId, permission: PermissionKey): boolean {
  return ROLE_DEFINITIONS[roleId].permissions.includes(permission);
}

export function getPageMeta(pageId: PageId): { group: NavGroupId; groupLabel: string; pageLabel: string; parentPage?: PageId } {
  if (SECONDARY_PAGE_META[pageId]) {
    const d = SECONDARY_PAGE_META[pageId];
    const groupObj = ENTERPRISE_NAV.find((g) => g.id === d.group);
    return {
      group: d.group,
      groupLabel: groupObj?.label ?? 'Home',
      pageLabel: d.label,
      parentPage: d.parentPage,
    };
  }
  for (const g of ENTERPRISE_NAV) {
    const item = g.items.find((i) => i.id === pageId);
    if (item) {
      return { group: g.id, groupLabel: g.label, pageLabel: item.label };
    }
  }
  return { group: 'home', groupLabel: 'Home', pageLabel: 'Home' };
}

export function canAccessPage(roleId: RoleId, pageId: PageId): boolean {
  const role = ROLE_DEFINITIONS[roleId];
  const meta = getPageMeta(pageId);
  if (!role.allowedGroups.includes(meta.group)) return false;

  if (pageId === 'my-approvals' && (roleId === 'external_contractor' || roleId === 'building_supervisor')) {
    return false;
  }
  if (pageId === 'reconciliation-centre' && !role.permissions.includes('reconcile_payments')) {
    return false;
  }
  if ((pageId === 'tenant-directory' || pageId === 'tenant-profile') && !role.permissions.includes('view_tenant_pii')) {
    return false;
  }
  if ((pageId === 'finance-overview' || pageId === 'arrears-management' || pageId === 'expenses') && !role.permissions.includes('view_portfolio_financials')) {
    return false;
  }
  if (pageId === 'contractor-directory' && roleId === 'external_contractor') {
    return false;
  }

  return true;
}

export function getVisibleNavGroups(roleId: RoleId): NavGroupConfig[] {
  const role = ROLE_DEFINITIONS[roleId];
  return ENTERPRISE_NAV.filter((group) => role.allowedGroups.includes(group.id))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.hideFromRoles?.includes(roleId)) return false;
        if (item.requiredPermissions) {
          return item.requiredPermissions.every((perm) => role.permissions.includes(perm));
        }
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}
