"use client";

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import SiteLogo from '@/components/brand/SiteLogo';
import { Alert, Button } from '@/components/design-system';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';

const INPUT_CLS =
	'h-12 w-full rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 text-base text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-secondary)] hover:border-[var(--text-secondary)] focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[rgba(var(--accent-gold-rgb),0.18)] lg:h-11 lg:bg-[var(--background)] lg:text-sm';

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
		const tg = typeof window !== 'undefined' ? (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp : undefined;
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
		<main className="min-h-dvh bg-[var(--background)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:grid lg:place-items-center lg:px-8 lg:py-8">
			<div className="mx-auto flex w-full max-w-[420px] flex-col lg:grid lg:max-w-[980px] lg:min-h-[620px] lg:grid-cols-[0.86fr_1.14fr] lg:overflow-hidden lg:rounded-xl lg:border lg:border-[var(--border)] lg:bg-[var(--panel)] lg:shadow-[0_16px_48px_rgba(var(--text-primary-rgb),0.08)]">
				<aside className="hidden min-h-[620px] flex-col justify-between bg-[var(--text-primary)] p-10 text-[var(--panel)] lg:flex">
					<SiteLogo variant="dashboard" theme="dark" className="w-[132px]" priority />
					<div className="max-w-[340px]">
						<h2 className="text-[2.15rem] font-semibold leading-[1.12] tracking-normal text-[var(--panel)]">
							USA and Canada to Afghanistan.
						</h2>
						<p className="mt-4 text-sm leading-6 text-[var(--panel)]/70">
							Sign in to follow a vehicle, open its documents, or check what is still owed.
						</p>
					</div>
					<ul className="space-y-3 text-sm text-[var(--panel)]/80">
						<li>Find a shipment by VIN</li>
						<li>See container and dispatch status</li>
						<li>Open invoices and documents</li>
					</ul>
				</aside>

				<section className="flex flex-col lg:min-h-[620px] lg:justify-center lg:px-12 lg:py-10">
					<div className="mb-6">
						<h1 className="text-[1.75rem] font-semibold leading-tight text-[var(--text-primary)] sm:text-[2rem]">
							{t('auth.signIn')}
						</h1>
						<p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
							{t('auth.signInSubtitle')}
						</p>
					</div>

					<div className="mb-6 grid grid-cols-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] p-1 lg:bg-[var(--background)]" role="tablist" aria-label="Sign-in method">
						<button
							type="button"
							role="tab"
							id="signin-tab-email"
							aria-selected={mode === 'email'}
							aria-controls="signin-panel"
							className={`min-h-11 rounded-md text-base font-semibold lg:h-9 lg:min-h-0 lg:text-sm ${mode === 'email' ? 'bg-[var(--background)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(var(--text-primary-rgb),0.08)] lg:bg-[var(--panel)]' : 'text-[var(--text-secondary)]'}`}
							onClick={() => switchMode('email')}
						>
							Email
						</button>
						<button
							type="button"
							role="tab"
							id="signin-tab-code"
							aria-selected={mode === 'code'}
							aria-controls="signin-panel"
							className={`min-h-11 rounded-md text-base font-semibold lg:h-9 lg:min-h-0 lg:text-sm ${mode === 'code' ? 'bg-[var(--background)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(var(--text-primary-rgb),0.08)] lg:bg-[var(--panel)]' : 'text-[var(--text-secondary)]'}`}
							onClick={() => switchMode('code')}
						>
							Access code
						</button>
					</div>

					{error && (
						<Alert severity="error" className="mb-4">
							{error}
						</Alert>
					)}

					<form id="signin-panel" role="tabpanel" aria-labelledby={mode === 'email' ? 'signin-tab-email' : 'signin-tab-code'} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
						{mode === 'email' ? (
							<>
								<div>
									<label htmlFor="email" className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
										{t('auth.email')}
									</label>
									<div className="relative">
										<Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" />
										<input
											id="email"
											type="email"
											value={email}
											onChange={(e) => setEmail(e.target.value)}
											placeholder="name@company.com"
											autoComplete="username"
											autoFocus
											aria-invalid={Boolean(error)}
											className={`${INPUT_CLS} pl-9`}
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
									<label htmlFor="password" className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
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
											className={`${INPUT_CLS} pr-12`}
										/>
										<button
											type="button"
											onClick={() => setShowPassword((current) => !current)}
											aria-label={showPassword ? 'Hide password' : 'Show password'}
											aria-pressed={showPassword}
											className="absolute right-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] lg:h-11 lg:w-11"
										>
											{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
										</button>
									</div>
								</div>
							</>
						) : (
							<div>
								<label htmlFor="login-code" className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
									8-character access code
								</label>
								<div className="relative">
									<KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" />
									<input
										id="login-code"
										type="text"
										value={loginCode}
										onChange={(e) => setLoginCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8))}
										placeholder="ABCD1234"
										autoComplete="one-time-code"
										autoFocus
										inputMode="text"
										spellCheck={false}
										aria-invalid={Boolean(error)}
										aria-describedby="login-code-hint"
										className={`${INPUT_CLS} pl-9 font-semibold tracking-[0.12em] sm:tracking-[0.18em]`}
									/>
								</div>
								<p id="login-code-hint" className="mt-2 text-sm text-[var(--text-secondary)]">
									{loginCode.length}/8 characters. Letters and numbers only.
								</p>
							</div>
						)}

						<Button type="submit" variant="primary" size="lg" fullWidth loading={isLoading} disabled={isLoading || (mode === 'code' && loginCode.length !== 8)}>
							{isLoading ? t('auth.signingIn') : mode === 'code' ? 'Sign in with code' : t('auth.signIn')}
						</Button>
					</form>

					<div className="mt-6 space-y-3 text-sm text-[var(--text-secondary)]">
						<p>
							Need a customer account?{' '}
							<Link href="/#contact" className="inline-flex min-h-6 items-center py-1 font-semibold text-[var(--accent-gold-text)] hover:underline">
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
