import { useEffect, useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';

interface RemindButtonProps {
  label: string;
  sentLabel?: string;
  reminded?: boolean;
  variant?: 'outline' | 'primary';
  className?: string;
  onRemind: () => void;
}

export function RemindButton({
  label,
  sentLabel = 'Sent',
  reminded = false,
  variant = 'outline',
  className = '',
  onRemind,
}: RemindButtonProps) {
  const timerRef = useRef<number | null>(null);
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    setJustSent(true);
    onRemind();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setJustSent(false);
    }, 1700);
  };

  const baseStyles =
    variant === 'primary'
      ? 'bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] font-bold border border-transparent'
      : reminded || justSent
        ? 'bg-[#EEF1F9] hover:bg-[#E5E8F5] text-[#142B6F] font-semibold border border-[#CBD3E8]'
        : 'bg-[#FFFFFF] hover:bg-[#F0EEF5] text-[#111827] font-semibold border border-[#D6D2DF]';

  const displayLabel = justSent ? sentLabel : reminded ? 'Reminded' : label;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-md text-sm transition-colors cursor-pointer whitespace-nowrap select-none ${baseStyles} ${className}`}
    >
      {justSent ? (
        <Check strokeWidth={2.25} className="w-3.5 h-3.5 text-[#142B6F] shrink-0" />
      ) : (
        <Send strokeWidth={1.75} className="w-3.5 h-3.5 text-[#142B6F] shrink-0" />
      )}
      <span>{displayLabel}</span>
    </button>
  );
}
