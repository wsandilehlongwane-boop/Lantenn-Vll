import React, { useMemo, useState } from 'react';
import { Megaphone, Send, Zap } from 'lucide-react';
import { PageHeader, SectionCard } from '../components/EnterpriseUI';
import { Announcement, EnterpriseState } from '../types';
import { buildEventNoticeDrafts } from '../workflowEngine';

export function AnnouncementsView({
  state,
  onSendAnnouncement,
}: {
  state: EnterpriseState;
  onSendAnnouncement: (input: {
    title: string;
    message: string;
    audience: Announcement['audience'];
    propertyId?: string;
    channel: Announcement['channel'];
    category: Announcement['category'];
  }) => void;
}) {
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const eventDrafts = useMemo(() => buildEventNoticeDrafts(state), [state]);

  const [audience, setAudience] = useState<Announcement['audience']>('All Tenants');
  const [propertyId, setPropertyId] = useState(state.properties[0]?.id ?? 'prop-1');
  const [channel, setChannel] = useState<Announcement['channel']>('WhatsApp & Email');
  const [category, setCategory] = useState<Announcement['category']>('Maintenance');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sentDraftIds, setSentDraftIds] = useState<Set<string>>(new Set());

  const activeTenants = state.tenants.filter((t) => t.status === 'Active' || t.status === 'Notice');
  const recipientCount =
    audience === 'All Tenants'
      ? activeTenants.length
      : audience === 'Overdue Tenants'
      ? activeTenants.filter((t) => t.accountBalance > 0).length
      : activeTenants.filter((t) => t.currentPropertyId === propertyId).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    onSendAnnouncement({
      title,
      message,
      audience,
      propertyId: audience === 'Specific Building' ? propertyId : undefined,
      channel,
      category,
    });
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Notices" subtitle={`${activeOrg.name} · Event-triggered & cohort communications`} />

      {/* 1. Event-Triggered Drafts Strip */}
      <div className="rounded-xl border border-[#F5B81D] bg-[#FFFDF5] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#B45309]" />
            <h2 className="text-xs font-bold uppercase tracking-[0.04em] text-[#101D35]">
              Event-Triggered Drafts Ready ({eventDrafts.length})
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#5F6B7A]">
            Derived from active maintenance, schedule & arrears cohorts
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {eventDrafts.map((draft) => {
            const alreadySent = sentDraftIds.has(draft.id);
            return (
              <div
                key={draft.id}
                className="flex flex-col justify-between rounded-xl border border-[#E6DFC5] bg-white p-3.5"
              >
                <div>
                  <span className="block text-[11px] font-semibold text-[#B45309]">
                    {draft.triggerLabel}
                  </span>
                  <h3 className="mt-1 text-xs font-bold text-[#101D35]">{draft.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5F6B7A]">
                    {draft.message}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-[#334155]">
                    {draft.propertyName ?? draft.audience} · {draft.recipientCount} recipients · {draft.channel}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-[#F1F4F8] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAudience(draft.audience);
                      if (draft.propertyId) setPropertyId(draft.propertyId);
                      setChannel(draft.channel);
                      setCategory(draft.category);
                      setTitle(draft.title);
                      setMessage(draft.message);
                    }}
                    className="h-7 flex-1 rounded-lg border border-[#DCE1EA] bg-white px-2.5 text-[11px] font-semibold text-[#101D35] hover:border-[#142B6F] cursor-pointer"
                  >
                    Edit Draft
                  </button>
                  <button
                    type="button"
                    disabled={alreadySent}
                    onClick={() => {
                      onSendAnnouncement({
                        title: draft.title,
                        message: draft.message,
                        audience: draft.audience,
                        propertyId: draft.audience === 'Specific Building' ? draft.propertyId : undefined,
                        channel: draft.channel,
                        category: draft.category,
                      });
                      setSentDraftIds((prev) => new Set(prev).add(draft.id));
                    }}
                    className="h-7 flex-1 rounded-lg bg-[#F5B81D] px-2.5 text-[11px] font-bold text-[#101D35] hover:bg-[#E5A80F] disabled:opacity-50 cursor-pointer"
                  >
                    {alreadySent ? 'Sent' : `Send (${draft.recipientCount})`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Composer + Sent Notices Log */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionCard title="Compose Notice">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Dynamic Recipient Cohort</label>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(['All Tenants', 'Specific Building', 'Overdue Tenants'] as const).map((aud) => (
                    <button
                      key={aud}
                      type="button"
                      onClick={() => setAudience(aud)}
                      className={`h-9 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        audience === aud
                          ? 'border-[#142B6F] bg-[#142B6F] text-white'
                          : 'border-[#DCE1EA] bg-white text-[#475467] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {aud === 'Specific Building'
                        ? 'Building'
                        : aud === 'Overdue Tenants'
                        ? 'Late Rent'
                        : 'All Active'}
                    </button>
                  ))}
                </div>
              </div>

              {audience === 'Specific Building' && (
                <div>
                  <label htmlFor="notice-building" className="block text-xs font-semibold text-[#334155]">
                    Building
                  </label>
                  <select
                    id="notice-building"
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DCE1EA] bg-white px-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                  >
                    {state.properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="notice-type" className="block text-xs font-semibold text-[#334155]">
                    Category
                  </label>
                  <select
                    id="notice-type"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Announcement['category'])}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DCE1EA] bg-white px-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                  >
                    <option>Maintenance</option>
                    <option>Water / Power</option>
                    <option>Rent Reminder</option>
                    <option>General Notice</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="notice-channel" className="block text-xs font-semibold text-[#334155]">
                    Channel
                  </label>
                  <select
                    id="notice-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as Announcement['channel'])}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DCE1EA] bg-white px-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                  >
                    <option>WhatsApp & Email</option>
                    <option>Email & SMS</option>
                    <option>SMS Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="notice-subject" className="block text-xs font-semibold text-[#334155]">
                  Subject
                </label>
                <input
                  id="notice-subject"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Scheduled lift service — Meridian Heights"
                  className="mt-1 h-10 w-full rounded-xl border border-[#DCE1EA] bg-white px-3.5 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="notice-body" className="block text-xs font-semibold text-[#334155]">
                  Message
                </label>
                <textarea
                  id="notice-body"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Concise operational notice for affected tenants..."
                  className="mt-1 w-full rounded-xl border border-[#DCE1EA] bg-white p-3.5 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!title.trim() || !message.trim()}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Send to {recipientCount} Tenant{recipientCount === 1 ? '' : 's'}
              </button>
            </form>
          </SectionCard>
        </div>

        <div className="lg:col-span-7">
          <SectionCard
            title={`Sent Notices (${(state.announcements ?? []).length})`}
            noPadding
          >
            <div className="divide-y divide-[#EEF1F6]">
              {(state.announcements ?? []).map((ann) => (
                <div key={ann.id} className="p-4 hover:bg-[#FAFBFD]">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#142B6F]">
                      <Megaphone className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#101D35]">{ann.title}</h3>
                        <span className="font-mono text-[11px] text-[#6B7686] tabular-nums">
                          {ann.sentAt}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">{ann.message}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#5F6B7A]">
                        <span className="font-semibold text-[#142B6F]">
                          {ann.propertyName ? ann.propertyName : ann.audience}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{ann.recipientCount} recipients</span>
                        <span>·</span>
                        <span>{ann.channel}</span>
                        <span>·</span>
                        <span>{ann.category}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
