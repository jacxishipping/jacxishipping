'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import SiteLogo from '@/components/brand/SiteLogo';
import { Alert } from '@/components/design-system';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SectionDecor from '@/components/landing/SectionDecor';
import SpotlightCard from '@/components/landing/SpotlightCard';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';

const INPUT_CLS =
	'h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--background)]/90 px-4 text-base text-[var(--text-primary)] outline-none transition-all duration-200 placeholder:text-[var(--text-secondary)]/70 hover:border-[rgba(var(--accent-gold-rgb),0.45)] focus:border-[var(--accent-gold)] focus:bg-[var(--panel)] focus:shadow-[0_0_0_3px_rgba(var(--accent-gold-rgb),0.16)] lg:h-11 lg:text-sm';

type SignInMode = 'email' | 'code';

function isEightCharCode(value: string) {
	const clean = value.trim().replace(/[\s\-_]/g, '').toUpperCase();
	return clean.length === 8 && /^[A-Z0-9]{8}$/.test(clean) ? clean : null;
}

function SignInPageContent() {
	const { t } = useTranslation();
	const router = useRouter();
	const searchParams = useSearchParams();
	const [mode, setMode] = useState<SignInMode>('email');
	const [email, setEmail] = useState('');
	const [loginCode, setLoginCode] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState('');
	const callbackUrl = searchParams.get('callbackUrl');
	const portalId = searchParams.get('portalId');
	const redirectTarget = callbackUrl || (portalId ? `/portal/${portalId}` : '/dashboard');
	const simpleLoginHref = useMemo(() => {
		const nextSearchParams = new URLSearchParams();
		if (callbackUrl) nextSearchParams.set('callbackUrl', callbackUrl);
		if (portalId) nextSearchParams.set('portalId', portalId);
		return `/auth/simple-login${nextSearchParams.size ? `?${nextSearchParams.toString()}` : ''}`;
	}, [callbackUrl, portalId]);
	const detectedCode = isEightCharCode(email);

	useEffect(() => {
		const tg =
			typeof window !== 'undefined'
				? (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp
				: undefined;
		const hasTgHash = typeof window !== 'undefined' && window.location.hash.includes('tgWebAppData=');
		if (tg?.initData || hasTgHash) {
			const target = callbackUrl || '/dashboard';
			router.replace(`/telegram-app?target=${encodeURIComponent(target)}`);
		}
	}, [callbackUrl, router]);

	const switchMode = (next: SignInMode) => {
		setError('');
		if (next === 'code' && !loginCode && detectedCode) {
			setLoginCode(detectedCode);
		}
		setMode(next);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsLoading(true);
		setError('');

		try {
			if (mode === 'code') {
				const clean = isEightCharCode(loginCode);
				if (!clean) {
					setError('Enter the full 8-character access code.');
					return;
				}
				const codeResult = await signIn('credentials', {
					loginCode: clean,
					redirect: false,
					callbackUrl: redirectTarget,
				});
				if (codeResult?.ok && !codeResult.error) {
					router.replace(codeResult.url || redirectTarget);
					router.refresh();
					return;
				}
				setError('That access code was not recognized. Check the 8 characters and try again.');
				return;
			}

			const trimmedEmail = email.trim();
			if (!trimmedEmail) {
				setError('Enter your email address.');
				return;
			}
			if (!password) {
				setError('Enter your password.');
				return;
			}

			const result = await signIn('credentials', {
				email: trimmedEmail.toLowerCase(),
				password,
				redirect: false,
				callbackUrl: redirectTarget,
			});

			if (result?.error || !result?.ok) {
				setError('That email and password did not match.');
			} else {
				router.replace(result?.url || redirectTarget);
				router.refresh();
			}
		} catch {
			setError('Sign-in did not complete. Try again.');
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<main className="relative flex min-h-dvh flex-col justify-center overflow-hidden bg-[var(--background)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-8 text-[var(--text-primary)] sm:px-6 lg:px-8 lg:py-10">
			<LandingAtmosphere position="top-end" />

			<div className="relative z-10 mx-auto w-full max-w-[440px] lg:max-w-[980px]">
				<div className="mb-6 flex items-center justify-between">
					<Link
						href="/"
						className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--text-primary)]"
					>
						<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
						<span>Back to home</span>
					</Link>
				</div>

				<SpotlightCard className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)]/90 shadow-[var(--shadow-overlay)] backdrop-blur-md lg:grid lg:min-h-[620px] lg:grid-cols-[0.88fr_1.12fr]">
					{/* Brand-navy panel matching landing CtaBand in both light & dark modes */}
					<aside className="relative hidden flex-col justify-between overflow-hidden bg-[#15243B] p-10 text-white lg:flex">
						<SectionDecor variant="rings" className="-end-12 -top-16 h-72 w-72 text-[#D4AF37] opacity-20" />
						<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_30%_90%,rgba(255,176,103,0.18),transparent_65%)]" />

						<div className="relative z-10">
							<SiteLogo variant="dashboard" theme="dark" className="w-[132px]" priority />
						</div>

						<div className="relative z-10 max-w-[340px]">
							<p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E2C265]">
								<span className="h-px w-6 bg-[#D4AF37]" aria-hidden="true" />
								<span>Customer portal</span>
							</p>
							<h2 className="mt-4 text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white">
								USA and Canada to Afghanistan.
							</h2>
							<p className="mt-4 text-sm leading-relaxed text-white/70">
								Sign in to follow your vehicles, open export documents, or review account balances.
							</p>
						</div>

						<ul className="relative z-10 space-y-3 text-sm text-white/80">
							{[
								'Find shipments by VIN or container',
								'Follow Mersin & UAE corridor milestones',
								'Download invoices, photos & bills of lading',
							].map((point) => (
								<li key={point} className="flex items-center gap-2.5">
									<span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/20 text-[#E2C265]">
										<Check className="h-3 w-3" aria-hidden="true" />
									</span>
									<span>{point}</span>
								</li>
							))}
						</ul>
					</aside>

					<section className="flex flex-col p-6 sm:p-8 lg:min-h-[620px] lg:justify-center lg:px-12 lg:py-10">
						<div className="mb-6">
							<p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
								<span className="h-px w-6 bg-[var(--accent-gold)]" aria-hidden="true" />
								<span>Account access</span>
							</p>
							<h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
								{t('auth.signIn')}
							</h1>
							<p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
								{t('auth.signInSubtitle')}
							</p>
						</div>

						{/* Hero-matched spring pill mode toggle */}
						<div
							className="mb-6 grid grid-cols-2 rounded-full border border-[var(--border)] bg-[var(--background)]/85 p-1"
							role="tablist"
							aria-label="Sign-in method"
						>
							{(['email', 'code'] as const).map((tab) => {
								const isSelected = mode === tab;
								return (
									<button
										key={tab}
										type="button"
										role="tab"
										id={`signin-tab-${tab}`}
										aria-selected={isSelected}
										aria-controls="signin-panel"
										onClick={() => switchMode(tab)}
										className={`relative min-h-10 rounded-full text-sm font-semibold transition-colors lg:h-9 lg:min-h-0 ${
											isSelected
												? 'text-[var(--panel)]'
												: 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
										}`}
									>
										{isSelected && (
											<motion.span
												layoutId="signin-mode-pill"
												transition={{ type: 'spring', stiffness: 420, damping: 34 }}
												className="absolute inset-0 rounded-full bg-[var(--text-primary)]"
												aria-hidden="true"
											/>
										)}
										<span className="relative z-10">{tab === 'email' ? 'Email' : 'Access code'}</span>
									</button>
								);
							})}
						</div>

						{error && (
							<Alert severity="error" className="mb-4">
								{error}
							</Alert>
						)}

						<form
							id="signin-panel"
							role="tabpanel"
							aria-labelledby={mode === 'email' ? 'signin-tab-email' : 'signin-tab-code'}
							onSubmit={handleSubmit}
							noValidate
							className="flex flex-col gap-5"
						>
							<AnimatePresence mode="wait" initial={false}>
								{mode === 'email' ? (
									<motion.div
										key="email-fields"
										initial={{ opacity: 0, x: -12 }}
										animate={{ opacity: 1, x: 0 }}
										exit={{ opacity: 0, x: 12 }}
										transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
										className="flex flex-col gap-5"
									>
										<div>
											<label
												htmlFor="email"
												className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
											>
												{t('auth.email')}
											</label>
											<div className="relative">
												<Mail
													className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
													aria-hidden="true"
												/>
												<input
													id="email"
													type="email"
													value={email}
													onChange={(e) => setEmail(e.target.value)}
													placeholder="name@company.com"
													autoComplete="username"
													autoFocus
													aria-invalid={Boolean(error)}
													className={`${INPUT_CLS} ps-10`}
												/>
											</div>
											{detectedCode && (
												<button
													type="button"
													className="mt-2 inline-block py-1 text-sm font-semibold text-[var(--accent-gold-text)] hover:underline"
													onClick={() => switchMode('code')}
												>
													Use {detectedCode} as an access code
												</button>
											)}
										</div>
										<div>
											<label
												htmlFor="password"
												className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
											>
												{t('auth.password')}
											</label>
											<div className="relative">
												<input
													id="password"
													type={showPassword ? 'text' : 'password'}
													value={password}
													onChange={(e) => setPassword(e.target.value)}
													placeholder="Enter your password"
													autoComplete="current-password"
													aria-invalid={Boolean(error)}
													className={`${INPUT_CLS} pe-12`}
												/>
												<button
													type="button"
													onClick={() => setShowPassword((current) => !current)}
													aria-label={showPassword ? 'Hide password' : 'Show password'}
													aria-pressed={showPassword}
													className="absolute end-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] lg:h-11 lg:w-11"
												>
													{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
												</button>
											</div>
										</div>
									</motion.div>
								) : (
									<motion.div
										key="code-fields"
										initial={{ opacity: 0, x: 12 }}
										animate={{ opacity: 1, x: 0 }}
										exit={{ opacity: 0, x: -12 }}
										transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
									>
										<label
											htmlFor="login-code"
											className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
										>
											8-character access code
										</label>
										<div className="relative">
											<KeyRound
												className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
												aria-hidden="true"
											/>
											<input
												id="login-code"
												type="text"
												value={loginCode}
												onChange={(e) =>
													setLoginCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8))
												}
												placeholder="ABCD1234"
												autoComplete="one-time-code"
												autoFocus
												inputMode="text"
												spellCheck={false}
												aria-invalid={Boolean(error)}
												aria-describedby="login-code-hint"
												className={`${INPUT_CLS} ps-10 font-mono font-semibold tracking-[0.16em] sm:tracking-[0.22em]`}
											/>
										</div>
										<p id="login-code-hint" className="mt-2 text-xs text-[var(--text-secondary)]">
											{loginCode.length}/8 characters. Letters and numbers only.
										</p>
									</motion.div>
								)}
							</AnimatePresence>

							<button
								type="submit"
								disabled={isLoading || (mode === 'code' && loginCode.length !== 8)}
								className="btn-gold-sheen group inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)] disabled:cursor-not-allowed disabled:opacity-55"
							>
								<span>
									{isLoading
										? t('auth.signingIn')
										: mode === 'code'
											? 'Sign in with code'
											: t('auth.signIn')}
								</span>
								{!isLoading && (
									<ArrowRight
										className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
										aria-hidden="true"
									/>
								)}
							</button>
						</form>

						<div className="mt-6 space-y-2 border-t border-[var(--border)] pt-5 text-sm text-[var(--text-secondary)]">
							<p>
								Need a customer account?{' '}
								<Link
									href="/#contact"
									className="inline-flex min-h-6 items-center py-1 font-semibold text-[var(--accent-gold-text)] hover:underline"
								>
									Contact the team
								</Link>
							</p>
							{mode === 'code' && (
								<p>
									<Link href={simpleLoginHref} className="font-semibold text-[var(--text-primary)] hover:underline">
										Open the code-only page
									</Link>
								</p>
							)}
						</div>
					</section>
				</SpotlightCard>
			</div>
		</main>
	);
}

export default function SignInPage() {
	return (
		<Suspense fallback={<div aria-busy="true" className="min-h-dvh bg-[var(--background)]" />}>
			<SignInPageContent />
		</Suspense>
	);
}
