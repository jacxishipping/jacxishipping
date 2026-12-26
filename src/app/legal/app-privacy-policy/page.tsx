import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';

export const metadata: Metadata = {
  title: 'JACXI Shipping App Privacy Policy',
  description: 'Privacy policy for the JACXI Shipping mobile application and customer portal.',
  robots: {
    index: false,
    follow: false,
  },
};

const lastUpdated = 'July 12, 2026';

const policySections = [
  {
    number: '01',
    title: 'Information We Collect',
    items: [
      'Account details such as name, email address, role, and login credentials.',
      'Shipment-related data including tracking numbers, VINs, container references, and invoice information.',
      'Device and usage data such as app version, platform type, and diagnostic logs used to improve service quality.',
      'Notification preferences and push notification tokens, where enabled.',
    ],
  },
  {
    number: '02',
    title: 'How We Use Information',
    items: [
      'Provide shipment tracking, container status, and invoice features.',
      'Authenticate users and secure access to role-based data.',
      'Send operational alerts and account notifications.',
      'Maintain service reliability, detect abuse, and improve app performance.',
    ],
  },
  {
    number: '03',
    title: 'Data Sharing',
    body: 'We do not sell your personal information. We may share data only with trusted service providers and partners as required to operate shipping, tracking, communication, hosting, or compliance workflows.',
  },
  {
    number: '04',
    title: 'Data Security',
    body: 'We use reasonable administrative, technical, and organizational safeguards to protect your information. While we work to secure all systems, no method of transmission or storage is completely risk-free.',
  },
  {
    number: '05',
    title: 'Data Retention',
    body: 'We retain information for as long as needed to provide our services, comply with legal obligations, resolve disputes, and enforce agreements.',
  },
  {
    number: '06',
    title: 'Your Rights',
    body: 'Depending on your location, you may have rights to access, correct, or request deletion of your personal information. You may also request details about how your data is processed.',
  },
  {
    number: '07',
    title: "Children's Privacy",
    body: 'The app is not intended for children under the age of 13, and we do not knowingly collect personal data from children.',
  },
  {
    number: '08',
    title: 'Policy Updates',
    body: 'We may update this Privacy Policy from time to time. Changes are posted on this page with a revised last updated date.',
  },
  {
    number: '09',
    title: 'Contact',
    body: 'For privacy-related questions, contact us at support@jacxishipping.com.',
  },
] as const;

export default function AppPrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] font-sans selection:bg-[#D4AF37] selection:text-[#15243B]">
      <Header />

      <main className="relative overflow-hidden pt-28 pb-20 sm:pt-32 sm:pb-24">
        <LandingAtmosphere position="top-end" />

        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>Back to home</span>
            </Link>
          </div>

          <article className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:p-10">
              <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
                <span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
                <span>Legal &amp; privacy</span>
              </p>

              <h1 className="mt-4 text-3xl font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-4xl">
                JACXI Shipping Privacy Policy
              </h1>
              <p className="mt-3 font-mono text-xs uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Last updated: {lastUpdated}
              </p>

              <div className="mt-8 space-y-4 border-b border-[var(--border)] pb-8 text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                <p>
                  JACXI Shipping (“we”, “our”, or “us”) values your privacy. This Privacy Policy
                  explains how we collect, use, store, and protect information when you use the
                  JACXI Shipping web portal and mobile application.
                </p>
                <p>
                  By using our services, you agree to the collection and use of information in
                  accordance with this policy.
                </p>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {policySections.map((section, index) => {
                  const content = (
                    <section className="py-7">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--accent-gold-text)]">
                          {section.number}
                        </span>
                        <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
                          {section.title}
                        </h2>
                      </div>

                      {'items' in section ? (
                        <ul className="mt-4 list-disc space-y-2 ps-6 text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                          {section.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                          {section.body}
                        </p>
                      )}
                    </section>
                  );

                  return index < 2 ? (
                    <div key={section.number}>{content}</div>
                  ) : (
                    <Reveal key={section.number}>{content}</Reveal>
                  );
                })}
              </div>
            </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
