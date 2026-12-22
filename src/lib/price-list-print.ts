import { formatMoney as formatCurrency } from '@/lib/format';
import { US_STATES, type AuctionRateEntry } from '@/lib/shipping-rate-calculator';
import { JACXI_LOGO_BASE64 } from './jacxi-pdf-logo-base64';

export interface PrintCompanyPriceListOptions {
  companyName: string;
  companyType?: string | null;
  priceListName?: string | null;
  destinationLabel?: string | null;
  sourceFileName?: string | null;
  effectiveDate?: string | null;
  auctionRates: AuctionRateEntry[];
  stateRates?: Record<string, number> | null;
  filterInfo?: {
    selectedState?: string | null;
    searchQuery?: string | null;
  } | null;
  logoUrl?: string | null;
  legType?: 'ocean' | 'transit';
  rates?: {
    sedan: number;
    suv: number;
    pickup?: number;
    motorcycle?: number;
    van?: number;
  };
  origin?: string | null;
  destination?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  terms?: string[] | null;
  carrierInfo?: {
    name?: string;
    brand?: string;
    phone?: string;
    slogan?: string;
    website?: string;
  } | null;
}

export interface PrintTransitPriceListOptions {
  companyName: string;
  companyType?: string | null;
  priceListName?: string | null;
  origin?: string | null;
  destination?: string | null;
  destinationLabel?: string | null;
  sourceFileName?: string | null;
  effectiveDate?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  rates: {
    sedan: number;
    suv: number;
    pickup?: number;
    motorcycle?: number;
    van?: number;
  };
  terms?: string[] | null;
  carrierInfo?: {
    name?: string;
    brand?: string;
    phone?: string;
    slogan?: string;
    website?: string;
  } | null;
  logoUrl?: string | null;
  legType?: 'transit';
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDate(value?: string | null) {
  if (!value) return 'Not specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

function getLogo(logoUrl?: string | null) {
  if (logoUrl) return logoUrl;
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem('jacxi_site_branding_cache');
      const parsed = cached ? JSON.parse(cached) : null;
      if (parsed?.logoUrl) return String(parsed.logoUrl);
    } catch {
      // Keep the bundled brand mark as the fallback.
    }
  }
  return JACXI_LOGO_BASE64;
}

function baseStyles() {
  return `
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      background: #fff;
      color: #171717;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .clean-document {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: #fff;
      padding: 16mm 15mm 14mm;
    }
    .document-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding-bottom: 5mm;
      border-bottom: 0.6mm solid #171717;
    }
    .brand-logo { height: 13mm; max-width: 55mm; object-fit: contain; }
    .document-kind { text-align: right; }
    .document-kind strong {
      display: block;
      font-size: 14pt;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .document-kind span { color: #666; font-size: 8.5pt; }
    .title-block { padding: 7mm 0 5mm; }
    .title-block h1 {
      margin: 0;
      font-size: 20pt;
      line-height: 1.15;
      letter-spacing: -0.02em;
    }
    .title-block p { margin: 2mm 0 0; color: #555; }
    .metadata {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 3mm;
      margin-bottom: 6mm;
      padding: 3mm 0;
      border-top: 0.25mm solid #ddd;
      border-bottom: 0.25mm solid #ddd;
    }
    .metadata-item span {
      display: block;
      color: #777;
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .metadata-item strong { display: block; margin-top: 0.7mm; font-size: 9.5pt; }
    .section { margin-top: 5mm; }
    .section-title {
      margin: 0 0 2mm;
      font-size: 9pt;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    th, td {
      border-bottom: 0.25mm solid #d7d7d7;
      padding: 2mm 2.2mm;
      text-align: left;
      vertical-align: top;
    }
    th {
      border-top: 0.35mm solid #171717;
      border-bottom: 0.35mm solid #171717;
      font-size: 8pt;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    td { font-size: 8.8pt; }
    .number { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    tbody tr:nth-child(even) { background: #f7f7f7; }
    .empty {
      padding: 7mm 3mm;
      border: 0.25mm solid #ddd;
      color: #666;
      text-align: center;
    }
    .terms {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2mm 8mm;
      margin: 0;
      padding-left: 4mm;
      color: #444;
      font-size: 8.5pt;
    }
    .document-footer {
      margin-top: 8mm;
      padding-top: 3mm;
      border-top: 0.25mm solid #ddd;
      display: flex;
      justify-content: space-between;
      color: #777;
      font-size: 8pt;
    }
    @page { size: A4 portrait; margin: 0; }
    @media print {
      .clean-document {
        width: 210mm;
        min-height: 297mm;
        margin: 0;
      }
      tr { break-inside: avoid; }
    }
  `;
}

export function generatePriceListPrintHtml(options: PrintCompanyPriceListOptions): string {
  const companyName = options.companyName || 'JACXI SHIPPING';
  const priceListName = options.priceListName || 'Active Price List';
  const destinationLabel = options.destinationLabel || 'Standard Destination';
  const effectiveDate = formatDate(options.effectiveDate || options.effectiveFrom);
  const sourceFileName = options.sourceFileName || 'Not specified';
  const logo = escapeHtml(getLogo(options.logoUrl));
  const auctionRates = [...(options.auctionRates || [])].sort((left, right) =>
    left.stateCode.localeCompare(right.stateCode) ||
    left.branch.localeCompare(right.branch) ||
    left.city.localeCompare(right.city),
  );
  const stateEntries = Object.entries(options.stateRates || {})
    .filter(([, value]) => Number.isFinite(value) && value > 0)
    .sort(([left], [right]) => left.localeCompare(right));
  const stateNameByCode = new Map(US_STATES.map((state) => [state.code, state.name]));

  const laneRows = auctionRates.length
    ? auctionRates.map((rate) => `
        <tr>
          <td>${escapeHtml(stateNameByCode.get(rate.stateCode.toUpperCase()) || rate.stateCode)}</td>
          <td>${escapeHtml(rate.branch || '—')}</td>
          <td>${escapeHtml(rate.city || '—')}</td>
          <td>${escapeHtml(rate.loadingPoint || '—')}</td>
          <td class="number">${escapeHtml(formatCurrency(rate.total))}</td>
        </tr>`).join('')
    : '<tr><td colspan="5"><div class="empty">No auction rate rows available</div></td></tr>';

  const stateRows = stateEntries.length
    ? stateEntries.map(([stateCode, value]) => `
        <tr>
          <td>${escapeHtml(stateCode)}</td>
          <td>${escapeHtml(stateNameByCode.get(stateCode) || stateCode)}</td>
          <td class="number">${escapeHtml(formatCurrency(value))}</td>
        </tr>`).join('')
    : '<tr><td colspan="3"><div class="empty">No state rates available</div></td></tr>';

  const filterParts = [
    options.filterInfo?.selectedState ? `State: ${options.filterInfo.selectedState}` : null,
    options.filterInfo?.searchQuery ? `Search: ${options.filterInfo.searchQuery}` : null,
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(companyName)} — ${escapeHtml(priceListName)}</title>
  <style>${baseStyles()}</style>
</head>
<body>
  <main class="clean-document">
    <header class="document-header">
      <img class="brand-logo" src="${logo}" alt="${escapeHtml(companyName)}">
      <div class="document-kind">
        <strong>Price List</strong>
        <span>Static reference rate sheet</span>
      </div>
    </header>

    <section class="title-block">
      <h1>${escapeHtml(priceListName)}</h1>
      <p>${escapeHtml(destinationLabel)}</p>
    </section>

    <section class="metadata">
      <div class="metadata-item">
        <span>Company</span>
        <strong>${escapeHtml(companyName)}</strong>
      </div>
      <div class="metadata-item">
        <span>Effective</span>
        <strong>${escapeHtml(effectiveDate)}</strong>
      </div>
      <div class="metadata-item">
        <span>Source</span>
        <strong>${escapeHtml(sourceFileName)}</strong>
      </div>
    </section>

    ${filterParts.length ? `<p><strong>Printed selection:</strong> ${escapeHtml(filterParts.join(' · '))}</p>` : ''}

    <section class="section">
      <h2 class="section-title">Auction lanes</h2>
      <table>
        <thead>
          <tr>
            <th style="width:18%">State</th>
            <th style="width:24%">Branch</th>
            <th style="width:20%">City</th>
            <th style="width:22%">Loading point</th>
            <th class="number" style="width:16%">Rate</th>
          </tr>
        </thead>
        <tbody>${laneRows}</tbody>
      </table>
    </section>

    <section class="section">
      <h2 class="section-title">State rates</h2>
      <table>
        <thead>
          <tr>
            <th style="width:15%">Code</th>
            <th>State</th>
            <th class="number" style="width:22%">Rate</th>
          </tr>
        </thead>
        <tbody>${stateRows}</tbody>
      </table>
    </section>

    <footer class="document-footer">
      <span>${escapeHtml(companyName)} · Reference only</span>
      <span>Generated ${escapeHtml(new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: '2-digit' }).format(new Date()))}</span>
    </footer>
  </main>
  <script>
    window.addEventListener('load', () => {
      window.print();
    });
  </script>
</body>
</html>`;
}

export function generateTransitPriceListPrintHtml(options: PrintTransitPriceListOptions): string {
  const companyName = options.companyName || 'JACXI SHIPPING';
  const priceListName = options.priceListName || 'Overland Transit Tariff';
  const origin = options.origin || 'Mersin, Turkey';
  const destination = options.destination || options.destinationLabel || 'Islam Qala, Herat';
  const effectiveDate = formatDate(options.effectiveFrom || options.effectiveDate);
  const sourceFileName = options.sourceFileName || 'Not specified';
  const logo = escapeHtml(getLogo(options.logoUrl));
  const rates = [
    ['Sedan', options.rates.sedan],
    ['SUV', options.rates.suv],
    ['Pickup', options.rates.pickup],
    ['Motorcycle', options.rates.motorcycle],
    ['Van', options.rates.van],
  ].filter(([, value]) => typeof value === 'number' && value > 0);
  const terms = options.terms?.filter((term) => term.trim()).slice(0, 8) || [];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(companyName)} — ${escapeHtml(priceListName)}</title>
  <style>${baseStyles()}</style>
</head>
<body>
  <main class="clean-document">
    <header class="document-header">
      <img class="brand-logo" src="${logo}" alt="${escapeHtml(companyName)}">
      <div class="document-kind">
        <strong>Transit Tariff</strong>
        <span>Static reference rate sheet</span>
      </div>
    </header>

    <section class="title-block">
      <h1>${escapeHtml(priceListName)}</h1>
      <p>${escapeHtml(origin)} → ${escapeHtml(destination)}</p>
    </section>

    <section class="metadata">
      <div class="metadata-item">
        <span>Company</span>
        <strong>${escapeHtml(companyName)}</strong>
      </div>
      <div class="metadata-item">
        <span>Effective</span>
        <strong>${escapeHtml(effectiveDate)}</strong>
      </div>
      <div class="metadata-item">
        <span>Source</span>
        <strong>${escapeHtml(sourceFileName)}</strong>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">Vehicle rates</h2>
      <table>
        <thead>
          <tr>
            <th>Vehicle type</th>
            <th class="number" style="width:28%">Reference rate</th>
          </tr>
        </thead>
        <tbody>
          ${rates.map(([label, value]) => `
            <tr>
              <td>${escapeHtml(label)}</td>
              <td class="number">${escapeHtml(formatCurrency(Number(value)))}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </section>

    ${terms.length ? `
      <section class="section">
        <h2 class="section-title">Terms</h2>
        <ul class="terms">${terms.map((term) => `<li>${escapeHtml(term)}</li>`).join('')}</ul>
      </section>` : ''}

    <footer class="document-footer">
      <span>${escapeHtml(companyName)} · Reference only</span>
      <span>Generated ${escapeHtml(new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: '2-digit' }).format(new Date()))}</span>
    </footer>
  </main>
  <script>
    window.addEventListener('load', () => {
      window.print();
    });
  </script>
</body>
</html>`;
}

export function openPrintDocument(html: string): void {
  if (typeof window === 'undefined') return;
  const printWindow = window.open('', '_blank', 'width=1020,height=850,scrollbars=yes,resizable=yes');
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

export function printTransitPriceList(options: PrintTransitPriceListOptions): void {
  if (typeof window === 'undefined') return;
  openPrintDocument(generateTransitPriceListPrintHtml(options));
}

export function printCompanyPriceList(options: PrintCompanyPriceListOptions): void {
  if (typeof window === 'undefined') return;
  if (
    options.legType === 'transit' ||
    (!options.auctionRates?.length && options.rates?.sedan)
  ) {
    printTransitPriceList(options as unknown as PrintTransitPriceListOptions);
    return;
  }
  openPrintDocument(generatePriceListPrintHtml(options));
}
