import { useState } from 'react';
import { ArrowLeft, ChevronRight, FileText, Plus, Search, Wrench } from 'lucide-react';
import { LantennState } from '../types/lantenn';
import { computePropertyMetrics, formatZAR } from '../utils/portfolioMath';
import { isMaintenanceOpen } from '../utils/maintenanceEngine';

interface PropertiesViewProps {
  state: LantennState;
  selectedPropertyId: string | null;
  onSelectProperty: (propertyId: string | null) => void;
  onOpenTenantProfile: (tenantId: string) => void;
  onAddProperty: () => void;
  onLogMaintenanceForProperty: (propertyId: string) => void;
  onVerifyInvoice: (invoiceId: string) => void;
  onAssignPropertyBank: (propertyId: string, bankAccountId: string) => void;
}

export function PropertiesView({
  state,
  selectedPropertyId,
  onSelectProperty,
  onOpenTenantProfile,
  onAddProperty,
  onLogMaintenanceForProperty,
  onVerifyInvoice,
  onAssignPropertyBank,
}: PropertiesViewProps) {
  const [propertyTab, setPropertyTab] = useState<'units' | 'financials' | 'maintenance' | 'documents'>('units');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedProperty = selectedPropertyId
    ? state.properties.find((p) => p.id === selectedPropertyId) ?? null
    : null;

  if (selectedProperty) {
    const metrics = computePropertyMetrics(selectedProperty, state);
    const propTenants = state.tenants.filter(
      (t) => t.propertyId === selectedProperty.id && t.lifecycle !== 'Archived'
    );
    const propInvoices = state.invoices.filter(
      (inv) => inv.propertyId === selectedProperty.id && inv.month === state.currentMonthLabel
    );
    const propMaintenance = state.maintenanceRequests.filter(
      (m) => m.propertyId === selectedProperty.id
    );

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              onSelectProperty(null);
              setPropertyTab('units');
            }}
            className="inline-flex items-center gap-2 min-h-[38px] text-sm font-semibold text-[#142B6F] hover:text-[#0E2054] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Properties</span>
          </button>

          <button
            type="button"
            onClick={() => onLogMaintenanceForProperty(selectedProperty.id)}
            className="inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-sm font-semibold text-[#142B6F] hover:border-[#142B6F] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench strokeWidth={1.75} className="w-4 h-4" />
            <span>Log repair</span>
          </button>
        </div>

        {/* Clean Workday Property Summary Header — Zero Stock Photo Clutter */}
        <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-[#5A6072]">
                {selectedProperty.suburb}, {selectedProperty.city}
              </div>
              <h1 className="mt-0.5 text-[24px] sm:text-[28px] font-bold text-[#111827] leading-tight tracking-tight">
                {selectedProperty.name}
              </h1>
              <div
                className={`mt-1 text-[13.5px] font-semibold ${
                  metrics.healthStatus === 'On Track' ? 'text-[#142B6F]' : 'text-[#991B1B]'
                }`}
              >
                {metrics.healthStatus} <span aria-hidden="true">·</span> {metrics.healthReason}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
              <label
                htmlFor="detail-prop-bank"
                className="font-semibold text-[#5A6072] whitespace-nowrap"
              >
                Receiving bank
              </label>
              <select
                id="detail-prop-bank"
                value={selectedProperty.bankAccountId}
                onChange={(e) => onAssignPropertyBank(selectedProperty.id, e.target.value)}
                className="h-9 px-3 rounded-md border border-[#D4D0DE] bg-[#F5F5F8] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-sm font-semibold text-[#111827] outline-none"
              >
                {state.bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.label} ({acc.bankName.split(' ')[0]} •••• {acc.accountNumber.slice(-4)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#EFEFF4]">
            <div>
              <div className="text-[12.5px] text-[#5A6072]">Monthly rent</div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-[#111827]">
                {formatZAR(metrics.monthlyRent)}
              </div>
            </div>
            <div>
              <div className="text-[12.5px] text-[#5A6072]">Collected</div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-[#142B6F]">
                {formatZAR(metrics.collectedThisMonth)}
              </div>
            </div>
            <div>
              <div className="text-[12.5px] text-[#5A6072]">Outstanding</div>
              <div
                className={`mt-0.5 text-lg sm:text-xl font-bold tabular-nums ${
                  metrics.outstandingThisMonth > 0 ? 'text-[#991B1B]' : 'text-[#111827]'
                }`}
              >
                {formatZAR(metrics.outstandingThisMonth)}
              </div>
            </div>
          </div>
        </section>

        {/* Workday Underline Property Detail Tabs */}
        <div
          role="tablist"
          aria-label="Property sections"
          className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto"
        >
          {(
            [
              { id: 'units', label: `Units (${selectedProperty.units.length})` },
              { id: 'financials', label: `Rent (${propInvoices.length})` },
              { id: 'maintenance', label: `Repairs (${propMaintenance.length})` },
              { id: 'documents', label: `Files (${selectedProperty.documents.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={propertyTab === tab.id}
              onClick={() => setPropertyTab(tab.id)}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                propertyTab === tab.id
                  ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                  : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Units */}
        {propertyTab === 'units' && (
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEFF4] overflow-hidden">
            {selectedProperty.units.map((unit) => {
              const tenant = propTenants.find((t) => t.unitId === unit.id);
              return (
                <div
                  key={unit.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-[15px] font-bold text-[#111827]">
                      {unit.label}{' '}
                      <span className="text-sm font-normal text-[#5A6072]">
                        · {unit.bedrooms} bed
                      </span>
                    </div>
                    <div className="text-sm text-[#5A6072] mt-0.5">
                      {tenant ? `${tenant.fullName} · ${tenant.leaseStatus}` : 'Vacant'}
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="text-[15px] font-bold tabular-nums text-[#111827]">
                      {formatZAR(unit.monthlyRent)}
                    </span>
                    {tenant ? (
                      <button
                        type="button"
                        onClick={() => onOpenTenantProfile(tenant.id)}
                        className="min-h-[34px] px-3.5 rounded-md bg-[#142B6F] text-[#FFFFFF] text-[13px] font-semibold hover:bg-[#0E2054] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        View profile
                      </button>
                    ) : (
                      <span className="text-[13px] font-semibold text-[#5A6072]">Available</span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Rent */}
        {propertyTab === 'financials' && (
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEFF4] overflow-hidden">
            {propInvoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A6072]">
                No invoices for this property yet.
              </div>
            ) : (
              propInvoices.map((inv) => {
                const tenant = state.tenants.find((t) => t.id === inv.tenantId);
                const unpaid = inv.amount - inv.amountPaid;
                return (
                  <div
                    key={inv.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[15px] font-bold text-[#111827]">
                        {tenant?.fullName ?? 'Tenant'} <span aria-hidden="true">·</span> {inv.unitLabel}
                      </div>
                      <div className="text-sm text-[#5A6072]">Due {inv.dueDate}</div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="tabular-nums font-bold text-[15px] text-[#111827]">
                          {formatZAR(inv.amount)}
                        </div>
                        <div
                          className={`text-[13px] font-semibold ${
                            unpaid === 0 ? 'text-[#142B6F]' : 'text-[#991B1B]'
                          }`}
                        >
                          {unpaid === 0 ? 'Paid' : `Owes ${formatZAR(unpaid)}`}
                        </div>
                      </div>
                      {unpaid > 0 && (
                        <button
                          type="button"
                          onClick={() => onVerifyInvoice(inv.id)}
                          className="min-h-[34px] px-3.5 rounded-md bg-[#142B6F] text-[#FFFFFF] text-[13px] font-semibold hover:bg-[#0E2054] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Mark paid
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* Repairs */}
        {propertyTab === 'maintenance' && (
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEFF4] overflow-hidden">
            {propMaintenance.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A6072]">
                No maintenance requests logged.
              </div>
            ) : (
              propMaintenance.map((req) => (
                <div
                  key={req.id}
                  className="px-5 py-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#111827] truncate">{req.title}</div>
                    <div className="text-sm text-[#5A6072]">
                      {req.unitLabel} · {req.priority}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-semibold whitespace-nowrap ${
                      req.stage === 'Completed' ? 'text-[#142B6F]' : 'text-[#5A6072]'
                    }`}
                  >
                    {req.stage}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* Files */}
        {propertyTab === 'documents' && (
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEFF4] overflow-hidden">
            {selectedProperty.documents.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A6072]">
                No documents uploaded yet.
              </div>
            ) : (
              selectedProperty.documents.map((doc) => (
                <div key={doc.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-[#142B6F] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-[#111827] truncate">{doc.title}</div>
                      <div className="text-sm text-[#5A6072]">{doc.date}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    );
  }

  const totalUnits = state.properties.reduce((sum, p) => sum + p.units.length, 0);
  const occupiedUnits = state.properties.reduce(
    (sum, p) => sum + p.units.filter((u) => u.occupied).length,
    0
  );
  const availableUnits = totalUnits - occupiedUnits;

  const query = searchQuery.trim().toLowerCase();
  const visibleProperties = query
    ? state.properties.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.suburb.toLowerCase().includes(query) ||
          p.city.toLowerCase().includes(query)
      )
    : state.properties;

  return (
    <div className="space-y-5">
      {/* Workday Header + Inline Summary Totals */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#111827] leading-tight">
            Properties
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px] text-[#5A6072]">
            <span>
              Buildings:{' '}
              <strong className="font-bold text-[#111827] tabular-nums">
                {state.properties.length}
              </strong>
            </span>
            <span>
              Occupied:{' '}
              <strong className="font-bold text-[#111827] tabular-nums">
                {occupiedUnits}/{totalUnits}
              </strong>
            </span>
            <span>
              Available:{' '}
              <strong className="font-bold text-[#142B6F] tabular-nums">
                {availableUnits}
              </strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddProperty}
          className="inline-flex items-center justify-center gap-1.5 h-[38px] px-4 rounded-md bg-[#142B6F] text-[#FFFFFF] hover:bg-[#0E2054] text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus strokeWidth={2} className="w-4 h-4 text-[#FFD601]" />
          <span>Add property</span>
        </button>
      </div>

      {/* Optional Filter Input */}
      {state.properties.length >= 5 && (
        <div className="relative max-w-[380px]">
          <Search strokeWidth={1.75} className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by building or suburb"
            aria-label="Search properties"
            className="w-full h-9 pl-9 pr-3.5 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[13.5px] text-[#111827] outline-none"
          />
        </div>
      )}

      {/* Workday Image-5 Style 3-Column Card Grid (No Stock Photos, No Repeated Financials) */}
      {visibleProperties.length === 0 ? (
        <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] p-8 text-center text-sm text-[#5A6072]">
          No properties match &ldquo;{searchQuery}&rdquo;.
        </section>
      ) : (
        <section
          aria-label="Properties list"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {visibleProperties.map((property) => {
            const metrics = computePropertyMetrics(property, state);
            const vacantCount = metrics.totalUnits - metrics.occupiedUnits;
            const openRepairs = state.maintenanceRequests.filter(
              (r) => r.propertyId === property.id && isMaintenanceOpen(r.stage)
            ).length;

            return (
              <button
                key={property.id}
                type="button"
                onClick={() => onSelectProperty(property.id)}
                aria-label={`Open ${property.name} property profile`}
                className="group bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] hover:border-[#142B6F]/60 p-5 text-left flex flex-col justify-between transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-bold text-[#111827] group-hover:text-[#142B6F] truncate transition-colors">
                        {property.name}
                      </h2>
                      <p className="text-[13px] text-[#5A6072] truncate mt-0.5">
                        {property.suburb}, {property.city}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[11.5px] font-semibold px-2 py-0.5 rounded-[4px] ${
                        metrics.healthStatus === 'On Track'
                          ? 'bg-[#EEF1F9] text-[#142B6F]'
                          : 'bg-[#FEF2F2] text-[#991B1B]'
                      }`}
                    >
                      {metrics.healthStatus}
                    </span>
                  </div>

                  {/* Clean Workday Key-Value Rows */}
                  <dl className="mt-4 pt-3.5 border-t border-[#EFEFF4] space-y-2 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#5A6072]">Occupancy</dt>
                      <dd className="font-semibold text-[#111827] tabular-nums">
                        {metrics.occupiedUnits} / {metrics.totalUnits} units
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#5A6072]">Availability</dt>
                      <dd
                        className={`font-semibold ${
                          vacantCount === 0 ? 'text-[#142B6F]' : 'text-[#5A6072]'
                        }`}
                      >
                        {vacantCount === 0
                          ? 'Fully leased'
                          : `${vacantCount} available`}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#5A6072]">Open repairs</dt>
                      <dd className="font-semibold text-[#111827] tabular-nums">
                        {openRepairs === 0 ? 'None' : `${openRepairs} open`}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EFEFF4] flex items-center justify-between text-[13px] font-semibold text-[#142B6F]">
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
