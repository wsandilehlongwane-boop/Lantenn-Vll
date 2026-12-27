import {
  AgentWorker,
  Announcement,
  ApprovalItem,
  ApprovalRule,
  Asset,
  AuditEvent,
  BudgetLine,
  Building,
  CalendarEvent,
  CommunicationEntry,
  ComplaintQuery,
  ComplianceItem,
  Contractor,
  DepositRecord,
  DocumentRecord,
  DomainEvent,
  Employee,
  EnterpriseState,
  Expense,
  Inspection,
  IntegrationItem,
  Lease,
  NotificationItem,
  Organisation,
  Payment,
  PaymentAllocation,
  PreventativeSchedule,
  Property,
  RentalCharge,
  Supplier,
  TaskItem,
  Tenant,
  TenantApplication,
  TradeCategory,
  Unit,
  UnitStatus,
  UnitType,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderStatus,
} from './types';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SA_FIRST_NAMES = [
  'Thabo', 'Naledi', 'Sipho', 'Lerato', 'Kagiso', 'Zanele', 'Bongani', 'Palesa',
  'Mpho', 'Lindiwe', 'Sibusiso', 'Nomsa', 'Tshepo', 'Karabo', 'Mandla', 'Ayanda',
  'Pieter', 'Annelize', 'Willem', 'Chantelle', 'Johan', 'Mariska', 'Hendrik', 'Elize',
  'Riyaad', 'Amina', 'Imran', 'Fatima', 'Yusuf', 'Zainab', 'Priya', 'Keshav',
  'Devika', 'Rohan', 'Claire', 'David', 'Sarah', 'Michael', 'Hannah', 'Matthew',
  'Buhle', 'Sizwe', 'Nomvula', 'Vusi', 'Precious', 'Nkosinathi', 'Refilwe', 'Katlego',
];

const SA_LAST_NAMES = [
  'Mokoena', 'Dlamini', 'Khumalo', 'Ndlovu', 'Sithole', 'Nkosi', 'Mabena', 'Molefe',
  'Mahlangu', 'Maseko', 'Radebe', 'Zungu', 'Tshabalala', 'Ngcobo', 'Modise', 'Phiri',
  'van der Merwe', 'Botha', 'Pretorius', 'du Plessis', 'Coetzee', 'Fourie', 'Nel', 'Venter',
  'Patel', 'Naidoo', 'Pillay', 'Govender', 'Maharaj', 'Essop', 'Abrahams', 'Jacobs',
  'Williams', 'Adams', 'Hendricks', 'Petersen', 'Smith', 'de Villiers', 'Steyn', 'Kruger',
];

const SA_EMPLOYERS = [
  'FirstRand Group', 'Standard Bank SA', 'Discovery Health', 'Vodacom Group', 'MTN South Africa',
  'Sasol Corporate', 'Nedbank Limited', 'Investec Sandton', 'Woolworths Holdings', 'Sanlam Cape Town',
  'Old Mutual SA', 'Capitec Bank', 'Transnet SOC', 'Dimension Data', 'Netcare Hospitals',
  'University of Cape Town', 'Wits University', 'PwC South Africa', 'Deloitte Africa', 'Clicks Group',
];

export function generateEnterpriseSeedData(): EnterpriseState {
  const rand = createRng(20261224);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  // 1. Organisations (Root + 3 Regional Portfolios)
  const organisations: Organisation[] = [
    {
      id: 'org-root',
      name: 'Highveld Residential Group',
      region: 'National (South Africa)',
      registrationNumber: '2018/442819/07',
      isDemo: true,
      currency: 'ZAR',
    },
    {
      id: 'org-gp',
      name: 'Gauteng North Portfolio',
      region: 'Gauteng',
      registrationNumber: '2019/118402/07',
      isDemo: true,
      currency: 'ZAR',
      parentId: 'org-root',
    },
    {
      id: 'org-wc',
      name: 'Cape Metro Portfolio',
      region: 'Western Cape',
      registrationNumber: '2020/309412/07',
      isDemo: true,
      currency: 'ZAR',
      parentId: 'org-root',
    },
    {
      id: 'org-kzn',
      name: 'KZN Coastal Portfolio',
      region: 'KwaZulu-Natal',
      registrationNumber: '2021/517224/07',
      isDemo: true,
      currency: 'ZAR',
      parentId: 'org-root',
    },
  ];

  // 2. Properties (6 urban residential complexes across SA)
  const properties: Property[] = [
    {
      id: 'prop-1',
      code: 'PRP-JHB-01',
      name: 'The Meridian Precinct',
      organisationId: 'org-gp',
      region: 'Gauteng',
      streetAddress: '48 Rivonia Boulevard',
      suburb: 'Sandton',
      city: 'Johannesburg',
      province: 'Gauteng',
      postalCode: '2196',
      propertyType: 'High-Rise Apartments',
      managerId: 'emp-pm-1',
      ownerName: 'Dr. Zanele Ndlovu (Ndlovu Capital Trust)',
      yearBuilt: 2019,
      status: 'Active',
    },
    {
      id: 'prop-2',
      code: 'PRP-JHB-02',
      name: 'Rosebank Exchange Apartments',
      organisationId: 'org-gp',
      region: 'Gauteng',
      streetAddress: '14 Cradock Avenue',
      suburb: 'Rosebank',
      city: 'Johannesburg',
      province: 'Gauteng',
      postalCode: '2196',
      propertyType: 'Urban Precinct',
      managerId: 'emp-pm-2',
      ownerName: 'Highveld Residential REIT',
      yearBuilt: 2021,
      status: 'Active',
    },
    {
      id: 'prop-3',
      code: 'PRP-PTA-03',
      name: 'Menlyn Quarter Residences',
      organisationId: 'org-gp',
      region: 'Gauteng',
      streetAddress: '210 Aramist Avenue',
      suburb: 'Menlyn Maine',
      city: 'Pretoria',
      province: 'Gauteng',
      postalCode: '0181',
      propertyType: 'Mixed-Use Residential',
      managerId: 'emp-pm-3',
      ownerName: 'Highveld Residential REIT',
      yearBuilt: 2020,
      status: 'Active',
    },
    {
      id: 'prop-4',
      code: 'PRP-CPT-04',
      name: 'Atlantic Promenade Flats',
      organisationId: 'org-wc',
      region: 'Western Cape',
      streetAddress: '112 Main Road',
      suburb: 'Sea Point',
      city: 'Cape Town',
      province: 'Western Cape',
      postalCode: '8005',
      propertyType: 'High-Rise Apartments',
      managerId: 'emp-pm-4',
      ownerName: 'Dr. Zanele Ndlovu (Ndlovu Capital Trust)',
      yearBuilt: 2017,
      status: 'Active',
    },
    {
      id: 'prop-5',
      code: 'PRP-CPT-05',
      name: 'Canal Walk Terrace',
      organisationId: 'org-wc',
      region: 'Western Cape',
      streetAddress: '28 Century Boulevard',
      suburb: 'Century City',
      city: 'Cape Town',
      province: 'Western Cape',
      postalCode: '7441',
      propertyType: 'Residential Complex',
      managerId: 'emp-pm-5',
      ownerName: 'Table Bay Urban Holdings',
      yearBuilt: 2018,
      status: 'Active',
    },
    {
      id: 'prop-6',
      code: 'PRP-DBN-06',
      name: 'Umhlanga Ridge Lofts',
      organisationId: 'org-kzn',
      region: 'KwaZulu-Natal',
      streetAddress: '19 Palm Boulevard',
      suburb: 'Umhlanga Ridge',
      city: 'Durban',
      province: 'KwaZulu-Natal',
      postalCode: '4319',
      propertyType: 'Residential Complex',
      managerId: 'emp-pm-6',
      ownerName: 'East Coast Living Fund',
      yearBuilt: 2022,
      status: 'Active',
    },
  ];

  // 3. Employees: Exactly 7 Property Managers + 4 Finance & Admin + Executive, Maintenance Mgr, Supervisors, Contractor, Owner
  const employees: Employee[] = [
    {
      id: 'emp-exec-1',
      fullName: 'Thabo Mokoena',
      email: 'thabo.mokoena@highveld-demo.co.za',
      phone: '+27 82 411 8901',
      title: 'Chief Portfolio Executive',
      department: 'Executive',
      roleId: 'portfolio_executive',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    // 7 Property Managers
    {
      id: 'emp-pm-1',
      fullName: 'Sandile Dlamini',
      email: 'sandile.dlamini@highveld-demo.co.za',
      phone: '+27 83 229 4410',
      title: 'Senior Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-gp',
      status: 'Active',
      assignedPropertyIds: ['prop-1'],
    },
    {
      id: 'emp-pm-2',
      fullName: 'Lerato Molefe',
      email: 'lerato.molefe@highveld-demo.co.za',
      phone: '+27 82 553 1902',
      title: 'Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-gp',
      status: 'Active',
      assignedPropertyIds: ['prop-2'],
    },
    {
      id: 'emp-pm-3',
      fullName: 'Willem Pretorius',
      email: 'willem.pretorius@highveld-demo.co.za',
      phone: '+27 84 610 2231',
      title: 'Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-gp',
      status: 'Active',
      assignedPropertyIds: ['prop-3'],
    },
    {
      id: 'emp-pm-4',
      fullName: 'Amina Essop',
      email: 'amina.essop@highveld-demo.co.za',
      phone: '+27 72 881 4450',
      title: 'Regional Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-wc',
      status: 'Active',
      assignedPropertyIds: ['prop-4'],
    },
    {
      id: 'emp-pm-5',
      fullName: 'David Jacobs',
      email: 'david.jacobs@highveld-demo.co.za',
      phone: '+27 76 340 8821',
      title: 'Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-wc',
      status: 'Active',
      assignedPropertyIds: ['prop-5'],
    },
    {
      id: 'emp-pm-6',
      fullName: 'Priya Naidoo',
      email: 'priya.naidoo@highveld-demo.co.za',
      phone: '+27 83 771 6509',
      title: 'Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-kzn',
      status: 'Active',
      assignedPropertyIds: ['prop-6'],
    },
    {
      id: 'emp-pm-7',
      fullName: 'Kagiso Radebe',
      email: 'kagiso.radebe@highveld-demo.co.za',
      phone: '+27 71 904 3318',
      title: 'Leasing & Property Manager',
      department: 'Property Management',
      roleId: 'property_manager',
      organisationId: 'org-gp',
      status: 'Active',
      assignedPropertyIds: ['prop-1', 'prop-2'],
    },
    // 4 Finance & Administration Employees
    {
      id: 'emp-fin-1',
      fullName: 'Naledi Khumalo',
      email: 'naledi.khumalo@highveld-demo.co.za',
      phone: '+27 82 990 1420',
      title: 'Group Finance Manager',
      department: 'Finance & Admin',
      roleId: 'finance_manager',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    {
      id: 'emp-fin-2',
      fullName: 'Chantelle Fourie',
      email: 'chantelle.fourie@highveld-demo.co.za',
      phone: '+27 83 402 9183',
      title: 'Trust Accountant & Reconciliations',
      department: 'Finance & Admin',
      roleId: 'finance_manager',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    {
      id: 'emp-fin-3',
      fullName: 'Rohan Pillay',
      email: 'rohan.pillay@highveld-demo.co.za',
      phone: '+27 79 312 6401',
      title: 'Credit Control & Arrears Officer',
      department: 'Finance & Admin',
      roleId: 'finance_manager',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    {
      id: 'emp-admin-1',
      fullName: 'Claire Botha',
      email: 'claire.botha@highveld-demo.co.za',
      phone: '+27 82 301 7742',
      title: 'Systems & Compliance Administrator',
      department: 'Finance & Admin',
      roleId: 'administrator',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    // Maintenance Manager & Supervisors
    {
      id: 'emp-maint-1',
      fullName: 'Pieter van der Merwe',
      email: 'pieter.vdm@highveld-demo.co.za',
      phone: '+27 82 670 5541',
      title: 'Head of Facilities & Maintenance',
      department: 'Maintenance',
      roleId: 'maintenance_manager',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: properties.map((p) => p.id),
    },
    {
      id: 'emp-sup-1',
      fullName: 'Bongani Sithole',
      email: 'bongani.sithole@highveld-demo.co.za',
      phone: '+27 73 482 1190',
      title: 'Senior Building Supervisor',
      department: 'Operations',
      roleId: 'building_supervisor',
      organisationId: 'org-gp',
      status: 'Active',
      assignedPropertyIds: ['prop-1', 'prop-2', 'prop-3'],
    },
    {
      id: 'emp-sup-2',
      fullName: 'Yusuf Abrahams',
      email: 'yusuf.abrahams@highveld-demo.co.za',
      phone: '+27 74 519 8832',
      title: 'Coastal Building Supervisor',
      department: 'Operations',
      roleId: 'building_supervisor',
      organisationId: 'org-wc',
      status: 'Active',
      assignedPropertyIds: ['prop-4', 'prop-5', 'prop-6'],
    },
    // External Contractor & Property Owner accounts
    {
      id: 'emp-ext-1',
      fullName: 'Sibusiso Maseko (Highveld Flow)',
      email: 'dispatch@highveldflow-demo.co.za',
      phone: '+27 82 770 9012',
      title: 'External Contractor Portal User',
      department: 'External',
      roleId: 'external_contractor',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: ['prop-1', 'prop-2', 'prop-3'],
      contractorId: 'ctr-1',
    },
    {
      id: 'emp-own-1',
      fullName: 'Dr. Zanele Ndlovu',
      email: 'zanele@ndlovucapital-demo.co.za',
      phone: '+27 82 400 1122',
      title: 'Portfolio Property Owner',
      department: 'External',
      roleId: 'property_owner',
      organisationId: 'org-root',
      status: 'Active',
      assignedPropertyIds: ['prop-1', 'prop-4'],
      ownerPropertyIds: ['prop-1', 'prop-4'],
    },
  ];

  // 4. 6 Modern Residential Apartment Buildings summing to EXACTLY 96 Units
  const buildingSpecs: Array<{
    id: string;
    code: string;
    propertyId: string;
    name: string;
    floors: number;
    unitCount: number;
    supervisorId: string;
    baseRent: number;
    complianceStatus: Building['complianceStatus'];
  }> = [
    { id: 'bld-1', code: 'MER-N', propertyId: 'prop-1', name: 'Meridian North Apartments', floors: 5, unitCount: 18, supervisorId: 'emp-sup-1', baseRent: 13200, complianceStatus: 'Compliant' },
    { id: 'bld-2', code: 'RSB-A', propertyId: 'prop-2', name: 'Rosebank Exchange Block A', floors: 5, unitCount: 18, supervisorId: 'emp-sup-1', baseRent: 12400, complianceStatus: 'Compliant' },
    { id: 'bld-3', code: 'MNL-1', propertyId: 'prop-3', name: 'Menlyn Quarter Residences', floors: 4, unitCount: 16, supervisorId: 'emp-sup-1', baseRent: 9800, complianceStatus: 'Renewal Due' },
    { id: 'bld-4', code: 'ATL-O', propertyId: 'prop-4', name: 'Atlantic Promenade Wing', floors: 5, unitCount: 16, supervisorId: 'emp-sup-2', baseRent: 15800, complianceStatus: 'Action Required' },
    { id: 'bld-5', code: 'CNL-1', propertyId: 'prop-5', name: 'Canal Terrace North', floors: 4, unitCount: 14, supervisorId: 'emp-sup-2', baseRent: 12100, complianceStatus: 'Compliant' },
    { id: 'bld-6', code: 'UMH-A', propertyId: 'prop-6', name: 'Umhlanga Ridge Lofts', floors: 4, unitCount: 14, supervisorId: 'emp-sup-2', baseRent: 11400, complianceStatus: 'Compliant' },
  ];
  // Verify sum = 18+18+16+16+14+14 = 96 exact units!

  const buildings: Building[] = buildingSpecs.map((b, i) => ({
    id: b.id,
    code: b.code,
    propertyId: b.propertyId,
    name: b.name,
    floors: b.floors,
    unitCount: b.unitCount,
    supervisorId: b.supervisorId,
    accessType: i % 3 === 0 ? 'Biometric & Tag' : i % 3 === 1 ? '24h Guarded Gate' : 'Smart Intercom',
    complianceStatus: b.complianceStatus,
  }));

  // 5. Generate 1,000 Units + 1,050 Tenancy Records (Active + Historical) + Connected Charges, Payments, Allocations, Deposits
  const units: Unit[] = [];
  const tenants: Tenant[] = [];
  const leases: Lease[] = [];
  const charges: RentalCharge[] = [];
  const payments: Payment[] = [];
  const allocations: PaymentAllocation[] = [];
  const deposits: DepositRecord[] = [];

  const unitTypes: Array<{ type: UnitType; beds: number; baths: number; sqm: number; mult: number }> = [
    { type: 'Studio', beds: 0, baths: 1, sqm: 36, mult: 0.72 },
    { type: '1 Bed', beds: 1, baths: 1, sqm: 52, mult: 0.90 },
    { type: '2 Bed', beds: 2, baths: 2, sqm: 78, mult: 1.12 },
    { type: '3 Bed', beds: 3, baths: 2, sqm: 108, mult: 1.38 },
    { type: 'Loft', beds: 1, baths: 1, sqm: 64, mult: 1.04 },
  ];

  let unitCounter = 0;
  let tenantCounter = 0;
  let leaseCounter = 0;
  let chargeCounter = 0;
  let paymentCounter = 0;
  let allocationCounter = 0;

  for (const bSpec of buildingSpecs) {
    const unitsPerFloor = Math.ceil(bSpec.unitCount / bSpec.floors);
    for (let idx = 0; idx < bSpec.unitCount; idx++) {
      unitCounter++;
      const floor = Math.min(bSpec.floors, Math.floor(idx / unitsPerFloor) + 1);
      const seqOnFloor = (idx % unitsPerFloor) + 1;
      const unitNumber = `${bSpec.code}-${floor}${String(seqOnFloor).padStart(2, '0')}`;
      const typeSpec = unitTypes[(idx + unitCounter) % unitTypes.length];
      const marketRent = Math.round((bSpec.baseRent * typeSpec.mult) / 100) * 100;
      const rVal = rand();

      let status: UnitStatus = 'Occupied';
      if (rVal > 0.942) {
        status = 'Vacant';
      } else if (rVal > 0.930) {
        status = 'Under Maintenance';
      } else if (rVal > 0.885) {
        status = 'Notice Given';
      }

      const unitId = `unit-${unitCounter}`;
      const unit: Unit = {
        id: unitId,
        unitNumber,
        buildingId: bSpec.id,
        propertyId: bSpec.propertyId,
        floor,
        unitType: typeSpec.type,
        bedrooms: typeSpec.beds,
        bathrooms: typeSpec.baths,
        sqm: typeSpec.sqm,
        marketRent,
        currentRent: status === 'Occupied' || status === 'Notice Given'
          ? Math.round((marketRent * (0.94 + rand() * 0.08)) / 50) * 50
          : marketRent,
        status,
        daysVacant: status === 'Vacant' || status === 'Under Maintenance' ? Math.floor(8 + rand() * 52) : 0,
      };

      if (status === 'Occupied' || status === 'Notice Given') {
        tenantCounter++;
        leaseCounter++;
        const firstName = pick(SA_FIRST_NAMES);
        const lastName = pick(SA_LAST_NAMES);
        const fullName = `${firstName} ${lastName}`;
        const tenantId = `ten-${tenantCounter}`;
        const leaseId = `lse-${leaseCounter}`;

        // Payment behaviour distribution
        const payRoll = rand();
        let paymentRating: Tenant['paymentRating'] = 'Excellent';
        let arrearsDays = 0;
        let accountBalance = 0;

        if (payRoll > 0.955) {
          paymentRating = 'High Risk';
          arrearsDays = Math.floor(62 + rand() * 48);
          accountBalance = unit.currentRent * (arrearsDays > 90 ? 3 : 2);
        } else if (payRoll > 0.895) {
          paymentRating = 'Watch';
          arrearsDays = Math.floor(24 + rand() * 32);
          accountBalance = unit.currentRent;
        } else if (payRoll > 0.845) {
          paymentRating = 'Good';
          arrearsDays = Math.floor(5 + rand() * 14);
          accountBalance = Math.round(unit.currentRent * 0.45);
        }

        const startYear = rand() > 0.45 ? 2026 : 2025;
        const startMonth = Math.floor(1 + rand() * 12);
        const startDate = `${startYear}-${String(startMonth).padStart(2, '0')}-01`;

        // Create realistic upcoming expiries in Jan/Feb/Mar 2027 for renewal workflows
        let endDate = `${startYear + 1}-${String(startMonth).padStart(2, '0')}-28`;
        let leaseStatus: Lease['status'] = 'Active';
        let renewalStatus: Lease['renewalStatus'] = 'Not Due';

        if (status === 'Notice Given') {
          endDate = '2027-01-31';
          leaseStatus = 'Expiring Soon';
          renewalStatus = 'Declined';
        } else if (leaseCounter % 11 === 0) {
          endDate = '2027-01-31';
          leaseStatus = 'Expiring Soon';
          renewalStatus = 'Offer Pending';
        } else if (leaseCounter % 13 === 0) {
          endDate = '2027-02-28';
          leaseStatus = 'Renewal Offered';
          renewalStatus = 'Offer Sent';
        } else if (leaseCounter % 29 === 0) {
          endDate = '2027-11-30';
          leaseStatus = 'Pending Signature';
          renewalStatus = 'Accepted';
        }

        const escalationRatePct = leaseCounter % 4 === 0 ? 7.5 : leaseCounter % 3 === 0 ? 8.0 : 6.5;
        const nextEscalationDate = leaseCounter % 8 === 0 ? '2027-02-01' : leaseCounter % 5 === 0 ? '2027-03-01' : '2027-06-01';

        const tenant: Tenant = {
          id: tenantId,
          accountCode: `TEN-${String(tenantCounter).padStart(4, '0')}`,
          fullName,
          email: `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}${tenantCounter}@mail-demo.co.za`,
          phone: `+27 ${71 + (tenantCounter % 13)} ${String(100 + (tenantCounter * 7) % 899)} ${String(1000 + (tenantCounter * 13) % 8999)}`,
          idNumberMasked: `${82 + (tenantCounter % 16)}0${1 + (tenantCounter % 9)}14 •••• 08${tenantCounter % 9}`,
          employer: pick(SA_EMPLOYERS),
          emergencyContact: `${pick(SA_FIRST_NAMES)} ${lastName} (+27 82 ${String(200 + (tenantCounter % 700))} 4412)`,
          status: status === 'Notice Given' ? 'Notice' : 'Active',
          currentUnitId: unitId,
          currentPropertyId: bSpec.propertyId,
          currentBuildingId: bSpec.id,
          moveInDate: startDate,
          paymentRating,
          accountBalance,
          arrearsDays,
        };

        const lease: Lease = {
          id: leaseId,
          leaseNumber: `LSE-2026-${String(leaseCounter).padStart(4, '0')}`,
          unitId,
          buildingId: bSpec.id,
          propertyId: bSpec.propertyId,
          tenantId,
          startDate,
          endDate,
          monthlyRent: unit.currentRent,
          depositAmount: Math.round(unit.currentRent * 1.5),
          escalationRatePct,
          nextEscalationDate,
          status: leaseStatus,
          signingMethod: leaseStatus === 'Pending Signature' ? 'E-Sign Not Connected (Draft)' : 'Manual Signed Copy',
          renewalStatus,
        };

        unit.currentTenantId = tenantId;
        unit.currentLeaseId = leaseId;

        tenants.push(tenant);
        leases.push(lease);

        // Deposit held in trust
        deposits.push({
          id: `dep-${leaseCounter}`,
          leaseId,
          tenantId,
          unitId,
          propertyId: bSpec.propertyId,
          principalAmount: lease.depositAmount,
          accruedInterest: Math.round(lease.depositAmount * 0.052),
          trustAccountRef: `TR-${bSpec.code}-${String(leaseCounter).padStart(4, '0')}`,
          status: status === 'Notice Given' ? 'Pending Refund' : 'Held in Trust',
          lastInterestCalcDate: '2026-12-01',
        });

        // December 2026 Rental Charge
        chargeCounter++;
        const chargeId = `chg-${chargeCounter}`;
        const paidPortion =
          accountBalance === 0
            ? unit.currentRent
            : accountBalance < unit.currentRent
            ? unit.currentRent - accountBalance
            : 0;

        charges.push({
          id: chargeId,
          leaseId,
          tenantId,
          unitId,
          propertyId: bSpec.propertyId,
          billingMonth: '2026-12',
          dueDate: '2026-12-01',
          category: 'Monthly Rent',
          amountDue: unit.currentRent,
          amountAllocated: paidPortion,
          status:
            paidPortion >= unit.currentRent
              ? 'Paid'
              : paidPortion > 0
              ? 'Partially Paid'
              : 'Overdue',
        });

        // If paid or partially paid, create settled payment & allocation
        if (paidPortion > 0) {
          paymentCounter++;
          const payId = `pay-${paymentCounter}`;
          const isPendingSettlement = paymentCounter % 18 === 0;
          const settled = !isPendingSettlement;

          payments.push({
            id: payId,
            reference: `PAY-2612-${String(paymentCounter).padStart(4, '0')}`,
            bankReference: `FNB-${unitNumber.replace(/[^A-Z0-9]/g, '')}-DEC`,
            tenantId,
            propertyId: bSpec.propertyId,
            unitId,
            receivedDate: `2026-12-${String(Math.min(23, 1 + (paymentCounter % 18))).padStart(2, '0')}`,
            amount: paidPortion,
            allocatedAmount: settled ? paidPortion : 0,
            method: paymentCounter % 3 === 0 ? 'Debit Order' : paymentCounter % 5 === 0 ? 'Instant EFT' : 'EFT',
            settlementStatus: settled ? 'Settled & Confirmed' : 'Pending Bank Settlement',
            settlementConfirmedAt: settled ? '2026-12-04 08:30' : undefined,
            settlementConfirmedBy: settled ? 'Naledi Khumalo' : undefined,
          });

          if (settled) {
            allocationCounter++;
            allocations.push({
              id: `alloc-${allocationCounter}`,
              paymentId: payId,
              chargeId,
              tenantId,
              amount: paidPortion,
              allocatedAt: '2026-12-04 08:31',
              allocatedBy: 'Chantelle Fourie',
            });
          }
        }
      }

      units.push(unit);
    }
  }

  // Top up historical past tenancy records so total tenancy records = EXACTLY 108!
  const remainingHistorical = Math.max(0, 108 - tenants.length);
  for (let h = 0; h < remainingHistorical; h++) {
    tenantCounter++;
    leaseCounter++;
    const unit = units[(h * 5) % units.length];
    const firstName = pick(SA_FIRST_NAMES);
    const lastName = pick(SA_LAST_NAMES);
    const tenantId = `ten-${tenantCounter}`;
    const leaseId = `lse-${leaseCounter}`;
    const historicalRent = Math.round(unit.marketRent * 0.91 / 50) * 50;

    tenants.push({
      id: tenantId,
      accountCode: `TEN-${String(tenantCounter).padStart(4, '0')}`,
      fullName: `${firstName} ${lastName}`,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}.prev${h}@mail-demo.co.za`,
      phone: `+27 82 ${String(310 + (h % 600))} ${String(2100 + (h * 11) % 7000)}`,
      idNumberMasked: `${80 + (h % 18)}0519 •••• 082`,
      employer: pick(SA_EMPLOYERS),
      emergencyContact: `${pick(SA_FIRST_NAMES)} ${lastName} (+27 83 551 0912)`,
      status: 'Past',
      currentUnitId: unit.id,
      currentPropertyId: unit.propertyId,
      currentBuildingId: unit.buildingId,
      moveInDate: '2024-11-01',
      moveOutDate: '2025-10-31',
      paymentRating: h % 9 === 0 ? 'Watch' : 'Good',
      accountBalance: h % 14 === 0 ? 1850 : 0,
      arrearsDays: h % 14 === 0 ? 75 : 0,
    });

    leases.push({
      id: leaseId,
      leaseNumber: `LSE-2024-${String(leaseCounter).padStart(4, '0')}`,
      unitId: unit.id,
      buildingId: unit.buildingId,
      propertyId: unit.propertyId,
      tenantId,
      startDate: '2024-11-01',
      endDate: '2025-10-31',
      monthlyRent: historicalRent,
      depositAmount: Math.round(historicalRent * 1.5),
      escalationRatePct: 7.0,
      nextEscalationDate: '2025-11-01',
      status: 'Expired',
      signingMethod: 'Manual Signed Copy',
      renewalStatus: 'Declined',
    });
  }

  // Add explicit Unallocated & Failed bank transactions for Reconciliation Centre testing
  const overdueCharges = charges.filter((c) => c.status === 'Overdue' || c.status === 'Partially Paid').slice(0, 10);
  overdueCharges.slice(0, 4).forEach((chg, idx) => {
    paymentCounter++;
    const tenant = tenants.find((t) => t.id === chg.tenantId);
    const partial = idx % 2 === 1;
    payments.unshift({
      id: `pay-unalloc-${idx + 1}`,
      reference: `PAY-2612-U${String(idx + 1).padStart(3, '0')}`,
      bankReference: idx % 2 === 0 ? `EFT RENT ${tenant?.fullName.split(' ')[1]?.toUpperCase() || 'DEP'}` : `ABS-${chg.unitId.toUpperCase()}-REF?`,
      tenantId: idx < 2 ? chg.tenantId : undefined,
      propertyId: chg.propertyId,
      unitId: chg.unitId,
      receivedDate: `2026-12-${String(20 + (idx % 4)).padStart(2, '0')}`,
      amount: partial ? Math.round(chg.amountDue * 0.6) : chg.amountDue,
      allocatedAmount: 0,
      method: idx % 2 === 0 ? 'EFT' : 'Bank Deposit',
      settlementStatus: 'Unallocated',
    });
  });

  overdueCharges.slice(4, 7).forEach((chg, idx) => {
    paymentCounter++;
    payments.unshift({
      id: `pay-fail-${idx + 1}`,
      reference: `PAY-2612-F${String(idx + 1).padStart(3, '0')}`,
      bankReference: `NAEDO-RET-${String(410 + idx)}`,
      tenantId: chg.tenantId,
      propertyId: chg.propertyId,
      unitId: chg.unitId,
      receivedDate: `2026-12-${String(18 + idx).padStart(2, '0')}`,
      amount: chg.amountDue,
      allocatedAmount: 0,
      method: 'Debit Order',
      settlementStatus: 'Failed / Returned',
      exceptionReason: idx % 2 === 0 ? 'Insufficient Funds (Code 02)' : 'Account Frozen / Stopped (Code 14)',
    });
  });

  // 6. Contractors (12 realistic SA contractors across trades)
  const contractors: Contractor[] = [
    {
      id: 'ctr-1', code: 'CTR-001', companyName: 'Highveld Flow Plumbing & Heating', contactName: 'Sibusiso Maseko',
      email: 'dispatch@highveldflow-demo.co.za', phone: '+27 11 440 8821', trades: ['Plumbing', 'HVAC'],
      regions: ['Gauteng'], beeLevel: 'Level 1 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-08-31',
      completedJobs: 184, avgResolutionHours: 14.5, slaCompliancePct: 96, rating: 4.8, status: 'Preferred',
    },
    {
      id: 'ctr-2', code: 'CTR-002', companyName: 'VoltGrid Electrical Engineering', contactName: 'Hendrik Venter',
      email: 'ops@voltgrid-demo.co.za', phone: '+27 11 782 1940', trades: ['Electrical', 'Fire & Safety'],
      regions: ['Gauteng', 'Western Cape'], beeLevel: 'Level 2 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-05-15',
      completedJobs: 142, avgResolutionHours: 11.2, slaCompliancePct: 97, rating: 4.9, status: 'Preferred',
    },
    {
      id: 'ctr-3', code: 'CTR-003', companyName: 'Peninsula Lift & Access Systems', contactName: 'Riyaad Jacobs',
      email: 'service@peninsulalift-demo.co.za', phone: '+27 21 552 9103', trades: ['Lifts & Access', 'Electrical'],
      regions: ['Western Cape'], beeLevel: 'Level 1 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-03-30',
      completedJobs: 96, avgResolutionHours: 8.4, slaCompliancePct: 98, rating: 4.9, status: 'Preferred',
    },
    {
      id: 'ctr-4', code: 'CTR-004', companyName: 'ThermoCape Climate Control', contactName: 'Johan Steyn',
      email: 'bookings@thermocape-demo.co.za', phone: '+27 21 418 7730', trades: ['HVAC', 'Plumbing'],
      regions: ['Western Cape'], beeLevel: 'Level 3 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-06-20',
      completedJobs: 78, avgResolutionHours: 19.6, slaCompliancePct: 91, rating: 4.5, status: 'Approved',
    },
    {
      id: 'ctr-5', code: 'CTR-005', companyName: 'KZN Coastal Waterproofing & Facades', contactName: 'Keshav Govender',
      email: 'quotes@kzncoastal-demo.co.za', phone: '+27 31 566 4108', trades: ['Waterproofing', 'Painting & General'],
      regions: ['KwaZulu-Natal'], beeLevel: 'Level 1 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-09-10',
      completedJobs: 64, avgResolutionHours: 28.0, slaCompliancePct: 89, rating: 4.6, status: 'Approved',
    },
    {
      id: 'ctr-6', code: 'CTR-006', companyName: 'CleanLine Carpentry & Architectural Glass', contactName: 'Tshepo Modise',
      email: 'admin@cleanline-demo.co.za', phone: '+27 11 326 0944', trades: ['Carpentry & Glazing', 'Painting & General'],
      regions: ['Gauteng'], beeLevel: 'Level 1 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-04-30',
      completedJobs: 112, avgResolutionHours: 22.4, slaCompliancePct: 93, rating: 4.7, status: 'Preferred',
    },
    {
      id: 'ctr-7', code: 'CTR-007', companyName: 'Apex Fire & Statutory Compliance SA', contactName: 'Mariska Nel',
      email: 'compliance@apexfire-demo.co.za', phone: '+27 12 348 2219', trades: ['Fire & Safety'],
      regions: ['Gauteng', 'Western Cape', 'KwaZulu-Natal'], beeLevel: 'Level 2 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-11-30',
      completedJobs: 88, avgResolutionHours: 16.0, slaCompliancePct: 99, rating: 4.9, status: 'Preferred',
    },
    {
      id: 'ctr-8', code: 'CTR-008', companyName: 'Umhlanga Plumbing & Pumps', contactName: 'Mandla Zungu',
      email: 'jobs@umhlangapumps-demo.co.za', phone: '+27 31 561 7820', trades: ['Plumbing', 'Lifts & Access'],
      regions: ['KwaZulu-Natal'], beeLevel: 'Level 1 B-BBEE', complianceVerified: true, insuranceExpiry: '2027-02-28',
      completedJobs: 53, avgResolutionHours: 17.8, slaCompliancePct: 92, rating: 4.6, status: 'Approved',
    },
  ];

  // 7. Suppliers, Expenses & Budgets
  const suppliers: Supplier[] = [
    { id: 'sup-1', name: 'City Power Johannesburg', category: 'Municipal & Utilities', vatNumber: '4290104421', bankDetailsMasked: 'Nedbank •••• 8821', status: 'Approved' },
    { id: 'sup-2', name: 'Fidelity ADT Commercial Security', category: 'Security', vatNumber: '4110229843', bankDetailsMasked: 'FNB •••• 4410', status: 'Approved' },
    { id: 'sup-3', name: 'Bidvest Prestige Building Care', category: 'Cleaning', vatNumber: '4420981120', bankDetailsMasked: 'Standard Bank •••• 1920', status: 'Approved' },
    { id: 'sup-4', name: 'Santam Commercial Property Insurance', category: 'Insurance', vatNumber: '4080112299', bankDetailsMasked: 'Absa •••• 7731', status: 'Approved' },
    { id: 'sup-5', name: 'Highveld Flow Plumbing & Heating', category: 'Maintenance', vatNumber: '4580192834', bankDetailsMasked: 'FNB •••• 5590', status: 'Approved' },
    { id: 'sup-6', name: 'VoltGrid Electrical Engineering', category: 'Maintenance', vatNumber: '4610928371', bankDetailsMasked: 'Standard Bank •••• 3102', status: 'Approved' },
  ];

  const expenses: Expense[] = [
    { id: 'exp-1', invoiceNumber: 'INV-CP-88210', propertyId: 'prop-1', buildingId: 'bld-1', supplierId: 'sup-1', supplierName: 'City Power Johannesburg', category: 'Utilities', description: 'Bulk electricity & common area meter recovery — Dec 2026', invoiceDate: '2026-12-03', dueDate: '2026-12-28', amount: 28500, status: 'Paid' },
    { id: 'exp-2', invoiceNumber: 'INV-FID-41022', propertyId: 'prop-1', supplierId: 'sup-2', supplierName: 'Fidelity ADT Commercial Security', category: 'Security', description: '24/7 Access control & guarding — Meridian Precinct', invoiceDate: '2026-12-01', dueDate: '2026-12-30', amount: 24200, status: 'Approved' },
    { id: 'exp-3', invoiceNumber: 'INV-BID-90211', propertyId: 'prop-2', supplierId: 'sup-3', supplierName: 'Bidvest Prestige Building Care', category: 'Cleaning', description: 'Common area cleaning & waste management — Rosebank Exchange', invoiceDate: '2026-12-02', dueDate: '2026-12-31', amount: 14400, status: 'Paid' },
    { id: 'exp-4', invoiceNumber: 'INV-SAN-55012', propertyId: 'prop-4', supplierId: 'sup-4', supplierName: 'Santam Commercial Property Insurance', category: 'Insurance', description: 'Monthly building replacement & public liability premium', invoiceDate: '2026-12-01', dueDate: '2026-12-15', amount: 18600, status: 'Paid' },
    { id: 'exp-5', invoiceNumber: 'INV-HFP-1190', propertyId: 'prop-1', buildingId: 'bld-1', supplierId: 'sup-5', supplierName: 'Highveld Flow Plumbing & Heating', category: 'Maintenance', description: 'Central heat pump manifold replacement — Meridian Precinct', invoiceDate: '2026-12-14', dueDate: '2027-01-13', amount: 26800, status: 'Pending Approval', workOrderId: 'wo-1' },
    { id: 'exp-6', invoiceNumber: 'INV-VG-7721', propertyId: 'prop-3', buildingId: 'bld-3', supplierId: 'sup-6', supplierName: 'VoltGrid Electrical Engineering', category: 'Maintenance', description: 'DB board surge arrester upgrade & thermal scan', invoiceDate: '2026-12-16', dueDate: '2027-01-15', amount: 19200, status: 'Pending Approval', workOrderId: 'wo-3' },
    { id: 'exp-7', invoiceNumber: 'INV-FID-41088', propertyId: 'prop-5', supplierId: 'sup-2', supplierName: 'Fidelity ADT Commercial Security', category: 'Security', description: 'Gatehouse & perimeter CCTV monitoring — Canal Walk Terrace', invoiceDate: '2026-12-01', dueDate: '2026-12-30', amount: 16500, status: 'Paid' },
    { id: 'exp-8', invoiceNumber: 'INV-BID-90344', propertyId: 'prop-6', supplierId: 'sup-3', supplierName: 'Bidvest Prestige Building Care', category: 'Cleaning', description: 'Lobby, corridor & coastal exterior maintenance — Umhlanga Ridge', invoiceDate: '2026-12-04', dueDate: '2026-12-31', amount: 12900, status: 'Approved' },
  ];

  const budgets: BudgetLine[] = properties.flatMap((p, idx) => {
    const scale = 1 + (idx % 3) * 0.12;
    return [
      { id: `bdg-${p.id}-1`, propertyId: p.id, fiscalYear: 'FY2026', category: 'Rental Income', annualBudget: Math.round(2400000 * scale), ytdBudget: Math.round(2200000 * scale), ytdActual: Math.round(2134000 * scale) },
      { id: `bdg-${p.id}-2`, propertyId: p.id, fiscalYear: 'FY2026', category: 'Maintenance', annualBudget: Math.round(185000 * scale), ytdBudget: Math.round(168000 * scale), ytdActual: Math.round((idx === 0 || idx === 3 ? 194000 : 152000) * scale) },
      { id: `bdg-${p.id}-3`, propertyId: p.id, fiscalYear: 'FY2026', category: 'Security & Cleaning', annualBudget: Math.round(240000 * scale), ytdBudget: Math.round(220000 * scale), ytdActual: Math.round(214000 * scale) },
      { id: `bdg-${p.id}-4`, propertyId: p.id, fiscalYear: 'FY2026', category: 'Municipal & Utilities', annualBudget: Math.round(280000 * scale), ytdBudget: Math.round(256000 * scale), ytdActual: Math.round(268000 * scale) },
    ];
  });

  // 8. Assets (for Asset Register + Repeat Maintenance Intelligence)
  const assets: Asset[] = [
    { id: 'ast-1', assetTag: 'AST-MER-HP01', name: 'Central Heat Pump Bank #1', category: 'Heat Pump / Boiler', propertyId: 'prop-1', buildingId: 'bld-1', manufacturer: 'ITS Solar SA', installDate: '2019-06-15', warrantyUntil: '2024-06-15', condition: 'Critical', replacementCost: 145000, ytdMaintenanceSpend: 54400, incidentCount12m: 6 },
    { id: 'ast-2', assetTag: 'AST-MER-LF02', name: 'Passenger Lift Car A', category: 'Lift', propertyId: 'prop-1', buildingId: 'bld-1', manufacturer: 'Schindler SA', installDate: '2019-04-10', warrantyUntil: '2029-04-10', condition: 'Good', replacementCost: 620000, ytdMaintenanceSpend: 18200, incidentCount12m: 1 },
    { id: 'ast-3', assetTag: 'AST-ATL-BP01', name: 'Domestic Water Booster Pump Set', category: 'Booster Pump', propertyId: 'prop-4', buildingId: 'bld-4', manufacturer: 'Grundfos SA', installDate: '2017-11-20', warrantyUntil: '2022-11-20', condition: 'Critical', replacementCost: 95000, ytdMaintenanceSpend: 36500, incidentCount12m: 5 },
    { id: 'ast-4', assetTag: 'AST-RSB-SL01', name: 'Hybrid Solar Inverter Array (60kVA)', category: 'Solar & Inverter', propertyId: 'prop-2', buildingId: 'bld-2', manufacturer: 'Sunsynk Commercial', installDate: '2023-03-01', warrantyUntil: '2028-03-01', condition: 'Good', replacementCost: 390000, ytdMaintenanceSpend: 9500, incidentCount12m: 1 },
    { id: 'ast-5', assetTag: 'AST-MNL-FP01', name: 'Addressable Fire Control Panel', category: 'Fire Panel', propertyId: 'prop-3', buildingId: 'bld-3', manufacturer: 'Ziton SA', installDate: '2020-08-14', warrantyUntil: '2025-08-14', condition: 'Monitor', replacementCost: 85000, ytdMaintenanceSpend: 21200, incidentCount12m: 3 },
    { id: 'ast-6', assetTag: 'AST-CNL-GT01', name: 'Main Entrance Boom & Biometric Gate', category: 'Access Gate', propertyId: 'prop-5', buildingId: 'bld-5', manufacturer: 'Centurion Systems', installDate: '2021-02-10', warrantyUntil: '2026-02-10', condition: 'Fair', replacementCost: 52000, ytdMaintenanceSpend: 16900, incidentCount12m: 4 },
    { id: 'ast-7', assetTag: 'AST-UMH-LF01', name: 'Coastal Passenger Lift Car A', category: 'Lift', propertyId: 'prop-6', buildingId: 'bld-6', manufacturer: 'KONE South Africa', installDate: '2022-05-01', warrantyUntil: '2027-05-01', condition: 'Good', replacementCost: 580000, ytdMaintenanceSpend: 14000, incidentCount12m: 1 },
  ];

  // 9. Work Orders & Quotations
  const woTemplates: Array<{
    title: string;
    category: TradeCategory;
    priority: WorkOrderPriority;
    status: WorkOrderStatus;
    propertyId: string;
    buildingId: string;
    unitIdx?: number;
    assetId?: string;
    contractorId?: string;
    est: number;
    isRepeat: boolean;
    repeatCount: number;
  }> = [
    { title: 'Central heat pump pressure valve leaking', category: 'Plumbing', priority: 'Emergency', status: 'Pending Approval', propertyId: 'prop-1', buildingId: 'bld-1', assetId: 'ast-1', contractorId: 'ctr-1', est: 26800, isRepeat: true, repeatCount: 6 },
    { title: 'Domestic booster pump cavitation & low top-floor pressure', category: 'Plumbing', priority: 'Emergency', status: 'In Progress', propertyId: 'prop-4', buildingId: 'bld-4', assetId: 'ast-3', contractorId: 'ctr-4', est: 18500, isRepeat: true, repeatCount: 5 },
    { title: 'Main distribution board phase imbalance & tripping', category: 'Electrical', priority: 'Urgent', status: 'Pending Approval', propertyId: 'prop-3', buildingId: 'bld-3', assetId: 'ast-5', contractorId: 'ctr-2', est: 19200, isRepeat: false, repeatCount: 1 },
    { title: 'Balcony sliding door roller & weather seal failure', category: 'Carpentry & Glazing', priority: 'Standard', status: 'Awaiting Quotes', propertyId: 'prop-2', buildingId: 'bld-2', unitIdx: 22, contractorId: 'ctr-6', est: 4400, isRepeat: false, repeatCount: 1 },
    { title: 'Kitchen under-sink trap leak affecting ceiling below', category: 'Plumbing', priority: 'Urgent', status: 'Scheduled', propertyId: 'prop-1', buildingId: 'bld-1', unitIdx: 4, contractorId: 'ctr-1', est: 3850, isRepeat: true, repeatCount: 3 },
    { title: 'Roof parapet waterproofing ingress above top floor', category: 'Waterproofing', priority: 'Urgent', status: 'Pending Approval', propertyId: 'prop-6', buildingId: 'bld-6', contractorId: 'ctr-5', est: 29400, isRepeat: false, repeatCount: 1 },
    { title: 'Passenger lift door sensor intermittent fault', category: 'Lifts & Access', priority: 'Urgent', status: 'In Progress', propertyId: 'prop-4', buildingId: 'bld-4', contractorId: 'ctr-3', est: 11600, isRepeat: false, repeatCount: 1 },
    { title: 'Fire hydrant hose reel pressure test & signage', category: 'Fire & Safety', priority: 'Preventative', status: 'Scheduled', propertyId: 'prop-5', buildingId: 'bld-5', contractorId: 'ctr-7', est: 8200, isRepeat: false, repeatCount: 1 },
    { title: 'Prepaid electricity sub-meter display blank', category: 'Electrical', priority: 'Standard', status: 'Logged', propertyId: 'prop-2', buildingId: 'bld-2', unitIdx: 27, est: 2450, isRepeat: false, repeatCount: 1 },
    { title: 'Bathroom extractor fan bearing noise & replacement', category: 'HVAC', priority: 'Standard', status: 'Awaiting Verification', propertyId: 'prop-1', buildingId: 'bld-1', unitIdx: 11, contractorId: 'ctr-1', est: 2100, isRepeat: false, repeatCount: 1 },
    { title: 'Main vehicle gate loop detector erratic opening', category: 'Lifts & Access', priority: 'Urgent', status: 'In Progress', propertyId: 'prop-5', buildingId: 'bld-5', assetId: 'ast-6', contractorId: 'ctr-3', est: 7800, isRepeat: true, repeatCount: 4 },
    { title: 'Geyser thermostat & anode replacement', category: 'Plumbing', priority: 'Standard', status: 'Completed', propertyId: 'prop-6', buildingId: 'bld-6', unitIdx: 88, contractorId: 'ctr-8', est: 3900, isRepeat: false, repeatCount: 1 },
    { title: 'Corridor LED emergency bulkhead lighting upgrade', category: 'Electrical', priority: 'Preventative', status: 'Completed', propertyId: 'prop-1', buildingId: 'bld-1', contractorId: 'ctr-2', est: 12900, isRepeat: false, repeatCount: 1 },
    { title: 'Unit repaint & plaster repair prior to new move-in', category: 'Painting & General', priority: 'Standard', status: 'Completed', propertyId: 'prop-2', buildingId: 'bld-2', unitIdx: 31, contractorId: 'ctr-6', est: 6800, isRepeat: false, repeatCount: 1 },
  ];

  const workOrders: WorkOrder[] = woTemplates.map((w, i) => {
    const unit = w.unitIdx !== undefined ? units[w.unitIdx % units.length] : undefined;
    const ctr = contractors.find((c) => c.id === w.contractorId);
    const woId = `wo-${i + 1}`;
    const quotes =
      w.status === 'Pending Approval' || w.status === 'Awaiting Quotes' || w.status === 'Scheduled' || w.status === 'Completed'
        ? [
            {
              id: `qt-${i + 1}-a`,
              workOrderId: woId,
              contractorId: ctr?.id || 'ctr-1',
              contractorName: ctr?.companyName || 'Highveld Flow Plumbing & Heating',
              quoteNumber: `QT-2026-${String(310 + i * 2)}`,
              amount: w.est,
              submittedDate: '2026-12-19',
              validUntil: '2027-01-19',
              scopeSummary: `Full labour, OEM parts, SANS compliance test & 12-month workmanship warranty for ${w.title.toLowerCase()}.`,
              status: (w.status === 'Scheduled' || w.status === 'Completed' ? 'Approved' : 'Submitted') as 'Approved' | 'Submitted',
            },
            ...(w.status === 'Pending Approval'
              ? [
                  {
                    id: `qt-${i + 1}-b`,
                    workOrderId: woId,
                    contractorId: contractors[(i + 2) % contractors.length].id,
                    contractorName: contractors[(i + 2) % contractors.length].companyName,
                    quoteNumber: `QT-2026-${String(311 + i * 2)}`,
                    amount: Math.round(w.est * 1.14),
                    submittedDate: '2026-12-20',
                    validUntil: '2027-01-20',
                    scopeSummary: 'Alternative commercial quotation including after-hours standby callout surcharge.',
                    status: 'Submitted' as const,
                  },
                ]
              : []),
          ]
        : [];

    return {
      id: woId,
      workOrderNumber: `WO-2026-${String(1040 + i)}`,
      propertyId: w.propertyId,
      buildingId: w.buildingId,
      unitId: unit?.id,
      assetId: w.assetId,
      tenantId: unit?.currentTenantId,
      title: w.title,
      description: `Reported operational fault at ${buildings.find((b) => b.id === w.buildingId)?.name}. Verified by site supervisor with isolation precautions documented.`,
      category: w.category,
      priority: w.priority,
      status: w.status,
      assignedManagerId: 'emp-maint-1',
      contractorId: w.contractorId,
      createdAt: `2026-12-${String(Math.max(1, 23 - i)).padStart(2, '0')}`,
      dueDate: w.priority === 'Emergency' ? '2026-12-24' : w.priority === 'Urgent' ? '2026-12-27' : '2027-01-05',
      scheduledDate: w.status === 'Scheduled' || w.status === 'In Progress' ? '2026-12-26 09:00' : undefined,
      completedAt: w.status === 'Completed' || w.status === 'Closed' ? '2026-12-21' : undefined,
      estimatedCost: w.est,
      approvedAmount: w.status === 'Scheduled' || w.status === 'In Progress' || w.status === 'Completed' || w.status === 'Closed' ? w.est : undefined,
      invoiceAmount: w.status === 'Completed' || w.status === 'Closed' ? w.est : undefined,
      invoiceNumber: w.status === 'Completed' || w.status === 'Closed' ? `INV-WO-${1040 + i}` : undefined,
      isRepeatIssue: w.isRepeat,
      repeatCount: w.repeatCount,
      evidenceNotes: [
        'Initial site inspection log uploaded by Building Supervisor.',
        ...(w.status === 'Completed' || w.status === 'Awaiting Verification' ? ['Post-repair test reading & photographic sign-off logged.'] : []),
      ],
      quotations: quotes,
      updates: [
        {
          id: `upd-${i + 1}-1`,
          sentAt: `2026-12-${String(Math.max(1, 23 - i)).padStart(2, '0')} 09:15`,
          author: 'Pieter van der Merwe',
          recipient: 'Tenant',
          message: 'Ticket received and logged. We are arranging an accredited service provider.',
        },
        ...(quotes.length > 0
          ? [
              {
                id: `upd-${i + 1}-2`,
                sentAt: `2026-12-${String(Math.min(24, Math.max(2, 24 - i))).padStart(2, '0')} 14:30`,
                author: 'Pieter van der Merwe',
                recipient: 'Owner' as const,
                message: `${quotes.length} contractor quote${quotes.length > 1 ? 's' : ''} uploaded and ready for approval.`,
              },
            ]
          : []),
      ],
    };
  });

  // 10. Preventative Maintenance Schedules
  const preventativeSchedules: PreventativeSchedule[] = [
    { id: 'pm-1', propertyId: 'prop-1', buildingId: 'bld-1', assetId: 'ast-2', title: 'Monthly Lift Safety & Load Inspection', category: 'Lifts & Access', frequency: 'Monthly', contractorId: 'ctr-3', lastCompletedDate: '2026-11-28', nextDueDate: '2026-12-28', estimatedCost: 6400, status: 'Due Soon' },
    { id: 'pm-2', propertyId: 'prop-1', buildingId: 'bld-1', assetId: 'ast-1', title: 'Quarterly Heat Pump Descaling & Valve Check', category: 'Plumbing', frequency: 'Quarterly', contractorId: 'ctr-1', lastCompletedDate: '2026-09-15', nextDueDate: '2026-12-15', estimatedCost: 9500, status: 'Overdue' },
    { id: 'pm-3', propertyId: 'prop-3', buildingId: 'bld-3', assetId: 'ast-5', title: 'Bi-Annual Fire Panel & Smoke Detector Certification', category: 'Fire & Safety', frequency: 'Bi-Annual', contractorId: 'ctr-7', lastCompletedDate: '2026-07-02', nextDueDate: '2027-01-02', estimatedCost: 11200, status: 'Due Soon' },
    { id: 'pm-4', propertyId: 'prop-2', buildingId: 'bld-2', assetId: 'ast-4', title: 'Quarterly Solar Inverter & Battery Health Audit', category: 'Electrical', frequency: 'Quarterly', contractorId: 'ctr-2', lastCompletedDate: '2026-11-10', nextDueDate: '2027-02-10', estimatedCost: 7800, status: 'On Track' },
    { id: 'pm-5', propertyId: 'prop-6', buildingId: 'bld-6', title: 'Annual Coastal Roof & Parapet Waterproofing Check', category: 'Waterproofing', frequency: 'Annual', contractorId: 'ctr-5', lastCompletedDate: '2025-12-18', nextDueDate: '2026-12-18', estimatedCost: 15000, status: 'Overdue' },
    { id: 'pm-6', propertyId: 'prop-4', buildingId: 'bld-4', assetId: 'ast-3', title: 'Quarterly Booster Pump Pressure & Seal Service', category: 'Plumbing', frequency: 'Quarterly', contractorId: 'ctr-4', lastCompletedDate: '2026-10-05', nextDueDate: '2027-01-05', estimatedCost: 8600, status: 'On Track' },
  ];

  // 11. Inspections
  const inspections: Inspection[] = [
    {
      id: 'insp-1', inspectionNumber: 'INS-2026-041', propertyId: 'prop-1', buildingId: 'bld-1', unitId: units[6].id, tenantId: units[6].currentTenantId,
      type: 'Quarterly Routine', scheduledDate: '2026-12-26', inspectorId: 'emp-sup-1', status: 'Scheduled', findingsCount: 0,
      checklist: [
        { area: 'Kitchen & Plumbing', condition: 'Good', notes: 'Pending physical walkthrough' },
        { area: 'Electrical & DB Board', condition: 'Good', notes: 'Check earth leakage test button' },
        { area: 'Balcony & Glazing', condition: 'Good', notes: 'Verify sliding tracks and drainage' },
      ],
    },
    {
      id: 'insp-2', inspectionNumber: 'INS-2026-042', propertyId: 'prop-4', buildingId: 'bld-4',
      type: 'Statutory Compliance', scheduledDate: '2026-12-22', completedDate: '2026-12-22', inspectorId: 'emp-sup-2', status: 'Follow-up Required', overallScore: 76, findingsCount: 3,
      checklist: [
        { area: 'Fire Escape Signage & Doors', condition: 'Minor Wear', notes: 'Level 4 magnetic door closer needs tension adjustment' },
        { area: 'Plant Room Booster Pump', condition: 'Repair Needed', notes: 'Active seal drip logged under WO-2026-1041' },
        { area: 'Emergency Lighting', condition: 'Good', notes: 'All stairwells passed 30-min discharge check' },
      ],
    },
    {
      id: 'insp-3', inspectionNumber: 'INS-2026-043', propertyId: 'prop-2', buildingId: 'bld-2', unitId: units[20].id, tenantId: units[20].currentTenantId,
      type: 'Move-Out', scheduledDate: '2026-12-29', inspectorId: 'emp-pm-2', status: 'Scheduled', findingsCount: 0,
      checklist: [
        { area: 'Walls & Paintwork', condition: 'Good', notes: 'Compare against original 2025 move-in photos' },
        { area: 'Flooring & Cabinetry', condition: 'Good', notes: 'Check hinges and laminate joins' },
        { area: 'Keys & Access Tags', condition: 'Good', notes: 'Confirm 2 sets + 2 biometric tags returned' },
      ],
    },
    {
      id: 'insp-4', inspectionNumber: 'INS-2026-044', propertyId: 'prop-5', buildingId: 'bld-5', unitId: units[70].id, tenantId: units[70].currentTenantId,
      type: 'Move-In', scheduledDate: '2026-12-18', completedDate: '2026-12-18', inspectorId: 'emp-pm-5', status: 'Completed', overallScore: 98, findingsCount: 1,
      checklist: [
        { area: 'Living Area & Glazing', condition: 'Good', notes: 'Freshly painted, clean handover' },
        { area: 'Bathroom Fixtures', condition: 'Minor Wear', notes: 'Tiny hairline mark on vanity top noted for deposit protection' },
        { area: 'Appliances & Stove', condition: 'Good', notes: 'Tested and functional; tenant signed checklist' },
      ],
    },
  ];

  // 12. Tenant Applications, Complaints, Communications & Documents
  const vacantUnits = units.filter((u) => u.status === 'Vacant');
  const applications: TenantApplication[] = vacantUnits.slice(0, 8).map((u, i) => ({
    id: `app-${i + 1}`,
    applicationRef: `APP-2026-${String(801 + i)}`,
    applicantName: `${SA_FIRST_NAMES[(i * 3 + 5) % SA_FIRST_NAMES.length]} ${SA_LAST_NAMES[(i * 5 + 2) % SA_LAST_NAMES.length]}`,
    email: `applicant.${801 + i}@mail-demo.co.za`,
    phone: `+27 82 55${i} 901${i}`,
    targetPropertyId: u.propertyId,
    targetUnitId: u.id,
    monthlyIncome: Math.round(u.marketRent * (3.1 + (i % 3) * 0.45)),
    creditCheckStatus: i % 3 === 0 ? 'Verified Manually' : i % 3 === 1 ? 'Not Connected (Manual Review)' : 'Pending Docs',
    affordabilityRatioPct: Math.round((u.marketRent / (u.marketRent * (3.1 + (i % 3) * 0.45))) * 100),
    submittedDate: `2026-12-${String(16 + i).padStart(2, '0')}`,
    stage: i === 0 ? 'Approved' : i === 1 ? 'Documents Verified' : i === 2 ? 'Lease Drafted' : 'New',
  }));

  const activeTenantsSample = tenants.filter((t) => t.status === 'Active').slice(0, 10);
  const complaints: ComplaintQuery[] = [
    { id: 'cmp-1', reference: 'QRY-2026-114', tenantId: activeTenantsSample[0].id, propertyId: activeTenantsSample[0].currentPropertyId!, unitId: activeTenantsSample[0].currentUnitId!, category: 'Billing Query', subject: 'Water recovery charge variance on Dec statement', description: 'Tenant requested meter reading photo for November water consumption recovery.', priority: 'Medium', status: 'Open', assignedToId: 'emp-fin-3', createdAt: '2026-12-22', slaDueDate: '2026-12-26' },
    { id: 'cmp-2', reference: 'QRY-2026-115', tenantId: activeTenantsSample[1].id, propertyId: activeTenantsSample[1].currentPropertyId!, unitId: activeTenantsSample[1].currentUnitId!, category: 'Maintenance Delay', subject: 'Follow-up on balcony track repair ETA', description: 'Tenant asking when carpentry contractor will confirm access slot.', priority: 'High', status: 'Investigating', assignedToId: 'emp-pm-1', createdAt: '2026-12-21', slaDueDate: '2026-12-24' },
    { id: 'cmp-3', reference: 'QRY-2026-116', tenantId: activeTenantsSample[2].id, propertyId: activeTenantsSample[2].currentPropertyId!, unitId: activeTenantsSample[2].currentUnitId!, category: 'Security / Access', subject: 'Request for secondary biometric access tag', description: 'Approved co-occupant requires pedestrian gate tag registration.', priority: 'Low', status: 'Open', assignedToId: 'emp-sup-1', createdAt: '2026-12-23', slaDueDate: '2026-12-27' },
    { id: 'cmp-4', reference: 'QRY-2026-117', tenantId: activeTenantsSample[3].id, propertyId: activeTenantsSample[3].currentPropertyId!, unitId: activeTenantsSample[3].currentUnitId!, category: 'Noise / Conduct', subject: 'After-hours renovation noise reported on Level 6', description: 'Building supervisor issued conduct reminder to adjacent unit.', priority: 'Medium', status: 'Resolved', assignedToId: 'emp-sup-1', createdAt: '2026-12-18', slaDueDate: '2026-12-20' },
  ];

  const communications: CommunicationEntry[] = activeTenantsSample.slice(0, 6).map((t, i) => ({
    id: `comm-${i + 1}`,
    tenantId: t.id,
    propertyId: t.currentPropertyId!,
    channel: i % 3 === 0 ? 'Email' : i % 3 === 1 ? 'Portal Message' : 'SMS',
    direction: i % 2 === 0 ? 'Outbound' : 'Inbound',
    subject: i % 3 === 0 ? 'December 2026 Rental Statement Issued' : i % 3 === 1 ? 'Maintenance Access Confirmation' : 'Lease Renewal Notice (60 Days)',
    summary: i % 3 === 0 ? 'Automated monthly statement issued with trust account EFT reference.' : i % 3 === 1 ? 'Tenant confirmed access window 09:00–12:00 with building supervisor.' : 'Renewal schedule shared with proposed 7.0% annual escalation.',
    sentAt: `2026-12-${String(18 + i).padStart(2, '0')} 10:${String(15 + i * 7).padStart(2, '0')}`,
    sentBy: i % 2 === 0 ? 'Sandile Dlamini' : t.fullName,
  }));

  const documents: DocumentRecord[] = [
    { id: 'doc-1', title: 'Meridian Precinct — Fire Safety Certificate 2026', category: 'Compliance Certificate', entityType: 'Property', entityId: 'prop-1', uploadedAt: '2026-03-12', uploadedBy: 'Claire Botha', fileSize: '2.4 MB', expiryDate: '2027-03-11', status: 'Verified', businessProcess: 'Annual Statutory Compliance', comment: 'Signed by City of Johannesburg EMS inspector', fileName: 'Meridian_Fire_COC_2026.pdf', reviewed: true },
    { id: 'doc-2', title: 'Atlantic Promenade — Commercial Insurance Schedule', category: 'Insurance Policy', entityType: 'Property', entityId: 'prop-4', uploadedAt: '2026-01-15', uploadedBy: 'Naledi Khumalo', fileSize: '4.1 MB', expiryDate: '2027-01-15', status: 'Expiring Soon', businessProcess: 'Building Insurance Renewal', comment: 'Renewal quote requested 30 days ahead of expiry', fileName: 'Atlantic_Policy_2026_Schedule.pdf', reviewed: false },
    { id: 'doc-3', title: 'Rosebank Exchange — Electrical COC Master Pack', category: 'Compliance Certificate', entityType: 'Property', entityId: 'prop-2', uploadedAt: '2026-06-08', uploadedBy: 'Pieter van der Merwe', fileSize: '6.8 MB', expiryDate: '2028-06-08', status: 'Verified', businessProcess: 'DB Board Compliance Audit', comment: 'ECA(SA) registered compliance verification', fileName: 'Rosebank_Electrical_COC.pdf', reviewed: true },
    { id: 'doc-4', title: `Signed Lease Agreement — ${tenants[0].fullName}`, category: 'Lease Agreement', entityType: 'Tenant', entityId: tenants[0].id, uploadedAt: '2026-01-04', uploadedBy: 'Sandile Dlamini', fileSize: '1.8 MB', status: 'Verified', businessProcess: 'Tenant Onboarding & Lease Execution', comment: '12-month fixed residential lease with 7.5% escalation', fileName: `Lease_${tenants[0].accountCode}_2026.pdf`, reviewed: true },
    { id: 'doc-5', title: `FICA Verification Pack — ${tenants[0].fullName}`, category: 'FICA / ID', entityType: 'Tenant', entityId: tenants[0].id, uploadedAt: '2026-01-02', uploadedBy: 'Document Chase Agent', fileSize: '940 KB', status: 'Verified', businessProcess: 'Tenant Onboarding (FICA / KYC)', comment: 'SA ID + 3 months payslips verified', fileName: `FICA_${tenants[0].accountCode}.pdf`, reviewed: true },
    { id: 'doc-6', title: 'Highveld Flow Plumbing — Master Contractor SLA 2026', category: 'Contractor SLA', entityType: 'Property', entityId: 'prop-1', uploadedAt: '2026-02-01', uploadedBy: 'Claire Botha', fileSize: '1.2 MB', expiryDate: '2027-02-01', status: 'Expiring Soon', businessProcess: 'Vendor Accreditation', comment: 'Public liability R10m cover verified', fileName: 'HighveldFlow_SLA_2026.pdf', reviewed: false },
    { id: 'doc-7', title: `Move-In Inspection Checklist — ${tenants[0].fullName}`, category: 'Inspection Report', entityType: 'Tenant', entityId: tenants[0].id, uploadedAt: '2026-01-05', uploadedBy: 'Bongani Sithole', fileSize: '3.2 MB', status: 'Verified', businessProcess: 'Move-In Handover', comment: 'Signed digital snag list (98/100)', fileName: `MoveIn_${tenants[0].accountCode}_Snags.pdf`, reviewed: true },
    { id: 'doc-8', title: `December 2026 Rental Statement — ${tenants[0].fullName}`, category: 'Statement', entityType: 'Tenant', entityId: tenants[0].id, uploadedAt: '2026-12-01', uploadedBy: 'Smart Payment Matching', fileSize: '310 KB', status: 'Pending Review', businessProcess: 'Monthly Rent Billing Run', comment: 'Includes water & solar levy allocation', fileName: `Statement_202612_${tenants[0].accountCode}.pdf`, reviewed: false },
  ];

  // 13. Tasks, Approvals, Notifications, Calendar
  const tasks: TaskItem[] = [
    {
      id: 'tsk-1', taskNumber: 'TSK-2026-301', title: 'Reconcile 4 unallocated December EFT deposits',
      description: 'Match incoming bank deposits without clean unit references against overdue December rental charges and confirm settlement.',
      category: 'Finance', priority: 'Urgent', status: 'Open', assigneeId: 'emp-fin-1', dueDate: '2026-12-24',
      linkedPage: 'reconciliation-centre', propertyId: 'prop-1',
      checklist: [
        { id: 'c1', label: 'Review bank statement references for 4 unallocated receipts', done: true },
        { id: 'c2', label: 'Match partial and full payments to tenant charges', done: false },
        { id: 'c3', label: 'Confirm bank settlement before posting paid status', done: false },
      ],
    },
    {
      id: 'tsk-2', taskNumber: 'TSK-2026-302', title: 'Approve emergency heat pump manifold quotation (Meridian)',
      description: 'Compare 2 submitted quotations for Central Heat Pump Bank #1 (6th incident in 12 months — evaluate replace vs repair).',
      category: 'Maintenance', priority: 'Urgent', status: 'Open', assigneeId: 'emp-exec-1', dueDate: '2026-12-24',
      linkedPage: 'work-order-details', linkedEntityId: 'wo-1', propertyId: 'prop-1',
      checklist: [
        { id: 'c1', label: 'Review Highveld Flow quote (R26,800) vs alternate quote', done: true },
        { id: 'c2', label: 'Verify capex replacement threshold on Asset AST-MER-HP01', done: false },
        { id: 'c3', label: 'Sign off approval to unlock contractor dispatch', done: false },
      ],
    },
    {
      id: 'tsk-3', taskNumber: 'TSK-2026-303', title: 'Send January 2027 lease renewal offers (Meridian & Rosebank)',
      description: 'Prepare renewal addenda with 7.0%–7.5% escalation schedules for leases expiring 31 January 2027.',
      category: 'Leasing', priority: 'High', status: 'In Progress', assigneeId: 'emp-pm-1', dueDate: '2026-12-27',
      linkedPage: 'lease-renewals', propertyId: 'prop-1',
      checklist: [
        { id: 'c1', label: 'Confirm market rent benchmarks for Sandton & Rosebank', done: true },
        { id: 'c2', label: 'Send renewal proposals to pending tenants', done: false },
      ],
    },
    {
      id: 'tsk-4', taskNumber: 'TSK-2026-304', title: 'Follow up Atlantic Promenade compliance findings',
      description: 'Resolve 3 findings from INS-2026-042 including fire door closer adjustment and booster pump seal leak.',
      category: 'Compliance', priority: 'High', status: 'Overdue', assigneeId: 'emp-maint-1', dueDate: '2026-12-23',
      linkedPage: 'inspection-details', linkedEntityId: 'insp-2', propertyId: 'prop-4',
      checklist: [
        { id: 'c1', label: 'Assign booster pump repair work order', done: true },
        { id: 'c2', label: 'Upload re-inspection sign-off certificate', done: false },
      ],
    },
    {
      id: 'tsk-5', taskNumber: 'TSK-2026-305', title: 'Quarterly PPRA trust deposit reconciliation',
      description: 'Verify deposit trust ledger balances match accrued interest schedules across all 6 apartment buildings.',
      category: 'Finance', priority: 'Medium', status: 'Open', assigneeId: 'emp-fin-2', dueDate: '2026-12-30',
      linkedPage: 'deposit-ledger', propertyId: 'prop-2',
      checklist: [
        { id: 'c1', label: 'Run deposit ledger report across 6 buildings', done: false },
        { id: 'c2', label: 'Confirm pending refund deductions have move-out evidence', done: false },
      ],
    },
  ];

  const approvals: ApprovalItem[] = [
    {
      id: 'apr-1', approvalRef: 'APR-2026-501', type: 'Maintenance Quotation',
      title: 'WO-2026-1040 · Central Heat Pump Manifold Replacement',
      summary: 'Highveld Flow Plumbing quotation R26,800.00 (exceeds R25,000 maintenance manager threshold; executive approval required).',
      amount: 26800, requestedById: 'emp-maint-1', approverRole: 'portfolio_executive', propertyId: 'prop-1',
      linkedPage: 'work-order-details', linkedEntityId: 'wo-1', submittedAt: '2026-12-21', status: 'Pending',
    },
    {
      id: 'apr-2', approvalRef: 'APR-2026-502', type: 'Maintenance Quotation',
      title: 'WO-2026-1045 · Umhlanga Roof Parapet Waterproofing',
      summary: 'KZN Coastal Waterproofing quotation R29,400.00 for top-floor ingress remediation.',
      amount: 29400, requestedById: 'emp-maint-1', approverRole: 'portfolio_executive', propertyId: 'prop-6',
      linkedPage: 'work-order-details', linkedEntityId: 'wo-6', submittedAt: '2026-12-22', status: 'Pending',
    },
    {
      id: 'apr-3', approvalRef: 'APR-2026-503', type: 'Expense Invoice',
      title: 'INV-VG-7721 · VoltGrid DB Board Surge Upgrade',
      summary: 'Supplier invoice R19,200.00 verified against Menlyn Quarter work order WO-2026-1042.',
      amount: 19200, requestedById: 'emp-pm-3', approverRole: 'finance_manager', propertyId: 'prop-3',
      linkedPage: 'expenses', linkedEntityId: 'exp-6', submittedAt: '2026-12-20', status: 'Pending',
    },
    {
      id: 'apr-4', approvalRef: 'APR-2026-504', type: 'Lease Renewal',
      title: 'January 2027 Renewal Schedule (Meridian Precinct)',
      summary: '4 residential lease renewals with weighted average 7.2% rental escalation.',
      amount: 54800, requestedById: 'emp-pm-1', approverRole: 'portfolio_executive', propertyId: 'prop-1',
      linkedPage: 'lease-renewals', linkedEntityId: 'lse-11', submittedAt: '2026-12-22', status: 'Pending',
    },
    {
      id: 'apr-5', approvalRef: 'APR-2026-505', type: 'Deposit Refund',
      title: 'Trust Deposit Release — Canal Terrace Unit CNL-1-104',
      summary: 'Clean move-out inspection (98/100). Release principal + accrued trust interest R19,240.00.',
      amount: 19240, requestedById: 'emp-pm-5', approverRole: 'finance_manager', propertyId: 'prop-5',
      linkedPage: 'deposit-management', linkedEntityId: 'dep-1', submittedAt: '2026-12-23', status: 'Pending',
    },
  ];

  const notifications: NotificationItem[] = [
    { id: 'ntf-1', title: '4 Unallocated EFT receipts awaiting reconciliation', message: 'Incoming bank transfers received between 20–23 Dec require tenant matching before settlement confirmation.', severity: 'warning', category: 'Finance', createdAt: '2026-12-24 08:15', read: false, linkedPage: 'reconciliation-centre' },
    { id: 'ntf-2', title: 'Repeat Asset Alert: Meridian Heat Pump Bank #1', message: '6 maintenance incidents in 12 months totalling R54,400 (37% of replacement cost). Review in Opportunity Centre.', severity: 'critical', category: 'Maintenance', createdAt: '2026-12-24 07:40', read: false, linkedPage: 'opportunity-centre' },
    { id: 'ntf-3', title: '3 Failed debit orders returned by bank', message: 'Returned NAEDO collections require credit control follow-up in Arrears Management.', severity: 'critical', category: 'Finance', createdAt: '2026-12-23 16:20', read: false, linkedPage: 'arrears-management' },
    { id: 'ntf-4', title: '5 Approvals pending executive & finance sign-off', message: 'Includes 2 maintenance quotations and 1 renewal schedule.', severity: 'info', category: 'Leasing', createdAt: '2026-12-23 14:05', read: false, linkedPage: 'my-approvals' },
    { id: 'ntf-5', title: 'Atlantic Promenade insurance schedule expiring in 22 days', message: 'Commercial building policy renews 15 January 2027. Upload updated schedule in Compliance Centre.', severity: 'warning', category: 'Compliance', createdAt: '2026-12-22 11:10', read: true, linkedPage: 'compliance-centre' },
  ];

  const compliance: ComplianceItem[] = [
    { id: 'cpl-1', propertyId: 'prop-1', requirement: 'Fire Safety Certificate', authority: 'City of Johannesburg EMS', expiryDate: '2027-03-11', status: 'Compliant', responsibleId: 'emp-admin-1', lastAuditedDate: '2026-03-11' },
    { id: 'cpl-2', propertyId: 'prop-4', requirement: 'Lift Inspection (SANS 1545)', authority: 'Dept. of Employment & Labour', expiryDate: '2027-01-12', status: 'Expiring Soon', responsibleId: 'emp-maint-1', lastAuditedDate: '2026-01-12' },
    { id: 'cpl-3', propertyId: 'prop-1', requirement: 'PPRA Trust Account Audit', authority: 'Property Practitioners Regulatory Authority', expiryDate: '2027-06-30', status: 'Compliant', responsibleId: 'emp-fin-1', lastAuditedDate: '2026-06-25' },
    { id: 'cpl-4', propertyId: 'prop-2', requirement: 'Electrical COC', authority: 'ECA(SA) Registered Inspector', expiryDate: '2028-06-08', status: 'Compliant', responsibleId: 'emp-maint-1', lastAuditedDate: '2026-06-08' },
    { id: 'cpl-5', propertyId: 'prop-3', requirement: 'POPIA Information Officer', authority: 'Information Regulator SA', expiryDate: '2027-04-01', status: 'Compliant', responsibleId: 'emp-admin-1', lastAuditedDate: '2026-04-01' },
    { id: 'cpl-6', propertyId: 'prop-6', requirement: 'Fire Safety Certificate', authority: 'eThekwini Fire Department', expiryDate: '2026-12-19', status: 'Overdue', responsibleId: 'emp-pm-6', lastAuditedDate: '2025-12-19' },
  ];

  const approvalRules: ApprovalRule[] = [
    { id: 'rl-1', name: 'Maintenance Quotations > R25,000', category: 'Maintenance Quotation', thresholdZar: 25000, approverRole: 'portfolio_executive', escalationHours: 24, active: true },
    { id: 'rl-2', name: 'Maintenance Quotations R5,000 – R25,000', category: 'Maintenance Quotation', thresholdZar: 5000, approverRole: 'maintenance_manager', escalationHours: 12, active: true },
    { id: 'rl-3', name: 'Supplier Expense Invoices > R15,000', category: 'Expense Invoice', thresholdZar: 15000, approverRole: 'finance_manager', escalationHours: 48, active: true },
    { id: 'rl-4', name: 'Deposit Deductions > R2,500', category: 'Deposit Deduction', thresholdZar: 2500, approverRole: 'finance_manager', escalationHours: 24, active: true },
  ];

  const integrations: IntegrationItem[] = [
    { id: 'int-1', name: 'SA Bank Statement Feed (FNB / Standard Bank / Absa)', category: 'Banking & Feeds', provider: 'Host-to-Host SFTP / Open Banking', connectionStatus: 'Not Connected (Demo Mode)', description: 'Automated daily bank statement ingestion into the Reconciliation Centre.', lastSyncNote: 'Demonstration dataset active — no live bank feed connected.' },
    { id: 'int-2', name: 'Electronic Lease Signing', category: 'Electronic Signing', provider: 'DocuSign / SigniFlow SA', connectionStatus: 'Not Connected (Demo Mode)', description: 'ECTA-compliant electronic signature envelopes for residential leases and renewals.', lastSyncNote: 'Manual signed copy workflow active in prototype.' },
    { id: 'int-3', name: 'General Ledger Accounting Sync', category: 'Accounting ERP', provider: 'Xero / Sage Intacct', connectionStatus: 'Sandbox Configured', description: 'Two-way export of rental journals, trust liabilities, and supplier invoices.', lastSyncNote: 'CSV export available; live API sync disabled in demo mode.' },
    { id: 'int-4', name: 'Tenant Credit & TPN Verification', category: 'Credit Bureau', provider: 'TPN / Experian SA', connectionStatus: 'Not Connected (Demo Mode)', description: 'Automated applicant affordability and credit bureau screening.', lastSyncNote: 'Manual document review mode enabled.' },
    { id: 'int-5', name: 'Bulk SMS & Email Dispatch', category: 'Messaging', provider: 'Clickatell / Postmark', connectionStatus: 'Sandbox Configured', description: 'Statement delivery, arrears reminders, and maintenance access alerts.', lastSyncNote: 'Messages logged in-app only; no external SMS sent.' },
  ];

  const calendarEvents: CalendarEvent[] = [
    { id: 'cal-1', title: 'December Rent Reconciliation Cutoff', date: '2026-12-24', time: '16:00', category: 'Finance Cutoff', linkedPage: 'reconciliation-centre' },
    { id: 'cal-2', title: 'Quarterly Unit Inspection — Meridian North', date: '2026-12-26', time: '09:30', category: 'Inspection', propertyId: 'prop-1', linkedPage: 'inspection-details', linkedEntityId: 'insp-1' },
    { id: 'cal-3', title: 'Scheduled Lift Maintenance — Meridian North', date: '2026-12-28', time: '08:00', category: 'Maintenance', propertyId: 'prop-1', linkedPage: 'preventative-maintenance' },
    { id: 'cal-4', title: 'Move-Out Inspection — Rosebank Block A', date: '2026-12-29', time: '11:00', category: 'Inspection', propertyId: 'prop-2', linkedPage: 'inspection-details', linkedEntityId: 'insp-3' },
    { id: 'cal-5', title: 'January 2027 Billing Run Generation', date: '2026-12-31', time: '07:00', category: 'Finance Cutoff', linkedPage: 'rental-income' },
    { id: 'cal-6', title: 'SANS 1545 Lift Compliance Renewal — Atlantic', date: '2027-01-12', time: '10:00', category: 'Compliance', propertyId: 'prop-4', linkedPage: 'compliance-centre' },
  ];

  const auditTrail: AuditEvent[] = [
    { id: 'aud-1', timestamp: '2026-12-24 08:31:12', actorName: 'Smart Payment Matching', actorRole: 'finance_manager', actorType: 'Autonomous Agent', agentName: 'Smart Payment Matching', toolUsed: 'bank_eft_matcher_v2', policyName: 'Auto-match exact ref <= R25k; confirm required on exceptions', action: 'AGENT_MATCHED_BATCH', module: 'Finance', entityType: 'Payment', entityId: 'pay-1', details: 'Auto-matched 48 exact-reference December EFTs; staged 4 ambiguous deposits for Finance confirmation.', severity: 'Sensitive' },
    { id: 'aud-2', timestamp: '2026-12-23 17:14:04', actorName: 'Pieter van der Merwe', actorRole: 'maintenance_manager', actorType: 'Delegated Human', delegatedBy: 'Thabo Mokoena', toolUsed: 'approval_router', policyName: 'Quotes > R20k routed to Finance / Executive', action: 'SUBMITTED_APPROVAL', module: 'Maintenance', entityType: 'WorkOrder', entityId: 'wo-1', details: 'Escalated WO-2026-1040 (R26,800.00) beyond R10k maintenance limit per approval policy.', severity: 'Standard' },
    { id: 'aud-3', timestamp: '2026-12-23 15:02:49', actorName: 'Claire Botha', actorRole: 'administrator', actorType: 'Human', toolUsed: 'rbac_policy_editor', policyName: 'POPIA Vendor Isolation', action: 'UPDATED_ROLE_POLICY', module: 'Administration', entityType: 'Role', entityId: 'external_contractor', details: 'Verified External Contractor role isolation — blocked Finance and Tenant PII access.', severity: 'Sensitive' },
    { id: 'aud-4', timestamp: '2026-12-22 14:40:19', actorName: 'Renewal & Escalation Prep', actorRole: 'property_manager', actorType: 'Autonomous Agent', agentName: 'Renewal & Escalation Prep', toolUsed: 'lease_renewal_packager', policyName: 'Stage 60-day renewals at 7.5% guideline (human send required)', action: 'STAGED_RENEWAL_PACK', module: 'Leasing', entityType: 'Lease', entityId: 'lse-11', details: 'Prepared 12-month renewal offer at 7.5% annual escalation and queued for Property Manager release.', severity: 'Standard' },
    { id: 'aud-5', timestamp: '2026-12-22 11:08:55', actorName: 'Yusuf Abrahams', actorRole: 'building_supervisor', actorType: 'Human', toolUsed: 'mobile_inspection_checklist', policyName: 'Quarterly Inspection SLA', action: 'COMPLETED_INSPECTION', module: 'Properties', entityType: 'Inspection', entityId: 'insp-2', details: 'Completed statutory compliance inspection INS-2026-042 with 3 follow-up items.', severity: 'Standard' },
  ];

  const agentWorkers: AgentWorker[] = [
    {
      id: 'smart_payment_matching',
      name: 'Smart Payment Matching',
      scope: 'Bank EFT & Debit Order Feeds (All 6 Buildings)',
      policyLimitZar: 25000,
      status: 'Active',
      autoHandledCount: 48,
      awaitingReviewCount: 4,
      lastRunAt: '2026-12-24 08:30',
      ruleSummary: 'Auto-proposes tenant & charge allocations; never confirms settlement without Finance review on variance or unknown refs.',
    },
    {
      id: 'invoice_triage',
      name: 'Invoice Triage & GL Coding',
      scope: 'Supplier & Contractor Invoices',
      policyLimitZar: 15000,
      status: 'Active',
      autoHandledCount: 14,
      awaitingReviewCount: 2,
      lastRunAt: '2026-12-24 07:45',
      ruleSummary: 'Matches contractor invoices to approved work orders and GL codes; routes variances or >R15k invoices to Finance / AP.',
    },
    {
      id: 'document_chase',
      name: 'Document Chase (FICA & Compliance)',
      scope: 'Applicant FICA, Leases & Statutory Certificates',
      policyLimitZar: 0,
      status: 'Active',
      autoHandledCount: 9,
      awaitingReviewCount: 2,
      lastRunAt: '2026-12-23 16:10',
      ruleSummary: 'Flags expiring insurance/COC certificates 30 days ahead and drafts missing FICA document reminders.',
    },
    {
      id: 'renewal_prep',
      name: 'Renewal & Escalation Prep',
      scope: 'Leases Expiring Within 60 Days',
      policyLimitZar: 0,
      status: 'Active',
      autoHandledCount: 18,
      awaitingReviewCount: 6,
      lastRunAt: '2026-12-23 14:40',
      ruleSummary: 'Calculates market-aligned 7.0%–7.5% escalation schedules and stages offers for Property Manager release.',
    },
  ];

  const domainEvents: DomainEvent[] = [
    {
      id: 'ev-1',
      type: 'ApprovalRequested',
      timestamp: '2026-12-24 08:12',
      propertyId: 'prop-1',
      entityType: 'WorkOrder',
      entityId: 'wo-1',
      amountZar: 26800,
      summary: 'Heat Pump Manifold quote R26,800 exceeds PM R20,000 limit',
      sourceRole: 'maintenance_manager',
      nextOwnerRole: 'finance_manager',
      authorityLimitZar: 20000,
      policyNote: 'Routed to Finance / Executive per Maintenance Threshold Rule',
      status: 'Open',
    },
    {
      id: 'ev-2',
      type: 'PaymentSettled',
      timestamp: '2026-12-24 08:31',
      propertyId: 'prop-1',
      entityType: 'Payment',
      entityId: 'pay-1',
      amountZar: 14250,
      summary: '48 exact-ref December EFTs auto-matched; 4 unallocated deposits staged',
      sourceRole: 'agent',
      nextOwnerRole: 'finance_manager',
      policyNote: 'Smart Payment Matching — awaiting Finance confirmation on 4 exceptions',
      status: 'Open',
    },
    {
      id: 'ev-3',
      type: 'LeaseExpiring',
      timestamp: '2026-12-23 14:40',
      propertyId: 'prop-1',
      entityType: 'Lease',
      entityId: 'lse-11',
      amountZar: 13800,
      summary: '60-day renewal window reached for Meridian Precinct leases',
      sourceRole: 'agent',
      nextOwnerRole: 'property_manager',
      policyNote: 'Renewal Prep Agent staged offers for Property Manager dispatch',
      status: 'Open',
    },
    {
      id: 'ev-4',
      type: 'NoticeSent',
      timestamp: '2026-12-23 15:20',
      propertyId: 'prop-1',
      entityType: 'Announcement',
      entityId: 'ann-1',
      summary: 'Scheduled Lift Maintenance notice delivered to 16 Meridian tenants',
      sourceRole: 'property_manager',
      nextOwnerRole: 'building_supervisor',
      status: 'Resolved',
    },
  ];

  const announcements: Announcement[] = [
    {
      id: 'ann-1',
      title: 'Scheduled Lift Maintenance — Meridian North',
      message: 'Lift #2 will undergo its routine safety check on Monday 28 December from 08:00 to 11:00. Lift #1 will remain open throughout.',
      audience: 'Specific Building',
      propertyId: 'prop-1',
      propertyName: 'The Meridian Precinct',
      channel: 'WhatsApp & Email',
      recipientCount: 16,
      sentAt: '2026-12-23 15:20',
      sentBy: 'Sandile Dlamini',
      category: 'Maintenance',
    },
    {
      id: 'ann-2',
      title: 'Festive Season Office & Emergency Hours',
      message: 'Our management office closes at 13:00 on 24 December and reopens on 2 January. For urgent plumbing or electrical faults, log a ticket anytime.',
      audience: 'All Tenants',
      channel: 'Email & SMS',
      recipientCount: 91,
      sentAt: '2026-12-22 10:00',
      sentBy: 'Thabo Mokoena',
      category: 'General Notice',
    },
    {
      id: 'ann-3',
      title: 'Municipal Water Pressure Maintenance',
      message: 'Johannesburg Water has advised lower water pressure in Rosebank between 09:00 and 14:00 on 27 December. Backup tanks will stay active.',
      audience: 'Specific Building',
      propertyId: 'prop-2',
      propertyName: 'Rosebank Urban Flats',
      channel: 'SMS Only',
      recipientCount: 15,
      sentAt: '2026-12-21 16:45',
      sentBy: 'Lerato Sithole',
      category: 'Water / Power',
    },
    {
      id: 'ann-4',
      title: 'January 2027 Rent Payment Reminder',
      message: 'A friendly reminder that January rent is due on 1 January 2027. Please include your apartment number as your EFT bank reference.',
      audience: 'All Tenants',
      channel: 'Email & SMS',
      recipientCount: 91,
      sentAt: '2026-12-20 08:30',
      sentBy: 'Chantelle Fourie',
      category: 'Rent Reminder',
    },
  ];

  return {
    version: 1,
    activeOrganisationId: 'org-root',
    activeUserId: 'emp-exec-1',
    organisations,
    employees,
    properties,
    buildings,
    units,
    tenants,
    leases,
    charges,
    payments,
    allocations,
    deposits,
    suppliers,
    expenses,
    budgets,
    contractors,
    workOrders,
    preventativeSchedules,
    assets,
    inspections,
    applications,
    complaints,
    communications,
    documents,
    tasks,
    approvals,
    notifications,
    auditTrail,
    compliance,
    approvalRules,
    integrations,
    calendarEvents,
    announcements,
    domainEvents,
    agentWorkers,
    teamModeEnabled: true,
    systemSettings: {
      escalationDefaultPct: 7.5,
      billingDayOfMonth: 1,
      arrearsGraceDays: 7,
      popiaRetentionYears: 5,
      requireTwoStepSettlement: true,
      demoBannerVisible: true,
    },
  };
}
