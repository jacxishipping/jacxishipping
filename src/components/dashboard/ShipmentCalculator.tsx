'use client';
import { formatMoney as formatCurrency } from '@/lib/format';

import { useMemo, useEffect, useState } from 'react';
import { Button, FormField, Select } from '@/components/design-system';
import { Calculator, MapPin, Truck, ArrowRight, CheckCircle2, Ship, ShieldCheck, Navigation, Printer } from 'lucide-react';
import { printTransitPriceList } from '@/lib/price-list-print';
import { motion, AnimatePresence } from 'framer-motion';
import {
    type AuctionRateEntry,
    DEFAULT_SHIPPING_RATE_CONFIG,
    US_STATES,
    type ShippingRateCalculatorConfig,
    normalizeShippingRateConfig,
    normalizeStaticShippingRateConfig,
} from '@/lib/shipping-rate-calculator';

type TransitConfig = {
    name?: string;
    destinationLabel?: string;
    origin?: string;
    destination?: string;
    rates?: { sedan?: number; suv?: number };
    terms?: string[];
    effectiveFrom?: string;
    effectiveTo?: string;
    company?: { name?: string; brand?: string; phone?: string; slogan?: string; website?: string };
};

type CompanyRateOption = {
    id: string;
    name: string;
    priceListConfig?: (ShippingRateCalculatorConfig & { transit?: TransitConfig }) | null;
    priceLists?: Array<{
        id: string;
        name: string;
        importedAuctionRateCount: number;
        importedStateRateCount: number;
        destinationLabel: string;
        sourceFileName: string;
        createdAt: string;
        config?: unknown;
    }>;
};

type CalculatorAuctionRate = AuctionRateEntry & {
    companyId?: string;
    companyName?: string;
    priceListName?: string;
    sourceFileName?: string;
};

type CalculationTrace = {
    companyName: string;
    priceListName: string;
    priceListId: string;
    sourceFileName: string;
    baseRate: number;
    multiplier: number;
    rowSource: string;
    rowConfidence: string;
    laneLabel: string;
    isExactLocation: boolean;
    locationName?: string;
    // Dual-leg details
    destinationScope: 'door_islam_qala' | 'port_only';
    oceanCost: number;
    transitCost: number;
    portName: string;
    transitOrigin: string;
    transitDestination: string;
};

export default function ShipmentCalculator() {
    const [origin, setOrigin] = useState('');
    const [pickupLocation, setPickupLocation] = useState('');
    const [vehicleType, setVehicleType] = useState('sedan');
    const [destinationScope, setDestinationScope] = useState<'door_islam_qala' | 'port_only'>('door_islam_qala');
    const [pickupCity, setPickupCity] = useState('');
    const [pickupBranch, setPickupBranch] = useState('');
    const [estimatedCost, setEstimatedCost] = useState<number | null>(null);
    const [defaultConfig, setDefaultConfig] = useState<ShippingRateCalculatorConfig>(DEFAULT_SHIPPING_RATE_CONFIG);
    const [companies, setCompanies] = useState<CompanyRateOption[]>([]);
    const [companyId, setCompanyId] = useState('');
    const [calculationTrace, setCalculationTrace] = useState<CalculationTrace | null>(null);
    // Key of the inputs the quote was computed from; a changed key invalidates the quote.
    const [quoteKey, setQuoteKey] = useState('');

    const selectedCompany = companies.find((company) => company.id === companyId);
    const activeCompanyPriceList = selectedCompany?.priceLists?.[0];
    const effectiveConfig = companyId
        ? normalizeStaticShippingRateConfig(selectedCompany?.priceListConfig)
        : defaultConfig;
    const currentQuoteKey = `${companyId}|${origin}`;
    const visibleEstimatedCost = quoteKey === currentQuoteKey ? estimatedCost : null;
    const visibleCalculationTrace = quoteKey === currentQuoteKey ? calculationTrace : null;

    useEffect(() => {
        let isMounted = true;

        fetch('/api/settings/shipping-rates', { cache: 'no-store' })
            .then((response) => response.ok ? response.json() : null)
            .then((data) => {
                if (isMounted && data?.config) {
                    setDefaultConfig(data.config);
                    setVehicleType(data.config.vehicleTypes?.[0]?.id || 'sedan');
                }
            })
            .catch(() => {
                if (isMounted) setDefaultConfig(DEFAULT_SHIPPING_RATE_CONFIG);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        let isMounted = true;

        fetch('/api/finance/companies?active=true&companyType=SHIPPING', { cache: 'no-store' })
            .then((response) => response.ok ? response.json() : null)
            .then((data) => {
                if (isMounted) setCompanies(data?.companies || []);
            })
            .catch(() => {
                if (isMounted) setCompanies([]);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    // Aggregate exact auction lanes for the selected origin state
    const availableAuctionRates = useMemo<CalculatorAuctionRate[]>(() => {
        if (!origin) return [];
        if (companyId) {
            return effectiveConfig.auctionRates
                .filter((rate) => rate.stateCode === origin)
                .map((rate) => ({
                    ...rate,
                    companyId: selectedCompany?.id,
                    companyName: selectedCompany?.name,
                    priceListName: activeCompanyPriceList?.name || 'Active Price List',
                    sourceFileName: activeCompanyPriceList?.sourceFileName || '',
                }));
        }

        // When companyId is empty, aggregate auction rates from all active company price lists
        const list: CalculatorAuctionRate[] = [];
        for (const comp of companies) {
            const activeList = comp.priceLists?.[0];
            const compConfig = normalizeStaticShippingRateConfig(activeList?.config || comp.priceListConfig);
            const matching = compConfig.auctionRates.filter((r) => r.stateCode === origin);
            for (const r of matching) {
                list.push({
                    ...r,
                    companyId: comp.id,
                    companyName: comp.name,
                    priceListName: activeList?.name || 'Active Price List',
                    sourceFileName: activeList?.sourceFileName || '',
                });
            }
        }

        if (list.length === 0) {
            return defaultConfig.auctionRates
                .filter((rate) => rate.stateCode === origin)
                .map((rate) => ({ ...rate, companyName: 'Default Rates' }));
        }

        return list;
    }, [origin, companyId, effectiveConfig, companies, selectedCompany, activeCompanyPriceList, defaultConfig]);

    const formatAuctionRateLabel = (rate: CalculatorAuctionRate) => {
        const location = [rate.branch, rate.city].filter(Boolean).join(' - ');
        const loadingPoint = rate.loadingPoint ? ` to ${rate.loadingPoint}` : '';
        const companyTag = !companyId && rate.companyName ? ` • ${rate.companyName}` : '';
        return `${location || rate.stateCode}${loadingPoint}: ${formatCurrency(rate.total)}${companyTag}`;
    };

    const handleCalculate = () => {
        if (!origin) return;

        let selectedAuctionRate: CalculatorAuctionRate | null = pickupLocation !== ''
            ? availableAuctionRates[Number(pickupLocation)] || null
            : null;

        // If not selected in dropdown, check if city or branch was typed
        if (!selectedAuctionRate && (pickupCity || pickupBranch)) {
            const qCity = pickupCity.trim().toLowerCase();
            const qBranch = pickupBranch.trim().toLowerCase();
            selectedAuctionRate = availableAuctionRates.find((r) => {
                const matchCity = qCity && (r.city.toLowerCase().includes(qCity) || qCity.includes(r.city.toLowerCase()));
                const matchBranch = qBranch && (r.branch.toLowerCase().includes(qBranch) || qBranch.includes(r.branch.toLowerCase()));
                return Boolean((qCity && matchCity) || (qBranch && matchBranch));
            }) || null;
        }

        const isExactLocation = Boolean(selectedAuctionRate);
        const baseRate = selectedAuctionRate ? selectedAuctionRate.total : (effectiveConfig.stateRates[origin] || effectiveConfig.fallbackRate);
        const multiplier = effectiveConfig.vehicleTypes.find(v => v.id === vehicleType)?.multiplier || 1;
        const oceanCost = Math.round(baseRate * multiplier);

        // Transit lookup: Check company active transit configuration
        const activeTransit = selectedCompany?.priceListConfig?.transit;
        const portName = (effectiveConfig.destinationLabel?.toLowerCase().includes('uae') || effectiveConfig.destinationLabel?.toLowerCase().includes('jebel'))
            ? 'Jebel Ali / Dubai, UAE'
            : 'Mersin Port, Turkey';

        const isSuvOrHeavy = vehicleType === 'suv' || vehicleType === 'pickup' || vehicleType === 'van' || vehicleType === 'heavy';
        const transitCost = destinationScope === 'door_islam_qala'
            ? (isSuvOrHeavy ? (activeTransit?.rates?.suv || 2400) : (activeTransit?.rates?.sedan || 2300))
            : 0;

        const totalCost = oceanCost + transitCost;

        setEstimatedCost(totalCost);
        setQuoteKey(currentQuoteKey);
        setCalculationTrace({
            companyName: selectedAuctionRate?.companyName || selectedCompany?.name || 'Shipping Rate Sheet',
            priceListName: selectedAuctionRate?.priceListName || activeCompanyPriceList?.name || 'Default rate settings',
            priceListId: selectedAuctionRate?.companyId || activeCompanyPriceList?.id || 'rate-sheet',
            sourceFileName: selectedAuctionRate?.sourceFileName || activeCompanyPriceList?.sourceFileName || effectiveConfig.updatedFromPdfName || 'manual settings',
            baseRate,
            multiplier,
            rowSource: isExactLocation ? 'Exact Location Rate' : (effectiveConfig.stateRates[origin] ? 'State Flat Rate' : 'Fallback Rate'),
            rowConfidence: isExactLocation ? 'high' : 'standard',
            laneLabel: selectedAuctionRate
                ? `${[selectedAuctionRate.branch, selectedAuctionRate.city].filter(Boolean).join(' - ')}, ${selectedAuctionRate.stateCode}`
                : `${origin} State Rate`,
            isExactLocation,
            locationName: selectedAuctionRate
                ? [selectedAuctionRate.branch, selectedAuctionRate.city].filter(Boolean).join(' - ')
                : undefined,
            destinationScope,
            oceanCost,
            transitCost,
            portName,
            transitOrigin: activeTransit?.origin || portName,
            transitDestination: activeTransit?.destination || 'Islam Qala, Herat (Afghanistan)',
        });
    };

    return (
        <div style={{padding: '0px', borderRadius: '24px', overflow: 'hidden', border: '1px solid var(--border)', background: 'linear-gradient(145deg, var(--panel), var(--background))', height: '100%', display: 'flex', flexDirection: 'column'}} className="rounded-xl border border-[var(--border)] bg-[var(--panel)]">
            <div style={{padding: '24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '16px', backgroundColor: 'var(--panel)'}}>
                <div style={{padding: '12px', borderRadius: '16px', backgroundColor: 'var(--accent-gold)', color: 'var(--accent-gold-foreground)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(218, 165, 32, 0.3)'}}>
                    <Calculator size={24} />
                </div>
                <div>
                    <h4 style={{fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2}} className="text-[1rem] font-semibold leading-tight">
                        Quick Rate Calculator
                    </h4>
                    <p style={{color: 'var(--text-secondary)'}} className="text-[0.875rem]">
                        Exact location shipping quotes to {effectiveConfig.destinationLabel}
                    </p>
                </div>
            </div>

            <div style={{padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px'}}>
                
                {/* Destination Corridor Scope Selector */}
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', padding: '4px', backgroundColor: 'var(--background)', borderRadius: '16px', border: '1px solid var(--border)'}}>
                    <Button
                        variant={destinationScope === 'door_islam_qala' ? 'primary' : 'ghost'}
                        size="sm"
                        icon={<Truck size={14} />}
                        onClick={() => {
                            setDestinationScope('door_islam_qala');
                            setEstimatedCost(null);
                            setCalculationTrace(null);
                        }}
                    >
                        Door to Islam Qala (2 Legs)
                    </Button>
                    <Button
                        variant={destinationScope === 'port_only' ? 'primary' : 'ghost'}
                        size="sm"
                        icon={<Ship size={14} />}
                        onClick={() => {
                            setDestinationScope('port_only');
                            setEstimatedCost(null);
                            setCalculationTrace(null);
                        }}
                    >
                        Port Only ({effectiveConfig.destinationLabel?.split(',')[0] || 'Mersin/UAE'})
                    </Button>
                </div>

                {/* Route Visual */}
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingLeft: '16px', paddingRight: '16px', paddingTop: '10px', paddingBottom: '10px', backgroundColor: 'var(--background)', borderRadius: '16px', border: '1px solid var(--border)'}}>
                    <div style={{display: 'flex', flexDirection: 'column'}}>
                        <span style={{color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1}} className="text-[0.75rem]">
                            From (Auction)
                        </span>
                        <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                            <MapPin size={16} className="text-red-500" />
                            <span style={{fontWeight: 600, color: 'var(--text-primary)'}} className="text-[0.75rem]">
                                {origin ? US_STATES.find(s => s.code === origin)?.name : 'Origin (USA)'}
                            </span>
                        </div>
                    </div>
                    <ArrowRight size={16} style={{ color: 'var(--text-secondary)' }} />
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end'}}>
                        <span style={{color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1}} className="text-[0.75rem]">
                            {destinationScope === 'door_islam_qala' ? 'Final Destination' : 'Port of Arrival'}
                        </span>
                        <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                            <MapPin size={16} className="text-green-500" />
                            <span style={{fontWeight: 600, color: 'var(--text-primary)'}} className="text-[0.75rem]">
                                {destinationScope === 'door_islam_qala' ? 'Islam Qala, Herat (Afghanistan)' : (effectiveConfig.destinationLabel || 'Port of Arrival')}
                            </span>
                        </div>
                    </div>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                    <div style={{backgroundColor: 'var(--background)'}}><Select label="Company Rate Sheet" value={companyId} onChange={(val) => {
                                setCompanyId(String(val));
                                setPickupLocation('');
                                setPickupCity('');
                                setPickupBranch('');
                                setEstimatedCost(null);
                                setCalculationTrace(null);
                            }} options={[{ value: "", label: 'All Companies (Exact Location Rates)' }, ...companies.map((company) => { const hasTransit = Boolean(company.priceListConfig?.transit || company.priceLists?.some((p) => p.destinationLabel?.toLowerCase().includes('islam'))); const activeList = company.priceLists?.[0]; const rowCount = activeList ? activeList.importedAuctionRateCount || activeList.importedStateRateCount : company.priceListConfig?.auctionRates?.length || 0; return ({ value: company.id, label: `${company.name}${rowCount ? ` (${rowCount} ocean lanes)` : ''}${hasTransit ? ' • Overland Transit Active' : ''}` }); })]} /></div>

                    <div style={{backgroundColor: 'var(--background)'}}><Select label="Pickup State" value={origin} onChange={(val) => {
                                setOrigin(String(val));
                                setPickupLocation('');
                                setEstimatedCost(null); // Reset on change
                                setCalculationTrace(null);
                            }} options={US_STATES.map((state) => ({ value: state.code, label: `${state.name} (${state.code})` }))} /></div>

                    {availableAuctionRates.length > 0 && (
                        <div style={{backgroundColor: 'var(--background)'}}><Select label="Pickup Location (Exact Price)" value={pickupLocation} onChange={(val) => {
                                    setPickupLocation(String(val));
                                    setEstimatedCost(null);
                                    setCalculationTrace(null);
                                }} options={[{ value: "", label: companyId
                                        ? `State flat rate (${formatCurrency(effectiveConfig.stateRates[origin] || effectiveConfig.fallbackRate)})`
                                        : 'Select location for exact price' }, ...availableAuctionRates.map((rate, index) => ({ value: String(index), label: formatAuctionRateLabel(rate) }))]} /></div>
                    )}

                    {!pickupLocation && (
                        <>
                            <div style={{backgroundColor: 'var(--background)'}}><FormField label="Pickup City" value={pickupCity} onChange={(event) => {
                                    setPickupCity(event.target.value);
                                    setEstimatedCost(null);
                                    setCalculationTrace(null);
                                }} placeholder="e.g. Florence, Los Angeles" size="small" /></div>
                            <div style={{backgroundColor: 'var(--background)'}}><FormField label="Auction Branch" value={pickupBranch} onChange={(event) => {
                                    setPickupBranch(event.target.value);
                                    setEstimatedCost(null);
                                    setCalculationTrace(null);
                                }} placeholder="e.g. Copart, IAA" size="small" /></div>
                        </>
                    )}

                    <div style={{backgroundColor: 'var(--background)'}}><Select label="Vehicle Type" value={vehicleType} onChange={(val) => {
                                setVehicleType(String(val));
                                setEstimatedCost(null); // Reset on change
                                setCalculationTrace(null);
                            }} options={effectiveConfig.vehicleTypes.map((type) => ({ value: type.id, label: type.label }))} /></div>
                </div>

                <div style={{marginTop: 'auto', paddingTop: '8px'}}>
                    <Button 
                        variant="primary" 
                        fullWidth 
                        size="lg"
                        onClick={handleCalculate}
                        disabled={!origin}
                        icon={<Truck size={18} />}
                    >
                        Calculate Rate
                    </Button>
                    <span style={{display: 'block', textAlign: 'center', marginTop: '8px', color: 'var(--text-secondary)'}} className="text-[0.75rem]">
                        {pickupLocation !== '' && availableAuctionRates[Number(pickupLocation)]
                            ? `Exact location rate: ${formatAuctionRateLabel(availableAuctionRates[Number(pickupLocation)])}.`
                            : availableAuctionRates.length > 0
                                ? `${availableAuctionRates.length} exact auction locations available for ${origin}. Select one to see exact price.`
                                : activeCompanyPriceList
                                    ? `Using ${activeCompanyPriceList.name} from ${activeCompanyPriceList.sourceFileName}.`
                                    : 'Rates update daily and include ocean freight & standard handling.'}
                    </span>
                </div>

                <AnimatePresence>
                    {visibleEstimatedCost !== null && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                        >
                            <div style={{marginTop: '16px', padding: '20px', borderRadius: '20px', backgroundColor: visibleCalculationTrace?.isExactLocation ? 'rgba(var(--success-rgb), 0.08)' : 'rgba(var(--accent-gold-rgb), 0.1)', border: visibleCalculationTrace?.isExactLocation ? '1px solid rgba(var(--success-rgb), 0.4)' : '1px solid rgba(var(--accent-gold-rgb), 0.5)', textAlign: 'center'}}>
                                <div style={{display: 'inline-flex', alignItems: 'center', gap: '6px', paddingLeft: '10px', paddingRight: '10px', paddingTop: '2.8px', paddingBottom: '2.8px', borderRadius: '12px', backgroundColor: visibleCalculationTrace?.destinationScope === 'door_islam_qala' ? 'rgba(var(--success-rgb), 0.18)' : 'rgba(var(--info-rgb), 0.18)', color: visibleCalculationTrace?.destinationScope === 'door_islam_qala' ? '#047857' : '#1d4ed8', fontWeight: 800, marginBottom: '8px', letterSpacing: '0.05em'}} className="text-xs">
                                    {visibleCalculationTrace?.destinationScope === 'door_islam_qala' ? <Truck size={14} /> : <Ship size={14} />}
                                    {visibleCalculationTrace?.destinationScope === 'door_islam_qala' ? 'DOOR-TO-ISLAM QALA, HERAT (2-LEG QUOTE)' : 'PORT OCEAN FREIGHT'}
                                </div>

                                <h4 style={{fontWeight: 850, color: 'var(--text-primary)', marginTop: '4px', marginBottom: '4px'}} className="text-[1.25rem] font-semibold leading-tight">
                                    {formatCurrency(visibleEstimatedCost)}
                                </h4>

                                <p style={{color: 'var(--text-secondary)', fontWeight: 600}} className="text-[0.875rem]">
                                    {visibleCalculationTrace?.destinationScope === 'door_islam_qala'
                                        ? `Total door-to-border landed price from ${visibleCalculationTrace?.laneLabel} to Islam Qala, Afghanistan`
                                        : `Port ocean freight for ${visibleCalculationTrace?.laneLabel} ➔ ${visibleCalculationTrace?.portName}`}
                                </p>

                                {/* Two-Leg Breakdown Cards (Door-to-Islam Qala) */}
                                {visibleCalculationTrace?.destinationScope === 'door_islam_qala' && (
                                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px', textAlign: 'left'}}>
                                        {/* Leg 1 Breakdown */}
                                        <div style={{padding: '12px', borderRadius: '16px', border: '1px solid var(--border)', backgroundColor: 'var(--panel)'}}>
                                            <div className="text-xs" style={{display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase'}}>
                                                <Ship size={14} className="text-blue-600" />
                                                Leg 1: Ocean Freight
                                            </div>
                                            <div className="text-xl" style={{fontWeight: 850, color: 'var(--text-primary)', marginTop: '4px'}}>
                                                {formatCurrency(visibleCalculationTrace.oceanCost)}
                                            </div>
                                            <div className="text-xs" style={{color: 'var(--text-secondary)', marginTop: '2px'}}>
                                                US Auction Yard ➔ {visibleCalculationTrace.portName}
                                            </div>
                                            <div className="text-xs" style={{color: 'var(--text-secondary)', marginTop: '2px'}}>
                                                Base {formatCurrency(visibleCalculationTrace.baseRate)} × {visibleCalculationTrace.multiplier} ({visibleCalculationTrace.rowSource})
                                            </div>
                                        </div>

                                        {/* Leg 2 Breakdown */}
                                        <div style={{padding: '12px', borderRadius: '16px', border: '1px solid rgba(var(--success-rgb), 0.4)', backgroundColor: 'rgba(var(--success-rgb), 0.06)'}}>
                                            <div className="text-xs" style={{display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, color: '#047857', textTransform: 'uppercase'}}>
                                                <Truck size={14} className="text-emerald-600" />
                                                Leg 2: Overland Transit
                                            </div>
                                            <div className="text-xl" style={{fontWeight: 850, color: 'var(--text-primary)', marginTop: '4px'}}>
                                                {formatCurrency(visibleCalculationTrace.transitCost)}
                                            </div>
                                            <div className="text-xs" style={{color: 'var(--text-secondary)', marginTop: '2px'}}>
                                                {visibleCalculationTrace.portName} ➔ Islam Qala Border
                                            </div>
                                            <div className="text-[0.6875rem]" style={{color: '#15803d', marginTop: '2px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px'}}>
                                                <ShieldCheck size={12} />
                                                Customs clearance included
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <span style={{display: 'block', color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: '12px'}} className="text-[0.75rem]">
                                    {visibleCalculationTrace?.destinationScope === 'door_islam_qala'
                                        ? `*Quote covers US towing, ocean container shipping to ${visibleCalculationTrace?.portName}, port customs clearance, and overland transit to Islam Qala.`
                                        : `*Quote covers ocean freight and standard terminal handling to ${effectiveConfig.destinationLabel}.`}
                                </span>
                                {visibleCalculationTrace && (
                                    <span style={{display: 'block', color: 'var(--text-secondary)', marginTop: '6px'}} className="text-[0.75rem]">
                                        Source: {visibleCalculationTrace.companyName} • {visibleCalculationTrace.priceListName} ({visibleCalculationTrace.isExactLocation ? 'Exact Auction Lane' : 'State Rate'})
                                    </span>
                                )}

                                {visibleCalculationTrace?.destinationScope === 'door_islam_qala' && (
                                    <div style={{marginTop: '16px', display: 'flex', justifyContent: 'center'}}>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            icon={<Printer size={14} />}
                                            onClick={() => {
                                                const matchedCompany = companies.find((c) => c.name === visibleCalculationTrace.companyName);
                                                const transitData = matchedCompany?.priceListConfig?.transit;
                                                printTransitPriceList({
                                                    companyName: visibleCalculationTrace.companyName || 'JACXI SHIPPING',
                                                    companyType: 'Shipping Carrier',
                                                    priceListName: 'Overland Transit Tariff (Islam Qala)',
                                                    origin: transitData?.origin || `${visibleCalculationTrace.portName} Port, Turkey`,
                                                    destination: transitData?.destination || 'Islam Qala, Herat (Afghanistan)',
                                                    destinationLabel: 'Islam Qala, Herat',
                                                    effectiveFrom: transitData?.effectiveFrom || 'Current Active Tariff',
                                                    effectiveTo: transitData?.effectiveTo,
                                                    rates: { sedan: transitData?.rates?.sedan ?? 2300, suv: transitData?.rates?.suv ?? 2400 },
                                                    terms: transitData?.terms,
                                                    carrierInfo: transitData?.company,
                                                });
                                            }}
                                        >
                                            Print Transit Tariff (Mersin ➔ Islam Qala)
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}