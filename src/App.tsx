import React, { useEffect, useMemo, useState } from 'react';
import { loadEnterpriseState, resetEnterpriseState, saveEnterpriseState } from './enterprise/service';
import { EnterpriseState } from './enterprise/types';
import { AppShell } from './foundation/AppShell';
import { CustomDepartmentView } from './foundation/CustomDepartmentView';
import {
  DepartmentBlueprint,
  analyzeCustomDepartment,
  createCoreDepartments,
} from './foundation/departmentEngine';
import { DepartmentHubView } from './foundation/DepartmentHubView';
import {
  ManagedEmployee,
  activateEmployeeAccount,
  buildEmployeeHomeContext,
  createInitialManagedEmployees,
  getAllowedNavForEmployee,
} from './foundation/employeeAccess';
import { HomeView } from './foundation/HomeView';
import {
  FoundationAnnouncement,
  FoundationNotification,
  FoundationSectionId,
  FoundationTask,
  ImportantDateItem,
  SavedRecord,
  buildFoundationSeed,
  markAllNotificationsRead,
  markNotificationRead,
  toggleSavedRecord,
  toggleTaskCompleted,
} from './foundation/navigation';
import {
  OrgSetupState,
  addPropertyToEnterprise,
  createInitialOrgSetupState,
  getLoginGreeting,
} from './foundation/orgSetup';
import {
  createInitialOnboardingState,
  hasCompletedAnyOnboarding,
  loadOnboardingState,
  lookupTenantReference,
  saveOnboardingState,
} from './onboarding/engine';
import { EntryScreenMode } from './onboarding/JourneySelector';
import { OnboardingCoordinator } from './onboarding/OnboardingCoordinator';
import { TenantPortalView } from './onboarding/TenantPortalView';
import {
  AllOnboardingState,
  EmployeeJourneyData,
  OnboardingJourneyId,
  OwnerJourneyData,
  TenantJourneyData,
} from './onboarding/types';

type AppDestination =
  | 'onboarding'
  | 'owner_workspace'
  | 'employee_workspace'
  | 'tenant_portal';

const FOUNDATION_STORAGE_KEY = 'lantenn_stage1_foundation_v1';
const ORG_SETUP_STORAGE_KEY = 'lantenn_stage2_org_setup_v1';
const DEPARTMENTS_STORAGE_KEY = 'lantenn_stage3_departments_v1';
const EMPLOYEES_STORAGE_KEY = 'lantenn_stage3_employees_v1';
const DESTINATION_STORAGE_KEY = 'lantenn_active_destination_v2';
const LOGIN_VISIT_COUNT_KEY = 'lantenn_login_visit_count_v1';

interface PersistedFoundationState {
  tasks: FoundationTask[];
  notifications: FoundationNotification[];
  savedItems: SavedRecord[];
  activePortfolio: string;
}

function loadInitialFoundation(enterpriseState: EnterpriseState): {
  tasks: FoundationTask[];
  notifications: FoundationNotification[];
  announcements: FoundationAnnouncement[];
  importantDates: ImportantDateItem[];
  savedItems: SavedRecord[];
  activePortfolio: string;
} {
  const seed = buildFoundationSeed(enterpriseState);
  try {
    const raw = window.localStorage.getItem(FOUNDATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedFoundationState>;
      return {
        tasks: Array.isArray(parsed.tasks) && parsed.tasks.length > 0 ? parsed.tasks : seed.tasks,
        notifications:
          Array.isArray(parsed.notifications) && parsed.notifications.length > 0
            ? parsed.notifications
            : seed.notifications,
        savedItems: Array.isArray(parsed.savedItems) ? parsed.savedItems : seed.savedItems,
        activePortfolio:
          typeof parsed.activePortfolio === 'string' && parsed.activePortfolio
            ? parsed.activePortfolio
            : 'All 6 Buildings (96 Units)',
        announcements: seed.announcements,
        importantDates: seed.importantDates,
      };
    }
  } catch {
    // Fallback cleanly to deterministic seed
  }
  return {
    ...seed,
    activePortfolio: 'All 6 Buildings (96 Units)',
  };
}

function loadInitialOrgSetup(enterpriseState: EnterpriseState): OrgSetupState {
  const seed = createInitialOrgSetupState(enterpriseState);
  try {
    const raw = window.localStorage.getItem(ORG_SETUP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<OrgSetupState>;
      if (parsed.organisation && Array.isArray(parsed.departments) && Array.isArray(parsed.roles)) {
        return {
          ...seed,
          ...parsed,
          oauthPrefs: {
            ...seed.oauthPrefs,
            ...(parsed.oauthPrefs ?? {}),
          },
          paymentProviders:
            Array.isArray(parsed.paymentProviders) && parsed.paymentProviders.length > 0
              ? parsed.paymentProviders
              : seed.paymentProviders,
        };
      }
    }
  } catch {
    // Fallback to seed
  }
  return seed;
}

function loadInitialDepartments(): DepartmentBlueprint[] {
  try {
    const raw = window.localStorage.getItem(DEPARTMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DepartmentBlueprint[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default core departments
  }
  return createCoreDepartments();
}

function loadInitialEmployees(enterpriseState: EnterpriseState): ManagedEmployee[] {
  try {
    const raw = window.localStorage.getItem(EMPLOYEES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ManagedEmployee[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial employees
  }
  return createInitialManagedEmployees(enterpriseState);
}

function loadInitialDestination(): AppDestination {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'owner_workspace';
      }
      const saved = window.localStorage.getItem(DESTINATION_STORAGE_KEY);
      if (
        saved === 'owner_workspace' ||
        saved === 'employee_workspace' ||
        saved === 'tenant_portal' ||
        saved === 'onboarding'
      ) {
        return saved;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return 'onboarding';
}

function incrementLoginVisitCount(): number {
  try {
    const current = Number(window.localStorage.getItem(LOGIN_VISIT_COUNT_KEY) ?? '-1');
    const next = Number.isFinite(current) && current >= 0 ? current + 1 : 0;
    window.localStorage.setItem(LOGIN_VISIT_COUNT_KEY, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function App() {
  const [enterpriseState, setEnterpriseState] = useState<EnterpriseState>(() =>
    loadEnterpriseState()
  );
  const initial = useState(() => loadInitialFoundation(enterpriseState))[0];
  const [orgSetup, setOrgSetup] = useState<OrgSetupState>(() =>
    loadInitialOrgSetup(enterpriseState)
  );
  const [departments, setDepartments] = useState<DepartmentBlueprint[]>(() =>
    loadInitialDepartments()
  );
  const [managedEmployees, setManagedEmployees] = useState<ManagedEmployee[]>(() =>
    loadInitialEmployees(enterpriseState)
  );
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>(
    () => loadInitialEmployees(enterpriseState)[0]?.id ?? 'emp-owner-1'
  );
  const [onboardingState, setOnboardingState] = useState<AllOnboardingState>(() =>
    loadOnboardingState()
  );
  const [appDestination, setAppDestination] = useState<AppDestination>(() =>
    loadInitialDestination()
  );
  const [entryScreenMode, setEntryScreenMode] = useState<EntryScreenMode>(() =>
    hasCompletedAnyOnboarding(loadOnboardingState()) ? 'signin' : 'setup'
  );
  const [loginVisitIndex, setLoginVisitIndex] = useState<number>(() =>
    incrementLoginVisitCount()
  );

  const [activeSection, setActiveSection] = useState<FoundationSectionId>('home');
  const [activeCustomDeptId, setActiveCustomDeptId] = useState<string | null>(null);
  const [activeSubView, setActiveSubView] = useState<string>('overview');
  const [tasks, setTasks] = useState<FoundationTask[]>(initial.tasks);
  const [employeeTaskOverrides, setEmployeeTaskOverrides] = useState<Record<string, boolean>>({});
  const [notifications, setNotifications] = useState<FoundationNotification[]>(
    initial.notifications
  );
  const [savedItems, setSavedItems] = useState<SavedRecord[]>(initial.savedItems);
  const [activePortfolio, setActivePortfolio] = useState<string>(initial.activePortfolio);

  useEffect(() => {
    saveEnterpriseState(enterpriseState);
  }, [enterpriseState]);

  useEffect(() => {
    try {
      const payload: PersistedFoundationState = {
        tasks,
        notifications,
        savedItems,
        activePortfolio,
      };
      window.localStorage.setItem(FOUNDATION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [tasks, notifications, savedItems, activePortfolio]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORG_SETUP_STORAGE_KEY, JSON.stringify(orgSetup));
    } catch {
      // Ignore storage errors
    }
  }, [orgSetup]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEPARTMENTS_STORAGE_KEY, JSON.stringify(departments));
    } catch {
      // Ignore storage errors
    }
  }, [departments]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EMPLOYEES_STORAGE_KEY, JSON.stringify(managedEmployees));
    } catch {
      // Ignore storage errors
    }
  }, [managedEmployees]);

  useEffect(() => {
    saveOnboardingState(onboardingState);
  }, [onboardingState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DESTINATION_STORAGE_KEY, appDestination);
    } catch {
      // Ignore storage errors
    }
  }, [appDestination]);

  const activeEmployee = useMemo(
    () => managedEmployees.find((e) => e.id === activeEmployeeId) ?? managedEmployees[0],
    [managedEmployees, activeEmployeeId]
  );

  const allowedNav = useMemo(
    () => getAllowedNavForEmployee(activeEmployee, departments),
    [activeEmployee, departments]
  );

  const employeeHomeContext = useMemo(() => {
    const ctx = buildEmployeeHomeContext(activeEmployee, enterpriseState, tasks, departments);
    if (activeEmployee.isOwner) {
      return ctx;
    }
    return {
      ...ctx,
      tasks: ctx.tasks.map((t) => ({
        ...t,
        completed: Boolean(employeeTaskOverrides[t.id]),
      })),
    };
  }, [activeEmployee, enterpriseState, tasks, departments, employeeTaskOverrides]);

  const activeCustomDepartment = useMemo(
    () =>
      activeCustomDeptId
        ? departments.find((d) => d.id === activeCustomDeptId && !d.isCore && d.enabled) ?? null
        : null,
    [departments, activeCustomDeptId]
  );

  const firstName = activeEmployee.fullName.split(/\s+/)[0] || 'Welcome';
  const loginGreeting = useMemo(
    () => getLoginGreeting(loginVisitIndex, firstName),
    [loginVisitIndex, firstName]
  );

  const handleNavigate = (section: FoundationSectionId, subView?: string) => {
    setActiveCustomDeptId(null);
    setActiveSection(section);
    setActiveSubView(subView ?? (section === 'settings' ? 'organisation' : 'overview'));
  };

  const handleSelectCustomDepartment = (deptId: string, subView?: string) => {
    const dept = departments.find((d) => d.id === deptId);
    setActiveCustomDeptId(deptId);
    setActiveSection('buildings');
    setActiveSubView(subView ?? dept?.subNav[0]?.id ?? 'overview');
  };

  const handleToggleTask = (taskId: string) => {
    if (activeEmployee.isOwner) {
      setTasks((prev) => toggleTaskCompleted(prev, taskId));
    } else {
      setEmployeeTaskOverrides((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
    }
  };

  const handleMarkNotificationRead = (notificationId: string) => {
    setNotifications((prev) => markNotificationRead(prev, notificationId));
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => markAllNotificationsRead(prev));
  };

  const handleToggleSave = (item: SavedRecord) => {
    setSavedItems((prev) => toggleSavedRecord(prev, item));
  };

  const handleInviteEmployee = (emp: ManagedEmployee) => {
    setManagedEmployees((prev) => [emp, ...prev]);
  };

  const handleActivateEmployee = (empId: string) => {
    setManagedEmployees((prev) => activateEmployeeAccount(prev, empId));
  };

  const handleRemoveEmployee = (empId: string) => {
    setManagedEmployees((prev) => prev.filter((e) => e.id !== empId));
    if (activeEmployeeId === empId) {
      const owner = managedEmployees.find((e) => e.isOwner);
      if (owner) setActiveEmployeeId(owner.id);
    }
  };

  const handleOpenEmployeeHome = (empId: string) => {
    setActiveEmployeeId(empId);
    setAppDestination('employee_workspace');
    setActiveCustomDeptId(null);
    setActiveSection('home');
    setActiveSubView('overview');
  };

  const handleSwitchEmployee = (empId: string) => {
    setActiveEmployeeId(empId);
    setActiveCustomDeptId(null);
    setActiveSection('home');
    setActiveSubView('overview');
  };

  const handleCycleLoginGreeting = () => {
    setLoginVisitIndex((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(LOGIN_VISIT_COUNT_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleReturnToOnboarding = (
    jumpJourney?: 'owner' | 'employee' | 'tenant',
    stepIndex?: number,
    mode: EntryScreenMode = 'signin'
  ) => {
    setEntryScreenMode(jumpJourney ? 'setup' : mode);
    setOnboardingState((prev) => {
      if (jumpJourney && typeof stepIndex === 'number') {
        return {
          ...prev,
          activeJourney: jumpJourney,
          [jumpJourney]: {
            ...prev[jumpJourney],
            currentStepIndex: stepIndex,
          },
        };
      }
      return {
        ...prev,
        activeJourney: null,
      };
    });
    setAppDestination('onboarding');
  };

  const handleLaunchOwnerFromOnboarding = (ownerData: OwnerJourneyData) => {
    setOrgSetup((prev) => ({
      ...prev,
      organisation: {
        ...prev.organisation,
        tradingName: ownerData.organisation.tradingName || prev.organisation.tradingName,
        legalName: ownerData.organisation.legalName || ownerData.organisation.tradingName || prev.organisation.legalName,
        registrationNumber:
          ownerData.organisation.registrationNumber || prev.organisation.registrationNumber,
        province: ownerData.organisation.province || prev.organisation.province,
        contactEmail: ownerData.organisation.contactEmail || prev.organisation.contactEmail,
        contactPhone: ownerData.organisation.contactPhone || prev.organisation.contactPhone,
        scaleTier: ownerData.businessProfile.scaleTier,
      },
      managementStructure: ownerData.managementConfig.managementStructure,
    }));

    if (ownerData.portfolioSetup.properties.length > 0) {
      setEnterpriseState((prev) => {
        let next = prev;
        for (const prop of ownerData.portfolioSetup.properties) {
          if (next.properties.some((existing) => existing.name.toLowerCase() === prop.name.toLowerCase())) {
            continue;
          }
          next = addPropertyToEnterprise(next, {
            name: prop.name,
            streetAddress: '10 Main Boulevard',
            suburb: prop.suburb,
            city: prop.city,
            province: prop.province,
            propertyType: 'High-Rise Apartments',
            ownerName: ownerData.organisation.tradingName || prev.organisations[0]?.name || 'Portfolio Owner',
          }).nextState;
        }
        return next;
      });
    }

    if (ownerData.managementConfig.customDepartments.length > 0) {
      setDepartments((prev) => {
        const next = [...prev];
        for (const name of ownerData.managementConfig.customDepartments) {
          if (!next.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
            next.push(analyzeCustomDepartment(name));
          }
        }
        return next;
      });
    }

    setManagedEmployees((prev) =>
      prev.map((emp) =>
        emp.isOwner
          ? {
              ...emp,
              fullName: ownerData.account.fullName || emp.fullName,
              email: ownerData.account.email || emp.email,
              jobPosition: ownerData.account.jobTitle || emp.jobPosition,
            }
          : emp
      )
    );

    const owner = managedEmployees.find((e) => e.isOwner);
    if (owner) setActiveEmployeeId(owner.id);
    setActiveSection('home');
    setActiveCustomDeptId(null);
    setActiveSubView('overview');
    setAppDestination('owner_workspace');
  };

  const handleLaunchEmployeeFromOnboarding = (empData: EmployeeJourneyData) => {
    const inv = empData.acceptedInvitation;
    if (!inv) {
      setAppDestination('employee_workspace');
      return;
    }

    const existingMatch = managedEmployees.find(
      (e) =>
        (inv.linkedManagedEmployeeId && e.id === inv.linkedManagedEmployeeId) ||
        e.email.toLowerCase() === inv.workEmail.toLowerCase()
    );

    if (existingMatch) {
      setManagedEmployees((prev) =>
        activateEmployeeAccount(prev, existingMatch.id).map((e) =>
          e.id === existingMatch.id
            ? {
                ...e,
                fullName: empData.profile.preferredName || e.fullName,
              }
            : e
        )
      );
      setActiveEmployeeId(existingMatch.id);
    } else {
      const created: ManagedEmployee = {
        id: `emp-onboarded-${Date.now()}`,
        fullName: empData.profile.preferredName || inv.employeeName,
        email: inv.workEmail,
        departmentId: inv.departmentId,
        departmentName: inv.departmentName,
        jobPosition: inv.jobPosition,
        assignedPropertyIds: inv.assignedPropertyIds,
        accessTemplateId: inv.accessTemplateId,
        accessTemplateName: inv.accessTemplateName,
        permissions: [...inv.permissions],
        approvalLimitZar: inv.approvalLimitZar,
        status: 'Active',
        invitedAt: inv.invitedAt,
        activatedAt: new Date().toISOString().slice(0, 10),
      };
      setManagedEmployees((prev) => [created, ...prev]);
      setActiveEmployeeId(created.id);
    }

    setActiveSection('home');
    setActiveCustomDeptId(null);
    setActiveSubView('overview');
    setAppDestination('employee_workspace');
  };

  const handleLaunchTenantFromOnboarding = (_tenantData: TenantJourneyData) => {
    setAppDestination('tenant_portal');
  };

  const handleSignInFromWelcomeBack = ({
    email,
    role,
  }: {
    email: string;
    role: OnboardingJourneyId;
  }) => {
    if (role === 'owner') {
      const owner = managedEmployees.find((e) => e.isOwner) ?? managedEmployees[0];
      if (owner) setActiveEmployeeId(owner.id);
      setActiveSection('home');
      setActiveCustomDeptId(null);
      setActiveSubView('overview');
      setAppDestination('owner_workspace');
      return;
    }

    if (role === 'employee') {
      const matchByEmail = managedEmployees.find(
        (e) => e.email.toLowerCase() === email.toLowerCase()
      );
      const teamMember =
        matchByEmail ?? managedEmployees.find((e) => !e.isOwner) ?? managedEmployees[0];
      if (teamMember) setActiveEmployeeId(teamMember.id);
      setActiveSection('home');
      setActiveCustomDeptId(null);
      setActiveSubView('overview');
      setAppDestination('employee_workspace');
      return;
    }

    // Resident sign-in: preserve linked resident record or resolve cleanly for the signed-in email
    setOnboardingState((prev) => {
      if (prev.tenant.data.matchedRecord) {
        return {
          ...prev,
          tenant: {
            ...prev.tenant,
            data: {
              ...prev.tenant.data,
              verification: {
                ...prev.tenant.data.verification,
                email,
              },
            },
          },
        };
      }
      const fallbackRecord = lookupTenantReference('LN-4021');
      if (!fallbackRecord) return prev;
      return {
        ...prev,
        tenant: {
          ...prev.tenant,
          started: true,
          completedAt: prev.tenant.completedAt ?? new Date().toISOString(),
          data: {
            ...prev.tenant.data,
            registrationReference: fallbackRecord.referenceCode,
            matchedRecord: fallbackRecord,
            unitConfirmed: true,
            tenancyLinked: true,
            leaseDocument: {
              ...prev.tenant.data.leaseDocument,
              signed: true,
            },
            verification: {
              ...prev.tenant.data.verification,
              fullName: prev.tenant.data.verification.fullName || fallbackRecord.tenantName,
              email,
              mobilePhone: prev.tenant.data.verification.mobilePhone || fallbackRecord.tenantPhone,
              otpVerified: true,
              passwordConfigured: true,
            },
          },
        },
      };
    });
    setAppDestination('tenant_portal');
  };

  const handleResetDemo = () => {
    const freshEnterprise = resetEnterpriseState();
    setEnterpriseState(freshEnterprise);
    const seed = buildFoundationSeed(freshEnterprise);
    setTasks(seed.tasks);
    setEmployeeTaskOverrides({});
    setNotifications(seed.notifications);
    setSavedItems(seed.savedItems);
    setOrgSetup(createInitialOrgSetupState(freshEnterprise));
    setDepartments(createCoreDepartments());
    const freshEmps = createInitialManagedEmployees(freshEnterprise);
    setManagedEmployees(freshEmps);
    setActiveEmployeeId(freshEmps[0].id);
    setActivePortfolio('All 6 Buildings (96 Units)');
    setActiveCustomDeptId(null);
    setActiveSection('home');
    setActiveSubView('overview');
    setOnboardingState(createInitialOnboardingState());
    setEntryScreenMode('setup');
    setAppDestination('onboarding');
  };

  // Destination 1: Multi-journey Entry (First-time setup or Returning-user Welcome back sign-in)
  if (appDestination === 'onboarding') {
    return (
      <OnboardingCoordinator
        state={onboardingState}
        initialMode={entryScreenMode}
        onChangeState={setOnboardingState}
        onLaunchOwner={handleLaunchOwnerFromOnboarding}
        onLaunchEmployee={handleLaunchEmployeeFromOnboarding}
        onLaunchTenant={handleLaunchTenantFromOnboarding}
        onSignIn={handleSignInFromWelcomeBack}
      />
    );
  }

  // Destination 2: Dedicated, isolated Resident Portal
  if (appDestination === 'tenant_portal') {
    return (
      <TenantPortalView
        tenantProgress={onboardingState.tenant}
        onSignOut={() => handleReturnToOnboarding(undefined, undefined, 'signin')}
      />
    );
  }

  return (
    <AppShell
      activeSection={activeSection}
      activeCustomDeptId={activeCustomDeptId}
      departments={departments}
      managedEmployees={managedEmployees}
      activeEmployee={activeEmployee}
      activePortfolio={activePortfolio}
      organisationName={orgSetup.organisation.tradingName}
      enterpriseState={enterpriseState}
      tasks={employeeHomeContext.tasks}
      notifications={notifications}
      savedCount={savedItems.length}
      onNavigate={handleNavigate}
      onSelectCustomDepartment={handleSelectCustomDepartment}
      onSwitchEmployee={handleSwitchEmployee}
      onToggleTask={handleToggleTask}
      onMarkNotificationRead={handleMarkNotificationRead}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      onChangePortfolio={setActivePortfolio}
      onCycleLoginGreeting={handleCycleLoginGreeting}
      onReplaySetup={() => handleReturnToOnboarding()}
      onSignOut={() => handleReturnToOnboarding(undefined, undefined, 'signin')}
      onResetDemo={handleResetDemo}
    >
      {activeCustomDepartment ? (
        <CustomDepartmentView
          department={activeCustomDepartment}
          subView={activeSubView}
          enterpriseState={enterpriseState}
          savedItems={savedItems}
          activePortfolio={activePortfolio}
          onSelectSubView={setActiveSubView}
          onNavigateCore={handleNavigate}
          onToggleSave={handleToggleSave}
        />
      ) : activeSection === 'home' ? (
        <HomeView
          greeting={loginGreeting}
          roleScopeLabel={
            activeEmployee.isOwner
              ? undefined
              : `${activeEmployee.jobPosition} · ${activeEmployee.departmentName} · ${employeeHomeContext.propertyScopeLabel}`
          }
          activeEmployee={activeEmployee}
          enterpriseState={enterpriseState}
          tasks={employeeHomeContext.tasks}
          importantDates={initial.importantDates}
          onNavigate={handleNavigate}
          onToggleTask={handleToggleTask}
          onRecordAuditEvent={(event) =>
            setEnterpriseState((prev) => ({
              ...prev,
              auditTrail: [event, ...prev.auditTrail],
            }))
          }
        />
      ) : (
        <DepartmentHubView
          section={activeSection}
          subView={activeSubView}
          enterpriseState={enterpriseState}
          tasks={employeeHomeContext.tasks}
          savedItems={savedItems}
          activePortfolio={activePortfolio}
          setupState={orgSetup}
          departments={departments}
          employees={managedEmployees}
          activeEmployeeId={activeEmployee.id}
          onSelectSubView={setActiveSubView}
          onNavigate={handleNavigate}
          onToggleTask={handleToggleTask}
          onToggleSave={handleToggleSave}
          onUpdateSetup={setOrgSetup}
          onUpdateEnterprise={setEnterpriseState}
          onUpdateDepartments={setDepartments}
          onInviteEmployee={handleInviteEmployee}
          onActivateEmployee={handleActivateEmployee}
          onRemoveEmployee={handleRemoveEmployee}
          onOpenEmployeeHome={handleOpenEmployeeHome}
          onReplaySetup={() => handleReturnToOnboarding()}
        />
      )}
    </AppShell>
  );
}

export default App;
