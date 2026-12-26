'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
	AlertCircle,
	ArrowRight,
	Camera,
	Check,
	CheckCircle2,
	Clock,
	Copy,
	MapPin,
	Package,
	Search,
	Ship,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';
import SpotlightCard from '@/components/landing/SpotlightCard';
import TrackingRouteMap from '@/components/tracking/TrackingRouteMap';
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

export default function TrackingPage() {
	return (
		<Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
			<TrackingPageInner />
		</Suspense>
	);
}

function TrackingPageInner() {
	const { t, i18n } = useTranslation();
	const searchParams = useSearchParams();
	const router = useRouter();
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

	useEffect(() => {
		const timer = window.setTimeout(() => {
			try {
				const raw = window.localStorage.getItem('jacxi.tracking.recent');
				if (!raw) return;
				const parsed: unknown = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					setRecentSearches(
						parsed.filter((value): value is string => typeof value === 'string').slice(0, 5),
					);
				}
			} catch {
				// Ignore malformed or unavailable storage.
			}
		}, 0);
		return () => window.clearTimeout(timer);
	}, []);

	const handleTrack = useCallback(
		async (overrideValue?: string) => {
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
				autoSearchDone.current = true;
				router.replace(`/tracking?container=${encodeURIComponent(value)}`, { scroll: false });
			} catch (error: unknown) {
				console.error('Tracking error:', error);
				setErrorMessage(
					error instanceof Error ? error.message : 'Failed to fetch tracking information.',
				);
			} finally {
				setIsLoading(false);
			}
		},
		[trackingNumber, router],
	);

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
			const timer = window.setTimeout(() => {
				setTrackingNumber(clean);
				void handleTrack(clean);
			}, 0);
			return () => window.clearTimeout(timer);
		}
	}, [handleTrack, searchParams]);

	// Honor explicit ?lang=ps|dr|en on shared tracking links without overriding Header selection.
	useEffect(() => {
		const langParam = searchParams.get('lang');
		if (langParam && ['en', 'ps', 'dr'].includes(langParam) && i18n.language !== langParam) {
			void i18n.changeLanguage(langParam);
		}
	}, [i18n, searchParams]);

	const progressValue = normalizeProgress(trackingDetails?.progress);
	const customerMilestones = trackingDetails?.customerTracking?.milestones || [];

	return (
		<div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] font-sans selection:bg-[#D4AF37] selection:text-[#15243B]">
			<Header />

			{/* ── Hero & Lookup ── */}
			<section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] pt-28 pb-16 sm:pt-32 sm:pb-20">
				<LandingAtmosphere position="top-end" />

				<div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
					<div className="mx-auto max-w-2xl text-center">
						<p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
							<span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
							<span>{t('landing.trackingPreview.eyebrow', 'Shipment tracking')}</span>
							<span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
						</p>

						<h1 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[3.5rem]">
							{t('tracking.title', 'Track Your Shipment')}
						</h1>

						<p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
							{t(
								'landing.trackingPreview.body',
								'Enter your container number or VIN to check milestones from pickup and ocean transit to customs and delivery.',
							)}
						</p>
					</div>

					<SpotlightCard className="mt-10 rounded-3xl border border-[rgba(var(--accent-gold-rgb),0.3)] bg-[var(--panel)]/85 p-5 backdrop-blur-md sm:p-7">
							<form
								onSubmit={(e) => {
									e.preventDefault();
									void handleTrack();
								}}
								className="flex flex-col gap-3 sm:flex-row sm:items-center"
								role="search"
								aria-label="Container tracking search"
							>
								<div className="flex h-12 flex-1 items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--background)]/90 ps-4 pe-1.5 transition-all focus-within:border-[var(--accent-gold)] focus-within:bg-[var(--panel)] focus-within:shadow-[0_0_0_3px_rgba(var(--accent-gold-rgb),0.16)]">
									<label htmlFor="tracking-input" className="sr-only">
										{t('hero.cinematic.trackAriaLabel', 'Container number or VIN')}
									</label>
									<Package
										className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
										aria-hidden="true"
									/>
									<input
										id="tracking-input"
										type="text"
										value={trackingNumber}
										onChange={(e) => setTrackingNumber(e.target.value)}
										placeholder={t('hero.cinematic.trackPlaceholder', 'Container # or VIN')}
										autoComplete="off"
										aria-required="true"
										aria-describedby={errorMessage ? 'tracking-error' : undefined}
										className="h-full min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]/75 sm:text-base"
									/>
									<button
										type="button"
										onClick={() => setScannerOpen(true)}
										className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--border)]/60 hover:text-[var(--accent-gold-text)]"
										title="Scan Barcode or QR Code"
										aria-label="Scan barcode or QR code"
									>
										<Camera className="h-4 w-4" />
									</button>
								</div>

								<button
									type="submit"
									disabled={isLoading}
									className="btn-gold-sheen group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-7 text-sm font-semibold text-[var(--accent-gold-foreground)] disabled:opacity-60"
									aria-label={isLoading ? 'Tracking shipment' : 'Track shipment'}
								>
									{isLoading ? (
										<>
											<span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
											<span>Tracking…</span>
										</>
									) : (
										<>
											<Search className="h-4 w-4" aria-hidden="true" />
											<span>{t('tracking.trackButton', 'Track Shipment')}</span>
											<ArrowRight
												className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
												aria-hidden="true"
											/>
										</>
									)}
								</button>
							</form>

							{recentSearches.length > 0 && !trackingDetails && (
								<div className="mt-4 flex flex-wrap items-center gap-2">
									<span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
										Recent
									</span>
									{recentSearches.map((value) => (
										<button
											key={value}
											type="button"
											onClick={() => {
												setTrackingNumber(value);
												void handleTrack(value);
											}}
											className="rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-all hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--text-primary)] active:scale-95"
										>
											{value}
										</button>
									))}
								</div>
							)}

							<AnimatePresence>
								{errorMessage && (
									<motion.div
										id="tracking-error"
										role="alert"
										initial={{ opacity: 0, y: -6 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -6 }}
										transition={{ duration: 0.2 }}
										className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--error)]/25 bg-[var(--error-light)]/50 px-4 py-3 text-sm text-[var(--error-dark)]"
									>
										<AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
										<span>{errorMessage}</span>
									</motion.div>
								)}
							</AnimatePresence>
						</SpotlightCard>
				</div>
			</section>

			{/* ── Results ── */}
			<main className="relative overflow-hidden py-16 sm:py-20">
				<LandingAtmosphere position="bottom-center" />
				<div className="relative z-10 mx-auto max-w-5xl space-y-10 px-4 sm:px-6 lg:px-8">
					{/* Empty state */}
					{!trackingDetails && !errorMessage && (
						<Reveal>
							<SpotlightCard className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-10 text-center backdrop-blur-md sm:p-12">
								<div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)]">
									<Ship className="h-6 w-6" aria-hidden="true" />
								</div>
								<p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
									<span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
									<span>How lookup works</span>
									<span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
								</p>
								<h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
									Need your container number or VIN?
								</h2>
								<p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
									Your container reference and VIN are listed in your dispatch confirmation,
									bill of lading, and customer portal.
								</p>
								<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
									<Link
										href="/auth/signin"
										className="btn-gold-sheen inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-5 text-sm font-semibold text-[var(--accent-gold-foreground)]"
									>
										<span>Open customer portal</span>
										<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
									</Link>
									<Link
										href="/#contact"
										className="inline-flex h-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)]"
									>
										Contact our team
									</Link>
								</div>
							</SpotlightCard>
						</Reveal>
					)}

					{/* Tracking Results */}
					{trackingDetails && (
						<div className="space-y-8">
							{/* Container Details Card */}
							<Reveal>
								<SpotlightCard className="rounded-3xl border border-[rgba(var(--accent-gold-rgb),0.3)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:p-8">
									<div className="mb-8 flex flex-wrap items-center justify-between gap-3">
										<p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
											<span className="h-px w-6 bg-[var(--accent-gold)]" aria-hidden="true" />
											<span>Container details</span>
										</p>
										<button
											type="button"
											onClick={copyTrackingLink}
											className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--text-primary)]"
										>
											{linkCopied ? (
												<Check className="h-3.5 w-3.5 text-[var(--success)]" />
											) : (
												<Copy className="h-3.5 w-3.5" />
											)}
											{linkCopied ? 'Link copied' : 'Copy tracking link'}
										</button>
									</div>

									<div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
										<div>
											<p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
												Container
											</p>
											<p className="break-all text-lg font-semibold tracking-tight text-[var(--text-primary)]">
												{trackingDetails.containerNumber}
											</p>
											{trackingDetails.company?.name && (
												<p className="mt-1 text-xs text-[var(--text-secondary)]">
													Carrier: {trackingDetails.company.name}
												</p>
											)}
										</div>
										<div>
											<p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
												Status
											</p>
											<span className="inline-flex items-center gap-2 rounded-full border border-[rgba(var(--accent-gold-rgb),0.4)] bg-[rgba(var(--accent-gold-rgb),0.12)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-gold-text)]">
												<span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-gold)]" />
												{trackingDetails.customerTracking?.currentStageLabel ||
													trackingDetails.shipmentStatus ||
													'In Transit'}
											</span>
											{trackingDetails.customerTracking?.summary && (
												<p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
													{trackingDetails.customerTracking.summary}
												</p>
											)}
										</div>
										<div>
											<p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
												Current location
											</p>
											<p className="text-sm font-semibold text-[var(--text-primary)]">
												{trackingDetails.currentLocation || '—'}
											</p>
										</div>
										<div>
											<p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
												Est. arrival
											</p>
											<p className="text-sm font-semibold text-[var(--text-primary)]">
												{formatDisplayDate(trackingDetails.estimatedArrival) || '—'}
											</p>
										</div>
									</div>

									<div className="grid grid-cols-1 gap-6 border-t border-[var(--border)] pt-6 sm:grid-cols-3">
										{[
											{ label: 'Origin', value: trackingDetails.origin },
											{ label: 'Destination', value: trackingDetails.destination },
											{ label: 'Container type', value: trackingDetails.containerType },
										].map(({ label, value }) => (
											<div key={label}>
												<p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
													{label}
												</p>
												<p className="text-sm font-semibold text-[var(--text-primary)]">
													{value || '—'}
												</p>
											</div>
										))}
									</div>
								</SpotlightCard>
							</Reveal>

							{/* Interactive Route Map Toggle */}
							{trackingDetails.customerTracking && (
								<div className="flex justify-end">
									<button
										type="button"
										onClick={() => setShowRouteMap((prev) => !prev)}
										className="inline-flex h-10 items-center gap-2 rounded-full border border-[rgba(var(--accent-gold-rgb),0.45)] bg-[rgba(var(--accent-gold-rgb),0.1)] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)] transition-all hover:bg-[rgba(var(--accent-gold-rgb),0.18)] active:scale-95"
									>
										<Ship className="h-4 w-4" />
										<span>{showRouteMap ? 'Hide Route Map' : 'View Interactive Route Map'}</span>
									</button>
								</div>
							)}

							<AnimatePresence>
								{trackingDetails.customerTracking && showRouteMap && (
									<motion.div
										initial={{ opacity: 0, scale: 0.98 }}
										animate={{ opacity: 1, scale: 1 }}
										exit={{ opacity: 0, scale: 0.98 }}
										transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
										className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)] p-2 shadow-lg"
									>
										<TrackingRouteMap
											progressPercent={
												trackingDetails.customerTracking.progressPercent || progressValue || 0
											}
											origin={trackingDetails.origin || 'USA'}
											destination={trackingDetails.destination || 'Herat'}
											containerNumber={trackingDetails.containerNumber}
											estimatedArrival={trackingDetails.estimatedArrival}
										/>
									</motion.div>
								)}
							</AnimatePresence>

							{/* Milestones */}
							<Reveal>
								<div>
									<p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
										<span className="h-px w-6 bg-[var(--accent-gold)]" aria-hidden="true" />
										<span>Milestone updates</span>
									</p>
									<h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
										Shipment journey
									</h2>

									<div className="mt-6 space-y-4">
										{customerMilestones.length === 0 && (
											<div className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 px-6 py-5 text-sm text-[var(--text-secondary)]">
												No shipment milestones available yet.
											</div>
										)}
										{customerMilestones.map((milestone, idx) => {
											const Icon =
												milestone.state === 'complete'
													? CheckCircle2
													: milestone.state === 'current'
														? Package
														: Clock;
											const isComplete = milestone.state === 'complete';
											const isCurrent = milestone.state === 'current';
											return (
												<Reveal key={milestone.key} delay={idx * 50}>
													<SpotlightCard
														className={`card-interactive rounded-3xl border bg-[var(--panel)]/85 p-5 backdrop-blur-md sm:p-6 ${
															isCurrent
																? 'border-[rgba(var(--accent-gold-rgb),0.45)]'
																: 'border-[var(--border)]'
														}`}
													>
														<div className="flex flex-col gap-2.5">
															<div className="flex items-center gap-4">
																<div
																	className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
																		isComplete
																			? 'border-[var(--success)]/30 bg-[var(--success-light)] text-[var(--success-dark)]'
																			: isCurrent
																				? 'border-[rgba(var(--accent-gold-rgb),0.45)] bg-[rgba(var(--accent-gold-rgb),0.12)] text-[var(--accent-gold-text)]'
																				: 'border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)]'
																	}`}
																>
																	<Icon className="h-4 w-4" aria-hidden="true" />
																</div>
																<div className="min-w-0 flex-1">
																	<h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
																		{milestone.label}
																	</h3>
																	{isCurrent && (
																		<span className="mt-0.5 inline-flex items-center gap-1.5">
																			<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-gold)]" />
																			<span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-gold-text)]">
																				Active
																			</span>
																		</span>
																	)}
																</div>
																<div className="shrink-0 text-end">
																	<p className="font-mono text-xs text-[var(--text-secondary)]">
																		{formatDisplayDate(milestone.timestamp) ||
																			(milestone.state === 'pending' ? 'Pending' : 'Updated')}
																	</p>
																</div>
															</div>
															<p className="ps-14 text-sm leading-relaxed text-[var(--text-secondary)]">
																{milestone.description}
															</p>
															{isCurrent && trackingDetails.currentLocation && (
																<p className="inline-flex items-center gap-1.5 ps-14 text-xs font-semibold text-[var(--accent-gold-text)]">
																	<MapPin className="h-3.5 w-3.5" aria-hidden="true" />
																	{trackingDetails.currentLocation}
																</p>
															)}
														</div>
													</SpotlightCard>
												</Reveal>
											);
										})}
									</div>
								</div>
							</Reveal>

							{/* Brand-navy Help CTA matching landing CtaBand */}
							<Reveal>
								<div className="relative overflow-hidden rounded-3xl border border-[#24344F] bg-[#15243B] p-7 text-white sm:p-9">
									<SectionDecor
										variant="rings"
										className="-end-10 -top-16 h-64 w-64 text-[#D4AF37] opacity-20"
									/>
									<div className="relative z-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
										<div>
											<p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E2C265]">
												<span className="h-px w-6 bg-[#D4AF37]" aria-hidden="true" />
												<span>Questions?</span>
											</p>
											<h3 className="mt-3 text-xl font-semibold tracking-tight text-white">
												Need help with your shipment?
											</h3>
											<p className="mt-1 text-sm text-white/70">
												Our coordinators are available to assist you at every milestone.
											</p>
										</div>
										<Link
											href="/#contact"
											className="btn-gold-sheen group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 text-sm font-semibold text-[#15243B]"
										>
											<span>Contact us</span>
											<ArrowRight
												className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
												aria-hidden="true"
											/>
										</Link>
									</div>
								</div>
							</Reveal>
						</div>
					)}
				</div>
			</main>

			<Footer />

			<BarcodeScannerModal
				open={scannerOpen}
				onClose={() => setScannerOpen(false)}
				onScan={(scanned) => {
					setScannerOpen(false);
					setTrackingNumber(scanned);
					void handleTrack(scanned);
				}}
				title="Scan Shipment or Container QR Code"
				description="Align vehicle VIN barcode, thermal yard sticker, or container QR code within the frame"
			/>
		</div>
	);
}
