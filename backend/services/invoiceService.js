import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import { InvoiceStatus } from '../lib/subscriptionConstants.js';
import { pngToPdfImage } from '../lib/pngImage.js';

const LOGO_PATH = process.env.GOORDER_LOGO_PATH || fileURLToPath(new URL('../../frontend/src/assets/goorderX.png', import.meta.url));
let cachedLogo;

function getLogoImage() {
  if (cachedLogo !== undefined) return cachedLogo;
  cachedLogo = null;
  try {
    if (fs.existsSync(LOGO_PATH)) cachedLogo = pngToPdfImage(fs.readFileSync(LOGO_PATH));
  } catch (err) {
    console.error('[Invoice] Failed to load logo:', err.message);
    cachedLogo = null;
  }
  return cachedLogo;
}

function generateInvoiceNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `GO-${ts}-${rand}`;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function generateInvoiceHtml(invoice, restaurant, owner, plan) {
  const billedTo = [
    restaurant?.name || invoice.restaurantSlug,
    owner?.name,
    owner?.email ? `Email: ${owner.email}` : null,
    restaurant?.mobile ? `Mobile: ${restaurant.mobile}` : null,
    restaurant?.category ? `Category: ${restaurant.category}` : null,
  ].filter(Boolean).join('<br/>') || invoice.restaurantSlug;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
body { font-family: 'Courier New', monospace; color: #333; font-size: 12px; margin: 40px; }
.header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #1a1a2e; padding-bottom: 15px; }
.header h1 { color: #1a1a2e; font-size: 22px; margin: 0; text-transform: uppercase; letter-spacing: 2px; }
.header p { color: #666; margin: 4px 0; font-size: 11px; }
.invoice-title { text-align: center; margin: 20px 0; }
.invoice-title h2 { font-size: 16px; color: #1a1a2e; border: 1px solid #1a1a2e; display: inline-block; padding: 6px 20px; }
.details { width: 100%; margin: 20px 0; }
.details td { padding: 4px 8px; vertical-align: top; }
.details td:first-child { color: #666; width: 130px; }
.details td:last-child { font-weight: bold; }
table.items { width: 100%; border-collapse: collapse; margin: 20px 0; }
table.items th { background: #1a1a2e; color: white; padding: 8px; text-align: left; font-size: 11px; }
table.items td { padding: 8px; border-bottom: 1px solid #ddd; }
table.items tr:last-child td { border-bottom: none; }
.total-row td { font-weight: bold; padding-top: 10px; }
.grand-total { font-size: 16px; color: #1a1a2e; }
.status { text-align: center; margin: 15px 0; }
.status span { background: #059669; color: white; padding: 4px 16px; font-size: 11px; letter-spacing: 1px; }
.billto { margin: 16px 0; }
.billto p { margin: 2px 0; }
.footer { text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #ddd; font-size: 10px; color: #999; }
</style></head>
<body>
<div class="header">
  <h1>GoOrder</h1>
  <p>Payment Receipt / Subscription Invoice</p>
  <p>GoOrder Technologies Inc. — support@goorder.in</p>
</div>
<div class="invoice-title">
  <h2>${invoice.invoiceNumber}</h2>
</div>
<table class="details">
  <tr><td>Status</td><td>${invoice.status}</td></tr>
  <tr><td>Invoice Date</td><td>${fmtDateTime(invoice.createdAt)}</td></tr>
  <tr><td>Payment Date</td><td>${fmtDateTime(invoice.paidAt || invoice.createdAt)}</td></tr>
</table>
<div class="billto">
  <strong>Billed To</strong>
  <p>${billedTo}</p>
</div>
<table class="details">
  <tr><td>Plan</td><td>${invoice.planName || plan?.name || '-'}</td></tr>
  <tr><td>Billing Cycle</td><td>${invoice.billingCycle || '-'}</td></tr>
  <tr><td>Billing Period</td><td>${fmtDate(invoice.billingPeriodStart)} — ${fmtDate(invoice.billingPeriodEnd)}</td></tr>
  <tr><td>Payment ID</td><td>${invoice.razorpayPaymentId || '-'}</td></tr>
  <tr><td>Order ID</td><td>${invoice.razorpayOrderId || '-'}</td></tr>
  <tr><td>Payment Method</td><td>${invoice.paymentMethod || 'RAZORPAY'}</td></tr>
</table>
<table class="items">
  <tr><th>Description</th><th style="text-align:right">Amount</th></tr>
  <tr><td>${invoice.planName || 'Subscription'} — ${invoice.billingCycle || 'Monthly'}</td><td style="text-align:right">₹${invoice.amount.toFixed(2)}</td></tr>
  <tr><td>GST (${invoice.gst || '18%'})</td><td style="text-align:right">₹${invoice.tax.toFixed(2)}</td></tr>
  <tr class="total-row"><td class="grand-total">Total</td><td class="grand-total" style="text-align:right">₹${invoice.total.toFixed(2)}</td></tr>
</table>
<div class="status"><span>${invoice.status}</span></div>
${invoice.paidAt ? `<p style="text-align:center;font-size:11px;color:#666;">Paid on ${fmtDateTime(invoice.paidAt)}</p>` : ''}
<div class="footer">
  <p>GoOrder Technologies Inc. — support@goorder.in</p>
  <p>Thank you for choosing GoOrder!</p>
</div>
</body>
</html>`;
}

export async function generateInvoice(data) {
  const {
    subscriptionId, restaurantSlug, planName, billingCycle,
    amount, tax = 0, billingPeriodStart, billingPeriodEnd,
    razorpayOrderId, razorpayPaymentId, gst, billingAddress,
  } = data;

  const total = Number(amount) + Number(tax);
  const invoiceNumber = generateInvoiceNumber();

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber,
      subscriptionId,
      restaurantSlug,
      planName: planName || null,
      billingCycle: billingCycle || null,
      amount: Number(amount),
      tax: Number(tax),
      total,
      status: InvoiceStatus.PENDING,
      billingPeriodStart: billingPeriodStart ? new Date(billingPeriodStart) : null,
      billingPeriodEnd: billingPeriodEnd ? new Date(billingPeriodEnd) : null,
      razorpayOrderId: razorpayOrderId || null,
      razorpayPaymentId: razorpayPaymentId || null,
      gst: gst || null,
      billingAddress: billingAddress || null,
    },
  });

  audit.subscription.invoiceGenerated(restaurantSlug, invoiceNumber, total);
  return invoice;
}

async function getInvoiceData(invoiceId) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { subscription: { include: { plan: true } } },
  });
  if (!invoice) throw new Error('Invoice not found');

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: invoice.restaurantSlug },
  });
  const owner = await prisma.user.findFirst({
    where: { restaurantSlug: invoice.restaurantSlug },
  });

  return { invoice, restaurant, owner };
}

export async function generateInvoicePdf(invoiceId) {
  const { invoice, restaurant, owner } = await getInvoiceData(invoiceId);
  return generateInvoiceHtml(invoice, restaurant, owner, invoice.subscription?.plan);
}

// ── Lightweight PDF receipt (no external dependencies) ─────────────────────

function pdfEscape(text) {
  return String(text ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function pdfText(x, y, text, { font = 'F1', size = 9 } = {}) {
  return `BT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET`;
}

function pdfLine(x1, y1, x2, y2) {
  return `${x1} ${y1} m ${x2} ${y2} l S`;
}

function buildPdf(contentStream, images = []) {
  const base = 6;
  const total = base + images.length * 2;
  const objects = {};

  const xObjects = images.map((img, i) => {
    const imgObj = base + 1 + i * 2;
    const maskObj = imgObj + 1;
    return {
      name: `/Im${i}`,
      imgObj,
      maskObj,
      rgbStream: `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.rgb.length} /SMask ${maskObj} 0 R >>\nstream\n${img.rgb.toString('latin1')}\nendstream`,
      alphaStream: `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.alpha.length} >>\nstream\n${img.alpha.toString('latin1')}\nendstream`,
    };
  });

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  const xo = xObjects.length ? `/XObject << ${xObjects.map((x) => `${x.name} ${x.imgObj} 0 R`).join(' ')} >> ` : '';
  objects[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> ${xo}>> /Contents 6 0 R >>`;
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  objects[6] = `<< /Length ${Buffer.byteLength(contentStream, 'latin1')} >>\nstream\n${contentStream}\nendstream`;
  xObjects.forEach((x) => {
    objects[x.imgObj] = x.rgbStream;
    objects[x.maskObj] = x.alphaStream;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i <= total; i++) {
    offsets[i] = Buffer.byteLength(pdf, 'latin1');
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${total + 1}\n`;
  pdf += '0000000000 65535 f\r\n';
  for (let i = 1; i <= total; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n\r\n`;
  }
  pdf += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'latin1');
}

function pdfLabelValue(items, startY, labelX = 50, valueX = 210, step = 14) {
  const ops = [];
  let y = startY;
  for (const [label, value] of items) {
    ops.push(pdfText(labelX, y, label, { size: 8 }));
    ops.push(pdfText(valueX, y, value, { size: 9, font: 'F2' }));
    y -= step;
  }
  return { ops, y };
}

export async function generateReceiptPdf(invoiceId) {
  const { invoice, restaurant, owner } = await getInvoiceData(invoiceId);

  const planName = invoice.planName || invoice.subscription?.plan?.name || 'Subscription';
  const cycle = invoice.billingCycle || 'MONTHLY';
  const ops = [];

  // ── Header ──
  const logo = getLogoImage();
  const images = [];
  if (logo) {
    images.push({ width: logo.width, height: logo.height, rgb: logo.rgb, alpha: logo.alpha });
    const dispW = 120;
    const dispH = (logo.height / logo.width) * dispW;
    const logoX = 50;
    const logoBottom = 772;
    ops.push(`q ${dispW} 0 0 ${dispH.toFixed(2)} ${logoX} ${logoBottom.toFixed(2)} cm /Im0 Do Q`);
    ops.push(pdfText(185, 800, 'Payment Receipt / Subscription Invoice', { font: 'F2', size: 11 }));
  } else {
    ops.push(pdfText(50, 812, 'GoOrder', { font: 'F2', size: 22 }));
    ops.push(pdfText(50, 797, 'Payment Receipt / Subscription Invoice', { font: 'F2', size: 11 }));
  }
  ops.push(pdfText(330, 812, 'INVOICE', { font: 'F2', size: 9 }));
  ops.push(pdfText(330, 798, invoice.invoiceNumber || '-', { font: 'F2', size: 11 }));
  ops.push(pdfText(330, 783, 'STATUS', { font: 'F2', size: 9 }));
  ops.push(pdfText(330, 769, invoice.status || 'PAID', { font: 'F2', size: 10 }));
  ops.push(pdfLine(50, 754, 545, 754));

  // ── Bill To ──
  let y = 738;
  ops.push(pdfText(50, y, 'BILLED TO', { font: 'F2', size: 9 }));
  y -= 16;
  ops.push(pdfText(50, y, restaurant?.name || invoice.restaurantSlug, { font: 'F2', size: 11 }));
  y -= 14;
  if (owner?.name) { ops.push(pdfText(50, y, owner.name, { size: 9 })); y -= 12; }
  if (owner?.email) { ops.push(pdfText(50, y, 'Email: ' + owner.email, { size: 8 })); y -= 12; }
  if (restaurant?.mobile) { ops.push(pdfText(50, y, 'Mobile: ' + restaurant.mobile, { size: 8 })); y -= 12; }
  if (restaurant?.category) { ops.push(pdfText(50, y, 'Category: ' + restaurant.category, { size: 8 })); y -= 12; }

  // ── Invoice / Payment details ──
  const det = pdfLabelValue([
    ['Invoice Date', fmtDateTime(invoice.createdAt)],
    ['Payment Date', fmtDateTime(invoice.paidAt || invoice.createdAt)],
    ['Billing Cycle', cycle],
    ['Billing Period', `${fmtDate(invoice.billingPeriodStart)} - ${fmtDate(invoice.billingPeriodEnd)}`],
    ['Payment Method', invoice.paymentMethod || 'RAZORPAY'],
    ['Payment ID', invoice.razorpayPaymentId || '-'],
    ['Order ID', invoice.razorpayOrderId || '-'],
  ], Math.min(y - 8, 650));
  ops.push(...det.ops);
  ops.push(pdfLine(50, det.y - 6, 545, det.y - 6));

  // ── Amounts ──
  const amtY = det.y - 22;
  ops.push(pdfText(50, amtY, 'DESCRIPTION', { font: 'F2', size: 8 }));
  ops.push(pdfText(380, amtY, 'AMOUNT', { font: 'F2', size: 8 }));
  ops.push(pdfText(50, amtY - 14, `${planName} - ${cycle}`, { size: 9 }));
  ops.push(pdfText(380, amtY - 14, `Rs. ${Number(invoice.amount).toFixed(2)}`, { size: 9 }));
  ops.push(pdfText(50, amtY - 28, `GST (${invoice.gst || '18%'})`, { size: 9 }));
  ops.push(pdfText(380, amtY - 28, `Rs. ${Number(invoice.tax).toFixed(2)}`, { size: 9 }));
  ops.push(pdfLine(50, amtY - 40, 545, amtY - 40));
  ops.push(pdfText(50, amtY - 52, 'TOTAL', { font: 'F2', size: 12 }));
  ops.push(pdfText(380, amtY - 52, `Rs. ${Number(invoice.total).toFixed(2)}`, { font: 'F2', size: 12 }));
  ops.push(pdfLine(50, amtY - 64, 545, amtY - 64));

  // ── Footer ──
  ops.push(pdfText(50, amtY - 88, `Paid on ${fmtDateTime(invoice.paidAt || invoice.createdAt)}`, { size: 9 }));
  ops.push(pdfText(50, 44, 'Thank you for choosing GoOrder!', { size: 8 }));

  return buildPdf(ops.join('\n'), images);
}

export async function markInvoicePaid(invoiceId, paymentMethod = 'RAZORPAY', paidAt = new Date()) {
  return prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      status: InvoiceStatus.PAID,
      paidAt,
      paymentMethod,
    },
  });
}

export async function getInvoicesForSubscription(subscriptionId) {
  return prisma.invoice.findMany({
    where: { subscriptionId },
    orderBy: { createdAt: 'desc' },
  });
}
