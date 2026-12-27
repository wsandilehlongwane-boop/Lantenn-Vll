import { EnterpriseState } from '../enterprise/types';
import { DepartmentBlueprint } from './departmentEngine';
import { FoundationSectionId, FoundationTask, HomeQuickPill } from './navigation';
import { SetupCapabilityId } from './orgSetup';

export interface AccessTemplate {
  id: string;
  name: string;
  positionMatch: string;
  departmentKeyword: string;
  approvalLimitZar: number;
  permissions: SetupCapabilityId[];
  allowedCoreSections: FoundationSectionId[];
}

export interface ManagedEmployee {
  id: string;
  fullName: string;
  email: string;
  departmentId: string;
  departmentName: string;
  jobPosition: string;
  assignedPropertyIds: string[]; // empty = All Properties
  accessTemplateId: string;
  accessTemplateName: string;
  permissions: SetupCapabilityId[];
  approvalLimitZar: number;
  status: 'Pending Activation' | 'Active';
  invitedAt: string;
  activatedAt?: string;
  isOwner?: boolean;
}

export const ACCESS_TEMPLATES: AccessTemplate[] = [
  {
    id: 'tpl-owner',
    name: 'Organisation Owner — Full Access',
    positionMatch: 'Organisation Owner',
    departmentKeyword: 'all',
    approvalLimitZar: 500000,
    permissions: [
      'manage_properties',
      'manage_leases',
      'reconcile_payments',
      'approve_quotes',
      'send_notices',
      'view_reports',
      'manage_team',
      'manage_integrations',
    ],
    allowedCoreSections: ['home', 'buildings', 'tenants', 'payments', 'maintenance', 'notices', 'reports', 'saved', 'settings'],
  },
  {
    id: 'tpl-credit-controller',
    name: 'Credit Controller — Standard',
    positionMatch: 'Credit Controller',
    departmentKeyword: 'finance',
    approvalLimitZar: 50000,
    permissions: ['reconcile_payments', 'send_notices', 'view_reports'],
    allowedCoreSections: ['home', 'payments', 'tenants', 'notices', 'reports', 'saved'],
  },
  {
    id: 'tpl-finance-controller',
    name: 'Finance Controller — Senior',
    positionMatch: 'Finance Controller',
    departmentKeyword: 'finance',
    approvalLimitZar: 100000,
    permissions: ['reconcile_payments', 'approve_quotes', 'send_notices', 'view_reports'],
    allowedCoreSections: ['home', 'payments', 'tenants', 'reports', 'saved'],
  },
  {
    id: 'tpl-property-manager',
    name: 'Property Manager — Standard',
    positionMatch: 'Property Manager',
    departmentKeyword: 'buildings',
    approvalLimitZar: 25000,
    permissions: ['manage_properties', 'manage_leases', 'approve_quotes', 'send_notices', 'view_reports'],
    allowedCoreSections: ['home', 'buildings', 'tenants', 'maintenance', 'notices', 'reports', 'saved'],
  },
  {
    id: 'tpl-leasing',
    name: 'Leasing Specialist — Standard',
    positionMatch: 'Leasing Specialist',
    departmentKeyword: 'tenants',
    approvalLimitZar: 10000,
    permissions: ['manage_leases', 'send_notices'],
    allowedCoreSections: ['home', 'tenants', 'buildings', 'notices', 'saved'],
  },
  {
    id: 'tpl-maintenance',
    name: 'Maintenance Coordinator — Standard',
    positionMatch: 'Maintenance Coordinator',
    departmentKeyword: 'maintenance',
    approvalLimitZar: 15000,
    permissions: ['approve_quotes', 'send_notices', 'view_reports'],
    allowedCoreSections: ['home', 'maintenance', 'buildings', 'notices', 'saved'],
  },
  {
    id: 'tpl-dept-lead',
    name: 'Department Supervisor — Standard',
    positionMatch: 'Supervisor',
    departmentKeyword: 'custom',
    approvalLimitZar: 10000,
    permissions: ['manage_properties', 'send_notices'],
    allowedCoreSections: ['home', 'buildings', 'notices', 'saved'],
  },
];

export function recommendAccessTemplate(
  departmentName: string,
  jobPosition: string
): AccessTemplate {
  const pos = jobPosition.trim().toLowerCase();
  const dept = departmentName.trim().toLowerCase();

  if (pos.includes('owner') || pos.includes('director')) {
    return ACCESS_TEMPLATES[0];
  }
  if (pos.includes('credit')) {
    return ACCESS_TEMPLATES[1];
  }
  if (pos.includes('finance') || pos.includes('account') || dept.includes('finance') || dept.includes('payment')) {
    return pos.includes('controller') || pos.includes('manager')
      ? ACCESS_TEMPLATES[2]
      : ACCESS_TEMPLATES[1];
  }
  if (pos.includes('leas') || dept.includes('tenant')) {
    return ACCESS_TEMPLATES[4];
  }
  if (pos.includes('maint') || pos.includes('facilit') || pos.includes('tech') || dept.includes('maint')) {
    return ACCESS_TEMPLATES[5];
  }
  if (pos.includes('property') || dept.includes('building')) {
    return ACCESS_TEMPLATES[3];
  }

  return {
    ...ACCESS_TEMPLATES[6],
    name: `${jobPosition.trim() || `${departmentName} Supervisor`} — Standard`,
  };
}

export function createInitialManagedEmployees(state: EnterpriseState): ManagedEmployee[] {
  const firstProp = state.properties[0];
  const secondProp = state.properties[1] ?? firstProp;
  const ownerTpl = ACCESS_TEMPLATES[0];
  const creditTpl = ACCESS_TEMPLATES[1];
  const pmTpl = ACCESS_TEMPLATES[3];
  const maintTpl = ACCESS_TEMPLATES[5];

  return [
    {
      id: 'emp-owner-1',
      fullName: 'Thabo Mokoena',
      email: 'thabo.mokoena@highveldresidential.co.za',
      departmentId: 'dept-buildings',
      departmentName: 'Buildings',
      jobPosition: 'Organisation Owner',
      assignedPropertyIds: [],
      accessTemplateId: ownerTpl.id,
      accessTemplateName: ownerTpl.name,
      permissions: [...ownerTpl.permissions],
      approvalLimitZar: ownerTpl.approvalLimitZar,
      status: 'Active',
      invitedAt: '2026-11-01',
      activatedAt: '2026-11-01',
      isOwner: true,
    },
    {
      id: 'emp-credit-1',
      fullName: 'Thabo Mthembu',
      email: 'thabo.mthembu@highveldresidential.co.za',
      departmentId: 'dept-finance',
      departmentName: 'Finance',
      jobPosition: 'Credit Controller',
      assignedPropertyIds: firstProp ? [firstProp.id] : [],
      accessTemplateId: creditTpl.id,
      accessTemplateName: creditTpl.name,
      permissions: [...creditTpl.permissions],
      approvalLimitZar: creditTpl.approvalLimitZar,
      status: 'Pending Activation',
      invitedAt: '2026-12-24',
    },
    {
      id: 'emp-pm-1',
      fullName: 'Sandile Dlamini',
      email: 'sandile.dlamini@highveldresidential.co.za',
      departmentId: 'dept-buildings',
      departmentName: 'Buildings',
      jobPosition: 'Property Manager',
      assignedPropertyIds: secondProp ? [secondProp.id] : [],
      accessTemplateId: pmTpl.id,
      accessTemplateName: pmTpl.name,
      permissions: [...pmTpl.permissions],
      approvalLimitZar: pmTpl.approvalLimitZar,
      status: 'Active',
      invitedAt: '2026-11-08',
      activatedAt: '2026-11-09',
    },
    {
      id: 'emp-maint-1',
      fullName: 'Kagiso Sithole',
      email: 'kagiso.sithole@highveldresidential.co.za',
      departmentId: 'dept-maintenance',
      departmentName: 'Maintenance',
      jobPosition: 'Maintenance Coordinator',
      assignedPropertyIds: [],
      accessTemplateId: maintTpl.id,
      accessTemplateName: maintTpl.name,
      permissions: [...maintTpl.permissions],
      approvalLimitZar: maintTpl.approvalLimitZar,
      status: 'Active',
      invitedAt: '2026-11-12',
      activatedAt: '2026-11-12',
    },
  ];
}

export function activateEmployeeAccount(
  employees: ManagedEmployee[],
  employeeId: string
): ManagedEmployee[] {
  return employees.map((emp) =>
    emp.id === employeeId
      ? {
          ...emp,
          status: 'Active',
          activatedAt: new Date().toISOString().slice(0, 10),
        }
      : emp
  );
}

export function getAllowedNavForEmployee(
  employee: ManagedEmployee,
  departments: DepartmentBlueprint[]
): {
  allowedCoreSections: Set<FoundationSectionId>;
  allowedCustomDepartmentIds: Set<string>;
} {
  if (employee.isOwner) {
    return {
      allowedCoreSections: new Set<FoundationSectionId>([
        'home',
        'buildings',
        'tenants',
        'payments',
        'maintenance',
        'notices',
        'reports',
        'tasks',
        'saved',
        'settings',
      ]),
      allowedCustomDepartmentIds: new Set(
        departments.filter((d) => !d.isCore && d.enabled).map((d) => d.id)
      ),
    };
  }

  const allowedCore = new Set<FoundationSectionId>(['home', 'tasks', 'saved']);
  const perms = new Set(employee.permissions);
  if (perms.has('manage_properties')) allowedCore.add('buildings');
  if (perms.has('manage_leases') || perms.has('reconcile_payments')) allowedCore.add('tenants');
  if (perms.has('reconcile_payments')) allowedCore.add('payments');
  if (perms.has('approve_quotes')) allowedCore.add('maintenance');
  if (perms.has('send_notices')) allowedCore.add('notices');
  if (perms.has('view_reports')) allowedCore.add('reports');
  if (perms.has('manage_team')) allowedCore.add('settings');

  const allowedCustom = new Set<string>();
  const matchedDept = departments.find((d) => d.id === employee.departmentId && !d.isCore && d.enabled);
  if (matchedDept) {
    allowedCustom.add(matchedDept.id);
  }

  return {
    allowedCoreSections: allowedCore,
    allowedCustomDepartmentIds: allowedCustom,
  };
}

export function buildEmployeeHomeContext(
  employee: ManagedEmployee,
  state: EnterpriseState,
  baseTasks: FoundationTask[],
  departments: DepartmentBlueprint[]
): {
  quickPills: HomeQuickPill[];
  tasks: FoundationTask[];
  propertyScopeLabel: string;
} {
  const assignedProps =
    employee.assignedPropertyIds.length === 0
      ? state.properties
      : state.properties.filter((p) => employee.assignedPropertyIds.includes(p.id));
  const primaryPropName = assignedProps[0]?.name ?? 'Portfolio';
  const propertyScopeLabel =
    employee.assignedPropertyIds.length === 0
      ? `All ${state.properties.length} Buildings`
      : assignedProps.map((p) => p.name).join(', ');

  if (employee.isOwner) {
    return {
      quickPills: [
        { id: 'pill-buildings', label: 'My Buildings', section: 'buildings', subView: 'overview' },
        { id: 'pill-payments', label: 'Finance', section: 'payments', subView: 'overview' },
        { id: 'pill-maintenance', label: 'Maintenance', section: 'maintenance', subView: 'overview' },
        { id: 'pill-renewals', label: 'Lease Renewals', section: 'tenants', subView: 'renewals' },
        { id: 'pill-team', label: 'Team & Access', section: 'settings', subView: 'team-access' },
      ],
      tasks: baseTasks,
      propertyScopeLabel,
    };
  }

  const perms = new Set(employee.permissions);
  const pills: HomeQuickPill[] = [];

  if (perms.has('reconcile_payments')) {
    pills.push({ id: 'emp-pill-deposits', label: 'Bank Deposits', section: 'payments', subView: 'deposits' });
    pills.push({ id: 'emp-pill-arrears', label: 'Late Rent', section: 'payments', subView: 'arrears' });
    pills.push({ id: 'emp-pill-statements', label: 'Statements', section: 'payments', subView: 'statements' });
  }
  if (perms.has('manage_properties')) {
    pills.push({ id: 'emp-pill-buildings', label: 'Assigned Buildings', section: 'buildings', subView: 'overview' });
  }
  if (perms.has('manage_leases')) {
    pills.push({ id: 'emp-pill-renewals', label: 'Lease Renewals', section: 'tenants', subView: 'renewals' });
  }
  if (perms.has('approve_quotes')) {
    pills.push({ id: 'emp-pill-quotes', label: 'Waiting Quotes', section: 'maintenance', subView: 'quotes' });
  }
  if (perms.has('send_notices')) {
    pills.push({ id: 'emp-pill-notices', label: 'Send Notice', section: 'notices', subView: 'compose' });
  }
  if (perms.has('view_reports') && pills.length < 5) {
    pills.push({ id: 'emp-pill-reports', label: 'Reports', section: 'reports', subView: 'overview' });
  }

  const customDept = departments.find((d) => d.id === employee.departmentId && !d.isCore);

  // Build role-derived employee tasks scoped to their assigned properties & department
  const employeeTasks: FoundationTask[] = [];
  if (perms.has('reconcile_payments')) {
    employeeTasks.push(
      {
        id: `emp-t-${employee.id}-1`,
        title: `Match incoming EFT rent deposits — ${primaryPropName}`,
        sourceLabel: `${employee.departmentName} · Assigned to you`,
        relativeTime: '1 hour ago',
        dueDate: '2026/12/27',
        section: 'payments',
        subView: 'deposits',
        propertyName: primaryPropName,
        completed: false,
        priority: 'Urgent',
      },
      {
        id: `emp-t-${employee.id}-2`,
        title: `Follow up overdue tenant accounts — ${primaryPropName}`,
        sourceLabel: `${employee.departmentName} · Assigned to you`,
        relativeTime: '3 hours ago',
        dueDate: '2026/12/28',
        section: 'payments',
        subView: 'arrears',
        propertyName: primaryPropName,
        completed: false,
        priority: 'Urgent',
      },
      {
        id: `emp-t-${employee.id}-3`,
        title: `Issue December rent statements — ${primaryPropName}`,
        sourceLabel: `${employee.departmentName} · Assigned to you`,
        relativeTime: 'Yesterday',
        dueDate: '2026/12/30',
        section: 'payments',
        subView: 'statements',
        propertyName: primaryPropName,
        completed: false,
        priority: 'Normal',
      }
    );
  } else if (customDept) {
    customDept.defaultTasks.slice(0, 3).forEach((dt, i) => {
      employeeTasks.push({
        id: `emp-t-${employee.id}-c-${i}`,
        title: `${dt.title} — ${primaryPropName}`,
        sourceLabel: `${customDept.name} · Assigned to you`,
        relativeTime: i === 0 ? '1 hour ago' : 'Today',
        dueDate: '2026/12/27',
        section: 'buildings',
        subView: 'overview',
        propertyName: primaryPropName,
        completed: false,
        priority: i === 0 ? 'Urgent' : 'Normal',
      });
    });
  } else if (perms.has('approve_quotes')) {
    employeeTasks.push(
      {
        id: `emp-t-${employee.id}-m1`,
        title: `Review waiting contractor quotes — ${primaryPropName}`,
        sourceLabel: `${employee.departmentName} · Assigned to you`,
        relativeTime: '2 hours ago',
        dueDate: '2026/12/27',
        section: 'maintenance',
        subView: 'quotes',
        propertyName: primaryPropName,
        completed: false,
        priority: 'Urgent',
      },
      {
        id: `emp-t-${employee.id}-m2`,
        title: `Check open maintenance tickets older than 7 days`,
        sourceLabel: `${employee.departmentName} · Assigned to you`,
        relativeTime: '5 hours ago',
        dueDate: '2026/12/28',
        section: 'maintenance',
        subView: 'open-tickets',
        propertyName: primaryPropName,
        completed: false,
        priority: 'Normal',
      }
    );
  } else {
    employeeTasks.push({
      id: `emp-t-${employee.id}-g1`,
      title: `Review resident updates — ${primaryPropName}`,
      sourceLabel: `${employee.departmentName} · Assigned to you`,
      relativeTime: 'Today',
      dueDate: '2026/12/28',
      section: 'buildings',
      subView: 'overview',
      propertyName: primaryPropName,
      completed: false,
      priority: 'Normal',
    });
  }

  return {
    quickPills: pills.slice(0, 5),
    tasks: employeeTasks,
    propertyScopeLabel,
  };
}
