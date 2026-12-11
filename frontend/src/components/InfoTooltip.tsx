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
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#817C89] hover:bg-[#F4F0FA] hover:text-[#514568]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-64 rounded-xl border border-[#DCD0EA] bg-white p-3 text-xs leading-relaxed text-[#292536] shadow-card">
          <div className="font-semibold text-[#514568]">{title}</div>
          <p className="mt-1 text-[#817C89]">{explanation}</p>
        </div>
      )}
    </div>
  );
};
