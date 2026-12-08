'use client';


import { Suspense, useState, type CSSProperties } from 'react';
import { JXBox } from '@/components/design-system/JxCompat';
import { Badge as BadgeIcon, Building as LocationCityIcon, Eye as Visibility, EyeOff as VisibilityOff, Globe as PublicIcon, House as HomeIcon, Lock as LockIcon, Mail as EmailIcon, Phone as PhoneIcon, User as PersonIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';

import { Breadcrumbs, Button, FormPageSkeleton, IconButton, PageHeader, toast, MilestoneStepper, FormField, BareSelect } from '@/components/design-system';
import { DashboardSurface, DashboardPanel } from '@/components/dashboard/DashboardSurface';
import { hasPermission } from '@/lib/rbac';



const steps = ['Basic Info', 'Contact Details', 'Security'];

function CreateUserPageContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { data: session, status } = useSession();
	const accountType = searchParams.get('accountType') === 'user' ? 'user' : 'customer';
	const defaultRole = accountType === 'user' ? 'admin' : 'user';
	const successRedirect = accountType === 'user' ? '/dashboard/users' : '/dashboard/customers';
	const [activeStep, setActiveStep] = useState(0);
	const [formData, setFormData] = useState({
		name: '',
		email: '',
		password: '',
		confirmPassword: '',
		role: defaultRole,
		phone: '',
		address: '',
		city: '',
		country: '',
	});
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [isLoading, setIsLoading] = useState(false);

	if (status === 'loading') {
		return <FormPageSkeleton />;
	}

	const role = session?.user?.role;
	const canCreateCustomers = hasPermission(role, 'customers:manage');
	const canCreateInternalUsers = hasPermission(role, 'users:manage');
	const hasAccess = accountType === 'user' ? canCreateInternalUsers : canCreateCustomers;

	if (!session || !hasAccess) {
		return (
			<DashboardSurface>
				<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingLeft: '16px', paddingRight: '16px', paddingTop: '8px'}}>
					<Breadcrumbs />
				</JXBox>
				<DashboardPanel>
					<div className="py-12 text-center">
						<h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Access Restricted</h2>
						<p className="text-sm text-[var(--text-secondary)] mb-6">You do not have permission to create this account type.</p>
						<Link href="/dashboard">
							<Button variant="primary">Go to Dashboard</Button>
						</Link>
					</div>
				</DashboardPanel>
			</DashboardSurface>
		);
	}

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setFormData({
			...formData,
			[e.target.name]: e.target.value,
		});
	};

	const handleNext = () => {
		// Validation for each step
		if (activeStep === 0) {
			if (!formData.name || !formData.email || !formData.role) {
				toast.error('Please fill in all required fields');
				return;
			}
		} else if (activeStep === 2) {
			if (!formData.password || !formData.confirmPassword) {
				toast.error('Please enter and confirm password');
				return;
			}
			if (formData.password !== formData.confirmPassword) {
				toast.error('Passwords do not match');
				return;
			}
			if (formData.password.length < 6) {
				toast.error('Password must be at least 6 characters');
				return;
			}
			// Submit form
			handleSubmit();
			return;
		}
		setActiveStep((prevActiveStep) => prevActiveStep + 1);
	};

	const handleBack = () => {
		setActiveStep((prevActiveStep) => prevActiveStep - 1);
	};

	const handleSubmit = async () => {
		setIsLoading(true);

		try {
			const response = await fetch('/api/auth/register', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: formData.name,
					email: formData.email,
					password: formData.password,
					role: formData.role,
					phone: formData.phone,
					address: formData.address,
					city: formData.city,
					country: formData.country,
				}),
			});

			const data = await response.json().catch(() => ({}));

			if (response.ok) {
				if (data?.user) {
					try {
						sessionStorage.setItem('jacxi.createdUser', JSON.stringify(data.user));
					} catch {}

					if (typeof BroadcastChannel !== 'undefined') {
						try {
							const bc = new BroadcastChannel('jacxi-users');
							bc.postMessage({ action: 'created', user: data.user });
							bc.close();
						} catch {}
					}
				}

				toast.success('User created successfully');
				setTimeout(() => router.push(successRedirect), 800);
			} else {
				const msg = data?.message || 'Registration failed';
				toast.error(msg);
				setIsLoading(false);
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : 'An error occurred. Please try again.';
			toast.error(message);
			setIsLoading(false);
		}
	};

	return (
		<DashboardSurface>
			<PageHeader
				showBreadcrumbs
				title={accountType === 'user' ? 'Create Internal User' : 'Create Customer'}
				description={accountType === 'user' ? 'Create a new internal admin or team account' : 'Create a new customer account'}
				actions={
					<Link href={successRedirect}>
						<Button variant="outline" size="sm" className="border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]">
							Back
						</Button>
					</Link>
				}
			/>

			<div className="max-w-3xl">
				<DashboardPanel>
					<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, marginBottom: '32px'}}>
						<MilestoneStepper steps={steps.map((label, index) => ({ id: String(index), label: label }))} currentStepId={String(activeStep)} />
					</JXBox>

					{/* Form Content */}
					<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, minHeight: '280px'}}>
						{activeStep === 0 && (
							<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'grid', gap: '20px'}} className="grid-cols-1 grid sm:grid-cols-[1fr_1fr]">
								{/* Name */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="name" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Full Name</label>
									<div className="min-w-0 flex-1"><FormField id="name" name="name" type="text" value={formData.name} onChange={handleChange} required placeholder="Enter full name" leftIcon={<PersonIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
								{/* Email */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="email" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Email</label>
									<div className="min-w-0 flex-1"><FormField id="email" name="email" type="email" value={formData.email} onChange={handleChange} required placeholder="Enter email address" leftIcon={<EmailIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
								{/* Role */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="role" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Role</label>
									{accountType === 'customer' ? (
										<div className="min-w-0 flex-1"><FormField id="role" name="role" value="Customer" disabled leftIcon={<BadgeIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
									) : (
										<div className="min-w-0 flex-1"><BareSelect options={[{ value: "admin", label: 'Admin' }, { value: "manager", label: 'Manager' }, { value: "finance", label: 'Finance' }, { value: "operations", label: 'Operations' }, { value: "customer_service", label: 'Customer Service' }]} value={formData.role} id="role" name="role" leftIcon={<BadgeIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} onChange={handleChange as unknown as React.ChangeEventHandler<HTMLSelectElement>} /></div>
									)}
								</JXBox>
							</JXBox>
						)}

						{activeStep === 1 && (
							<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'grid', gap: '20px'}} className="grid-cols-1 grid sm:grid-cols-[1fr_1fr]">
								{/* Phone */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="phone" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Phone</label>
									<div className="min-w-0 flex-1"><FormField id="phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} placeholder="Enter phone number" leftIcon={<PhoneIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
								{/* Address */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="address" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Address</label>
									<div className="min-w-0 flex-1"><FormField id="address" name="address" type="text" value={formData.address} onChange={handleChange} placeholder="Enter address" leftIcon={<HomeIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
								{/* City */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0}}>
									<label className="text-sm leading-relaxed" htmlFor="city" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>City</label>
									<div className="min-w-0 flex-1"><FormField id="city" name="city" type="text" value={formData.city} onChange={handleChange} placeholder="Enter city" leftIcon={<LocationCityIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
								{/* Country */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0}}>
									<label className="text-sm leading-relaxed" htmlFor="country" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Country</label>
									<div className="min-w-0 flex-1"><FormField id="country" name="country" type="text" value={formData.country} onChange={handleChange} placeholder="Enter country" leftIcon={<PublicIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} /></div>
								</JXBox>
							</JXBox>
						)}

						{activeStep === 2 && (
							<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'grid', gap: '20px'}} className="grid-cols-1 grid sm:grid-cols-[1fr_1fr]">
								{/* Password */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="password" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Password</label>
									<div className="min-w-0 flex-1"><FormField id="password" name="password" type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange} required placeholder="Enter password (min. 6 characters)" leftIcon={<LockIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} rightElement={<IconButton icon={showPassword ? <VisibilityOff className="h-[20px] w-[20px]" /> : <Visibility className="h-[20px] w-[20px]" />} ariaLabel={showPassword ? 'Hide password' : 'Show password'} variant="ghost" size="md" onClick={() => setShowPassword(!showPassword)} style={{color: 'var(--accent-gold)'}} />} /></div>
								</JXBox>
								{/* Confirm Password */}
								<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, gridColumn: '1 / -1'}}>
									<label className="text-sm leading-relaxed" htmlFor="confirmPassword" style={{display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px'}}>Confirm Password</label>
									<div className="min-w-0 flex-1"><FormField id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={formData.confirmPassword} onChange={handleChange} required placeholder="Confirm password" leftIcon={<LockIcon className="h-[20px] w-[20px]" style={{color: 'var(--text-secondary)'}} />} rightElement={<IconButton icon={showConfirmPassword ? <VisibilityOff className="h-[20px] w-[20px]" /> : <Visibility className="h-[20px] w-[20px]" />} ariaLabel={showConfirmPassword ? 'Hide password' : 'Show password'} variant="ghost" size="md" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{color: 'var(--accent-gold)'}} />} /></div>
								</JXBox>
							</JXBox>
						)}
					</JXBox>

					{/* Actions */}
					<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'flex', flexDirection: 'row', paddingTop: '32px', gap: '16px', borderTop: '1px solid var(--border)', marginTop: '24px'}}>
						<Button
							variant="outline"
							disabled={activeStep === 0}
							onClick={handleBack}
							style={{color: 'var(--text-secondary)'}}
						>
							Back
						</Button>
						<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, flex: '1 1 auto'}} />
						{activeStep === 0 && (
							<Button
								variant="ghost"
								onClick={() => router.push(successRedirect)}
								style={{color: 'var(--text-secondary)', marginRight: '8px'}}
							>
								Cancel
							</Button>
						)}
						<Button
							onClick={handleNext}
							variant="primary"
							disabled={isLoading}
							style={{backgroundColor: 'var(--accent-gold)', color: '#000000', fontWeight: 600}}
						>
							{activeStep === steps.length - 1 ? (isLoading ? 'Creating...' : 'Create Account') : 'Next'}
						</Button>
					</JXBox>
				</DashboardPanel>
			</div>
		</DashboardSurface>
	);
}

// useSearchParams() must sit under a Suspense boundary or static
// prerendering fails (missing-suspense-with-csr-bailout).
export default function CreateUserPage() {
  return (
    <Suspense fallback={<div aria-busy="true" style={{ minHeight: '50vh' }} />}>
      <CreateUserPageContent />
    </Suspense>
  );
}
