import { Link } from 'react-router-dom';
import type { BreadcrumbItem } from '../types/site.ts';

interface BreadcrumbsProps {
  readonly items: readonly BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px] tracking-[0.04em] text-[#7D622D] dark:text-[#C8A96B]">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
              {index > 0 && (
                <span aria-hidden="true" className="text-[#3B2F2A]/30 dark:text-[#F2E8D6]/30">
                  /
                </span>
              )}
              {isLast || !item.path ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={isLast ? 'font-medium text-[#3B2F2A] dark:text-[#F2E8D6]' : ''}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.path}
                  className="hover:text-[#3B2F2A] dark:hover:text-[#FAF7F2] hover:underline underline-offset-4 transition-colors"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
