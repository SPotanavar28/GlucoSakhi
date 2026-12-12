import React, { useState } from 'react';
import { Info } from 'lucide-react';

interface InfoTooltipProps {
  title: string;
  explanation: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ title, explanation }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        aria-label={`Explanation for ${title}`}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-64 rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#0F172A] shadow-card">
          <div className="font-semibold text-[#0F766E]">{title}</div>
          <p className="mt-1 text-[#64748B]">{explanation}</p>
        </div>
      )}
    </div>
  );
};
