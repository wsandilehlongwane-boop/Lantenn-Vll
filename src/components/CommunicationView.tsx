import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  ChevronRight,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  Send,
  Sun,
  X,
} from 'lucide-react';
import { MESSAGE_TEMPLATES } from '../data/seedData';
import { AutomationSettings, CommunicationTab, LantennState } from '../types/lantenn';

interface CommunicationViewProps {
  state: LantennState;
  activeTab: CommunicationTab;
  initialThreadTenantId?: string | null;
  onChangeTab: (tab: CommunicationTab) => void;
  onSendReply: (threadId: string, text: string) => void;
  onSimulateIncomingWhatsApp: (threadId: string, text: string) => void;
  onSendBroadcast: (data: { title: string; audiencePropertyId: string; body: string }) => void;
  onMarkThreadRead: (threadId: string) => void;
  onUpdateAutomationSettings: (patch: Partial<AutomationSettings>) => void;
}

const SAMPLE_TENANT_WHATSAPP_MESSAGES = [
  { label: 'Repair update', text: 'Hi, any update on my maintenance ticket?' },
  { label: 'Rent balance', text: 'What is my rent balance and EFT reference?' },
  { label: 'Lease end', text: 'When does my lease end and is my deposit safe?' },
  { label: 'Pet request', text: 'Hi Sandile, would you allow a small indoor dog in the flat?' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatShortTime(raw: string): string {
  if (raw.startsWith('Today · ')) return raw.replace('Today · ', '');
  if (raw.startsWith('Yesterday · ')) return 'Yesterday';
  if (raw.includes(' · ')) return raw.split(' · ')[0];
  return raw;
}

function formatMessageTime(raw: string): string {
  if (raw.includes(' · ')) return raw.split(' · ')[1] ?? raw;
  return raw;
}

export function CommunicationView({
  state,
  activeTab,
  initialThreadTenantId = null,
  onChangeTab,
  onSendReply,
  onSimulateIncomingWhatsApp,
  onSendBroadcast,
  onMarkThreadRead,
  onUpdateAutomationSettings,
}: CommunicationViewProps) {
  const initialThreadId =
    (initialThreadTenantId &&
      state.inboxThreads.find((t) => t.tenantId === initialThreadTenantId)?.id) ||
    state.inboxThreads[0]?.id ||
    null;

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(initialThreadId);
  // Master-detail on mobile: show list first unless jumped directly from a tenant's Message button
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(Boolean(initialThreadTenantId));
  const [replyText, setReplyText] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [simInput, setSimInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Announcements state
  const [mobileComposeOpen, setMobileComposeOpen] = useState(false);
  const [bcAudience, setBcAudience] = useState('all');
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcError, setBcError] = useState('');
  const [bcNotice, setBcNotice] = useState('');

  useEffect(() => {
    if (!initialThreadTenantId) return;
    const found = state.inboxThreads.find((t) => t.tenantId === initialThreadTenantId);
    if (found) {
      setSelectedThreadId(found.id);
      setMobileChatOpen(true);
    }
  }, [initialThreadTenantId, state.inboxThreads]);

  const tenantMap = new Map(state.tenants.map((t) => [t.id, t]));
  const propertyMap = new Map(state.properties.map((p) => [p.id, p]));

  const activeThread =
    state.inboxThreads.find((t) => t.id === selectedThreadId) ?? state.inboxThreads[0] ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread?.id, activeThread?.messages.length, mobileChatOpen]);

  const afterHoursActive = state.automationSettings.afterHoursModeActive;

  const toggleAfterHours = () => {
    onUpdateAutomationSettings({
      afterHoursModeActive: !afterHoursActive,
      afterHoursAutoReplyEnabled: true,
    });
  };

  const handleOpenThread = (threadId: string) => {
    setSelectedThreadId(threadId);
    setMobileChatOpen(true);
    setShowSimulator(false);
    setShowTemplates(false);
    const thread = state.inboxThreads.find((t) => t.id === threadId);
    if (thread?.unread) {
      onMarkThreadRead(threadId);
    }
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    onSendReply(activeThread.id, replyText.trim());
    setReplyText('');
    setShowTemplates(false);
  };

  const handleSimulateSubmit = (text: string) => {
    if (!activeThread || !text.trim()) return;
    onSimulateIncomingWhatsApp(activeThread.id, text.trim());
    setSimInput('');
  };

  const handleBroadcastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcBody.trim()) {
      setBcError('Add a title and message.');
      return;
    }
    onSendBroadcast({
      title: bcTitle.trim(),
      audiencePropertyId: bcAudience,
      body: bcBody.trim(),
    });
    setBcTitle('');
    setBcBody('');
    setBcError('');
    setMobileComposeOpen(false);
    setBcNotice('Announcement sent.');
  };

  const unreadCount = state.inboxThreads.filter((t) => t.unread || t.needsLandlordReply).length;
  const activeTenant = activeThread ? tenantMap.get(activeThread.tenantId) : undefined;
  const activeProperty = activeThread ? propertyMap.get(activeThread.propertyId) : undefined;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Minimal Header — hidden on mobile inside an open chat so the conversation owns the viewport */}
      {!(activeTab === 'inbox' && mobileChatOpen) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[#111827] leading-tight">
              Messages
            </h1>

            {activeTab === 'inbox' && (
              <button
                type="button"
                role="switch"
                aria-checked={afterHoursActive}
                onClick={toggleAfterHours}
                title={
                  afterHoursActive
                    ? 'Auto-replying to routine questions after hours'
                    : 'Turn on after-hours auto-reply'
                }
                className={`inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-md text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  afterHoursActive
                    ? 'bg-[#142B6F] text-[#FFD601]'
                    : 'bg-[#FFFFFF] border border-[#D4D0DE] text-[#111827] hover:border-[#142B6F]'
                }`}
              >
                {afterHoursActive ? (
                  <Moon strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                ) : (
                  <Sun strokeWidth={1.75} className="w-4 h-4 shrink-0 text-[#142B6F]" />
                )}
                <span>{afterHoursActive ? 'After-hours on' : 'After-hours'}</span>
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Message sections"
            className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'inbox'}
              onClick={() => onChangeTab('inbox')}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'inbox'
                  ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                  : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
              }`}
            >
              <span>Chats</span>
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-[4px] bg-[#FFD601] text-[#142B6F] text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'broadcasts'}
              onClick={() => {
                onChangeTab('broadcasts');
                setMobileChatOpen(false);
              }}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                activeTab === 'broadcasts'
                  ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                  : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
              }`}
            >
              Announcements
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 1: WHATSAPP CHATS — Single Unified Container, Zero Clutter
         ===================================================================== */}
      {activeTab === 'inbox' && (
        <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden flex flex-col lg:flex-row lg:h-[calc(100dvh-195px)] lg:min-h-[500px] lg:max-h-[700px]">
          {/* LEFT PANE: Clean Conversation List */}
          <section
            aria-label="Tenant conversations"
            className={`${
              mobileChatOpen ? 'hidden lg:flex' : 'flex'
            } lg:w-[330px] xl:w-[360px] lg:shrink-0 lg:border-r lg:border-[#EFEDF4] flex-col overflow-hidden`}
          >
            <div className="divide-y divide-[#F0F3F1] overflow-y-auto flex-1">
              {state.inboxThreads.map((thread) => {
                const tenant = tenantMap.get(thread.tenantId);
                const lastMsg = thread.messages[thread.messages.length - 1];
                const isSelected = activeThread?.id === thread.id;
                const tenantName = tenant?.fullName ?? 'Tenant';

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleOpenThread(thread.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center gap-3 ${
                      isSelected ? 'lg:bg-[#F5F9F6] bg-[#FFFFFF]' : 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    {/* Initials Avatar */}
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                        thread.needsLandlordReply
                          ? 'bg-[#FEF2F2] text-[#991B1B]'
                          : isSelected
                            ? 'lg:bg-[#142B6F] lg:text-[#FFD601] bg-[#EEF1F9] text-[#142B6F]'
                            : 'bg-[#EEF1F9] text-[#142B6F]'
                      }`}
                    >
                      {getInitials(tenantName)}
                    </div>

                    {/* 2-Line Scannable Thread Summary */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span className="text-[15px] sm:text-base font-bold text-[#111827] truncate">
                            {tenantName}
                          </span>
                          <span className="text-xs sm:text-[13px] text-[#6B7280] truncate shrink-0">
                            {thread.unitLabel}
                          </span>
                        </div>
                        <span className="text-xs text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
                          {formatShortTime(thread.lastUpdated)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-sm text-[#5A6072] truncate">
                          {lastMsg
                            ? `${lastMsg.sender === 'landlord' ? 'You: ' : ''}${lastMsg.text}`
                            : 'No messages yet'}
                        </p>

                        {thread.needsLandlordReply ? (
                          <span className="text-xs font-bold text-[#991B1B] whitespace-nowrap shrink-0">
                            Reply
                          </span>
                        ) : lastMsg?.sender === 'auto' ? (
                          <span className="text-xs font-semibold text-[#142B6F] whitespace-nowrap shrink-0">
                            Auto
                          </span>
                        ) : thread.unread ? (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#FFD601] shrink-0"
                            aria-label="Unread"
                          />
                        ) : null}
                      </div>
                    </div>

                    <ChevronRight className="w-5 h-5 text-[#B6C4BA] shrink-0 lg:hidden" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* RIGHT PANE: Calm Full-Height WhatsApp Chat */}
          <section
            aria-label="Active WhatsApp chat"
            className={`${
              mobileChatOpen ? 'flex' : 'hidden lg:flex'
            } flex-1 min-w-0 flex-col h-[calc(100dvh-165px)] min-h-[440px] lg:h-full bg-[#FFFFFF]`}
          >
            {activeThread ? (
              <>
                {/* Minimal Chat Header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFEDF4] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      aria-label="Back to chats"
                      className="lg:hidden w-9 h-9 rounded-md bg-[#F2F5F3] hover:bg-[#E4ECE6] text-[#142B6F] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowLeft strokeWidth={1.75} className="w-4 h-4" />
                    </button>

                    <div className="w-10 h-10 rounded-full bg-[#EEF1F9] text-[#142B6F] hidden sm:flex items-center justify-center text-sm font-bold shrink-0">
                      {getInitials(activeTenant?.fullName ?? 'Tenant')}
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-[#111827] truncate">
                        {activeTenant?.fullName ?? 'Tenant'}
                      </h2>
                      <p className="text-sm text-[#64766A] truncate">
                        {activeProperty?.name} · {activeThread.unitLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Mobile After-Hours Icon Toggle */}
                    <button
                      type="button"
                      onClick={toggleAfterHours}
                      aria-label={
                        afterHoursActive ? 'Turn off after-hours reply' : 'Turn on after-hours reply'
                      }
                      title={afterHoursActive ? 'After-hours on' : 'After-hours off'}
                      className={`lg:hidden w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                        afterHoursActive
                          ? 'bg-[#142B6F] text-[#FFD601]'
                          : 'bg-[#F2F5F3] text-[#5A6072]'
                      }`}
                    >
                      {afterHoursActive ? (
                        <Moon strokeWidth={1.75} className="w-4 h-4" />
                      ) : (
                        <Sun strokeWidth={1.75} className="w-4 h-4" />
                      )}
                    </button>

                    {/* Quiet Menu Button to Test Incoming WhatsApp */}
                    <button
                      type="button"
                      onClick={() => setShowSimulator((prev) => !prev)}
                      aria-label="Test incoming WhatsApp message"
                      title="Test incoming WhatsApp"
                      className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                        showSimulator
                          ? 'bg-[#FFD601] text-[#142B6F]'
                          : 'bg-[#F2F5F3] hover:bg-[#E4ECE6] text-[#5A6072]'
                      }`}
                    >
                      {showSimulator ? (
                        <X strokeWidth={1.75} className="w-4 h-4" />
                      ) : (
                        <MoreHorizontal strokeWidth={1.75} className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Collapsible Incoming WhatsApp Tester (Hidden by Default) */}
                {showSimulator && (
                  <div className="px-4 sm:px-5 py-3 bg-[#FFFDF2] border-b border-[#FFD601]/50 space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111827]">
                        Test incoming WhatsApp
                      </span>
                      <span className="text-xs text-[#5A6072]">
                        {afterHoursActive ? 'After-hours on' : 'Office hours'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SAMPLE_TENANT_WHATSAPP_MESSAGES.map((sample) => (
                        <button
                          key={sample.label}
                          type="button"
                          onClick={() => handleSimulateSubmit(sample.text)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D8E0DA] hover:border-[#142B6F] text-xs font-medium text-[#142B6F] cursor-pointer"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={simInput}
                        onChange={(e) => setSimInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSimulateSubmit(simInput);
                          }
                        }}
                        placeholder="Type a tenant message..."
                        className="flex-1 h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#D8E0DA] text-xs text-[#111827] outline-none focus:border-[#142B6F]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSimulateSubmit(simInput)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#142B6F] text-[#FFFFFF] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Receive
                      </button>
                    </div>
                  </div>
                )}

                {/* Airy Message Canvas */}
                <div className="flex-1 px-4 sm:px-6 py-4 space-y-3 overflow-y-auto bg-[#F6F6F6]">
                  {activeThread.messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center px-4">
                      <MessageCircle className="w-7 h-7 text-[#9BAEA1] mb-2" />
                      <p className="text-sm font-semibold text-[#111827]">No messages yet</p>
                      <p className="text-xs text-[#64766A] mt-0.5">
                        Replies go straight to {activeTenant?.fullName}&apos;s WhatsApp.
                      </p>
                    </div>
                  ) : (
                    activeThread.messages.map((msg) => {
                      const isLandlord = msg.sender === 'landlord';
                      const isAuto = msg.sender === 'auto';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isLandlord || isAuto ? 'items-end' : 'items-start'
                          }`}
                        >
                          {isAuto && (
                            <span className="text-xs font-semibold text-[#142B6F] mb-1 px-1">
                              Auto-reply
                            </span>
                          )}
                          <div
                            className={`max-w-[84%] sm:max-w-[74%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                              isLandlord
                                ? 'bg-[#142B6F] text-[#FFFFFF] rounded-br-sm'
                                : isAuto
                                  ? 'bg-[#EEF1F9] text-[#111827] rounded-br-sm'
                                  : 'bg-[#FFFFFF] text-[#111827] rounded-bl-sm shadow-[0_1px_2px_rgba(20,43,111,0.05)]'
                            }`}
                          >
                            {msg.text}
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs text-[#6B7280] tabular-nums mt-1 px-1">
                            <span>{formatMessageTime(msg.timestamp)}</span>
                            {(isLandlord || isAuto) && (
                              <CheckCheck
                                className="w-4 h-4 text-[#142B6F]"
                                aria-label="Delivered to WhatsApp"
                              />
                            )}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Optional Quick Replies Tray (Only shown when landlord taps +) */}
                {showTemplates && (
                  <div className="px-4 sm:px-5 py-2.5 border-t border-[#EFEDF4] bg-[#FAFBF9] flex items-center gap-2 overflow-x-auto shrink-0">
                    {MESSAGE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setReplyText(tpl.body);
                          setShowTemplates(false);
                        }}
                        className="min-h-[34px] px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] text-sm font-medium text-[#142B6F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {tpl.title}
                      </button>
                    ))}
                  </div>
                )}

                {/* Single Clean Bottom Composer */}
                <form
                  onSubmit={handleReplySubmit}
                  className="px-3.5 sm:px-5 py-3 border-t border-[#EFEDF4] bg-[#FFFFFF] flex items-center gap-2.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setShowTemplates((prev) => !prev)}
                    aria-label="Quick replies"
                    title="Quick replies"
                    className={`w-10 h-10 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      showTemplates
                        ? 'bg-[#142B6F] text-[#FFD601]'
                        : 'bg-[#F5F5F8] hover:bg-[#E4E1EC] text-[#142B6F]'
                    }`}
                  >
                    {showTemplates ? <X strokeWidth={1.75} className="w-5 h-5" /> : <Plus strokeWidth={1.75} className="w-5 h-5" />}
                  </button>

                  <label htmlFor="inbox-reply" className="sr-only">
                    Message on WhatsApp
                  </label>
                  <input
                    id="inbox-reply"
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Message on WhatsApp..."
                    className="flex-1 h-10 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[14.5px] text-[#111827] outline-none"
                  />

                  <button
                    type="submit"
                    aria-label="Send message"
                    className="w-10 h-10 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Send strokeWidth={1.75} className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-[#64766A]">
                Select a chat
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: ANNOUNCEMENTS — Clean & Minimal
         ===================================================================== */}
      {activeTab === 'broadcasts' && (
        <div className="space-y-3">
          {bcNotice && (
            <div
              role="status"
              className="px-4 py-3 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-xs sm:text-sm font-semibold text-[#111827] flex items-center justify-between gap-2"
            >
              <span>{bcNotice}</span>
              <button
                type="button"
                onClick={() => setBcNotice('')}
                className="text-xs font-bold text-[#142B6F] cursor-pointer"
              >
                Close
              </button>
            </div>
          )}

          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileComposeOpen((prev) => !prev)}
              className="w-full min-h-[40px] px-4 rounded-md bg-[#142B6F] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {mobileComposeOpen ? (
                <X strokeWidth={1.75} className="w-4 h-4 text-[#FFD601]" />
              ) : (
                <Plus strokeWidth={1.75} className="w-4 h-4 text-[#FFD601]" />
              )}
              <span>{mobileComposeOpen ? 'Cancel' : 'New announcement'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleBroadcastSubmit}
              className={`${
                mobileComposeOpen ? 'block' : 'hidden lg:block'
              } lg:col-span-5 bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 sm:p-6 space-y-4`}
            >
              <h2 className="text-lg font-bold text-[#111827]">New announcement</h2>

              {bcError && (
                <div role="alert" className="text-sm font-semibold text-[#991B1B]">
                  {bcError}
                </div>
              )}

              <div>
                <label htmlFor="bc-aud" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  To
                </label>
                <select
                  id="bc-aud"
                  value={bcAudience}
                  onChange={(e) => setBcAudience(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[14.5px] outline-none"
                >
                  <option value="all">All properties</option>
                  {state.properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bc-subject"
                  className="block text-sm font-semibold text-[#5A6072] mb-1.5"
                >
                  Title
                </label>
                <input
                  id="bc-subject"
                  type="text"
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  placeholder="Water shutdown notice"
                  className="w-full h-10 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[14.5px] outline-none"
                />
              </div>

              <div>
                <label htmlFor="bc-msg" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  Message
                </label>
                <textarea
                  id="bc-msg"
                  rows={3}
                  value={bcBody}
                  onChange={(e) => setBcBody(e.target.value)}
                  placeholder="Write your notice..."
                  className="w-full p-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[14.5px] outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[14.5px] font-semibold transition-colors cursor-pointer"
              >
                Send announcement
              </button>
            </form>

            <section className="lg:col-span-7 bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFEDF4]">
                <h2 className="text-lg font-bold text-[#111827]">Sent</h2>
              </div>
              <div className="divide-y divide-[#EFEDF4]">
                {state.broadcasts.map((bc) => (
                  <article key={bc.id} className="p-5 space-y-1.5">
                    <div className="text-sm text-[#64766A]">
                      {bc.audience} · {bc.sentAt}
                    </div>
                    <h3 className="text-base font-bold text-[#111827]">{bc.title}</h3>
                    <p className="text-sm sm:text-[15px] text-[#5A6072] leading-relaxed">{bc.body}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
