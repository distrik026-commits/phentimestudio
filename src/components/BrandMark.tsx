import React from 'react';

interface BrandMarkProps {
  brandName?: string;
  logoDataUrl?: string | null;
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  brandName = 'PHENTIME',
  logoDataUrl,
  compact = false,
}) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      {logoDataUrl ? (
        <img
          src={logoDataUrl}
          alt={brandName}
          className="h-7 w-7 rounded object-contain border border-white/10 bg-[#121418]"
          referrerPolicy="no-referrer"
        />
      ) : (
        <svg
          width={compact ? 24 : 28}
          height={compact ? 24 : 28}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="16" cy="16" r="13.5" stroke="#F4F6F8" strokeWidth="1.4" strokeOpacity="0.9" />
          <circle cx="16" cy="16" r="10.2" stroke="#50E8F4" strokeWidth="0.9" strokeOpacity="0.7" />
          <line x1="16" y1="5.8" x2="16" y2="8.2" stroke="#F4F6F8" strokeWidth="1.2" />
          <line x1="16" y1="23.8" x2="16" y2="26.2" stroke="#F4F6F8" strokeWidth="1.2" />
          <line x1="5.8" y1="16" x2="8.2" y2="16" stroke="#F4F6F8" strokeWidth="1.2" />
          <line x1="23.8" y1="16" x2="26.2" y2="16" stroke="#F4F6F8" strokeWidth="1.2" />
          <line x1="16" y1="16" x2="16" y2="9.6" stroke="#F4F6F8" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="16" y1="16" x2="21.5" y2="19.2" stroke="#50E8F4" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="16" cy="16" r="1.4" fill="#50E8F4" />
        </svg>
      )}
      <span className={`font-display font-semibold tracking-[0.22em] text-[#F4F6F8] whitespace-nowrap ${compact ? 'text-base' : 'text-lg'}`}>
        {brandName}
      </span>
    </div>
  );
};
