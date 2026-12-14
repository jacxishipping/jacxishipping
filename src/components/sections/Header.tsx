'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SiteMark } from '@/components/brand/SiteLogo';
import { useTheme } from '@/hooks/useTheme';

const navigation = [
  { key: 'services', href: '/services' },
  { key: 'routes', href: '/#route' },
  { key: 'process', href: '/#process' },
  { key: 'estimator', href: '/#calculator' },
  { key: 'tracking', href: '/tracking' },
  { key: 'contact', href: '/#contact' },
];

const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'ps', label: 'پښتو' },
  { code: 'dr', label: 'دری' },
];

export default function Header({ isAuthenticated: isAuthenticatedProp }: { isAuthenticated?: boolean }) {
  const { t, i18n } = useTranslation();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [clientAuthenticated, setClientAuthenticated] = useState(false);
  const isAuthenticated = isAuthenticatedProp ?? clientAuthenticated;
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticatedProp !== undefined) return;
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setClientAuthenticated(true);
      })
      .catch(() => {
        // Ignore session lookup errors on public pages
      });
    return () => controller.abort();
  }, [isAuthenticatedProp]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll and support Escape dismissal when mobile drawer is open
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[100] h-16 border-b transition-colors duration-200 ${
          isScrolled
            ? 'border-[var(--border)] bg-[var(--panel)]/95 backdrop-blur-md'
            : 'border-transparent bg-[var(--panel)]/80 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--text-primary)] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50 rounded-md"
          >
            <SiteMark size={28} className="h-7 w-7 shrink-0" />
            <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              JACXI
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {navigation.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="inline-flex min-h-6 items-center text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {t(`navigation.${item.key}`, item.key)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="public-language">{t('common.language', 'Language')}</label>
            <select
              id="public-language"
              value={i18n.language}
              onChange={(e) => i18n.changeLanguage(e.target.value)}
              className="hidden sm:block rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <Link
              href={isAuthenticated ? '/dashboard' : '/auth/signin'}
              className="hidden sm:inline-flex h-9 items-center px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {isAuthenticated ? t('navigation.dashboard', 'Dashboard') : t('auth.signIn', 'Sign in')}
            </Link>

            <Link
              href="/#quote"
              className="hidden sm:inline-flex h-9 items-center justify-center rounded-lg bg-[var(--text-primary)] px-4 text-sm font-medium text-[var(--panel)] transition-colors hover:bg-[var(--text-primary)]/90"
            >
              {t('hero.cta', 'Get a quote')}
            </Link>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] transition-colors hover:bg-[var(--background)]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          className="fixed inset-0 z-[200] flex flex-col bg-[var(--panel)] text-[var(--text-primary)] overflow-y-auto"
        >
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-[var(--border)] px-4 h-16 sm:px-6">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2.5"
            >
              <SiteMark size={28} className="h-7 w-7 shrink-0" />
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">JACXI</span>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] transition-colors hover:bg-[var(--background)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-1 flex-col justify-between px-4 py-8 sm:px-6">
            <nav aria-label="Mobile navigation" className="divide-y divide-[var(--border)] border-b border-[var(--border)]">
              {navigation.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex min-h-[52px] items-center justify-between text-lg font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
                >
                  {t(`navigation.${item.key}`, item.key)}
                </Link>
              ))}
            </nav>

            <div className="mt-8 grid gap-3">
              <Link
                href="/#quote"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex h-12 items-center justify-center rounded-lg bg-[var(--text-primary)] text-sm font-medium text-[var(--panel)] transition-colors hover:bg-[var(--text-primary)]/90"
              >
                {t('hero.cta', 'Get a free quote')}
              </Link>
              <Link
                href={isAuthenticated ? '/dashboard' : '/auth/signin'}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex h-12 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--background)]"
              >
                {isAuthenticated ? t('navigation.dashboard', 'Go to Dashboard') : t('auth.signIn', 'Sign in')}
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex h-12 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--background)]"
              >
                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                {resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              </button>

              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="text-xs text-[var(--text-secondary)]">{t('common.language', 'Language')}:</span>
                <select
                  value={i18n.language}
                  onChange={(e) => i18n.changeLanguage(e.target.value)}
                  aria-label={t('common.language', 'Language')}
                  className="rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-sm font-medium text-[var(--text-primary)]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
