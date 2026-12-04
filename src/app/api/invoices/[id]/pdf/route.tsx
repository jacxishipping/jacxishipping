import { NextRequest, NextResponse } from 'next/server';
import { renderToStream } from '@react-pdf/renderer';
import { prisma } from '@/lib/db';
import InvoiceTemplate from '@/components/invoices/pdf/InvoiceTemplate';
import { auth } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';
import { verifySignedDownloadToken } from '../../../../../../mcps/jacxishipping/src/oauth';
import { verifyAuth } from '../../../../../../mcps/jacxishipping/src/auth';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;
        const token = request.nextUrl.searchParams.get('token');

        // Verify the token's *type* up front. The resource id is checked after
        // the invoice is loaded, because the URL may carry either the cuid or
        // the human invoice number.
        const tokenPayload = token ? verifySignedDownloadToken(token, 'invoice') : null;

        // Resolve the caller: a valid signed token, an authenticated session,
        // or a trusted MCP integration credential.
        let sessionUser: { id: string; role?: string | null } | null = null;
        let mcpAuthorized = false;

        if (!tokenPayload) {
            const session = await auth();
            if (session?.user?.id) {
                sessionUser = { id: session.user.id, role: session.user.role ?? null };
            } else {
                const mcpAuth = await verifyAuth(request);
                mcpAuthorized = mcpAuth.authenticated;
            }
        }

        if (!tokenPayload && !sessionUser && !mcpAuthorized) {
            return new NextResponse('Unauthorized', { status: 401 });
        }

        const invoice = await prisma.userInvoice.findFirst({
            where: {
                OR: [
                    { id },
                    { invoiceNumber: { equals: id, mode: 'insensitive' } },
                ],
            },
            include: {
                user: true,
                container: true,
                shipment: true,
                lineItems: {
                    include: {
                        shipment: true,
                    },
                    orderBy: {
                        createdAt: 'asc',
                    },
                },
            },
        });

        if (!invoice) {
            return new NextResponse('Invoice not found', { status: 404 });
        }

        if (tokenPayload) {
            // The signed token must be scoped to *this* invoice (by id or
            // number). A token issued for a different invoice must not unlock it.
            const tokenCoversInvoice =
                tokenPayload.resourceId === '*' ||
                tokenPayload.resourceId === invoice.id ||
                tokenPayload.resourceId === invoice.invoiceNumber;
            if (!tokenCoversInvoice) {
                return new NextResponse('Forbidden', { status: 403 });
            }
        } else if (sessionUser) {
            // A session may only download its own invoice unless it is staff.
            const canReadAllInvoices = hasPermission(sessionUser.role, 'invoices:manage');
            if (!canReadAllInvoices && invoice.userId !== sessionUser.id) {
                return new NextResponse('Forbidden', { status: 403 });
            }
        }
        // mcpAuthorized callers hold the integration API key and are full-trust.

        // @ts-ignore - renderToStream types can be tricky with NextResponse
        const stream = await renderToStream(<InvoiceTemplate invoice={invoice} />);

        const isDownload = request.nextUrl.searchParams.get('download') === '1';
        const disposition = isDownload ? 'attachment' : 'inline';

        return new NextResponse(stream as unknown as BodyInit, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `${disposition}; filename="Invoice-${invoice.invoiceNumber}.pdf"`,
            },
        });
    } catch (error) {
        console.error('PDF Generation Error:', error);
        return new NextResponse('Error generating PDF', { status: 500 });
    }
}
