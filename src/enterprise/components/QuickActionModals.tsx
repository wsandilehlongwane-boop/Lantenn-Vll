import React, { useState } from 'react';
import { EnterpriseState, Inspection, Payment, Property, TradeCategory, WorkOrderPriority } from '../types';
import { ModalShell } from './EnterpriseUI';

export type QuickActionKind =
  | null
  | 'register-property'
  | 'add-tenant'
  | 'record-payment'
  | 'create-work-order'
  | 'schedule-inspection';

export function QuickActionModals({
  kind,
  state,
  onClose,
  onCreateProperty,
  onCreateTenant,
  onRecordPayment,
  onCreateWorkOrder,
  onScheduleInspection,
}: {
  kind: QuickActionKind;
  state: EnterpriseState;
  onClose: () => void;
  onCreateProperty: (input: {
    name: string;
    streetAddress: string;
    suburb: string;
    city: string;
    province: string;
    propertyType: Property['propertyType'];
    managerId: string;
    ownerName: string;
  }) => void;
  onCreateTenant: (input: { fullName: string; email: string; phone: string; employer: string; unitId?: string }) => void;
  onRecordPayment: (input: {
    tenantId: string;
    amount: number;
    method: Payment['method'];
    bankReference: string;
    settlementConfirmed: boolean;
  }) => void;
  onCreateWorkOrder: (input: {
    propertyId: string;
    buildingId: string;
    unitId?: string;
    title: string;
    description: string;
    category: TradeCategory;
    priority: WorkOrderPriority;
    contractorId?: string;
    estimatedCost: number;
  }) => void;
  onScheduleInspection: (input: {
    propertyId: string;
    buildingId: string;
    unitId?: string;
    type: Inspection['type'];
    scheduledDate: string;
    inspectorId: string;
  }) => void;
}) {
  const [error, setError] = useState('');

  // Property fields
  const [propName, setPropName] = useState('');
  const [propAddr, setPropAddr] = useState('');
  const [propSuburb, setPropSuburb] = useState('');
  const [propCity, setPropCity] = useState('Johannesburg');
  const [propProvince, setPropProvince] = useState('Gauteng');
  const [propType, setPropType] = useState<Property['propertyType']>('High-Rise Apartments');
  const [propMgr, setPropMgr] = useState('emp-pm-1');
  const [propOwner, setPropOwner] = useState('Highveld Residential REIT');

  // Tenant fields
  const [tenName, setTenName] = useState('');
  const [tenEmail, setTenEmail] = useState('');
  const [tenPhone, setTenPhone] = useState('+27 82 ');
  const [tenEmployer, setTenEmployer] = useState('');
  const [tenUnit, setTenUnit] = useState('');

  // Payment fields
  const [payTenant, setPayTenant] = useState(state.tenants.find((t) => t.accountBalance > 0)?.id ?? state.tenants[0]?.id ?? '');
  const [payAmount, setPayAmount] = useState('12500');
  const [payMethod, setPayMethod] = useState<Payment['method']>('EFT');
  const [payRef, setPayRef] = useState('FNB-DEC-2026');
  const [payConfirmed, setPayConfirmed] = useState(false);

  // Work Order fields
  const [woProp, setWoProp] = useState(state.properties[0]?.id ?? 'prop-1');
  const [woBld, setWoBld] = useState(state.buildings[0]?.id ?? 'bld-1');
  const [woTitle, setWoTitle] = useState('');
  const [woDesc, setWoDesc] = useState('');
  const [woCat, setWoCat] = useState<TradeCategory>('Plumbing');
  const [woPrio, setWoPrio] = useState<WorkOrderPriority>('Urgent');
  const [woCtr, setWoCtr] = useState('ctr-1');
  const [woEst, setWoEst] = useState('4500');

  // Inspection fields
  const [inspProp, setInspProp] = useState(state.properties[0]?.id ?? 'prop-1');
  const [inspBld, setInspBld] = useState(state.buildings[0]?.id ?? 'bld-1');
  const [inspType, setInspType] = useState<Inspection['type']>('Quarterly Routine');
  const [inspDate, setInspDate] = useState('2026-12-28');
  const [inspInspector, setInspInspector] = useState('emp-sup-1');

  if (!kind) return null;

  const pms = state.employees.filter((e) => e.department === 'Property Management');
  const vacantUnits = state.units.filter((u) => u.status === 'Vacant').slice(0, 40);
  const woBuildings = state.buildings.filter((b) => b.propertyId === woProp);
  const inspBuildings = state.buildings.filter((b) => b.propertyId === inspProp);

  const inputClass =
    'mt-1 h-9 w-full rounded-xl border border-[#DCE1EA] bg-white px-3 text-xs text-[#101D35] focus:border-[#F5B81D] focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-[#334155]';

  return (
    <>
      <ModalShell
        open={kind === 'register-property'}
        title="Register Property"
        subtitle="Add a new residential property or apartment complex to the active portfolio."
        onClose={() => {
          setError('');
          onClose();
        }}
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!propName.trim() || !propAddr.trim() || !propSuburb.trim()) {
              setError('Property name, street address, and suburb are required.');
              return;
            }
            onCreateProperty({
              name: propName,
              streetAddress: propAddr,
              suburb: propSuburb,
              city: propCity,
              province: propProvince,
              propertyType: propType,
              managerId: propMgr,
              ownerName: propOwner,
            });
            setPropName('');
            setPropAddr('');
            setPropSuburb('');
            setError('');
            onClose();
          }}
        >
          {error && <p className="rounded-[6px] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">{error}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Property Name *</label>
              <input value={propName} onChange={(e) => setPropName(e.target.value)} placeholder="e.g. Melrose North Residences" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Street Address *</label>
              <input value={propAddr} onChange={(e) => setPropAddr(e.target.value)} placeholder="e.g. 24 Corlett Drive" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Suburb *</label>
              <input value={propSuburb} onChange={(e) => setPropSuburb(e.target.value)} placeholder="e.g. Melrose" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>City</label>
              <input value={propCity} onChange={(e) => setPropCity(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Province</label>
              <select value={propProvince} onChange={(e) => setPropProvince(e.target.value)} className={inputClass}>
                <option>Gauteng</option>
                <option>Western Cape</option>
                <option>KwaZulu-Natal</option>
                <option>Eastern Cape</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Property Type</label>
              <select value={propType} onChange={(e) => setPropType(e.target.value as Property['propertyType'])} className={inputClass}>
                <option>High-Rise Apartments</option>
                <option>Residential Complex</option>
                <option>Mixed-Use Residential</option>
                <option>Urban Precinct</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Assigned Property Manager</label>
              <select value={propMgr} onChange={(e) => setPropMgr(e.target.value)} className={inputClass}>
                {pms.map((pm) => (
                  <option key={pm.id} value={pm.id}>{pm.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Owner / Fund Entity</label>
              <input value={propOwner} onChange={(e) => setPropOwner(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-full border border-[#DCE1EA] px-4 text-xs font-semibold text-[#101D35] hover:bg-[#F6F7F9] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
              Register Property
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={kind === 'add-tenant'}
        title="Add Tenant Record"
        subtitle="Create a new tenant profile and optionally link to a vacant unit."
        onClose={() => {
          setError('');
          onClose();
        }}
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!tenName.trim() || !tenEmail.trim()) {
              setError('Full name and email address are required.');
              return;
            }
            onCreateTenant({ fullName: tenName, email: tenEmail, phone: tenPhone, employer: tenEmployer, unitId: tenUnit || undefined });
            setTenName('');
            setTenEmail('');
            setTenEmployer('');
            setError('');
            onClose();
          }}
        >
          {error && <p className="rounded-[6px] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">{error}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Full Name *</label>
              <input value={tenName} onChange={(e) => setTenName(e.target.value)} placeholder="e.g. Karabo Maseko" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Email Address *</label>
              <input type="email" value={tenEmail} onChange={(e) => setTenEmail(e.target.value)} placeholder="karabo@example.co.za" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Mobile Number</label>
              <input value={tenPhone} onChange={(e) => setTenPhone(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Employer</label>
              <input value={tenEmployer} onChange={(e) => setTenEmployer(e.target.value)} placeholder="e.g. Discovery Health" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Assign Vacant Unit (Optional)</label>
              <select value={tenUnit} onChange={(e) => setTenUnit(e.target.value)} className={inputClass}>
                <option value="">Applicant only (assign later)</option>
                {vacantUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unitNumber} · {u.unitType} (R{u.marketRent.toLocaleString('en-ZA')}/mo)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-full border border-[#DCE1EA] px-4 text-xs font-semibold text-[#101D35] hover:bg-[#F6F7F9] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
              Create Tenant
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={kind === 'record-payment'}
        title="Record Incoming Payment"
        subtitle="Payments remain Pending Bank Settlement unless explicit bank settlement confirmation is checked."
        onClose={() => {
          setError('');
          onClose();
        }}
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            const amt = Number(payAmount);
            if (!payTenant || !amt || amt <= 0 || !payRef.trim()) {
              setError('Select a tenant and enter a valid ZAR amount and bank reference.');
              return;
            }
            onRecordPayment({
              tenantId: payTenant,
              amount: amt,
              method: payMethod,
              bankReference: payRef,
              settlementConfirmed: payConfirmed,
            });
            setError('');
            onClose();
          }}
        >
          {error && <p className="rounded-[6px] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">{error}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Tenant Account *</label>
              <select value={payTenant} onChange={(e) => setPayTenant(e.target.value)} className={inputClass}>
                {state.tenants
                  .filter((t) => t.status === 'Active' || t.status === 'Notice')
                  .slice(0, 60)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.accountCode} · {t.fullName} {t.accountBalance > 0 ? `(Arrears R${t.accountBalance.toLocaleString('en-ZA')})` : '(Current)'}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Amount (ZAR) *</label>
              <input type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Payment Method</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as Payment['method'])} className={inputClass}>
                <option>EFT</option>
                <option>Debit Order</option>
                <option>Instant EFT</option>
                <option>Bank Deposit</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Bank Statement Reference *</label>
              <input value={payRef} onChange={(e) => setPayRef(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <label className="flex items-start gap-2.5 text-xs text-[#101D35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={payConfirmed}
                  onChange={(e) => setPayConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#3987DF]"
                />
                <span>
                  <span className="font-semibold">Bank settlement confirmed on trust statement</span>
                  <span className="block text-[11px] text-[#667085]">
                    Leave unchecked to log as Pending Bank Settlement until cleared in the Reconciliation Centre.
                  </span>
                </span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-full border border-[#DCE1EA] px-4 text-xs font-semibold text-[#101D35] hover:bg-[#F6F7F9] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
              Save Payment Record
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={kind === 'create-work-order'}
        title="Create Maintenance Work Order"
        subtitle="Log a maintenance request and allocate priority and trade category."
        onClose={() => {
          setError('');
          onClose();
        }}
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!woTitle.trim()) {
              setError('Work order title is required.');
              return;
            }
            onCreateWorkOrder({
              propertyId: woProp,
              buildingId: woBuildings.some((b) => b.id === woBld) ? woBld : woBuildings[0]?.id ?? 'bld-1',
              title: woTitle,
              description: woDesc || 'Logged via Enterprise Maintenance Control Room.',
              category: woCat,
              priority: woPrio,
              contractorId: woCtr || undefined,
              estimatedCost: Math.max(0, Number(woEst) || 0),
            });
            setWoTitle('');
            setWoDesc('');
            setError('');
            onClose();
          }}
        >
          {error && <p className="rounded-[6px] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">{error}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Property</label>
              <select
                value={woProp}
                onChange={(e) => {
                  const pId = e.target.value;
                  setWoProp(pId);
                  const firstB = state.buildings.find((b) => b.propertyId === pId);
                  if (firstB) setWoBld(firstB.id);
                }}
                className={inputClass}
              >
                {state.properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Building</label>
              <select value={woBld} onChange={(e) => setWoBld(e.target.value)} className={inputClass}>
                {woBuildings.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Issue Summary *</label>
              <input value={woTitle} onChange={(e) => setWoTitle(e.target.value)} placeholder="e.g. Level 5 riser shutoff valve leaking" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Trade Category</label>
              <select value={woCat} onChange={(e) => setWoCat(e.target.value as TradeCategory)} className={inputClass}>
                {(['Plumbing', 'Electrical', 'HVAC', 'Lifts & Access', 'Carpentry & Glazing', 'Waterproofing', 'Painting & General', 'Fire & Safety'] as TradeCategory[]).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Priority</label>
              <select value={woPrio} onChange={(e) => setWoPrio(e.target.value as WorkOrderPriority)} className={inputClass}>
                <option>Emergency</option>
                <option>Urgent</option>
                <option>Standard</option>
                <option>Preventative</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Assign Contractor</label>
              <select value={woCtr} onChange={(e) => setWoCtr(e.target.value)} className={inputClass}>
                <option value="">Unassigned (Triage first)</option>
                {state.contractors.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Estimated Cost (ZAR)</label>
              <input type="number" min={0} value={woEst} onChange={(e) => setWoEst(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Scope & Access Notes</label>
              <textarea rows={2} value={woDesc} onChange={(e) => setWoDesc(e.target.value)} className="mt-1 w-full rounded-[6px] border border-[#CBD5E1] p-2.5 text-xs text-[#101D35] focus:border-[#3987DF] focus:outline-none" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-full border border-[#DCE1EA] px-4 text-xs font-semibold text-[#101D35] hover:bg-[#F6F7F9] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
              Create Work Order
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={kind === 'schedule-inspection'}
        title="Schedule Property Inspection"
        subtitle="Create a move-in, move-out, routine, or statutory compliance inspection."
        onClose={() => {
          setError('');
          onClose();
        }}
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            onScheduleInspection({
              propertyId: inspProp,
              buildingId: inspBuildings.some((b) => b.id === inspBld) ? inspBld : inspBuildings[0]?.id ?? 'bld-1',
              type: inspType,
              scheduledDate: inspDate,
              inspectorId: inspInspector,
            });
            onClose();
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Property</label>
              <select
                value={inspProp}
                onChange={(e) => {
                  const pId = e.target.value;
                  setInspProp(pId);
                  const firstB = state.buildings.find((b) => b.propertyId === pId);
                  if (firstB) setInspBld(firstB.id);
                }}
                className={inputClass}
              >
                {state.properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Building</label>
              <select value={inspBld} onChange={(e) => setInspBld(e.target.value)} className={inputClass}>
                {inspBuildings.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Inspection Type</label>
              <select value={inspType} onChange={(e) => setInspType(e.target.value as Inspection['type'])} className={inputClass}>
                <option>Quarterly Routine</option>
                <option>Move-In</option>
                <option>Move-Out</option>
                <option>Statutory Compliance</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Scheduled Date</label>
              <input type="date" value={inspDate} onChange={(e) => setInspDate(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Assigned Inspector</label>
              <select value={inspInspector} onChange={(e) => setInspInspector(e.target.value)} className={inputClass}>
                {state.employees
                  .filter((e) => e.roleId === 'building_supervisor' || e.roleId === 'property_manager')
                  .map((e) => (
                    <option key={e.id} value={e.id}>{e.fullName} ({e.title})</option>
                  ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-full border border-[#DCE1EA] px-4 text-xs font-semibold text-[#101D35] hover:bg-[#F6F7F9] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
              Schedule Inspection
            </button>
          </div>
        </form>
      </ModalShell>
    </>
  );
}
