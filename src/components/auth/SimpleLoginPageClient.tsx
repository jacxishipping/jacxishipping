'use client';

import { useMemo, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { getPortalBrandIdentity } from '@/lib/partner-portal-branding';
import { SiteMark } from '@/components/brand/SiteLogo';
import { useSiteBranding } from '@/hooks/useSiteBranding';
import { KeyRound as VpnKey, ArrowRight as ArrowForward, LogIn as LoginOutlined } from 'lucide-react';
import { Alert } from '@/components/design-system';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SpotlightCard from '@/components/landing/SpotlightCard';

type PortalLoginBranding = {
  id: string;
  name: string;
  companyLabel?: string | null;
  accentColor?: string | null;
  logoUrl?: string | null;
};

type SimpleLoginPageClientProps = {
  portal: PortalLoginBranding | null;
};

export default function SimpleLoginPageClient({ portal }: SimpleLoginPageClientProps) {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { branding } = useSiteBranding();
	const [loginCode, setLoginCode] = useState('');
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState('');
	const brand = useMemo(() => getPortalBrandIdentity(portal), [portal]);
	const activeLogoUrl = brand.logoUrl || branding.logoUrl;
	const callbackUrl = searchParams.get('callbackUrl');
	const redirectTarget = callbackUrl || (portal?.id ? `/portal/${portal.id}` : '/dashboard');
	const staffLoginHref = useMemo(() => {
		const nextSearchParams = new URLSearchParams();
		if (callbackUrl) {
			nextSearchParams.set('callbackUrl', callbackUrl);
		}
		if (portal?.id) {
			nextSearchParams.set('portalId', portal.id);
		}

		return `/auth/signin${nextSearchParams.size ? `?${nextSearchParams.toString()}` : ''}`;
	}, [callbackUrl, portal]);

	const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const sanitized = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
		setLoginCode(sanitized.slice(0, 8));
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsLoading(true);
		setError('');

		const clean = loginCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
		if (clean.length !== 8) {
			setError('Login code must be 8 characters');
			setIsLoading(false);
			return;
		}

		try {
			const result = await signIn('credentials', {
				loginCode: clean,
				redirect: false,
				callbackUrl: redirectTarget,
			});

			if (result?.error || !result?.ok) {
				setError('Invalid login code. Please check your code and try again.');
			} else {
				router.replace(result?.url || redirectTarget);
				router.refresh();
			}
		} catch {
			setError('An error occurred. Please try again.');
		} finally {
			setIsLoading(false);
		}
	};

	if (!portal) {
		return (
			<main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[var(--background)] px-4 py-10 sm:px-6 lg:px-8">
				<LandingAtmosphere position="top-end" />
				<motion.div
					// Start visible so SSR HTML is never blank; animate only a subtle lift
					initial={{ opacity: 1, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
					className="relative z-10 w-full max-w-md"
				>
					<SpotlightCard className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/90 p-7 shadow-[var(--shadow-overlay)] backdrop-blur-md sm:p-9">
						<div className="mb-6 text-center">
							<div className="mb-5 flex justify-center">
								{activeLogoUrl ? (
									<img
										src={activeLogoUrl}
										alt="JACXI Shipping logo"
										className="h-16 w-16 rounded-2xl border border-[var(--border)] bg-white object-contain p-1.5 shadow-sm"
									/>
								) : (
									<SiteMark size={56} />
								)}
							</div>
							<p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
								<span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
								<span>Access code</span>
								<span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
							</p>
							<h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
								Login with Code
							</h1>
							<p className="mt-2 text-sm text-[var(--text-secondary)]">
								Enter your 8-character access code to continue.
							</p>
						</div>

						{error && (
							<Alert severity="error" className="mb-4">
								{error}
							</Alert>
						)}

						<form onSubmit={handleSubmit} className="flex flex-col gap-5">
							<div>
								<label
									htmlFor="loginCode"
									className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
								>
									8-Character Code
								</label>
								<div className="relative">
									<span className="pointer-events-none absolute start-3.5 top-1/2 flex -translate-y-1/2 text-[var(--text-secondary)]">
										<VpnKey size={18} />
									</span>
									<input
										id="loginCode"
										type="password"
										value={loginCode}
										onChange={handleCodeChange}
										required
										placeholder="Enter your 8-character code"
										autoComplete="off"
										autoFocus
										className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--background)]/90 ps-11 pe-11 text-center font-mono text-sm font-semibold tracking-[0.28em] text-[var(--text-primary)] outline-none transition-all placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-gold)] focus:bg-[var(--panel)] focus:shadow-[0_0_0_3px_rgba(var(--accent-gold-rgb),0.16)]"
									/>
								</div>
							</div>

							<button
								type="submit"
								disabled={isLoading || loginCode.length !== 8}
								className="btn-gold-sheen group flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)] disabled:cursor-not-allowed disabled:opacity-55"
							>
								{isLoading ? (
									<span className="flex items-center gap-2">
										<span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
										<span>Signing in…</span>
									</span>
								) : (
									<span className="flex items-center gap-2">
										<span>Login with Code</span>
										<ArrowForward className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180" />
									</span>
								)}
							</button>
						</form>

						<div className="mt-6 border-t border-[var(--border)] pt-5 text-center">
							<p className="mb-2 text-xs text-[var(--text-secondary)]">
								Prefer email and password?
							</p>
							<button
								type="button"
								onClick={() => router.push(staffLoginHref)}
								className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] px-5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--accent-gold-text)]"
							>
								Back to Sign In
							</button>
						</div>
					</SpotlightCard>
				</motion.div>
			</main>
		);
	}

	return (
		<div
			className="px-4 py-8 sm:px-6 lg:grid lg:min-h-[100vh] lg:place-items-center lg:px-8" style={{ minHeight: '100vh', backgroundColor: 'var(--background)' }}
		>
			<motion.div
				// Start visible so SSR HTML is never blank; animation only from a small offset
				initial={{ opacity: 1, y: 20 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.6 }}
				style={{ maxWidth: 560, width: '100%', position: 'relative', zIndex: 10 }}
			>
				<div
					className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)] p-8 shadow-[0_16px_48px_rgba(var(--text-primary-rgb),0.10)] sm:p-12"
					style={{ position: 'relative', overflow: 'hidden' }}
				>
					<div style={{ position: 'absolute', inset: 'auto -10% -26% auto', width: 220, height: 220, borderRadius: '50%', background: `radial-gradient(circle, rgba(${brand.accentRgb},0.24), rgba(${brand.accentRgb},0.02) 70%, transparent 75%)` }} />
					<div style={{ position: 'relative', zIndex: 1 }}>
						<div style={{ textAlign: 'center', marginBottom: 36, display: 'grid', gap: 11.2 }}>
							<div style={{ display: 'flex', justifyContent: 'center' }}>
								{activeLogoUrl ? (
									<img src={activeLogoUrl} alt={`${brand.companyLabel || branding.companyName || 'Jacxi'} logo`} style={{ width: 84, height: 84, borderRadius: 32, objectFit: 'contain', backgroundColor: 'rgba(255,255,255,0.92)', border: '1px solid rgba(15,23,42,0.08)', boxShadow: '0 18px 34px rgba(15,23,42,0.12)' }} />
								) : (
									<div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 84, height: 84, borderRadius: 32, backgroundColor: `rgba(${brand.accentRgb}, 0.14)`, color: brand.accentColor, boxShadow: `0 16px 32px rgba(${brand.accentRgb},0.16)` }}>
										<VpnKey size={40} style={{ color: brand.accentColor }} />
									</div>
								)}
							</div>
							<p style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: brand.accentColor }}>
								{portal ? `${brand.companyLabel} Portal` : 'Customer Login'}
							</p>
							<h1
								
								className="text-[2.2rem] sm:text-[2.9rem]" style={{ fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.04em', lineHeight: 0.95 }}
							>
								{portal ? `Access ${brand.companyLabel}` : 'Enter Your Login Code'}
							</h1>
							<p
								
								style={{ color: 'var(--text-secondary)', fontSize: '1.02rem', lineHeight: 1.75, maxWidth: 420, marginLeft: 'auto', marginRight: 'auto' }}
							>
								{portal
									? 'Use the 8-character code shared by your portal team to open your branded customer workspace.'
									: 'Enter your 8-character login code to open your customer workspace.'}
							</p>
						</div>

						{error && (
						<Alert severity="error" className="mb-6">
								{error}
							</Alert>
						)}

						<form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
							<div>
								<label htmlFor="loginCode" style={{ display: 'block', fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
									Login Code
								</label>
							<div className="relative" style={{ '--portal-accent': brand.accentColor, '--portal-accent-rgb': brand.accentRgb } as React.CSSProperties}>
								<span className="pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2">
									<VpnKey size={24} style={{ color: brand.accentColor }} />
								</span>
								<input
									id="loginCode"
									type="password"
									value={loginCode}
									onChange={handleCodeChange}
									required
									placeholder="Enter 8-character code"
									autoComplete="off"
									autoFocus
									className="h-12 w-full rounded-lg border border-[rgba(var(--portal-accent-rgb),0.28)] bg-[var(--panel)] pl-14 pr-14 text-center text-base font-semibold text-[var(--text-primary)] outline-none transition-colors placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:opacity-70 hover:border-[var(--portal-accent)] focus:border-[var(--portal-accent)] focus:ring-2 focus:ring-[rgba(var(--portal-accent-rgb),0.14)]"
									style={{ letterSpacing: '0.3em' }}
								/>
							</div>
								<p style={{ display: 'block', marginTop: 8, color: 'var(--text-secondary)', fontSize: '0.875rem', textAlign: 'center' }}>
									{loginCode.length}/8 characters
								</p>
							</div>

						<button
							type="submit"
							disabled={isLoading || loginCode.length !== 8}
							className="flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition-colors hover:brightness-[0.96] disabled:cursor-not-allowed disabled:opacity-60"
							style={{ backgroundColor: brand.accentColor, '--portal-accent': brand.accentColor, '--portal-accent-rgb': brand.accentRgb } as React.CSSProperties}
						>
							{isLoading ? (
								<span className="flex items-center gap-2 font-extrabold">
									<span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" style={{ color: '#ffffff' }} />
									<span>Logging in...</span>
								</span>
							) : (
								<span className="flex items-center gap-2 font-extrabold">
									<span>Open Portal</span>
									<ArrowForward className="h-5 w-5" />
								</span>
							)}
						</button>
						</form>

						<div style={{ textAlign: 'center', paddingTop: 32, marginTop: 32, borderTop: `1px solid rgba(${brand.accentRgb}, 0.14)`, display: 'grid', gap: 10 }}>
							<p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
								Prefer email and password instead?
							</p>
							<button
								type="button"
								onClick={() => router.push(staffLoginHref)}
								className="inline-flex items-center gap-2 rounded-[24px] px-6 py-3 text-[0.9375rem] font-semibold transition-colors"
								style={{ border: `2px solid rgba(${brand.accentRgb}, 0.26)`, color: brand.accentColor, background: 'transparent', cursor: 'pointer' }}
								onMouseEnter={(e) => {
									e.currentTarget.style.borderColor = brand.accentColor;
									e.currentTarget.style.backgroundColor = `rgba(${brand.accentRgb},0.06)`;
								}}
								onMouseLeave={(e) => {
									e.currentTarget.style.borderColor = `rgba(${brand.accentRgb}, 0.26)`;
									e.currentTarget.style.backgroundColor = 'transparent';
								}}
							>
								<LoginOutlined size={20} />
								Sign In With Email
							</button>
						</div>
					</div>
				</div>
			</motion.div>
		</div>
	);
}