import React from 'react';
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, HelpCircle } from 'lucide-react';

export type TargetStatus = 'within' | 'above' | 'below' | 'unconfigured' | 'empty';

interface StatusBadgeProps {
  status: TargetStatus;
  label: string;
  size?: 'sm' | 'lg';
}

export function getTargetStatusForValue(
  glucoseMgdl: number | null | undefined,
  lowMgdl: number | null,
  highMgdl: number | null
): TargetStatus {
  if (glucoseMgdl === null || glucoseMgdl === undefined || Number.isNaN(glucoseMgdl)) return 'empty';
  if (lowMgdl === null || highMgdl === null || lowMgdl >= highMgdl) return 'unconfigured';
  if (glucoseMgdl < lowMgdl) return 'below';
  if (glucoseMgdl > highMgdl) return 'above';
  return 'within';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, size = 'sm' }) => {
  const styles: Record<TargetStatus, { bg: string; text: string; border: string; Icon: React.ElementType }> = {
    within: {
      bg: 'bg-[#F0FDFA]',
      text: 'text-[#0F766E]',
      border: 'border-[#99F6E4]',
      Icon: CheckCircle2,
    },
    above: {
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#B45309]',
      border: 'border-[#FDE68A]',
      Icon: ArrowUpCircle,
    },
    below: {
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#DC2626]',
      border: 'border-[#FECACA]',
      Icon: ArrowDownCircle,
    },
    unconfigured: {
      bg: 'bg-[#F8FAFC]',
      text: 'text-[#475569]',
      border: 'border-[#E2E8F0]',
      Icon: HelpCircle,
    },
    empty: {
      bg: 'bg-[#F8FAFC]',
      text: 'text-[#64748B]',
      border: 'border-[#E2E8F0]',
      Icon: HelpCircle,
    },
  };

  const { bg, text, border, Icon } = styles[status];

  if (size === 'lg') {
    return (
      <div
        className={`inline-flex items-center gap-3 rounded-2xl border px-5 py-3.5 ${bg} ${text} ${border}`}
      >
        <Icon className="h-7 w-7 shrink-0" aria-hidden="true" />
        <span className="text-base font-semibold sm:text-lg">{label}</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${bg} ${text} ${border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
