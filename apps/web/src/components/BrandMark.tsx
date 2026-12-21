import { useState } from 'react';
import { BRAND_ICON_SRC } from '../data/navigation.ts';

interface BrandMarkProps {
  readonly compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
      {!failed ? (
        <img
          src={BRAND_ICON_SRC}
          alt="VEPARI AI emblem"
          width={compact ? 32 : 40}
          height={compact ? 32 : 40}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailed(true)}
          className={`${compact ? 'h-8 w-8' : 'h-10 w-10'} object-contain rounded-[4px] border border-[#C8A96B]/40 bg-[#FAF7F2] shrink-0`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${compact ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm'} inline-flex items-center justify-center rounded-[4px] border border-[#C8A96B] bg-[#FAF7F2] text-[#3B2F2A] font-wordmark font-bold shrink-0`}
        >
          VA
        </span>
      )}
      <span className="flex flex-col leading-none">
        <span className={`font-wordmark font-bold tracking-[0.12em] text-[#3B2F2A] dark:text-[#F2E8D6] ${compact ? 'text-base' : 'text-lg'}`}>
          VEPARI <span className="text-[#7D622D] dark:text-[#C8A96B]">AI</span>
        </span>
        {!compact && (
          <span className="mt-1 text-[11px] font-medium tracking-[0.04em] text-[#7D622D] dark:text-[#C8A96B]">
            Your AI Co-Founder
          </span>
        )}
      </span>
    </span>
  );
}
