'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, useScroll, useTransform, useSpring, type Variants } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2, Clock, Copy, MapPin, Search, Ship, Package, ArrowRight, Camera } from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import TrackingRouteMap from '@/components/tracking/TrackingRouteMap';
import LandingScrollAnimator from '@/components/sections/home/LandingScrollAnimator';
import { BarcodeScannerModal } from '@/components/ui/BarcodeScannerModal';
import { sanitizeTrackNumber } from '@/lib/tracking-sanitize';

interface TrackingEventEntry {
	id: string;
	status: string;
	statusCode?: string;
	location?: string;
	terminal?: string;
	timestamp?: string;
	actual: boolean;
	description?: string;
}

interface TrackingDetails {
	containerNumber: string;
	isContainerAssigned?: boolean;
	containerType?: string;
	shipmentStatus?: string;
	customerTracking?: {
		currentStageKey: string;
		currentStageLabel: string;
		summary: string;
		progressPercent: number;
		milestones: Array<{
			key: string;
			label: string;
			description: string;
			state: 'pending' | 'current' | 'complete';
			timestamp?: string;
		}>;
	};
	origin?: string;
	destination?: string;
	currentLocation?: string;
	estimatedArrival?: string;
	estimatedDeparture?: string;
	progress?: number | null;
	company?: {
		name?: string;
		url?: string | null;
		scacs?: string[];
	};
	events: TrackingEventEntry[];
}

const normalizeProgress = (value: TrackingDetails['progress']) => {
	if (typeof value !== 'number' || Number.isNaN(value)) return null;
	return Math.min(100, Math.max(0, Math.round(value)));
};

const formatDisplayDate = (value?: string) => {
	if (!value) return null;
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;
	return date.toLocaleString(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short',
	});
};

const containerVariants: Variants = {
	hidden: {},
	visible: {
		transition: { staggerChildren: 0.1, delayChildren: 0.1 },
	},
};

const itemVariants: Variants = {
	hidden: { opacity: 0, y: 24 },
	visible: {
		opacity: 1,
		y: 0,
		transition: { duration: 0.6, ease: 'easeOut' as const },
	},
};

const headingVariants: Variants = {
	hidden: { opacity: 1, y: 24 },
	visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' as const } },
};

export default function TrackingPage() {
	return (
		<Suspense fallback={null}>
			<TrackingPageInner />
		</Suspense>
	);
}

function TrackingPageInner() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const heroRef = useRef<HTMLElement>(null);
	const initialParam =
		searchParams.get('vin') ||
		searchParams.get('container') ||
		searchParams.get('q') ||
		searchParams.get('trackNumber') ||
		searchParams.get('trackingNumber') ||
		searchParams.get('id') ||
		'';
	const [trackingNumber, setTrackingNumber] = useState(() => initialParam.trim());
	const [trackingDetails, setTrackingDetails] = useState<TrackingDetails | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [scannerOpen, setScannerOpen] = useState(false);
	const [showRouteMap, setShowRouteMap] = useState(false);
	const [recentSearches, setRecentSearches] = useState<string[]>([]);
	const [linkCopied, setLinkCopied] = useState(false);
	const autoSearchDone = useRef(false);

	// Remember the last few lookups locally so returning visitors can re-open
	// one with a click. Deferred by a tick to keep the effect out of the render
	// commit path.
	useEffect(() => {
		const timer = window.setTimeout(() => {
			try {
				const raw = window.localStorage.getItem('jacxi.tracking.recent');
				if (!raw) return;
				const parsed: unknown = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					setRecentSearches(parsed.filter((value): value is string => typeof value === 'string').slice(0, 5));
				}
			} catch {
				// Ignore malformed or unavailable storage.
			}
		}, 0);
		return () => window.clearTimeout(timer);
	}, []);

	const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
	const smoothY = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });
	const heroContentY = useTransform(smoothY, [0, 1], ['0%', '30%']);

	const handleTrack = useCallback(async (overrideValue?: string) => {
		const raw = (overrideValue ?? trackingNumber).trim();
		const value = sanitizeTrackNumber(raw) || raw;
		if (!value) {
			setErrorMessage('Enter a container or tracking number to continue.');
			setTrackingDetails(null);
			return;
		}

		setIsLoading(true);
		setErrorMessage(null);
		setTrackingDetails(null);

		try {
			const response = await fetch('/api/tracking', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ trackNumber: value, needRoute: true }),
			});

			const payload = (await response.json()) as {
				tracking?: TrackingDetails;
				message?: string;
			};

			if (!response.ok) {
				setErrorMessage(payload?.message || 'Unable to fetch tracking information.');
				return;
			}

			const details: TrackingDetails | undefined = payload?.tracking;
			if (!details) {
				setErrorMessage('No tracking data returned for that number.');
				return;
			}

			setTrackingDetails(details);
			setRecentSearches((prev) => {
				const next = [value, ...prev.filter((item) => item !== value)].slice(0, 5);
				try {
					window.localStorage.setItem('jacxi.tracking.recent', JSON.stringify(next));
				} catch {
					// Ignore storage errors.
				}
				return next;
			});
			// Make the result shareable without retriggering the auto-search.
			autoSearchDone.current = true;
			router.replace(`/tracking?container=${encodeURIComponent(value)}`, { scroll: false });
		} catch (error: unknown) {
			console.error('Tracking error:', error);
			setErrorMessage(error instanceof Error ? error.message : 'Failed to fetch tracking information.');
		} finally {
			setIsLoading(false);
		}
	}, [trackingNumber, router]);

	const copyTrackingLink = useCallback(async () => {
		if (!trackingDetails) return;
		const url = `${window.location.origin}/tracking?container=${encodeURIComponent(trackingDetails.containerNumber)}`;
		try {
			await navigator.clipboard.writeText(url);
			setLinkCopied(true);
			window.setTimeout(() => setLinkCopied(false), 2000);
		} catch {
			window.prompt('Copy this tracking link:', url);
		}
	}, [trackingDetails]);

	useEffect(() => {
		const param =
			searchParams.get('vin') ||
			searchParams.get('container') ||
			searchParams.get('q') ||
			searchParams.get('trackNumber') ||
			searchParams.get('trackingNumber') ||
			searchParams.get('id');

		if (param && !autoSearchDone.current) {
			autoSearchDone.current = true;
			const clean = param.trim();
			setTrackingNumber(clean);
			handleTrack(clean);
		}
	}, [handleTrack, searchParams]);

	// RTL support for Dari (dr) and Pashto (ps) customers, activated via
	// ?lang=ps|dr on the share links we send them. Direction applies while the
	// tracking page is open and resets afterwards so the ops dashboard is
	// unaffected.
	useEffect(() => {
		const langParam = searchParams.get('lang');
		const isRtl = langParam === 'ps' || langParam === 'dr';
		document.documentElement.lang = langParam || 'en';
		document.documentElement.dir = isRtl ? 'rtl' : 'ltr';

		return () => {
			document.documentElement.dir = 'ltr';
		};
	}, [searchParams]);

	const progressValue = normalizeProgress(trackingDetails?.progress);
	const customerMilestones = trackingDetails?.customerTracking?.milestones || [];

	return (
		<div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
			<LandingScrollAnimator />
			<Header isAuthenticated={false} />

			{/* ── Hero Section ── */}
			<section
				ref={heroRef}
				className="relative isolate overflow-hidden min-h-[60vh] flex flex-col justify-center pt-28 pb-16 px-4 sm:px-6 lg:px-8"
			>
				{/* Grid texture */}
				<div className="pointer-events-none absolute inset-0 -z-10 bg-[url('/grid.svg')] bg-[length:40px_40px] opacity-[0.04]" />
				{/* Radial glow */}
				<div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(212,175,55,0.07),transparent)]" />

				<motion.div
					style={{ y: heroContentY }}
					className="mx-auto w-full max-w-4xl"
				>
					<motion.div
						variants={containerVariants}
						initial="hidden"
						animate="visible"
						className="text-center"
					>
						{/* Label */}
						<motion.div variants={itemVariants} className="inline-flex items-center gap-3 justify-center mb-8">
							<span className="h-px w-6 bg-[#D4AF37]" />
							<span className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] font-semibold">Live tracking</span>
							<span className="h-px w-6 bg-[#D4AF37]" />
						</motion.div>

						{/* Headline */}
						<motion.h1
							variants={headingVariants}
							className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] mb-6"
						>
							Track Your{' '}
							<span className="relative inline-block">
								<span className="relative z-10">Shipment</span>
								<motion.span
									initial={{ scaleX: 0 }}
									animate={{ scaleX: 1 }}
									transition={{ duration: 0.9, delay: 0.6, ease: 'circOut' as const }}
									style={{ originX: 0 }}
									className="absolute bottom-1 left-0 right-0 h-3 md:h-4 bg-[#D4AF37]/30 -z-10 -rotate-1"
								/>
							</span>
						</motion.h1>

						<motion.p variants={itemVariants} className="text-lg text-[var(--text-secondary)] font-medium mb-12 max-w-xl mx-auto">
							Enter your container or tracking number for real-time updates on your vehicle shipment.
						</motion.p>

						{/* Search Card */}
						<motion.div
							variants={itemVariants}
							className="relative rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] shadow-[0_20px_60px_-10px_rgba(0,0,0,0.08)] p-6 sm:p-8"
						>
							{/* subtle inner glow */}
							<div className="pointer-events-none absolute inset-0 rounded-[2rem] bg-gradient-to-br from-[#D4AF37]/5 to-transparent" />

							<form
								onSubmit={(e) => { e.preventDefault(); handleTrack(); }}
								className="relative flex flex-col sm:flex-row gap-3"
								role="search"
								aria-label="Container tracking search"
							>
								<div className="flex-1 relative">
									<label htmlFor="tracking-input" className="sr-only">Container or tracking number</label>
									<Package className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-black/30 pointer-events-none" aria-hidden="true" />
									<input
										id="tracking-input"
										type="text"
										value={trackingNumber}
										onChange={(e) => setTrackingNumber(e.target.value)}
										placeholder="Container number or VIN"
										autoComplete="off"
										aria-required="true"
										aria-describedby={errorMessage ? 'tracking-error' : undefined}
										className="w-full pl-12 pr-14 py-4 text-base rounded-xl bg-[var(--background)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30 focus:border-[#D4AF37]/60 transition-all touch-manipulation"
									/>
									<button
										type="button"
										onClick={() => setScannerOpen(true)}
										className="absolute right-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] hover:bg-[var(--border)] transition-colors"
										title="Scan Barcode or QR Code"
										aria-label="Scan barcode or QR code"
									>
										<Camera className="w-5 h-5" />
									</button>
								</div>
								<motion.button
									type="submit"
									disabled={isLoading}
									whileHover={{ scale: 1.02 }}
									whileTap={{ scale: 0.97 }}
									className="group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--text-primary)] px-8 py-4 text-sm font-bold text-[var(--panel)] sm:w-auto w-full transition-all duration-300 disabled:opacity-60"
									aria-label={isLoading ? 'Tracking shipment' : 'Track shipment'}
								>
									<div className="absolute inset-0 translate-y-full bg-[#D4AF37] transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:translate-y-0" />
									{isLoading ? (
										<span className="relative z-10 flex items-center gap-2">
											<span className="h-4 w-4 rounded-full border-2 border-[var(--panel)]/30 border-t-[var(--panel)] animate-spin" />
											Tracking…
										</span>
									) : (
										<span className="relative z-10 flex items-center gap-2 group-hover:text-[#15243B] transition-colors duration-300">
											<Search className="w-4 h-4" aria-hidden="true" />
											Track Now
											<ArrowRight className="w-4 h-4 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
										</span>
									)}
								</motion.button>
							</form>

							{recentSearches.length > 0 && !trackingDetails && (
								<div className="relative mt-4 flex flex-wrap items-center gap-2">
									<span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
										Recent
									</span>
									{recentSearches.map((value) => (
										<button
											key={value}
											type="button"
											onClick={() => {
												setTrackingNumber(value);
												handleTrack(value);
											}}
											className="rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[#D4AF37]/50 hover:text-[var(--text-primary)]"
										>
											{value}
										</button>
									))}
								</div>
							)}

							{errorMessage && (
								<motion.div
									id="tracking-error"
									initial={{ opacity: 0, y: -8 }}
									animate={{ opacity: 1, y: 0 }}
									className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/8 px-4 py-3 text-sm text-red-600 mt-4"
								>
									<AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
									<span>{errorMessage}</span>
								</motion.div>
							)}
						</motion.div>
					</motion.div>
				</motion.div>
			</section>

			{/* ── Marquee strip ── */}
			<div className="relative overflow-hidden border-y border-[var(--border)] py-5 bg-[var(--background)] [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
				<motion.div
					className="flex items-center gap-16 whitespace-nowrap px-8"
					animate={{ x: ['0%', '-33.333%'] }}
					transition={{ duration: 35, ease: 'linear', repeat: Infinity }}
				>
					{Array.from({ length: 3 }).flatMap((_, gi) =>
						['Container tracking', 'Real-time updates', 'Live route visibility', 'USA → Afghanistan', 'Herat • Kabul • Kandahar'].map((t) => (
							<span key={`${gi}-${t}`} className="flex items-center gap-10">
								<span className="text-sm font-bold uppercase tracking-[0.2em] text-slate-900/70">{t}</span>
								<span className="text-[#D4AF37] text-lg font-serif">+</span>
							</span>
						))
					)}
				</motion.div>
			</div>

			{/* ── Results ── */}
			<div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-20 space-y-12">

				{/* Empty state */}
				{!trackingDetails && !errorMessage && (
					<motion.div
						initial={{ opacity: 0, y: 24 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.6, delay: 0.2 }}
						className="relative rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] p-12 text-center overflow-hidden"
					>
						<div className="pointer-events-none absolute inset-0 bg-[url('/grid.svg')] bg-[length:40px_40px] opacity-[0.03]" />
						<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_0%,rgba(212,175,55,0.05),transparent)]" />
						<div className="relative z-10">
							<div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-[1.5rem] border border-[var(--border)] bg-[var(--background)]">
								<Ship className="w-9 h-9 text-[var(--accent-gold-text)]" />
							</div>
							<div className="inline-flex items-center gap-3 justify-center mb-4">
								<span className="h-px w-6 bg-[#D4AF37]" />
								<span className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] font-semibold">How it works</span>
								<span className="h-px w-6 bg-[#D4AF37]" />
							</div>
							<h2 className="text-2xl font-extrabold tracking-tight mb-3">Need your tracking number?</h2>
							<p className="text-[var(--text-secondary)] font-medium mb-6 max-w-md mx-auto">
								Your container number is found in your booking confirmation email or shipping documents.
							</p>
							<p className="text-sm text-[var(--text-secondary)]">
								Need help?{' '}
								<Link href="/#contact" className="inline-block py-1 text-[var(--accent-gold-text)] hover:underline font-semibold">Contact our team</Link>
							</p>
						</div>
					</motion.div>
				)}

				{/* Tracking Results */}
				{trackingDetails && (
					<div className="space-y-10 landing-reveal is-visible">

						{/* Container Details Card */}
						<motion.div
							initial={{ opacity: 0, y: 28 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.5 }}
							className="relative rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] p-8 sm:p-10 overflow-hidden"
						>
							<div className="pointer-events-none absolute inset-0 bg-[url('/grid.svg')] bg-[length:40px_40px] opacity-[0.025]" />
							<div className="pointer-events-none absolute top-0 right-0 h-64 w-64 rounded-full bg-[#D4AF37]/5 blur-[80px]" />

							<div className="relative z-10">
								<div className="mb-8 flex flex-wrap items-center justify-between gap-3">
									<div className="inline-flex items-center gap-3">
										<span className="h-px w-6 bg-[#D4AF37]" />
										<span className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">Container details</span>
									</div>
									<button
										type="button"
										onClick={copyTrackingLink}
										className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#D4AF37]/50 hover:text-[var(--text-primary)]"
									>
										{linkCopied ? (
											<Check className="h-3.5 w-3.5 text-[var(--success)]" />
										) : (
											<Copy className="h-3.5 w-3.5" />
										)}
										{linkCopied ? 'Link copied' : 'Copy tracking link'}
									</button>
								</div>

								<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
									<div>
										<p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)] font-mono mb-2">Container</p>
										<p className="text-lg font-extrabold tracking-tight break-all">{trackingDetails.containerNumber}</p>
										{trackingDetails.company?.name && (
											<p className="text-xs text-[var(--text-secondary)] mt-1">Carrier: {trackingDetails.company.name}</p>
										)}
									</div>
									<div>
										<p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)] font-mono mb-2">Status</p>
										<span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-1.5 text-sm font-bold text-[var(--accent-gold-text)]">
											<span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
											{trackingDetails.customerTracking?.currentStageLabel || trackingDetails.shipmentStatus || 'In Transit'}
										</span>
										{trackingDetails.customerTracking?.summary && (
											<p className="mt-2 text-sm text-[var(--text-secondary)] font-medium">{trackingDetails.customerTracking.summary}</p>
										)}
									</div>
									<div>
										<p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)] font-mono mb-2">Current location</p>
										<p className="text-sm font-bold text-[var(--text-primary)]">{trackingDetails.currentLocation || '—'}</p>
									</div>
									<div>
										<p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)] font-mono mb-2">Est. arrival</p>
										<p className="text-sm font-bold text-[var(--text-primary)]">{formatDisplayDate(trackingDetails.estimatedArrival) || '—'}</p>
									</div>
								</div>

								<div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[var(--border)]">
									{[
										{ label: 'Origin', value: trackingDetails.origin },
										{ label: 'Destination', value: trackingDetails.destination },
										{ label: 'Container type', value: trackingDetails.containerType },
									].map(({ label, value }) => (
										<div key={label}>
											<p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)] font-mono mb-1">{label}</p>
											<p className="text-sm font-bold text-[var(--text-primary)]">{value || '—'}</p>
										</div>
									))}
								</div>
							</div>
						</motion.div>

						{/* Interactive Route Map Toggle */}
						{trackingDetails.customerTracking && (
							<div className="flex justify-end">
								<button
									type="button"
									onClick={() => setShowRouteMap((prev) => !prev)}
									className="inline-flex items-center gap-2 rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-5 py-2.5 text-sm font-bold text-[var(--accent-gold-text)] hover:bg-[#D4AF37]/20 transition-all shadow-sm"
								>
									<Ship className="w-4 h-4" />
									<span>{showRouteMap ? 'Hide Route Map' : 'View Interactive Route Map'}</span>
								</button>
							</div>
						)}

						{/* Route Map (Only on demand) */}
						{trackingDetails.customerTracking && showRouteMap && (
							<motion.div
								initial={{ opacity: 0, scale: 0.97 }}
								animate={{ opacity: 1, scale: 1 }}
								transition={{ duration: 0.4 }}
								className="relative rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] p-2 overflow-hidden shadow-lg"
							>
								<TrackingRouteMap
									progressPercent={trackingDetails.customerTracking.progressPercent || progressValue || 0}
									origin={trackingDetails.origin || 'USA'}
									destination={trackingDetails.destination || 'Herat'}
									containerNumber={trackingDetails.containerNumber}
									estimatedArrival={trackingDetails.estimatedArrival}
								/>
							</motion.div>
						)}

						{/* Milestones */}
						<motion.div
							initial={{ opacity: 0, y: 24 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.5, delay: 0.2 }}
						>
							<div className="inline-flex items-center gap-3 mb-8">
								<span className="h-px w-6 bg-[#D4AF37]" />
								<span className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">Milestone updates</span>
							</div>

							<h2 className="text-3xl font-extrabold tracking-tight mb-6">
								Live Status &{' '}
								<span className="text-[var(--text-secondary)] italic font-serif font-light">Journey</span>
							</h2>

							<div className="space-y-4">
								{customerMilestones.length === 0 && (
									<div className="rounded-[1.5rem] border border-[var(--border)] bg-[var(--panel)] px-8 py-6 text-sm text-[var(--text-secondary)] font-medium">
										No shipment milestones available yet.
									</div>
								)}
								{customerMilestones.map((milestone, idx) => {
									const Icon = milestone.state === 'complete'
										? CheckCircle2
										: milestone.state === 'current'
										? Package
										: Clock;
									const isComplete = milestone.state === 'complete';
									const isCurrent = milestone.state === 'current';
									return (
										<motion.div
											key={milestone.key}
											initial={{ opacity: 0, x: -20 }}
											animate={{ opacity: 1, x: 0 }}
											transition={{ duration: 0.4, delay: 0.05 * idx }}
											className={`group relative rounded-[1.5rem] border p-6 sm:p-8 transition-all duration-300 overflow-hidden ${
												isCurrent
													? 'border-[#D4AF37]/30 bg-[var(--panel)] shadow-[0_8px_30px_rgba(212,175,55,0.08)]'
													: 'border-[var(--border)] bg-[var(--panel)] hover:shadow-[0_4px_20px_rgba(0,0,0,0.05)]'
											}`}
										>
											{isCurrent && (
												<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#D4AF37]/5 to-transparent" />
											)}
											<div className="relative z-10 flex flex-col gap-3">
												<div className="flex items-center gap-4">
													<div className={`flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0 ${
														isComplete ? 'bg-green-50 border border-green-500/20'
														: isCurrent ? 'bg-[#D4AF37]/10 border border-[#D4AF37]/30'
														: 'bg-[var(--background)] border border-[var(--border)]'
													}`}>
														<Icon className={`w-5 h-5 ${
															isComplete ? 'text-green-500'
															: isCurrent ? 'text-[var(--accent-gold-text)]'
															: 'text-black/30'
														}`} />
													</div>
													<div className="flex-1 min-w-0">
														<h3 className="text-base font-extrabold tracking-tight">{milestone.label}</h3>
														{isCurrent && (
															<span className="inline-flex items-center gap-1.5 mt-0.5">
																<span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37] animate-pulse" />
																<span className="text-xs font-mono uppercase tracking-widest text-[var(--accent-gold-text)]">Active</span>
															</span>
														)}
													</div>
													<div className="flex-shrink-0 text-right">
														<p className="text-xs text-[var(--text-secondary)] font-mono">
															{formatDisplayDate(milestone.timestamp) || (milestone.state === 'pending' ? 'Pending' : 'Updated')}
														</p>
													</div>
												</div>
												<p className="text-sm text-[var(--text-secondary)] font-medium pl-14">{milestone.description}</p>
												{isCurrent && trackingDetails.currentLocation && (
													<p className="text-sm text-[var(--accent-gold-text)] font-bold pl-14 inline-flex items-center gap-1.5">
														<MapPin className="w-4 h-4" />
														{trackingDetails.currentLocation}
													</p>
												)}
											</div>
										</motion.div>
									);
								})}
							</div>
						</motion.div>

						{/* CTA strip */}
						<motion.div
							initial={{ opacity: 0, y: 20 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.5, delay: 0.3 }}
							className="relative rounded-[2rem] border border-[var(--border)] bg-gray-900 p-8 sm:p-10 overflow-hidden text-white"
						>
							<div className="pointer-events-none absolute inset-0 bg-[url('/grid.svg')] bg-[length:40px_40px] opacity-[0.04]" />
							<div className="pointer-events-none absolute top-0 right-0 h-64 w-64 rounded-full bg-[#D4AF37]/10 blur-[80px]" />
							<div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
								<div>
									<div className="inline-flex items-center gap-3 mb-3">
										<span className="h-px w-6 bg-[#D4AF37]" />
										<span className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37]">Questions?</span>
									</div>
									<h3 className="text-xl font-extrabold tracking-tight">Need help with your shipment?</h3>
									<p className="text-white/60 text-sm font-medium mt-1">Our team is available to assist you at every step.</p>
								</div>
								<Link
									href="/#contact"
									className="group relative inline-flex h-12 items-center justify-center gap-3 overflow-hidden rounded-full bg-white px-7 font-bold text-[#1C1C1E] transition-all duration-500 hover:shadow-[0_8px_30px_rgba(255,255,255,0.2)] flex-shrink-0"
								>
									<div className="absolute inset-0 translate-y-full bg-[#D4AF37] transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:translate-y-0" />
									<span className="relative z-10 transition-colors duration-500 group-hover:text-[#1C1C1E]">Contact us</span>
									<ArrowRight className="relative z-10 w-4 h-4 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
								</Link>
							</div>
						</motion.div>
					</div>
				)}
			</div>

			<Footer />

			<BarcodeScannerModal
				open={scannerOpen}
				onClose={() => setScannerOpen(false)}
				onScan={(scanned) => {
					setScannerOpen(false);
					setTrackingNumber(scanned);
					handleTrack(scanned);
				}}
				title="Scan Shipment or Container QR Code"
				description="Align vehicle VIN barcode, thermal yard sticker, or container QR code within the frame"
			/>
		</div>
	);
}

