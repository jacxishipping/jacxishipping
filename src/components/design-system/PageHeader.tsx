"use client";

import { JXBox } from '@/components/design-system/JxCompat';
import Button from '@/components/design-system/Button';
import { ReactNode } from 'react';
import Breadcrumbs, { BreadcrumbsCompact } from './Breadcrumbs';
import { useTheme } from '@/hooks/useTheme';

interface PageHeaderProps {
	title: string;
	description?: string;
	actions?: ReactNode;
	showBreadcrumbs?: boolean;
	meta?: Array<{
		label: string;
		value: ReactNode;
		helper?: string;
		onClick?: () => void;
		pressed?: boolean;
	}>;
}

export default function PageHeader({ title, description, actions, showBreadcrumbs = false, meta }: PageHeaderProps) {
	const { density } = useTheme();
	const isCompact = density === 'compact';

	return (
		<div className={`page-header-root ${isCompact ? 'mb-3' : 'mb-6'}`}>
			{showBreadcrumbs && (
				<div className={isCompact ? 'mb-1.5' : 'mb-3'}>
					{/* Round 3 F15: on phones the full trail wraps mid-trail over
					    two lines — show the compact parent › current trail
					    instead; full breadcrumbs from sm up. */}
					<div className="sm:hidden">
						<BreadcrumbsCompact />
					</div>
					<div className="hidden sm:block">
						<Breadcrumbs />
					</div>
				</div>
			)}
			<JXBox
				surface="elevated"
				padding="none"
				className={`flex flex-col flex-wrap md:flex-row justify-between items-start md:items-center !bg-[var(--panel)] !border-[var(--border)] ${
					isCompact
						? 'gap-2.5 !rounded-[10px] px-3 py-2 md:px-3.5 md:py-2.5'
						: 'gap-3 !rounded-[12px] px-4 py-3 md:px-5 md:py-3.5'
				}`}
				style={{
					boxShadow: 'none',
					fontFamily: 'inherit',
				}}
			>
				{/* 240px flex basis: the meta/action cluster wraps onto its own
				    line instead of squeezing the title to zero width (which made
				    "Containers" render one letter per line). */}
				<div className="flex min-w-0 flex-[1_1_240px] flex-col gap-1">
					<h1
						className="text-[1.15rem] sm:text-[1.25rem] md:text-[1.4rem] font-semibold leading-[1.2] text-[var(--text-primary)]"
						style={{ overflowWrap: 'break-word' }}
					>
						{title}
					</h1>
					{description && (
						<p className="max-w-[680px] text-[0.82rem] sm:text-[0.88rem] text-[var(--text-secondary)]">
							{description}
						</p>
					)}
				</div>
				<div className="flex w-full min-w-0 flex-wrap items-center justify-start gap-3 md:w-auto md:justify-end">
					{meta && meta.length > 0 && (
						<div className="flex flex-wrap gap-2">
							{meta.map((item) => {
								const content = (
									<>
										<p className="text-[0.65rem] uppercase tracking-[0.15em] text-[var(--text-secondary)]">
											{item.label}
										</p>
										<p
											className={`font-semibold text-[var(--text-primary)] tabular-nums ${
												isCompact ? 'text-[0.875rem]' : 'text-[1rem]'
											}`}
										>
											{item.value}
										</p>
										{item.helper && (
											<p className="text-[0.7rem] text-[var(--text-secondary)]">
												{item.helper}
											</p>
										)}
									</>
								);
								const className = `!bg-[var(--background)] !border-[var(--border)] !rounded-[10px] shadow-none text-left ${
									isCompact ? 'min-w-[90px] px-2 py-1' : 'min-w-[110px] px-3 py-2'
								} ${item.pressed ? '!border-[var(--accent-gold)]' : ''}`;
								if (item.onClick) {
									return (
										<Button
											key={item.label}
											variant="ghost"
											onClick={item.onClick}
											aria-pressed={item.pressed}
											className={`!h-auto !justify-start !font-normal ${className}`}
										>
											{content}
										</Button>
									);
								}
								return (
									<JXBox key={item.label} surface="subtle" padding="none" className={className}>
										{content}
									</JXBox>
								);
							})}
						</div>
					)}
					{actions && <div className="flex min-w-0 flex-wrap gap-2">{actions}</div>}
				</div>
			</JXBox>
		</div>
	);
}
