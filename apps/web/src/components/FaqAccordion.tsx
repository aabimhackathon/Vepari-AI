import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FaqEntry } from '../types/site.ts';

interface FaqAccordionProps {
  readonly items: readonly FaqEntry[];
  readonly heading?: string;
  readonly splitLayout?: boolean;
}

export function FaqAccordion({
  items,
  heading = 'Frequently Asked Questions',
  splitLayout = false,
}: FaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const uid = useId();

  if (items.length === 0) return null;

  const accordionList = (
    <div className="divide-y divide-[#3B2F2A]/12 dark:divide-[#C8A96B]/14 border-y border-[#3B2F2A]/12 dark:border-[#C8A96B]/16">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `${uid}-faq-panel-${idx}`;
        const btnId = `${uid}-faq-trigger-${idx}`;
        return (
          <div key={item.question}>
            <button
              id={btnId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="group flex w-full items-start justify-between gap-6 py-5 text-left text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors cursor-pointer"
            >
              <span className="flex items-baseline gap-4">
                <span className="font-mono-tabular text-[11px] font-medium text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{item.question}</span>
              </span>
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
                  isOpen
                    ? 'border-[#7D622D] bg-[#3B2F2A] text-[#FAF7F2] dark:border-[#C8A96B] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                    : 'border-[#3B2F2A]/15 text-[#7D622D] group-hover:border-[#7D622D] dark:border-[#C8A96B]/25 dark:text-[#C8A96B]'
                }`}
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              className="spatial-accordion"
              data-open={isOpen ? 'true' : 'false'}
            >
              <div>
                <p className="pb-6 pl-9 pr-6 text-[15px] leading-[1.78] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-3xl">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  if (splitLayout) {
    return (
      <section aria-label={heading} className="grid gap-10 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 rounded-[10px] spatial-glass-panel p-6 sm:p-7 space-y-3">
          <p className="neo-eyebrow">Clarifications</p>
          <h2 className="text-2xl sm:text-3xl font-semibold leading-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
            {heading}
          </h2>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
            Straightforward notes on platform scope, readiness disclosures, privacy, and how this public website relates to the ecosystem.
          </p>
        </div>
        <div className="lg:col-span-8">{accordionList}</div>
      </section>
    );
  }

  return (
    <section aria-label={heading} className="space-y-6">
      <h2 className="text-2xl sm:text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
        {heading}
      </h2>
      {accordionList}
    </section>
  );
}
