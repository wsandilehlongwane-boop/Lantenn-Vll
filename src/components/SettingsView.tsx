import React, { useMemo, useState } from 'react';
import { Bell, CalendarClock, Mail, MessageCircle, Smartphone } from 'lucide-react';
import {
  AutomationSettings,
  BankAccountDetails,
  LantennState,
  PaymentChannelSettings,
} from '../types/lantenn';
import { formatAutomationSummary, formatOrdinalDay } from '../utils/portfolioMath';
import { maskBankAccountNumber, maskPhoneNumber } from '../utils/securityCompliance';
import { BankIcon, QuickPlusIcon } from './LantennIcons';

interface SettingsViewProps {
  state: LantennState;
  onUpdateAutomationSettings: (patch: Partial<AutomationSettings>) => void;
  onTogglePaymentChannel: (channel: keyof PaymentChannelSettings) => void;
  onAddBankAccount: (account: Omit<BankAccountDetails, 'id'>) => void;
  onAssignPropertyBank: (propertyId: string, bankAccountId: string) => void;
  onRemoveBankAccount: (bankAccountId: string) => void;
  onResetDemoData: () => void;
}

const SA_BANKS = [
  'First National Bank (FNB)',
  'Standard Bank',
  'Nedbank',
  'Absa',
  'Capitec Business',
  'Investec',
  'Discovery Bank',
];

const REMINDER_DAY_OPTIONS = [1, 20, 24, 25, 26, 27, 28];
const INVOICE_DAY_OPTIONS = [20, 22, 24, 25, 26, 28, 1];
const LATE_FOLLOWUP_OPTIONS = [2, 3, 5, 7];
const LEASE_RENEWAL_OPTIONS = [30, 60, 90];

function ToggleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[#142B6F]' : 'bg-[#D6D2DF]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full transition-transform ${
          checked ? 'translate-x-6 bg-[#FFD601]' : 'translate-x-1 bg-[#FFFFFF]'
        }`}
      />
    </button>
  );
}

export function SettingsView({
  state,
  onUpdateAutomationSettings,
  onTogglePaymentChannel,
  onAddBankAccount,
  onAssignPropertyBank,
  onRemoveBankAccount,
  onResetDemoData,
}: SettingsViewProps) {
  const channels = state.paymentChannels ?? {
    ozowEnabled: false,
    xeroExportFormat: true,
  };
  const auto = state.automationSettings;
  const automationSummary = useMemo(() => formatAutomationSummary(auto), [auto]);

  const [settingsTab, setSettingsTab] = useState<'reminders' | 'banks' | 'preferences'>('reminders');
  const [showAddForm, setShowAddForm] = useState(false);
  const [label, setLabel] = useState('');
  const [bankName, setBankName] = useState(SA_BANKS[0]);
  const [accountHolder, setAccountHolder] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [accountType, setAccountType] = useState('Business Cheque Account');
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const handleToggleChannel = (key: keyof AutomationSettings['reminderChannels']) => {
    onUpdateAutomationSettings({
      reminderChannels: {
        ...auto.reminderChannels,
        [key]: !auto.reminderChannels[key],
      },
    });
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !accountHolder.trim() || !accountNumber.trim()) {
      setFormError('Enter an account nickname, holder name, and account number.');
      return;
    }
    onAddBankAccount({
      label: label.trim(),
      bankName,
      accountHolder: accountHolder.trim(),
      accountNumber: accountNumber.trim(),
      branchCode: branchCode.trim() || '250655',
      accountType,
    });
    setLabel('');
    setAccountHolder('');
    setAccountNumber('');
    setBranchCode('');
    setFormError('');
    setShowAddForm(false);
    setSavedNotice('Bank account added. You can now assign any property to it below.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[#111827] leading-tight">
            Settings
          </h1>
          <p className="text-sm text-[#5A6072] mt-0.5">
            Reminders, bank accounts &amp; preferences
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemoData}
          className="text-sm font-semibold text-[#5A6072] hover:text-[#142B6F] underline cursor-pointer shrink-0"
        >
          Reset data
        </button>
      </div>

      {/* Workday Underline Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto"
      >
        {(
          [
            { id: 'reminders', label: 'Reminders' },
            { id: 'banks', label: 'Banks' },
            { id: 'preferences', label: 'Preferences' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={settingsTab === tab.id}
            onClick={() => setSettingsTab(tab.id)}
            className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              settingsTab === tab.id
                ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-medium text-[#111827] flex items-center justify-between gap-3"
        >
          <span>{savedNotice}</span>
          <button
            type="button"
            onClick={() => setSavedNotice('')}
            className="text-sm font-bold text-[#142B6F] underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1: AUTOMATED LANDLORD SCHEDULE — CLEAN, SPACIOUS, ZERO SCROLL
         ===================================================================== */}
      {settingsTab === 'reminders' && (
      <section
        aria-labelledby="automation-schedule-heading"
        className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#142B6F] text-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-md bg-[#0E2054] flex items-center justify-center shrink-0">
              <CalendarClock strokeWidth={1.75} className="w-5 h-5 text-[#FFD601]" />
            </span>
            <div className="min-w-0">
              <h2 id="automation-schedule-heading" className="text-lg font-bold text-[#FFFFFF]">
                Payment reminders
              </h2>
              <p className="text-sm text-[#C7D2EE] mt-0.5 truncate">
                {automationSummary.headline}
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#EFEDF4]">
          {/* 1. Scheduled Rent Reminders */}
          <div className="p-5 lg:px-6 lg:py-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-base font-bold text-[#111827]">Monthly rent reminders</div>
                <p className="text-sm text-[#5A6072] mt-0.5">
                  Remind tenants automatically before rent is due
                </p>
              </div>
              <ToggleSwitch
                checked={auto.rentReminderEnabled}
                label="Toggle automatic rent reminders"
                onToggle={() =>
                  onUpdateAutomationSettings({ rentReminderEnabled: !auto.rentReminderEnabled })
                }
              />
            </div>

            {auto.rentReminderEnabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div>
                  <label
                    htmlFor="settings-reminder-day"
                    className="block text-sm font-semibold text-[#5A6072] mb-2"
                  >
                    Send on
                  </label>
                  <select
                    id="settings-reminder-day"
                    value={auto.rentReminderDay}
                    onChange={(e) => {
                      onUpdateAutomationSettings({ rentReminderDay: Number(e.target.value) });
                      setSavedNotice(
                        `Rent reminders scheduled for the ${formatOrdinalDay(Number(e.target.value))} of every month.`
                      );
                    }}
                    className="w-full h-11 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[14.5px] font-semibold text-[#111827] outline-none"
                  >
                    {REMINDER_DAY_OPTIONS.map((day) => (
                      <option key={day} value={day}>
                        {formatOrdinalDay(day)} of each month
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="text-sm font-semibold text-[#5A6072] mb-2">
                    Send via
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      aria-pressed={auto.reminderChannels.whatsapp}
                      onClick={() => handleToggleChannel('whatsapp')}
                      className={`min-h-[44px] px-3 rounded-md border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        auto.reminderChannels.whatsapp
                          ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                          : 'bg-[#F5F5F8] border-[#D4D0DE] text-[#5A6072] hover:text-[#111827]'
                      }`}
                    >
                      <MessageCircle
                        strokeWidth={1.75}
                        className={`w-4 h-4 shrink-0 ${
                          auto.reminderChannels.whatsapp ? 'text-[#FFD601]' : 'text-[#5A6072]'
                        }`}
                      />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={auto.reminderChannels.email}
                      onClick={() => handleToggleChannel('email')}
                      className={`min-h-[44px] px-3 rounded-md border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        auto.reminderChannels.email
                          ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                          : 'bg-[#F5F5F8] border-[#D4D0DE] text-[#5A6072] hover:text-[#111827]'
                      }`}
                    >
                      <Mail
                        strokeWidth={1.75}
                        className={`w-4 h-4 shrink-0 ${
                          auto.reminderChannels.email ? 'text-[#FFD601]' : 'text-[#5A6072]'
                        }`}
                      />
                      <span>Email</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={auto.reminderChannels.sms}
                      onClick={() => handleToggleChannel('sms')}
                      className={`min-h-[44px] px-3 rounded-md border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        auto.reminderChannels.sms
                          ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                          : 'bg-[#F5F5F8] border-[#D4D0DE] text-[#5A6072] hover:text-[#111827]'
                      }`}
                    >
                      <Smartphone
                        strokeWidth={1.75}
                        className={`w-4 h-4 shrink-0 ${
                          auto.reminderChannels.sms ? 'text-[#FFD601]' : 'text-[#5A6072]'
                        }`}
                      />
                      <span>SMS</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Auto-send monthly invoices */}
          <div className="p-5 lg:px-6 lg:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111827]">Auto-send invoices</div>
              <p className="text-sm text-[#5A6072] mt-0.5">
                Email monthly rent bills with EFT reference
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {auto.autoInvoiceEnabled && (
                <>
                  <label htmlFor="settings-invoice-day" className="sr-only">
                    Monthly invoice day
                  </label>
                  <select
                    id="settings-invoice-day"
                    value={auto.autoInvoiceDay}
                    onChange={(e) =>
                      onUpdateAutomationSettings({ autoInvoiceDay: Number(e.target.value) })
                    }
                    className="h-9 px-3 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] text-sm font-semibold text-[#111827]"
                  >
                    {INVOICE_DAY_OPTIONS.map((day) => (
                      <option key={day} value={day}>
                        On the {formatOrdinalDay(day)}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <ToggleSwitch
                checked={auto.autoInvoiceEnabled}
                label="Toggle auto-send monthly rent invoices"
                onToggle={() =>
                  onUpdateAutomationSettings({ autoInvoiceEnabled: !auto.autoInvoiceEnabled })
                }
              />
            </div>
          </div>

          {/* 3. Overdue rent follow-up */}
          <div className="p-5 lg:px-6 lg:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111827]">Late rent follow-up</div>
              <p className="text-sm text-[#5A6072] mt-0.5">
                Nudge unpaid tenants after the 1st
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {auto.lateFollowUpEnabled && (
                <>
                  <label htmlFor="settings-late-days" className="sr-only">
                    Overdue follow-up days
                  </label>
                  <select
                    id="settings-late-days"
                    value={auto.lateFollowUpDays}
                    onChange={(e) =>
                      onUpdateAutomationSettings({ lateFollowUpDays: Number(e.target.value) })
                    }
                    className="h-9 px-3 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] text-sm font-semibold text-[#111827]"
                  >
                    {LATE_FOLLOWUP_OPTIONS.map((days) => (
                      <option key={days} value={days}>
                        {days} days late
                      </option>
                    ))}
                  </select>
                </>
              )}
              <ToggleSwitch
                checked={auto.lateFollowUpEnabled}
                label="Toggle overdue payment follow-up"
                onToggle={() =>
                  onUpdateAutomationSettings({ lateFollowUpEnabled: !auto.lateFollowUpEnabled })
                }
              />
            </div>
          </div>

          {/* 4. Lease expiry warning */}
          <div className="p-5 lg:px-6 lg:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111827]">Lease renewal notice</div>
              <p className="text-sm text-[#5A6072] mt-0.5">
                Alert before a lease expires
              </p>
            </div>
            <select
              aria-label="Lease renewal notice window"
              value={auto.leaseRenewalNoticeDays}
              onChange={(e) =>
                onUpdateAutomationSettings({ leaseRenewalNoticeDays: Number(e.target.value) })
              }
              className="h-9 px-3 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] text-sm font-semibold text-[#111827] shrink-0"
            >
              {LEASE_RENEWAL_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {days} days before
                </option>
              ))}
            </select>
          </div>

          {/* 5. Receipt upload alerts */}
          <div className="p-5 lg:px-6 lg:py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111827] inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#142B6F] shrink-0" />
                <span>Proof of payment alerts</span>
              </div>
              <p className="text-sm text-[#5A6072] mt-0.5">
                Notify when a tenant uploads proof of payment
              </p>
            </div>
            <ToggleSwitch
              checked={auto.notifyOnReceiptUpload}
              label="Toggle proof of payment upload alerts"
              onToggle={() =>
                onUpdateAutomationSettings({
                  notifyOnReceiptUpload: !auto.notifyOnReceiptUpload,
                })
              }
            />
          </div>

          {/* 6. Flag repeat repairs */}
          <div className="p-5 lg:px-6 lg:py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111827]">Flag repeat repairs</div>
              <p className="text-sm text-[#5A6072] mt-0.5">
                Highlight recurring unit issues
              </p>
            </div>
            <ToggleSwitch
              checked={auto.flagRecurringMaintenance}
              label="Toggle recurring maintenance alerts"
              onToggle={() =>
                onUpdateAutomationSettings({
                  flagRecurringMaintenance: !auto.flagRecurringMaintenance,
                })
              }
            />
          </div>
        </div>
      </section>
      )}

      {/* =====================================================================
          TAB 2: RECEIVING BANK ACCOUNTS & PROPERTY ROUTING — SIDE-BY-SIDE
         ===================================================================== */}
      {settingsTab === 'banks' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6">
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-md bg-[#EEF1F9] flex items-center justify-center shrink-0">
                  <BankIcon active className="w-5 h-5 text-[#142B6F]" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-[#111827]">
                    Receiving accounts ({state.bankAccounts.length})
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm((prev) => !prev);
                  setFormError('');
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <QuickPlusIcon className="w-4 h-4" />
                <span>{showAddForm ? 'Close' : 'Add account'}</span>
              </button>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleAddAccount}
                className="p-6 bg-[#F9F8FB] border-b border-[#EFEDF4] space-y-4"
              >
                <h3 className="text-base font-bold text-[#111827]">New bank account</h3>
                {formError && (
                  <div role="alert" className="text-sm font-semibold text-[#991B1B]">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="bank-label" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Nickname
                    </label>
                    <input
                      id="bank-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g. Sandton Trust"
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[14.5px] outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bank-name" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Bank
                    </label>
                    <select
                      id="bank-name"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[14.5px] outline-none"
                    >
                      {SA_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="bank-holder" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Account holder
                    </label>
                    <input
                      id="bank-holder"
                      type="text"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder="Name or entity"
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[14.5px] outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bank-number" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Account number
                    </label>
                    <input
                      id="bank-number"
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="6204 8810 2231"
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] font-mono text-[14.5px] tabular-nums outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bank-branch" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Branch code
                    </label>
                    <input
                      id="bank-branch"
                      type="text"
                      value={branchCode}
                      onChange={(e) => setBranchCode(e.target.value)}
                      placeholder="250655"
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] font-mono text-[14.5px] tabular-nums outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bank-type" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                      Account type
                    </label>
                    <select
                      id="bank-type"
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value)}
                      className="w-full h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-[14.5px] outline-none"
                    >
                      <option value="Business Cheque Account">Business Cheque</option>
                      <option value="Business Current Account">Business Current</option>
                      <option value="Private Savings Account">Savings</option>
                      <option value="Trust Account">Trust Account</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-bold cursor-pointer"
                >
                  Save account
                </button>
              </form>
            )}

            <div className="divide-y divide-[#EFEDF4]">
              {state.bankAccounts.map((acc) => {
                const linkedProps = state.properties.filter((p) => p.bankAccountId === acc.id);
                return (
                  <div
                    key={acc.id}
                    className="px-6 py-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] sm:text-base font-bold text-[#111827]">
                        {acc.label}{' '}
                        <span className="font-normal text-[#5A6072]">· {acc.bankName}</span>
                      </div>
                      <div className="text-sm text-[#5A6072] mt-0.5 font-mono tabular-nums">
                        {maskBankAccountNumber(acc.accountNumber)} · {linkedProps.length}{' '}
                        {linkedProps.length === 1 ? 'property' : 'properties'}
                      </div>
                    </div>

                    {state.bankAccounts.length > 1 && linkedProps.length === 0 && (
                      <button
                        type="button"
                        onClick={() => onRemoveBankAccount(acc.id)}
                        className="text-sm font-semibold text-[#991B1B] hover:underline cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="lg:col-span-6">
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFEDF4]">
              <h2 className="text-lg font-bold text-[#111827]">Bank per property</h2>
            </div>
            <div className="divide-y divide-[#EFEDF4]">
              {state.properties.map((prop) => (
                <div
                  key={prop.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="text-[15px] font-bold text-[#111827] truncate">{prop.name}</div>
                  <label htmlFor={`settings-prop-bank-${prop.id}`} className="sr-only">
                    Receiving bank account for {prop.name}
                  </label>
                  <select
                    id={`settings-prop-bank-${prop.id}`}
                    value={prop.bankAccountId}
                    onChange={(e) => {
                      onAssignPropertyBank(prop.id, e.target.value);
                      setSavedNotice(`Updated bank account for ${prop.name}.`);
                    }}
                    className="h-9 px-3 rounded-md border border-[#D4D0DE] bg-[#F5F5F8] text-sm font-semibold text-[#111827] sm:w-56"
                  >
                    {state.bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label} ({acc.bankName.split(' ')[0]} •••• {acc.accountNumber.slice(-4)})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
      )}

      {/* =====================================================================
          TAB 3: ADD-ONS & LANDLORD PROFILE — SIDE-BY-SIDE
         ===================================================================== */}
      {settingsTab === 'preferences' && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFEDF4]">
              <h2 className="text-lg font-bold text-[#111827]">
                Add-ons
              </h2>
            </div>
            <div className="divide-y divide-[#EFEDF4]">
              <div className="px-6 py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[#111827]">
                    Ozow Instant EFT
                  </div>
                  <div className="text-sm text-[#5A6072] mt-0.5">
                    Optional instant bank links
                  </div>
                </div>
                <ToggleSwitch
                  checked={channels.ozowEnabled}
                  label="Toggle Ozow Instant EFT"
                  onToggle={() => onTogglePaymentChannel('ozowEnabled')}
                />
              </div>

              <div className="px-6 py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[#111827]">
                    Xero CSV Format
                  </div>
                  <div className="text-sm text-[#5A6072] mt-0.5">
                    Ready for Xero import
                  </div>
                </div>
                <ToggleSwitch
                  checked={channels.xeroExportFormat}
                  label="Toggle Xero Accounting CSV Format"
                  onToggle={() => onTogglePaymentChannel('xeroExportFormat')}
                />
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 space-y-1.5">
            <h2 className="text-lg font-bold text-[#111827]">Profile</h2>
            <div className="text-[15px] font-semibold text-[#111827] pt-1">{state.landlordName}</div>
            <div className="text-sm text-[#5A6072]">{state.landlordEmail}</div>
            <div className="text-sm text-[#5A6072] font-mono tabular-nums">
              {maskPhoneNumber(state.landlordPhone)}
            </div>
          </section>
      </div>
      )}
    </div>
  );
}
