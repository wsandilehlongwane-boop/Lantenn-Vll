import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, FileUp, X } from 'lucide-react';
import {
  ExpenseCategory,
  MaintenanceCategory,
  MaintenancePriority,
  Property,
  QuickActionType,
  Tenant,
} from '../types/lantenn';
import { formatZAR } from '../utils/portfolioMath';
import { suggestPriorityForIssue } from '../utils/maintenanceEngine';
import {
  BroadcastIcon,
  ExpenseIcon,
  MaintenanceIcon,
  PropertiesIcon,
  RentWalletIcon,
  TenantsIcon,
} from './LantennIcons';

interface QuickAddModalProps {
  isOpen: boolean;
  initialAction?: QuickActionType | null;
  properties: Property[];
  tenants: Tenant[];
  onClose: () => void;
  onAddProperty: (data: {
    name: string;
    address: string;
    suburb: string;
    city: string;
    unitCount: number;
    defaultRent: number;
  }) => void;
  onAddTenant: (data: {
    fullName: string;
    email: string;
    phone: string;
    propertyId: string;
    unitId: string;
    monthlyRent: number;
    leaseStatus: 'Active' | 'Pending Signature';
    depositPaid: boolean;
    depositAmount: number;
    uploadedLeaseFile?: { name: string; fileSize?: string };
  }) => void;
  onLogExpense: (data: {
    propertyId: string;
    category: ExpenseCategory;
    description: string;
    amount: number;
    date: string;
    taxDeductible: boolean;
  }) => void;
  onGenerateInvoice: (data: { tenantId: string; amount: number; dueDate: string }) => void;
  onLogMaintenance: (data: {
    propertyId: string;
    unitLabel: string;
    tenantId?: string;
    title: string;
    description: string;
    category: MaintenanceCategory;
    priority: MaintenancePriority;
    photoUrl?: string;
    photoCaption?: string;
    additionalNotes?: string;
  }) => void;
  onSendAnnouncement: (data: { title: string; audiencePropertyId: string; body: string }) => void;
}

const QUICK_MENU: {
  id: QuickActionType;
  label: string;
  caption: string;
  accent?: boolean;
  icon: React.ComponentType<{ className?: string; active?: boolean }>;
}[] = [
  { id: 'add_property', label: 'Add property', caption: 'Apartments or flats', icon: PropertiesIcon },
  { id: 'add_tenant', label: 'Add tenant', caption: 'Lease & deposit', icon: TenantsIcon },
  { id: 'log_expense', label: 'Add expense', caption: 'Levies, rates & tax', icon: ExpenseIcon },
  {
    id: 'generate_invoice',
    label: 'New invoice',
    caption: 'Monthly rent bill',
    accent: true,
    icon: RentWalletIcon,
  },
  { id: 'log_maintenance', label: 'Maintenance', caption: 'Request or contractor', icon: MaintenanceIcon },
  { id: 'send_announcement', label: 'Announcements', caption: 'Update your tenants', icon: BroadcastIcon },
];

const MAINTENANCE_CATEGORIES: MaintenanceCategory[] = [
  'Air Conditioning',
  'Plumbing',
  'Electrical & Geyser',
  'Doors & Windows',
  'Security & Access',
  'General',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rates & Levies',
  'Repairs',
  'Utilities',
  'Insurance',
  'Other',
];

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[#111827] text-[15px] transition-colors outline-none';

const LABEL_CLASS = 'block text-sm font-semibold text-[#5A6072] mb-1.5';

export function QuickAddModal({
  isOpen,
  initialAction = null,
  properties,
  tenants,
  onClose,
  onAddProperty,
  onAddTenant,
  onLogExpense,
  onGenerateInvoice,
  onLogMaintenance,
  onSendAnnouncement,
}: QuickAddModalProps) {
  const [selectedAction, setSelectedAction] = useState<QuickActionType | null>(initialAction);
  const [error, setError] = useState('');

  // Property form
  const [propName, setPropName] = useState('');
  const [propSuburb, setPropSuburb] = useState('');
  const [propCity, setPropCity] = useState('Johannesburg');
  const [propUnits, setPropUnits] = useState('4');
  const [propRent, setPropRent] = useState('6500');

  // Unified Tenant + Lease + Deposit form
  const [tenantName, setTenantName] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [selectedPropId, setSelectedPropId] = useState(properties[0]?.id ?? '');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [tenantRent, setTenantRent] = useState('3400');
  const [leaseMode, setLeaseMode] = useState<'Active' | 'Pending Signature'>('Active');
  const [uploadedLeaseFile, setUploadedLeaseFile] = useState<{ name: string; fileSize?: string } | null>(null);
  const [depositPaid, setDepositPaid] = useState(true);
  const [depositAmount, setDepositAmount] = useState('3400');

  // Expense form (Tax & Net Cash Flow)
  const [expPropId, setExpPropId] = useState(properties[0]?.id ?? '');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Rates & Levies');
  const [expDescription, setExpDescription] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState('08 Dec 2026');
  const [expTaxDeductible, setExpTaxDeductible] = useState(true);

  // Invoice form
  const activeTenants = tenants.filter((t) => t.lifecycle !== 'Archived');
  const [invTenantId, setInvTenantId] = useState(activeTenants[0]?.id ?? '');
  const [invAmount, setInvAmount] = useState(String(activeTenants[0]?.monthlyRent ?? 3000));
  const [invDueDate, setInvDueDate] = useState('01 Jan 2027');

  // Maintenance form
  const [mntPropId, setMntPropId] = useState(properties[0]?.id ?? '');
  const [mntUnit, setMntUnit] = useState(properties[0]?.units[0]?.label ?? 'Unit 1A');
  const [mntTenantId, setMntTenantId] = useState(properties[0]?.units[0]?.tenantId ?? '');
  const [mntCategory, setMntCategory] = useState<MaintenanceCategory>('Plumbing');
  const [mntTitle, setMntTitle] = useState('');
  const [mntDescription, setMntDescription] = useState('');
  const [mntAdditionalNotes, setMntAdditionalNotes] = useState('');
  const [mntPriority, setMntPriority] = useState<MaintenancePriority>('Normal');
  const [mntMediaPreview, setMntMediaPreview] = useState<{ url: string; name: string } | null>(
    null
  );

  // Announcement form
  const [bcTitle, setBcTitle] = useState('');
  const [bcAudience, setBcAudience] = useState('all');
  const [bcBody, setBcBody] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedAction(initialAction ?? null);
      setError('');
    }
  }, [isOpen, initialAction]);

  if (!isOpen) return null;

  const selectedProperty = properties.find((p) => p.id === selectedPropId) ?? properties[0];
  const vacantUnits = selectedProperty?.units.filter((u) => !u.occupied) ?? [];
  const selectableUnits = vacantUnits.length > 0 ? vacantUnits : selectedProperty?.units ?? [];

  const handleClose = () => {
    setError('');
    setSelectedAction(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedAction === 'add_property') {
      if (!propName.trim() || !propSuburb.trim()) {
        setError('Enter both the property name and suburb.');
        return;
      }
      const unitsNum = Math.max(1, Math.min(50, Number(propUnits) || 1));
      const rentNum = Math.max(500, Number(propRent) || 5000);
      onAddProperty({
        name: propName.trim(),
        address: propName.trim(),
        suburb: propSuburb.trim(),
        city: propCity.trim() || 'Johannesburg',
        unitCount: unitsNum,
        defaultRent: rentNum,
      });
      setPropName('');
      setPropSuburb('');
      handleClose();
      return;
    }

    if (selectedAction === 'add_tenant') {
      if (!tenantName.trim() || !tenantEmail.trim()) {
        setError('Enter the tenant name and email address.');
        return;
      }
      const chosenUnitId = selectedUnitId || selectableUnits[0]?.id || '';
      if (!selectedProperty || !chosenUnitId) {
        setError('Select a property and unit.');
        return;
      }
      const rentVal = Math.max(500, Number(tenantRent) || 3000);
      const depositVal = depositPaid ? Math.max(0, Number(depositAmount) || 0) : Math.max(0, Number(depositAmount) || rentVal);
      if (depositPaid && depositVal <= 0) {
        setError('Enter the deposit amount paid in Rand.');
        return;
      }
      onAddTenant({
        fullName: tenantName.trim(),
        email: tenantEmail.trim(),
        phone: tenantPhone.trim() || '+27 82 000 0000',
        propertyId: selectedProperty.id,
        unitId: chosenUnitId,
        monthlyRent: rentVal,
        leaseStatus: leaseMode,
        depositPaid,
        depositAmount: depositVal,
        uploadedLeaseFile: leaseMode === 'Active' && uploadedLeaseFile ? uploadedLeaseFile : undefined,
      });
      setTenantName('');
      setTenantEmail('');
      setTenantPhone('');
      setDepositPaid(true);
      setDepositAmount('3400');
      setUploadedLeaseFile(null);
      handleClose();
      return;
    }

    if (selectedAction === 'log_expense') {
      const amountVal = Number(expAmount);
      if (!expDescription.trim() || !Number.isFinite(amountVal) || amountVal <= 0) {
        setError('Enter an expense description and valid Rand amount.');
        return;
      }
      onLogExpense({
        propertyId: expPropId || properties[0]?.id || '',
        category: expCategory,
        description: expDescription.trim(),
        amount: Math.round(amountVal),
        date: expDate.trim() || '08 Dec 2026',
        taxDeductible: expTaxDeductible,
      });
      setExpDescription('');
      setExpAmount('');
      handleClose();
      return;
    }

    if (selectedAction === 'generate_invoice') {
      if (!invTenantId || Number(invAmount) <= 0) {
        setError('Select a tenant and enter a valid amount.');
        return;
      }
      onGenerateInvoice({
        tenantId: invTenantId,
        amount: Number(invAmount),
        dueDate: invDueDate.trim() || '01 Jan 2027',
      });
      handleClose();
      return;
    }

    if (selectedAction === 'log_maintenance') {
      if (!mntTitle.trim()) {
        setError('Enter a short issue title describing the problem.');
        return;
      }
      onLogMaintenance({
        propertyId: mntPropId || properties[0].id,
        unitLabel: mntUnit.trim() || 'Common Area',
        tenantId: mntTenantId || undefined,
        title: mntTitle.trim(),
        description:
          mntDescription.trim() || 'Logged by landlord for contractor review and scheduling.',
        category: mntCategory,
        priority: mntPriority,
        photoUrl: mntMediaPreview?.url,
        photoCaption: mntMediaPreview?.name,
        additionalNotes: mntAdditionalNotes.trim() || undefined,
      });
      setMntTitle('');
      setMntDescription('');
      setMntAdditionalNotes('');
      setMntPriority('Normal');
      setMntMediaPreview(null);
      handleClose();
      return;
    }

    if (selectedAction === 'send_announcement') {
      if (!bcTitle.trim() || !bcBody.trim()) {
        setError('Enter a subject and message.');
        return;
      }
      onSendAnnouncement({
        title: bcTitle.trim(),
        audiencePropertyId: bcAudience,
        body: bcBody.trim(),
      });
      setBcTitle('');
      setBcBody('');
      handleClose();
    }
  };

  const activeMeta = selectedAction
    ? QUICK_MENU.find((q) => q.id === selectedAction)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/55 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick actions"
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-[440px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5" />

        {/* Minimal Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedAction && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setSelectedAction(null);
                }}
                aria-label="Back to quick actions"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] flex items-center justify-center text-[#142B6F] shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
            <h2 className="text-xl font-bold text-[#111827] truncate">
              {activeMeta ? activeMeta.label : 'Quick add'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close quick actions"
            className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] flex items-center justify-center text-[#142B6F] shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {!selectedAction ? (
            <div className="grid grid-cols-2 gap-3">
              {QUICK_MENU.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setError('');
                      setSelectedAction(item.id);
                    }}
                    className={`rounded-lg p-4 text-left border transition-all cursor-pointer flex flex-col items-start gap-3 ${
                      item.accent
                        ? 'bg-[#142B6F] text-[#FFFFFF] border-[#142B6F] hover:bg-[#0E2054]'
                        : 'bg-[#F6F6F6] text-[#111827] border-[#E6E4EC] hover:bg-[#FFFBEB] hover:border-[#FFD601]'
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-md flex items-center justify-center ${
                        item.accent
                          ? 'bg-[#FFD601] text-[#142B6F]'
                          : 'bg-[#FFFFFF] text-[#142B6F] border border-[#DCD9E4]'
                      }`}
                    >
                      <Icon active={!item.accent} className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-[15px] font-bold leading-tight">{item.label}</div>
                      <div
                        className={`text-[13px] mt-0.5 ${
                          item.accent ? 'text-[#C7D2EE]' : 'text-[#5A6072]'
                        }`}
                      >
                        {item.caption}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm font-semibold text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              {selectedAction === 'add_property' && (
                <>
                  <div>
                    <label htmlFor="qa-prop-name" className={LABEL_CLASS}>
                      Property name
                    </label>
                    <input
                      id="qa-prop-name"
                      type="text"
                      value={propName}
                      onChange={(e) => setPropName(e.target.value)}
                      placeholder="e.g. 18 Oakwood Flats"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-prop-suburb" className={LABEL_CLASS}>
                        Suburb
                      </label>
                      <input
                        id="qa-prop-suburb"
                        type="text"
                        value={propSuburb}
                        onChange={(e) => setPropSuburb(e.target.value)}
                        placeholder="Bryanston"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-prop-city" className={LABEL_CLASS}>
                        City
                      </label>
                      <input
                        id="qa-prop-city"
                        type="text"
                        value={propCity}
                        onChange={(e) => setPropCity(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-prop-units" className={LABEL_CLASS}>
                        Units
                      </label>
                      <input
                        id="qa-prop-units"
                        type="number"
                        min={1}
                        max={50}
                        value={propUnits}
                        onChange={(e) => setPropUnits(e.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-prop-rent" className={LABEL_CLASS}>
                        Rent / unit (R)
                      </label>
                      <input
                        id="qa-prop-rent"
                        type="number"
                        min={500}
                        value={propRent}
                        onChange={(e) => setPropRent(e.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                  </div>
                </>
              )}

              {selectedAction === 'add_tenant' && (
                <>
                  <div>
                    <label htmlFor="qa-ten-name" className={LABEL_CLASS}>
                      Full name
                    </label>
                    <input
                      id="qa-ten-name"
                      type="text"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value)}
                      placeholder="Ayanda Nkosi"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-ten-email" className={LABEL_CLASS}>
                        Email
                      </label>
                      <input
                        id="qa-ten-email"
                        type="email"
                        value={tenantEmail}
                        onChange={(e) => setTenantEmail(e.target.value)}
                        placeholder="ayanda@email.co.za"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-ten-phone" className={LABEL_CLASS}>
                        Mobile
                      </label>
                      <input
                        id="qa-ten-phone"
                        type="tel"
                        value={tenantPhone}
                        onChange={(e) => setTenantPhone(e.target.value)}
                        placeholder="+27 82 555 0192"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-ten-prop" className={LABEL_CLASS}>
                        Property
                      </label>
                      <select
                        id="qa-ten-prop"
                        value={selectedPropId}
                        onChange={(e) => {
                          setSelectedPropId(e.target.value);
                          setSelectedUnitId('');
                        }}
                        className={INPUT_CLASS}
                      >
                        {properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="qa-ten-unit" className={LABEL_CLASS}>
                        Unit
                      </label>
                      <select
                        id="qa-ten-unit"
                        value={selectedUnitId || selectableUnits[0]?.id || ''}
                        onChange={(e) => setSelectedUnitId(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        {selectableUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label} {u.occupied ? '(Occupied)' : '(Vacant)'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="qa-ten-rent" className={LABEL_CLASS}>
                      Monthly rent (R)
                    </label>
                    <input
                      id="qa-ten-rent"
                      type="number"
                      min={500}
                      value={tenantRent}
                      onChange={(e) => {
                        setTenantRent(e.target.value);
                        if (!depositAmount || depositAmount === tenantRent) {
                          setDepositAmount(e.target.value);
                        }
                      }}
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>

                  {/* Deposit Paid Toggle + Amount Input */}
                  <div className="rounded-lg bg-[#F6F6F6] border border-[#E6E4EC] p-4 space-y-3">
                    <div className="text-sm font-semibold text-[#5A6072]">Security deposit</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDepositPaid(true)}
                        aria-pressed={depositPaid}
                        className={`min-h-[40px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
                          depositPaid
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#5A6072] border border-[#D4D0DE]'
                        }`}
                      >
                        Deposit paid
                      </button>
                      <button
                        type="button"
                        onClick={() => setDepositPaid(false)}
                        aria-pressed={!depositPaid}
                        className={`min-h-[40px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
                          !depositPaid
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#5A6072] border border-[#D4D0DE]'
                        }`}
                      >
                        Not paid yet
                      </button>
                    </div>

                    {depositPaid && (
                      <div>
                        <label htmlFor="qa-ten-deposit" className={LABEL_CLASS}>
                          Deposit paid (R)
                        </label>
                        <input
                          id="qa-ten-deposit"
                          type="number"
                          min={0}
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          placeholder="3400"
                          className="w-full h-10 px-3.5 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[#111827] text-[15px] tabular-nums outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Lease Status Toggle + Upload Existing Lease */}
                  <div className="rounded-lg bg-[#F6F6F6] border border-[#E6E4EC] p-4 space-y-3">
                    <div className="text-sm font-semibold text-[#5A6072]">Lease agreement</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setLeaseMode('Active')}
                        aria-pressed={leaseMode === 'Active'}
                        className={`min-h-[40px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
                          leaseMode === 'Active'
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#5A6072] border border-[#D4D0DE]'
                        }`}
                      >
                        Upload existing
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeaseMode('Pending Signature')}
                        aria-pressed={leaseMode === 'Pending Signature'}
                        className={`min-h-[40px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
                          leaseMode === 'Pending Signature'
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#5A6072] border border-[#D4D0DE]'
                        }`}
                      >
                        Send new lease
                      </button>
                    </div>

                    {leaseMode === 'Active' && (
                      <label
                        htmlFor="qa-ten-lease-file"
                        className="flex items-center justify-between gap-2.5 px-4 py-3 rounded-md border border-dashed border-[#B9C8BE] bg-[#FFFFFF] hover:border-[#142B6F] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileUp className="w-4 h-4 text-[#142B6F] shrink-0" />
                          <span className="text-sm font-semibold text-[#111827] truncate">
                            {uploadedLeaseFile
                              ? `${uploadedLeaseFile.name}${uploadedLeaseFile.fileSize ? ` (${uploadedLeaseFile.fileSize})` : ''}`
                              : 'Attach signed lease (optional)'}
                          </span>
                        </span>
                        <span className="text-sm font-bold text-[#142B6F] shrink-0">
                          {uploadedLeaseFile ? 'Change' : 'Browse'}
                        </span>
                        <input
                          id="qa-ten-lease-file"
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const sizeLabel =
                              f.size >= 1024 * 1024
                                ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
                                : `${Math.max(1, Math.round(f.size / 1024))} KB`;
                            setUploadedLeaseFile({ name: f.name, fileSize: sizeLabel });
                          }}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                </>
              )}

              {selectedAction === 'log_expense' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-exp-prop" className={LABEL_CLASS}>
                        Property
                      </label>
                      <select
                        id="qa-exp-prop"
                        value={expPropId}
                        onChange={(e) => setExpPropId(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        {properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="qa-exp-cat" className={LABEL_CLASS}>
                        Category
                      </label>
                      <select
                        id="qa-exp-cat"
                        value={expCategory}
                        onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                        className={INPUT_CLASS}
                      >
                        {EXPENSE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="qa-exp-desc" className={LABEL_CLASS}>
                      What was this for?
                    </label>
                    <input
                      id="qa-exp-desc"
                      type="text"
                      value={expDescription}
                      onChange={(e) => setExpDescription(e.target.value)}
                      placeholder="e.g. Body corporate levy or geyser repair"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-exp-amount" className={LABEL_CLASS}>
                        Amount (R)
                      </label>
                      <input
                        id="qa-exp-amount"
                        type="number"
                        min={1}
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="1850"
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-exp-date" className={LABEL_CLASS}>
                        Date
                      </label>
                      <input
                        id="qa-exp-date"
                        type="text"
                        value={expDate}
                        onChange={(e) => setExpDate(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2.5 pt-1 text-xs font-semibold text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expTaxDeductible}
                      onChange={(e) => setExpTaxDeductible(e.target.checked)}
                      className="w-4 h-4 accent-[#142B6F] rounded"
                    />
                    <span>Include as SARS / Xero tax-deductible expense</span>
                  </label>
                </>
              )}

              {selectedAction === 'generate_invoice' && (
                <>
                  <div>
                    <label htmlFor="qa-inv-tenant" className={LABEL_CLASS}>
                      Tenant
                    </label>
                    <select
                      id="qa-inv-tenant"
                      value={invTenantId}
                      onChange={(e) => {
                        setInvTenantId(e.target.value);
                        const t = activeTenants.find((item) => item.id === e.target.value);
                        if (t) setInvAmount(String(t.monthlyRent));
                      }}
                      className={INPUT_CLASS}
                    >
                      {activeTenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} — {t.unitLabel} ({formatZAR(t.monthlyRent)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qa-inv-amount" className={LABEL_CLASS}>
                        Amount (R)
                      </label>
                      <input
                        id="qa-inv-amount"
                        type="number"
                        min={100}
                        value={invAmount}
                        onChange={(e) => setInvAmount(e.target.value)}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-inv-due" className={LABEL_CLASS}>
                        Due date
                      </label>
                      <input
                        id="qa-inv-due"
                        type="text"
                        value={invDueDate}
                        onChange={(e) => setInvDueDate(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </>
              )}

              {selectedAction === 'log_maintenance' && (() => {
                const mntProp = properties.find((p) => p.id === mntPropId) ?? properties[0];
                const propTenants = activeTenants.filter((t) => t.propertyId === mntProp?.id);
                const priorityHint = suggestPriorityForIssue(mntTitle, mntDescription, mntPriority);
                return (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="qa-mnt-prop" className={LABEL_CLASS}>
                          Property
                        </label>
                        <select
                          id="qa-mnt-prop"
                          value={mntPropId}
                          onChange={(e) => {
                            const nextPropId = e.target.value;
                            setMntPropId(nextPropId);
                            const p = properties.find((item) => item.id === nextPropId);
                            const firstUnit = p?.units[0];
                            setMntUnit(firstUnit?.label ?? 'Common Area');
                            setMntTenantId(firstUnit?.tenantId ?? '');
                          }}
                          className={INPUT_CLASS}
                        >
                          {properties.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="qa-mnt-unit" className={LABEL_CLASS}>
                          Unit
                        </label>
                        <select
                          id="qa-mnt-unit"
                          value={mntUnit}
                          onChange={(e) => {
                            const nextUnitLabel = e.target.value;
                            setMntUnit(nextUnitLabel);
                            const matchedUnit = mntProp?.units.find(
                              (u) => u.label === nextUnitLabel
                            );
                            setMntTenantId(matchedUnit?.tenantId ?? '');
                          }}
                          className={INPUT_CLASS}
                        >
                          {(mntProp?.units ?? []).map((u) => (
                            <option key={u.id} value={u.label}>
                              {u.label}
                            </option>
                          ))}
                          <option value="Common Area">Common Area</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="qa-mnt-tenant" className={LABEL_CLASS}>
                        Tenant
                      </label>
                      <select
                        id="qa-mnt-tenant"
                        value={mntTenantId}
                        onChange={(e) => setMntTenantId(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">No specific tenant (Common area / vacant)</option>
                        {propTenants.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} — {t.unitLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="qa-mnt-title" className={LABEL_CLASS}>
                        Issue title
                      </label>
                      <input
                        id="qa-mnt-title"
                        type="text"
                        value={mntTitle}
                        onChange={(e) => setMntTitle(e.target.value)}
                        placeholder="e.g. Leaking kitchen tap"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="qa-mnt-cat" className={LABEL_CLASS}>
                          Category
                        </label>
                        <select
                          id="qa-mnt-cat"
                          value={mntCategory}
                          onChange={(e) => setMntCategory(e.target.value as MaintenanceCategory)}
                          className={INPUT_CLASS}
                        >
                          {MAINTENANCE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="qa-mnt-priority" className={LABEL_CLASS}>
                          Priority
                        </label>
                        <select
                          id="qa-mnt-priority"
                          value={mntPriority}
                          onChange={(e) => setMntPriority(e.target.value as MaintenancePriority)}
                          className={INPUT_CLASS}
                        >
                          <option value="Emergency">Emergency — immediate</option>
                          <option value="Urgent">Urgent — same day</option>
                          <option value="Normal">Normal — 2 to 3 days</option>
                          <option value="Low">Low — flexible</option>
                        </select>
                      </div>
                    </div>

                    {priorityHint.isEmergencySignal && mntPriority !== 'Emergency' && (
                      <div className="rounded-md bg-[#FEF2F2] border border-[#FECACA] p-3 flex items-center justify-between gap-2 text-xs text-[#991B1B]">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                          <span>This looks like an emergency ({priorityHint.reason})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMntPriority('Emergency')}
                          className="px-3 py-1 rounded-md bg-[#991B1B] text-[#FFFFFF] font-bold shrink-0 cursor-pointer"
                        >
                          Set Emergency
                        </button>
                      </div>
                    )}

                    {mntPriority === 'Emergency' && (
                      <div className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B] flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>Emergency requests flag immediately for urgent response (1h target).</span>
                      </div>
                    )}

                    <div>
                      <label htmlFor="qa-mnt-desc" className={LABEL_CLASS}>
                        Description
                      </label>
                      <textarea
                        id="qa-mnt-desc"
                        rows={2}
                        value={mntDescription}
                        onChange={(e) => setMntDescription(e.target.value)}
                        placeholder="Describe what happened and where the issue is..."
                        className="w-full p-3 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[#111827] text-sm outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="qa-mnt-notes" className={LABEL_CLASS}>
                        Additional notes / access (optional)
                      </label>
                      <input
                        id="qa-mnt-notes"
                        type="text"
                        value={mntAdditionalNotes}
                        onChange={(e) => setMntAdditionalNotes(e.target.value)}
                        placeholder="e.g. Keys at security gate, tenant home after 16:00"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <span className={LABEL_CLASS}>Photo or video (optional)</span>
                      <label
                        htmlFor="qa-mnt-media"
                        className="flex items-center justify-between gap-2.5 px-4 py-3 rounded-md border border-dashed border-[#B9C8BE] bg-[#F6F6F6] hover:border-[#142B6F] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileUp className="w-4 h-4 text-[#142B6F] shrink-0" />
                          <span className="text-sm font-semibold text-[#111827] truncate">
                            {mntMediaPreview ? mntMediaPreview.name : 'Attach photo or video'}
                          </span>
                        </span>
                        <span className="text-sm font-bold text-[#142B6F] shrink-0">
                          {mntMediaPreview ? 'Change' : 'Upload'}
                        </span>
                        <input
                          id="qa-mnt-media"
                          type="file"
                          accept="image/*,video/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setMntMediaPreview({ url: reader.result, name: f.name });
                              }
                            };
                            reader.readAsDataURL(f);
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </>
                );
              })()}

              {selectedAction === 'send_announcement' && (
                <>
                  <div>
                    <label htmlFor="qa-bc-audience" className={LABEL_CLASS}>
                      Recipients
                    </label>
                    <select
                      id="qa-bc-audience"
                      value={bcAudience}
                      onChange={(e) => setBcAudience(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="all">All properties</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="qa-bc-title" className={LABEL_CLASS}>
                      Subject
                    </label>
                    <input
                      id="qa-bc-title"
                      type="text"
                      value={bcTitle}
                      onChange={(e) => setBcTitle(e.target.value)}
                      placeholder="e.g. Gate maintenance Friday"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="qa-bc-body" className={LABEL_CLASS}>
                      Message
                    </label>
                    <textarea
                      id="qa-bc-body"
                      rows={3}
                      value={bcBody}
                      onChange={(e) => setBcBody(e.target.value)}
                      placeholder="Write a brief update for your tenants..."
                      className="w-full p-3 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-[#111827] text-sm outline-none"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] mt-1 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-[15px] font-bold transition-colors cursor-pointer"
              >
                {selectedAction === 'send_announcement'
                  ? 'Send announcement'
                  : selectedAction === 'log_expense'
                    ? 'Save expense'
                    : selectedAction === 'generate_invoice'
                      ? 'Create invoice'
                      : selectedAction === 'log_maintenance'
                        ? 'Save maintenance'
                        : selectedAction === 'add_tenant' && leaseMode === 'Pending Signature'
                          ? 'Add tenant & send lease'
                          : 'Save'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
