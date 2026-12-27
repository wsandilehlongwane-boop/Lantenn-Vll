import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AuditEvent, EnterpriseState } from '../enterprise/types';
import { ManagedEmployee } from './employeeAccess';
import {
  AssistantBackendAdapter,
  AssistantRecordLink,
  AssistantSessionContext,
  AssistantTurn,
  buildEnterpriseAuditEvent,
  createMockAssistantAdapter,
  processHomeAssistantInput,
} from './homeAssistantEngine';
import { FoundationSectionId } from './navigation';

interface HomeAgenticAssistantProps {
  enterpriseState: EnterpriseState;
  activeEmployee: ManagedEmployee;
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
  onRecordAuditEvent?: (event: AuditEvent) => void;
  backendAdapter?: AssistantBackendAdapter;
}

interface QuickSuggestionOption {
  id: string;
  label: string;
  prompt: string;
}

const TYPEWRITER_PROMPTS: string[] = [
  "What's the update on maintenance?",
  "Which tenants haven't paid rent?",
  'Which leases need renewals?',
  'Send payment reminders to outstanding tenants',
  "What's happening with Unit 12's maintenance?",
];

const TYPEWRITER_TYPE_MS = 40;
const TYPEWRITER_DELETE_MS = 20;
const TYPEWRITER_HOLD_MS = 5200; // Stay visible for >= 5 seconds before cycling

const QUICK_SUGGESTION_OPTIONS: QuickSuggestionOption[] = [
  {
    id: 'maintenance-summary',
    label: 'Maintenance',
    prompt: "What's the update on maintenance?",
  },
  {
    id: 'unpaid-rent',
    label: 'Unpaid rent',
    prompt: "Which tenants haven't paid rent this month?",
  },
  {
    id: 'expiring-leases',
    label: 'Leases needing renewal',
    prompt: 'Which leases need renewals?',
  },
  {
    id: 'payment-reminders',
    label: 'Send rent reminders',
    prompt: 'Send payment reminders to outstanding tenants.',
  },
];

function getDetailedPageLabel(section: FoundationSectionId, subView?: string): string {
  if (section === 'payments') {
    if (subView === 'arrears') return 'Go to Arrears';
    if (subView === 'reconciliation') return 'Go to Reconciliation';
    return 'Go to Finance';
  }
  if (section === 'maintenance') {
    if (subView === 'approvals') return 'Go to Quote Approvals';
    return 'Go to Maintenance';
  }
  if (section === 'tenants') {
    if (subView === 'leases') return 'Go to Leases';
    return 'Go to Tenants';
  }
  if (section === 'buildings') {
    if (subView === 'units') return 'Go to Units';
    return 'Go to Buildings';
  }
  if (section === 'reports') return 'Go to Reports';
  if (section === 'notices') return 'Go to Notices';
  return 'View details';
}

function getUniqueDetailLinks(records: AssistantRecordLink[]): Array<{
  key: string;
  label: string;
  section: FoundationSectionId;
  subView?: string;
}> {
  const seen = new Set<string>();
  const links: Array<{
    key: string;
    label: string;
    section: FoundationSectionId;
    subView?: string;
  }> = [];

  for (const rec of records) {
    const key = `${rec.section}:${rec.subView ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      links.push({
        key,
        label: getDetailedPageLabel(rec.section, rec.subView),
        section: rec.section,
        subView: rec.subView,
      });
    }
  }
  return links;
}

export function HomeAgenticAssistant({
  enterpriseState,
  activeEmployee,
  onNavigate,
  onRecordAuditEvent,
  backendAdapter,
}: HomeAgenticAssistantProps) {
  const adapter = useMemo(
    () => backendAdapter ?? createMockAssistantAdapter(),
    [backendAdapter]
  );

  const [inputValue, setInputValue] = useState('');
  const [activeTurn, setActiveTurn] = useState<AssistantTurn | null>(null);
  const [sessionContext, setSessionContext] = useState<AssistantSessionContext>({});
  const [isThinking, setIsThinking] = useState(false);
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [draftText, setDraftText] = useState('');

  // Typewriter animation state for search bar placeholder
  const [promptIdx, setPromptIdx] = useState(0);
  const [typedText, setTypedText] = useState(TYPEWRITER_PROMPTS[0]);
  const [phase, setPhase] = useState<'holding' | 'deleting' | 'typing'>('holding');

  const mainInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputValue.length > 0) return;

    const fullPrompt = TYPEWRITER_PROMPTS[promptIdx];
    let timer: number;

    if (phase === 'typing') {
      if (typedText.length < fullPrompt.length) {
        timer = window.setTimeout(() => {
          setTypedText(fullPrompt.slice(0, typedText.length + 1));
        }, TYPEWRITER_TYPE_MS);
      } else {
        setPhase('holding');
        return;
      }
    } else if (phase === 'holding') {
      timer = window.setTimeout(() => {
        setPhase('deleting');
      }, TYPEWRITER_HOLD_MS);
    } else {
      if (typedText.length > 0) {
        timer = window.setTimeout(() => {
          setTypedText(typedText.slice(0, -1));
        }, TYPEWRITER_DELETE_MS);
      } else {
        setPromptIdx((i) => (i + 1) % TYPEWRITER_PROMPTS.length);
        setPhase('typing');
        return;
      }
    }

    return () => window.clearTimeout(timer);
  }, [inputValue.length, phase, promptIdx, typedText]);

  const submitInstruction = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isThinking) return;

    setInputValue('');
    setIsThinking(true);
    setIsEditingDraft(false);

    window.setTimeout(() => {
      const { turn, nextContext } = processHomeAssistantInput({
        state: enterpriseState,
        actor: activeEmployee,
        rawInput: trimmed,
        context: sessionContext,
      });

      setActiveTurn(turn);
      setSessionContext(nextContext);
      setDraftText(turn.proposedAction?.draftMessage ?? '');
      setIsThinking(false);
    }, 160);
  };

  const handleMainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const textToRun = inputValue.trim() || TYPEWRITER_PROMPTS[promptIdx];
    submitInstruction(textToRun);
  };

  const handleConfirmAction = async () => {
    if (!activeTurn?.proposedAction) return;

    const proposal = activeTurn.proposedAction;
    const finalMessage = draftText || proposal.draftMessage;

    setIsEditingDraft(false);
    setActiveTurn((prev) =>
      prev?.proposedAction
        ? {
            ...prev,
            proposedAction: {
              ...prev.proposedAction,
              draftMessage: finalMessage,
              status: 'executing',
              errorMessage: undefined,
            },
          }
        : prev
    );

    await new Promise((resolve) => window.setTimeout(resolve, 320));

    const result = await adapter.executeAction(proposal, activeEmployee, finalMessage);
    const nowLabel = new Date().toLocaleTimeString('en-ZA', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    if (result.ok) {
      setActiveTurn((prev) =>
        prev?.proposedAction
          ? {
              ...prev,
              proposedAction: {
                ...prev.proposedAction,
                draftMessage: finalMessage,
                status: 'executed',
                executionResult: {
                  timestamp: nowLabel,
                  summary: result.summary,
                  auditRef: result.auditRef,
                  isSimulated: result.isSimulated,
                  details: result.details,
                },
              },
            }
          : prev
      );

      onRecordAuditEvent?.(
        buildEnterpriseAuditEvent({
          actor: activeEmployee,
          proposal,
          auditRef: result.auditRef,
          outcomeSummary: result.summary,
        })
      );
    } else {
      setActiveTurn((prev) =>
        prev?.proposedAction
          ? {
              ...prev,
              proposedAction: {
                ...prev.proposedAction,
                status: 'failed',
                errorMessage: result.errorMessage || result.summary,
              },
            }
          : prev
      );
    }
  };

  const handleCancelAction = () => {
    setIsEditingDraft(false);
    setActiveTurn((prev) =>
      prev?.proposedAction
        ? {
            ...prev,
            proposedAction: {
              ...prev.proposedAction,
              status: 'cancelled',
            },
          }
        : prev
    );
  };

  const handleCloseAnswer = () => {
    setActiveTurn(null);
    setSessionContext({});
    setIsEditingDraft(false);
    mainInputRef.current?.focus();
  };

  const showAnswerCard = Boolean(activeTurn) || isThinking;
  const proposal = activeTurn?.proposedAction;
  const detailLinks = activeTurn ? getUniqueDetailLinks(activeTurn.records) : [];

  return (
    <div className="mx-auto w-full max-w-[660px]" data-testid="home-agentic-assistant">
      {/* Sleek Iconless Pill Search Bar with Typewriter Suggestions & Identical Brand Yellow Arrow Button */}
      <form
        onSubmit={handleMainSubmit}
        role="search"
        aria-label="Lantenn property assistant"
        className="relative mx-auto flex w-full items-center gap-2 rounded-full border border-[#E2E7EE] bg-white py-1.5 pl-5 pr-1.5 shadow-[0_4px_20px_rgba(20,43,111,0.06)] transition-all duration-200 focus-within:border-[#FCBE05] focus-within:shadow-[0_8px_28px_rgba(20,43,111,0.09)] sm:py-2 sm:pl-6 sm:pr-2"
      >
        <div className="relative min-w-0 flex-1">
          {inputValue.length === 0 && (
            <div
              aria-hidden="true"
              data-testid="assistant-typewriter-placeholder"
              className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap text-[15px] text-[#8A94A6]"
            >
              <span className="truncate">{typedText}</span>
              <span className="ml-0.5 inline-block h-[17px] w-[1.5px] shrink-0 animate-pulse bg-[#FCBE05]" />
            </div>
          )}
          <input
            ref={mainInputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            aria-label={TYPEWRITER_PROMPTS[promptIdx]}
            data-testid="assistant-main-input"
            className="w-full bg-transparent py-1.5 text-[16px] text-[#1D2533] focus:outline-none sm:text-[15px]"
          />
        </div>

        {inputValue.length > 0 && (
          <button
            type="button"
            onClick={() => setInputValue('')}
            aria-label="Clear search"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8A94A6] transition-colors hover:bg-[#F3F5F8] hover:text-[#1D2533]"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <button
          type="submit"
          disabled={isThinking}
          data-testid="assistant-submit-btn"
          aria-label="Ask Lantenn"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FCBE05] text-[#142B6F] shadow-[0_2px_8px_rgba(252,190,5,0.35)] transition-all duration-150 hover:bg-[#EAB000] active:scale-[0.97] disabled:opacity-60 sm:h-10 sm:w-10"
        >
          {isThinking ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#142B6F]" />
          ) : (
            <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
          )}
        </button>
      </form>

      {/* Clean Clickable Suggested Option Buttons (shown when no answer card is open) */}
      {!showAnswerCard && (
        <div
          data-testid="suggested-options-bar"
          className="mt-4 flex flex-wrap items-center justify-center gap-2"
        >
          {QUICK_SUGGESTION_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`suggested-option-${opt.id}`}
              onClick={() => submitInstruction(opt.prompt)}
              className="rounded-full border border-[#E2E7EE] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#333F4F] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all hover:border-[#FCBE05] hover:bg-[#FFFDF5] hover:text-[#1D2533] active:scale-[0.99]"
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Simple, Calm Single Answer Card (NOT a ChatGPT conversation display) */}
      {showAnswerCard && (
        <section
          aria-live="polite"
          data-testid="assistant-response-card"
          className="mt-4 rounded-2xl border border-[#E5E8EE] bg-white px-5 py-5 text-left shadow-[0_6px_24px_rgba(20,43,111,0.06)] sm:px-6"
        >
          {isThinking ? (
            <div
              data-testid="assistant-loading-state"
              className="flex items-center gap-2.5 py-1 text-[14px] text-[#5B6777]"
            >
              <Loader2 className="h-4 w-4 animate-spin text-[#142B6F]" />
              <span>Checking your portfolio…</span>
            </div>
          ) : activeTurn ? (
            <div data-testid={`assistant-turn-${activeTurn.mode}`}>
              {/* Top Row: Direct Headline + Quiet Dismiss */}
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-[16px] font-bold tracking-tight text-[#1D2533]">
                  {activeTurn.headline}
                </h2>
                <button
                  type="button"
                  data-testid="assistant-clear-session"
                  onClick={handleCloseAnswer}
                  aria-label="Close answer"
                  className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#8A94A6] transition-colors hover:bg-[#F3F5F8] hover:text-[#1D2533]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Permission Denied */}
              {activeTurn.mode === 'permission_denied' && (
                <div
                  role="alert"
                  data-testid="assistant-permission-denied"
                  className="mt-2.5 flex items-start gap-2 text-[14px] leading-relaxed text-[#78350F]"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                  <p>{activeTurn.summary}</p>
                </div>
              )}

              {/* Error */}
              {activeTurn.mode === 'error' && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 text-[14px] leading-relaxed text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{activeTurn.summary}</p>
                </div>
              )}

              {/* Concise Summary Answer */}
              {(activeTurn.mode === 'information' || activeTurn.mode === 'action') && (
                <>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#3A4658]">
                    {activeTurn.summary}
                  </p>

                  {/* Compact Scannable Summary Rows */}
                  {activeTurn.records.length > 0 && (
                    <ul className="mt-3.5 divide-y divide-[#F0F2F6] border-t border-[#F0F2F6]">
                      {activeTurn.records.slice(0, 4).map((rec) => (
                        <li key={rec.id}>
                          <button
                            type="button"
                            data-testid={`assistant-record-link-${rec.id}`}
                            onClick={() => onNavigate(rec.section, rec.subView)}
                            className="group flex w-full items-center justify-between gap-3 py-2 text-left text-[13.5px] transition-colors hover:text-[#142B6F]"
                          >
                            <span className="min-w-0 truncate">
                              <span className="font-medium text-[#1D2533] group-hover:text-[#142B6F]">
                                {rec.label}
                              </span>
                              {rec.status && (
                                <span className="ml-2 text-[12.5px] text-[#6B7280]">
                                  {rec.status}
                                </span>
                              )}
                            </span>
                            {rec.metric && (
                              <span className="shrink-0 text-[13px] font-medium text-[#1D2533] tabular-nums">
                                {rec.metric}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Simple Inline Confirmation when an Action was Requested */}
                  {proposal && (
                    <div
                      data-testid={`assistant-action-box-${proposal.status}`}
                      className="mt-4 rounded-xl bg-[#F8F9FB] p-3.5 ring-1 ring-[#EAECEF]"
                    >
                      <div className="text-[12px] font-medium text-[#5B6777]">
                        {proposal.recipientLabel}
                      </div>

                      {isEditingDraft ? (
                        <div className="mt-2">
                          <label htmlFor="edit-assistant-draft" className="sr-only">
                            Edit message
                          </label>
                          <textarea
                            id="edit-assistant-draft"
                            data-testid="assistant-edit-textarea"
                            rows={3}
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="w-full rounded-xl border border-[#142B6F]/35 bg-white px-3 py-2 text-[16px] leading-relaxed text-[#1D2533] focus:border-[#142B6F] focus:outline-none sm:text-[13.5px]"
                          />
                          <button
                            type="button"
                            data-testid="assistant-save-draft-btn"
                            onClick={() => setIsEditingDraft(false)}
                            className="mt-2 rounded-full border border-[#DCE1E8] bg-white px-3 py-1 text-[12px] font-semibold text-[#1D2533] hover:border-[#142B6F]"
                          >
                            Done editing
                          </button>
                        </div>
                      ) : (
                        <p
                          data-testid="assistant-draft-preview"
                          className="mt-2 rounded-lg bg-white px-3 py-2.5 text-[13.5px] leading-relaxed text-[#1D2533] ring-1 ring-[#EAECEF]"
                        >
                          &ldquo;{draftText || proposal.draftMessage}&rdquo;
                        </p>
                      )}

                      {proposal.status === 'awaiting_confirmation' && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="assistant-confirm-action-btn"
                            onClick={handleConfirmAction}
                            className="inline-flex items-center rounded-full bg-[#142B6F] px-4 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0C1A4B]"
                          >
                            {proposal.confirmLabel}
                          </button>
                          {proposal.editable && !isEditingDraft && (
                            <button
                              type="button"
                              data-testid="assistant-edit-action-btn"
                              onClick={() => setIsEditingDraft(true)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#DCE1E8] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#333F4F] transition-colors hover:border-[#142B6F]/40 hover:text-[#142B6F]"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid="assistant-cancel-action-btn"
                            onClick={handleCancelAction}
                            className="px-2 py-1.5 text-[12.5px] font-medium text-[#6B7280] transition-colors hover:text-[#1D2533]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      {proposal.status === 'executing' && (
                        <div
                          data-testid="assistant-action-executing"
                          className="mt-3 flex items-center gap-2 text-[12.5px] font-medium text-[#142B6F]"
                        >
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Sending…</span>
                        </div>
                      )}

                      {proposal.status === 'executed' && proposal.executionResult && (
                        <div
                          data-testid="assistant-action-executed"
                          className="mt-3 flex items-start gap-2 rounded-lg bg-[#F0FDF4] px-3 py-2 text-[12.5px] text-[#166534]"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                          <span>
                            {proposal.executionResult.summary}{' '}
                            <span className="text-[#15803D]/80">
                              (Preview · {proposal.executionResult.auditRef})
                            </span>
                          </span>
                        </div>
                      )}

                      {proposal.status === 'failed' && (
                        <div
                          role="alert"
                          data-testid="assistant-action-failed"
                          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[12.5px] text-[#991B1B]"
                        >
                          <span>{proposal.errorMessage}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingDraft(true);
                              setActiveTurn((prev) =>
                                prev?.proposedAction
                                  ? {
                                      ...prev,
                                      proposedAction: {
                                        ...prev.proposedAction,
                                        status: 'awaiting_confirmation',
                                        errorMessage: undefined,
                                      },
                                    }
                                  : prev
                              );
                            }}
                            className="font-semibold underline"
                          >
                            Edit &amp; retry
                          </button>
                        </div>
                      )}

                      {proposal.status === 'cancelled' && (
                        <p
                          data-testid="assistant-action-cancelled"
                          className="mt-2.5 text-[12.5px] text-[#6B7280]"
                        >
                          Cancelled — no message was sent.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Simple Footer: Smart Follow-up Nudge + Navigate to Detailed Page */}
                  {(detailLinks.length > 0 ||
                    activeTurn.followUpPrompt ||
                    activeTurn.followUpSuggestions.length > 0) && (
                    <div className="mt-4 border-t border-[#EEF1F5] pt-3.5">
                      {activeTurn.followUpPrompt && (
                        <p
                          data-testid="assistant-followup-prompt"
                          className="mb-2.5 text-[12.5px] text-[#5B6777]"
                        >
                          {activeTurn.followUpPrompt}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {detailLinks.map((link) => (
                          <button
                            key={link.key}
                            type="button"
                            data-testid={`assistant-detail-nav-${link.section}`}
                            onClick={() => onNavigate(link.section, link.subView)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#142B6F] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0C1A4B]"
                          >
                            <span>{link.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ))}
                        {activeTurn.followUpSuggestions.slice(0, 2).map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            data-testid="assistant-followup-suggestion"
                            onClick={() => submitInstruction(suggestion)}
                            className="rounded-full border border-[#E2E7EE] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#333F4F] transition-colors hover:border-[#FCBE05] hover:bg-[#FFFDF5] hover:text-[#1D2533]"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
