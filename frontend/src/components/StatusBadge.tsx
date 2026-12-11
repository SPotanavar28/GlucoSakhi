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
      bg: 'bg-[#EAF4F6]',
      text: 'text-[#2E7D8C]',
      border: 'border-[#BFE0E6]',
      Icon: CheckCircle2,
    },
    above: {
      bg: 'bg-[#FDF4E6]',
      text: 'text-[#A6651A]',
      border: 'border-[#F0D5AC]',
      Icon: ArrowUpCircle,
    },
    below: {
      bg: 'bg-[#FCEEEE]',
      text: 'text-[#B54949]',
      border: 'border-[#F2C6C6]',
      Icon: ArrowDownCircle,
    },
    unconfigured: {
      bg: 'bg-[#F4F0FA]',
      text: 'text-[#514568]',
      border: 'border-[#DCD0EA]',
      Icon: HelpCircle,
    },
    empty: {
      bg: 'bg-[#F4F0FA]',
      text: 'text-[#817C89]',
      border: 'border-[#E6DFF0]',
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
