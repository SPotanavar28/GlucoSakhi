import React from 'react';

interface LogoProps {
  compact?: boolean;
  subtitle?: string;
}

export const Logo: React.FC<LogoProps> = ({ compact = false, subtitle = 'ग्लाइको सखी' }) => {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F4F0FA] border border-[#DCD0EA]">
        <svg
          width="26"
          height="26"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M16 3.5C16 3.5 7 13.2 7 19.5C7 24.47 11.03 28.5 16 28.5C20.97 28.5 25 24.47 25 19.5C25 13.2 16 3.5 16 3.5Z"
            fill="#514568"
          />
          <path
            d="M16 14.5C14.7 13.1 12.4 13.3 11.5 14.9C10.7 16.3 11.2 18.1 12.6 19.2L16 22L19.4 19.2C20.8 18.1 21.3 16.3 20.5 14.9C19.6 13.3 17.3 13.1 16 14.5Z"
            fill="#F2DCE2"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-[#292536]">GlucoSakhi</span>
            <span className="text-xs font-semibold text-[#514568]">({subtitle})</span>
          </div>
          <p className="text-[11px] text-[#817C89]">Personal Care Companion</p>
        </div>
      )}
    </div>
  );
};
