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
						: 'gap-2 md:gap-2.5 !rounded-[12px] px-4 py-2.5 md:px-5 md:py-3'
				}`}
				style={{
					boxShadow: 'none',
					fontFamily: 'inherit',
				}}
			>
				{/* 240px flex basis: the meta/action cluster wraps onto its own
				    line instead of squeezing the title to zero width (which made
				    "Containers" render one letter per line). */}
				<div className="flex min-w-0 flex-col gap-1 md:flex-[1_1_240px]">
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
				{meta && meta.length > 0 && (
					<div className="flex w-full min-w-0 flex-nowrap gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] md:w-auto md:flex-wrap md:justify-end md:overflow-visible md:pb-0">
						{meta.map((item) => {
							const content = (
								<>
									<p className="text-[10px] uppercase tracking-[0.13em] text-[var(--text-secondary)]">
										{item.label}
									</p>
									<p
										className={`font-semibold leading-tight text-[var(--text-primary)] tabular-nums ${
											isCompact ? 'text-[0.8rem]' : 'text-[0.875rem]'
										}`}
									>
										{item.value}
									</p>
									{item.helper && (
										<p className="text-[0.65rem] text-[var(--text-secondary)]">
											{item.helper}
										</p>
									)}
								</>
							);
							const className = `!bg-[var(--background)] !border-[var(--border)] !rounded-[8px] shadow-none text-left shrink-0 ${
								isCompact ? 'min-w-0 px-2 py-0.5' : 'min-w-0 px-2.5 py-1'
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
				{actions && (
					<div className="flex w-full min-w-0 flex-nowrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&_a]:max-md:!h-11 [&_button]:max-md:!h-11 [&>div]:max-md:!flex-nowrap md:ml-auto md:w-auto md:flex-wrap md:justify-end md:overflow-visible">
						{actions}
					</div>
				)}
			</JXBox>
		</div>
	);
}
