import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardList, MoreVertical } from 'lucide-react';
import { AuditEvent, EnterpriseState } from '../enterprise/types';
import { ManagedEmployee } from './employeeAccess';
import { HomeAgenticAssistant } from './HomeAgenticAssistant';
import {
  FoundationSectionId,
  FoundationTask,
  ImportantDateItem,
} from './navigation';
import {
  DueDateTag,
  FoundationCard,
  FoundationFooter,
  ImportantDateRow,
} from './ReusableCards';

interface HomeViewProps {
  greeting: string;
  roleScopeLabel?: string;
  activeEmployee: ManagedEmployee;
  enterpriseState: EnterpriseState;
  tasks: FoundationTask[];
  importantDates: ImportantDateItem[];
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
  onToggleTask: (taskId: string) => void;
  onRecordAuditEvent?: (event: AuditEvent) => void;
}

export function HomeView({
  greeting,
  roleScopeLabel,
  activeEmployee,
  enterpriseState,
  tasks,
  importantDates,
  onNavigate,
  onToggleTask,
  onRecordAuditEvent,
}: HomeViewProps) {
  const [todoMenuOpen, setTodoMenuOpen] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const todoMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (todoMenuRef.current && !todoMenuRef.current.contains(e.target as Node)) {
        setTodoMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayedTasks = showCompleted
    ? tasks.slice(0, 5)
    : tasks.filter((t) => !t.completed).slice(0, 4);

  return (
    <div className="h-full overflow-y-auto bg-[#F5F6F8]">
      {/* Exact Uploaded Brand Hero Banner — Edge-to-Edge Seamless Golden Yellow */}
      <div
        data-testid="home-hero-banner"
        className="w-full overflow-hidden bg-[#FCBE05]"
      >
        <div className="mx-auto flex max-w-[1380px] items-center justify-center px-3 sm:px-0">
          <img
            src="/assets/aistudio/7BF838F9-3FF6-45B0-B960-728D20CB22D1_8395523f.png"
            alt="Where CLARITY meets POSSIBILITY."
            className="h-[144px] w-auto max-w-full object-contain sm:h-[186px] lg:h-[214px] sm:[mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]"
          />
        </div>
      </div>

      {/* Centered Welcome & Agentic Property Assistant */}
      <div className="mx-auto max-w-[1060px] px-4 pt-8 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1
            data-testid="home-login-greeting"
            className="font-display text-[28px] font-bold tracking-tight text-[#FCBE05] sm:text-[30px]"
          >
            {greeting}
          </h1>
          <p
            data-testid="home-assistant-subtitle"
            className="mt-1.5 text-[13.5px] font-medium text-[#5B6777]"
          >
            Ask anything about your properties, or tell Lantenn what to handle for you.
          </p>
          {roleScopeLabel && (
            <p
              data-testid="employee-home-scope"
              className="mt-1 text-[12px] font-medium text-[#7C8798]"
            >
              {roleScopeLabel}
            </p>
          )}

          <div className="mt-5">
            <HomeAgenticAssistant
              enterpriseState={enterpriseState}
              activeEmployee={activeEmployee}
              onNavigate={onNavigate}
              onRecordAuditEvent={onRecordAuditEvent}
            />
          </div>
        </div>

        {/* Clean 2-Column Home Grid: Date & To Do + Important Dates */}
        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* Left Card: Date & To Do */}
          <FoundationCard>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[20px] font-bold tracking-tight text-[#1D2533]">
                Friday 25 December 2026
              </h2>

              <div ref={todoMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setTodoMenuOpen((o) => !o)}
                  aria-label="To Do options"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5B6777] hover:bg-[#F5F6F8] hover:text-[#1D2533]"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
                {todoMenuOpen && (
                  <div className="flyout-shadow absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-xl border border-[#DCE1E8] bg-white py-1.5 text-left">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCompleted((s) => !s);
                        setTodoMenuOpen(false);
                      }}
                      className="block w-full px-4 py-2 text-[13px] font-medium text-[#1D2533] hover:bg-[#F5F6F8]"
                    >
                      {showCompleted ? 'Hide completed' : 'Show completed'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('tasks', 'pending');
                        setTodoMenuOpen(false);
                      }}
                      className="block w-full px-4 py-2 text-[13px] font-medium text-[#1D2533] hover:bg-[#F5F6F8]"
                    >
                      Open Task Centre
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2 text-[14px] font-bold text-[#1D2533]">
              <ClipboardList className="h-4 w-4 text-[#333F4F]" strokeWidth={1.8} />
              <span>To Do</span>
            </div>

            <div className="mt-5 space-y-5">
              {displayedTasks.length === 0 ? (
                <div className="rounded-xl bg-[#F8F9FB] px-4 py-8 text-center">
                  <p className="text-[14px] font-semibold text-[#1D2533]">
                    You&apos;re all caught up for today.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks', 'completed')}
                    className="mt-2 text-[13px] font-semibold text-[#142B6F] hover:underline"
                  >
                    View completed tasks
                  </button>
                </div>
              ) : (
                displayedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="group -mx-2 flex items-start gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-[#F8F9FB]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={task.completed ? 'Mark pending' : 'Mark complete'}
                      className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        task.completed
                          ? 'border-[#16A34A] bg-[#16A34A] text-white'
                          : 'border-[#CBD5E1] bg-white opacity-60 hover:border-[#142B6F] group-hover:opacity-100'
                      }`}
                    >
                      {task.completed && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate(task.section, task.subView)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <DueDateTag label={task.dueDate} />
                      <div
                        className={`mt-1.5 text-[14px] leading-snug ${
                          task.completed
                            ? 'text-[#7C8798] line-through'
                            : 'text-[#1D2533] group-hover:text-[#142B6F]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="mt-1 text-[12px] text-[#7C8798]">
                        {task.sourceLabel} · {task.relativeTime}
                      </div>
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 border-t border-[#E8ECF2] pt-4">
              <button
                type="button"
                onClick={() => onNavigate('tasks', 'pending')}
                className="text-[13px] font-semibold text-[#142B6F] hover:underline"
              >
                View all tasks in Task Centre
              </button>
            </div>
          </FoundationCard>

          {/* Right Card: Important Dates */}
          <FoundationCard>
            <h2 className="font-display text-[17px] font-bold text-[#1D2533]">
              Important Dates
            </h2>

            <div className="mt-3 space-y-1">
              {importantDates.map((item) => (
                <ImportantDateRow
                  key={item.id}
                  item={item}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </FoundationCard>
        </div>
      </div>

      <FoundationFooter />
    </div>
  );
}
