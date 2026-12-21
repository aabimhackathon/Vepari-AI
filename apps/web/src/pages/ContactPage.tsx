import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { SeoHead } from '../components/SeoHead.tsx';
import { VERIFIED_CONTACT_EMAIL } from '../data/navigation.ts';
import {
  submitPublicEnquiry,
  type EnquiryChannelCode,
} from '../services/enquiries/enquiryService.ts';

interface FormErrors {
  name?: string;
  email?: string;
  message?: string;
  consent?: string;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
}

function sanitizeBodyValue(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

interface ChannelMeta {
  readonly path: string;
  readonly code: EnquiryChannelCode;
  readonly label: string;
  readonly kicker: string;
  readonly title: string;
  readonly seoTitle: string;
  readonly description: string;
  readonly defaultTopic: string;
  readonly note: string;
}

const CONTACT_CHANNELS: readonly ChannelMeta[] = [
  {
    path: '/contact',
    code: 'GENERAL',
    label: 'Overview',
    kicker: 'Contact',
    title: 'Get in Touch With VEPARI AI',
    seoTitle: 'Contact VEPARI AI',
    description:
      'Reach VEPARI AI through the verified public enquiry channel. Do not share sensitive financial or identity documents through public forms.',
    defaultTopic: 'General Information',
    note: 'For general enquiries, documentation feedback, security disclosures, or accessibility notes, use the verified channel below.',
  },
  {
    path: '/contact/general',
    code: 'GENERAL',
    label: 'General',
    kicker: 'Contact · General',
    title: 'General Enquiries',
    seoTitle: 'General Enquiries — Contact | VEPARI AI',
    description:
      'Send general questions about the VEPARI AI public website, roadmap, and platform vision using the verified email channel.',
    defaultTopic: 'General Information',
    note: 'Questions about VEPARI AI’s Business Operating System vision, multilingual foundation, or public documentation.',
  },
  {
    path: '/contact/partnerships',
    code: 'PARTNERSHIPS',
    label: 'Partnerships',
    kicker: 'Contact · Partnerships',
    title: 'Ecosystem & Partnerships',
    seoTitle: 'Partnerships — Contact | VEPARI AI',
    description:
      'Contact VEPARI AI regarding potential Business Growth Network collaborations, mentorship, or institutional discussions.',
    defaultTopic: 'Business Growth Network / Partnerships',
    note: 'No external partnerships or lender integrations are advertised as live. Initial institutional or ecosystem discussions may be submitted here.',
  },
  {
    path: '/contact/media',
    code: 'MEDIA',
    label: 'Media',
    kicker: 'Contact · Media',
    title: 'Media & Press Enquiries',
    seoTitle: 'Media Enquiries — Contact | VEPARI AI',
    description:
      'Journalists and editors can submit official media verification requests for VEPARI AI.',
    defaultTopic: 'Media / Press Enquiry',
    note: 'Request accurate factual statements, brand identity usage confirmation, or official commentary.',
  },
  {
    path: '/contact/support',
    code: 'SUPPORT',
    label: 'Support',
    kicker: 'Contact · Support',
    title: 'Website Feedback & Support',
    seoTitle: 'Support & Feedback — Contact | VEPARI AI',
    description:
      'Report broken links, outdated references, accessibility barriers, or security observations on the public VEPARI AI website.',
    defaultTopic: 'Website Support / Accessibility',
    note: 'Because no private application accounts are active on this public site, support requests here cover public content, accessibility, and security reports.',
  },
];

type SubmitFeedback =
  | {
      kind: 'persisted';
      referenceCode: string;
      emailNotificationStatus: string;
      submittedAt: string;
    }
  | {
      kind: 'fallback';
      message: string;
    }
  | {
      kind: 'error';
      message: string;
    };

export default function ContactPage() {
  const { pathname } = useLocation();
  const activeChannel =
    CONTACT_CHANNELS.find((ch) => ch.path === pathname) ?? CONTACT_CHANNELS[0];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(activeChannel.defaultTopic);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<SubmitFeedback | null>(null);

  useEffect(() => {
    setTopic(activeChannel.defaultTopic);
    setFeedback(null);
    setErrors({});
  }, [activeChannel.defaultTopic]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const cleanName = sanitizeHeaderValue(name);
    const cleanEmail = sanitizeHeaderValue(email);
    const cleanMessage = sanitizeBodyValue(message);

    if (cleanName.length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (cleanMessage.length < 15) {
      nextErrors.message = 'Please include a short message (at least 15 characters).';
    }
    if (!consent) {
      nextErrors.consent = 'Please confirm consent to process this enquiry.';
    }

    setErrors(nextErrors);
    setFeedback(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await submitPublicEnquiry({
      channel: activeChannel.code,
      topic: sanitizeHeaderValue(topic),
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      consent,
      website: honeypot,
    });
    setSubmitting(false);

    if (result.ok) {
      setFeedback({
        kind: 'persisted',
        referenceCode: result.referenceCode,
        emailNotificationStatus: result.emailNotificationStatus,
        submittedAt: result.submittedAt,
      });
      setMessage('');
      setConsent(false);
    } else if (result.reason === 'UNAVAILABLE') {
      setFeedback({ kind: 'fallback', message: result.message });
    } else {
      setFeedback({ kind: 'error', message: result.message });
    }
  };

  const mailtoHref = `mailto:${VERIFIED_CONTACT_EMAIL}?subject=${encodeURIComponent(
    `[VEPARI AI · ${sanitizeHeaderValue(activeChannel.label)}] ${sanitizeHeaderValue(topic)}`,
  )}&body=${encodeURIComponent(
    `Name: ${sanitizeHeaderValue(name)}\nEmail: ${sanitizeHeaderValue(email)}\nChannel: ${sanitizeHeaderValue(activeChannel.label)}\n\n${sanitizeBodyValue(message)}`,
  )}`;

  const breadcrumbs =
    activeChannel.path === '/contact'
      ? [{ label: 'Home', path: '/' }, { label: 'Contact' }]
      : [
          { label: 'Home', path: '/' },
          { label: 'Contact', path: '/contact' },
          { label: activeChannel.label },
        ];

  return (
    <div className="space-y-10">
      <SeoHead
        title={activeChannel.seoTitle}
        description={activeChannel.description}
        path={activeChannel.path}
        breadcrumbs={breadcrumbs}
      />

      <header className="space-y-5 max-w-3xl">
        <Breadcrumbs items={breadcrumbs} />
        <p className="neo-eyebrow">{activeChannel.kicker}</p>
        <h1 className="text-3xl sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
          {activeChannel.title}
        </h1>
        <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
          {activeChannel.note}
        </p>

        <nav aria-label="Contact channels" className="flex flex-wrap gap-2 pt-2">
          {CONTACT_CHANNELS.map((channel) => {
            const active = channel.path === activeChannel.path;
            return (
              <Link
                key={channel.path}
                to={channel.path}
                className={`rounded-[6px] px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'neo-nav-active'
                    : 'neo-btn-secondary hover:border-[#7D622D] dark:hover:border-[#C8A96B]'
                }`}
              >
                {channel.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="relative grid gap-6 lg:grid-cols-12 items-start">
        <section className="lg:col-span-5 rounded-[14px] spatial-monolith spatial-depth-warm p-8 sm:p-10 space-y-7">
          <div className="space-y-1.5">
            <span className="font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-[#C8A96B]">
              Official Channel
            </span>
            <h2 className="text-2xl font-semibold text-[#FAF7F2]">
              Verified Contact Details
            </h2>
          </div>

          <dl className="space-y-5 text-sm divide-y divide-[#F2E8D6]/14">
            <div>
              <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#C8A96B] mb-1">
                Public Email
              </dt>
              <dd>
                <a
                  href={`mailto:${VERIFIED_CONTACT_EMAIL}`}
                  className="font-medium underline underline-offset-4 text-[#FAF7F2] hover:text-[#C8A96B] transition-colors"
                >
                  {VERIFIED_CONTACT_EMAIL}
                </a>
              </dd>
            </div>
            <div className="pt-4">
              <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#C8A96B] mb-1">
                Office Address &amp; Telephone
              </dt>
              <dd className="text-[#F2E8D6]/82 leading-relaxed">
                Not yet published. Details will be added only after owner verification.
              </dd>
            </div>
            <div className="pt-4">
              <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#C8A96B] mb-1">
                Sensitive Information Notice
              </dt>
              <dd className="text-[#F2E8D6]/82 leading-relaxed">
                Never send PAN, Aadhaar, GSTIN certificates, bank statements, passwords, or PINs through this public enquiry page.
              </dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-7 lg:-ml-4 lg:mt-6 z-10 rounded-[14px] spatial-glass-panel p-7 sm:p-10 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Submit an Enquiry
            </h2>
            <p className="text-xs leading-relaxed text-[#7D622D] dark:text-[#C8A96B]">
              Submits directly to VEPARI AI Cloud Firestore public intake. Confirmation appears only after verified write completion; if Firestore is offline or unreachable, a prepared email draft is offered honestly instead.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="contact-website">Leave this field empty</label>
              <input
                id="contact-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="contact-name" className="block text-sm font-semibold">
                  Name <span className="text-[#9E4C3C] dark:text-[#E28A79]" aria-hidden="true">*</span>
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={120}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  className="w-full rounded-[6px] neo-inset-well px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]"
                />
                {errors.name && (
                  <p id="contact-name-error" role="alert" className="text-xs font-medium text-[#9E4C3C] dark:text-[#E28A79]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-email" className="block text-sm font-semibold">
                  Email <span className="text-[#9E4C3C] dark:text-[#E28A79]" aria-hidden="true">*</span>
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={180}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  className="w-full rounded-[6px] neo-inset-well px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]"
                />
                {errors.email && (
                  <p id="contact-email-error" role="alert" className="text-xs font-medium text-[#9E4C3C] dark:text-[#E28A79]">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-topic" className="block text-sm font-semibold">
                Topic <span className="text-xs font-normal text-[#7D622D] dark:text-[#C8A96B]">(optional)</span>
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-[6px] neo-inset-well px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]"
              >
                <option>General Information</option>
                <option>Business Growth Network / Partnerships</option>
                <option>Media / Press Enquiry</option>
                <option>Website Support / Accessibility</option>
                <option>Privacy or Data Request</option>
                <option>Security Disclosure</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="contact-message" className="block text-sm font-semibold">
                  Message <span className="text-[#9E4C3C] dark:text-[#E28A79]" aria-hidden="true">*</span>
                </label>
                <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                  {message.length}/2000
                </span>
              </div>
              <textarea
                id="contact-message"
                rows={5}
                required
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                className="w-full rounded-[6px] neo-inset-well px-3.5 py-2.5 text-sm leading-relaxed text-[#3B2F2A] dark:text-[#F2E8D6]"
              />
              {errors.message && (
                <p id="contact-message-error" role="alert" className="text-xs font-medium text-[#9E4C3C] dark:text-[#E28A79]">
                  {errors.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  aria-invalid={Boolean(errors.consent)}
                  aria-describedby={errors.consent ? 'contact-consent-error' : undefined}
                  className="mt-0.5 h-4 w-4 accent-[#3B2F2A] dark:accent-[#C8A96B]"
                />
                <span>
                  I consent to storing the minimum details needed to respond to this enquiry in line with the{' '}
                  <Link to="/privacy-policy" className="underline underline-offset-2 text-[#7D622D] dark:text-[#C8A96B]">
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link to="/data-protection" className="underline underline-offset-2 text-[#7D622D] dark:text-[#C8A96B]">
                    Data Protection Notice
                  </Link>
                  .
                </span>
              </label>
              {errors.consent && (
                <p id="contact-consent-error" role="alert" className="text-xs font-medium text-[#9E4C3C] dark:text-[#E28A79]">
                  {errors.consent}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center rounded-[7px] neo-btn-primary px-6 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting Enquiry…' : 'Submit Enquiry'}
              </button>
              {feedback?.kind === 'fallback' && (
                <a
                  href={mailtoHref}
                  className="inline-flex items-center justify-center rounded-[7px] border border-[#5A6B4F] bg-[#5A6B4F]/12 px-5 py-2.5 text-sm font-semibold text-[#5A6B4F] dark:text-[#A8BC9B] hover:bg-[#5A6B4F]/22 transition-colors"
                >
                  Open Email Draft Fallback
                </a>
              )}
            </div>

            {feedback?.kind === 'persisted' && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-[8px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 p-4 space-y-1 text-xs leading-relaxed text-[#3B2F2A] dark:text-[#F2E8D6]"
              >
                <p className="font-semibold text-[#5A6B4F] dark:text-[#A8BC9B]">
                  Enquiry saved successfully — Reference: <span className="font-mono-tabular">{feedback.referenceCode}</span>
                </p>
                <p>
                  Email notification status:{' '}
                  {feedback.emailNotificationStatus === 'NOT_CONFIGURED'
                    ? 'Automated email notifications are not active on the Firebase Spark plan; your enquiry is safely recorded in Cloud Firestore for admin review.'
                    : feedback.emailNotificationStatus}
                </p>
              </div>
            )}

            {feedback?.kind === 'fallback' && (
              <p role="alert" className="text-xs leading-relaxed text-[#9E4C3C] dark:text-[#E28A79]">
                {feedback.message}
              </p>
            )}

            {feedback?.kind === 'error' && (
              <p role="alert" className="text-xs leading-relaxed text-[#9E4C3C] dark:text-[#E28A79]">
                {feedback.message}
              </p>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
