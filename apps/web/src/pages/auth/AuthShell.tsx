import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpenCheck, Languages, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark.tsx';

interface AuthShellProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

const PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Firebase-secured identity',
    detail: 'Verified email and Google sign-in protect your workspace with strict Firestore security rules.',
  },
  {
    icon: BookOpenCheck,
    title: 'Record-grounded workspace',
    detail: 'Designed around real business records, double-entry discipline, and transparent audit trails.',
  },
  {
    icon: Languages,
    title: '23 Indian languages supported',
    detail: 'Set your preferred heritage language once and keep it synchronized with your account profile.',
  },
];

export function AuthShell({ eyebrow, title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#1F1815] text-[#3B2F2A] dark:text-[#F2E8D6] flex flex-col">
      <header className="w-full px-4 sm:px-8 py-5 flex items-center justify-between gap-4 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
        <Link to="/" aria-label="VEPARI AI home" className="shrink-0">
          <BrandMark compact />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#7D622D] dark:text-[#C8A96B] hover:text-[#3B2F2A] dark:hover:text-[#F2E8D6] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Website
        </Link>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <section className="hidden lg:flex lg:col-span-5 spatial-monolith rounded-[8px] p-9 flex-col justify-between min-h-[520px] text-[#F2E8D6] border border-[#C8A96B]/25">
          <div className="space-y-4">
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#C8A96B]">
              VEPARI AI Workspace
            </p>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-[#FAF7F2]">
              Heritage clarity for modern Indian entrepreneurs.
            </h2>
            <p className="text-sm leading-relaxed text-[#F2E8D6]/80">
              Sign in to manage your verified founder profile, language preference, and prepare your workspace for business onboarding.
            </p>
          </div>

          <ul className="space-y-5 pt-8 border-t border-[#C8A96B]/20">
            {PILLARS.map(({ icon: Icon, title: itemTitle, detail }) => (
              <li key={itemTitle} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#C8A96B]/35 bg-[#C8A96B]/10 text-[#C8A96B]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#FAF7F2]">{itemTitle}</p>
                  <p className="text-xs leading-relaxed text-[#F2E8D6]/75">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-7 w-full max-w-xl mx-auto">
          <div className="spatial-glass-panel p-6 sm:p-9 space-y-6">
            <div className="space-y-2">
              <p className="neo-eyebrow text-[11px] font-semibold tracking-[0.16em] uppercase">
                {eyebrow}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{title}</h1>
              <p className="text-sm leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                {subtitle}
              </p>
            </div>

            {children}

            {footer && (
              <div className="pt-4 border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 text-center text-sm text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {footer}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="w-full px-4 sm:px-8 py-5 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 text-center text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
        <span>By continuing, you agree to the </span>
        <Link to="/terms-and-conditions" className="underline hover:text-[#7D622D] dark:hover:text-[#C8A96B]">
          Terms &amp; Conditions
        </Link>
        <span> and </span>
        <Link to="/privacy-policy" className="underline hover:text-[#7D622D] dark:hover:text-[#C8A96B]">
          Privacy Policy
        </Link>
        <span>.</span>
      </footer>
    </div>
  );
}
