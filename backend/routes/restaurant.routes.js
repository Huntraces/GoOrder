import { Router } from 'express';
import prisma from '../db/index.js';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { slugParam, restaurantNameRule, taxRateRule, serviceChargeRule, currencyRule, logoRule, mobileRule, upiIdRule, handleValidationErrors } from '../middleware/validate.js';

const router = Router();

const DEFAULT_TEMPLATE = {
  style: 'classic',
  colors: {
    primary: '#1a1a2e',
    accent: '#ffd700',
    background: '#ffffff',
    text: '#333333',
  },
  header: {
    showRestaurantName: true,
    showAddress: true,
    showPhone: true,
  },
  footer: {
    showThankYou: true,
    customText: '',
  },
  font: {
    family: 'DM Sans',
    size: 12,
  },
  showTaxBreakdown: true,
  showQRCode: true,
  paperSize: 'A4',
};

function parseTemplate(raw) {
  if (!raw) return { ...DEFAULT_TEMPLATE };
  if (typeof raw !== 'string') return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.style) {
      return parsed;
    }
  } catch {}
  return { ...DEFAULT_TEMPLATE, style: raw };
}

function stringifyTemplate(template) {
  if (!template) return undefined;
  if (typeof template === 'string') return template;
  return JSON.stringify(template);
}

// GET /api/restaurant/:slug
router.get('/:slug', [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
    });
    if (!restaurant) return res.json(null);

    const result = { ...restaurant };
    result.billTemplate = parseTemplate(restaurant.billTemplate);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch restaurant' });
  }
});

// PUT /api/restaurant/:slug
router.put('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  restaurantNameRule,
  taxRateRule,
  serviceChargeRule,
  currencyRule,
  logoRule,
  mobileRule,
  upiIdRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, category, taxRate, serviceCharge, currency, logo, isOpen, upiId, billTemplate, mobile } = req.body;
  try {
    const existing = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!existing) return res.status(404).json({ error: 'Restaurant not found' });

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (category !== undefined) updateData.category = category;
    if (taxRate !== undefined) updateData.taxRate = parseFloat(taxRate);
    if (serviceCharge !== undefined) updateData.serviceCharge = parseFloat(serviceCharge);
    if (currency !== undefined) updateData.currency = currency;
    if (logo !== undefined) updateData.logo = logo || undefined;
    if (upiId !== undefined) updateData.upiId = upiId || undefined;
    if (mobile !== undefined) updateData.mobile = mobile || undefined;
    if (billTemplate !== undefined) updateData.billTemplate = stringifyTemplate(billTemplate);
    if (isOpen !== undefined) updateData.isOpen = isOpen;

    const updated = await prisma.restaurant.update({
      where: { slug: req.params.slug },
      data: updateData,
    });
    audit.restaurant.settingsChanged(req.params.slug, Object.keys(updateData), req.user?.sub);
    res.json({ success: true, restaurant: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update restaurant' });
  }
});

// GET /api/restaurant/:slug/template
router.get('/:slug/template', [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
      select: { billTemplate: true },
    });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });
    res.json(parseTemplate(restaurant.billTemplate));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

// PUT /api/restaurant/:slug/template
router.put('/:slug/template', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
    });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    const existing = parseTemplate(restaurant.billTemplate);
    const updates = req.body;

    if (typeof updates !== 'object' || Array.isArray(updates)) {
      return res.status(400).json({ error: 'Invalid template data' });
    }

    const merged = { ...existing };
    const allowedKeys = ['style', 'colors', 'header', 'footer', 'font', 'showTaxBreakdown', 'showQRCode', 'paperSize'];

    for (const key of Object.keys(updates)) {
      if (!allowedKeys.includes(key)) continue;
      if (key === 'colors' && typeof updates.colors === 'object') {
        merged.colors = { ...existing.colors, ...updates.colors };
      } else if (key === 'header' && typeof updates.header === 'object') {
        merged.header = { ...existing.header, ...updates.header };
      } else if (key === 'footer' && typeof updates.footer === 'object') {
        merged.footer = { ...existing.footer, ...updates.footer };
      } else if (key === 'font' && typeof updates.font === 'object') {
        merged.font = { ...existing.font, ...updates.font };
      } else {
        merged[key] = updates[key];
      }
    }

    await prisma.restaurant.update({
      where: { slug: req.params.slug },
      data: { billTemplate: JSON.stringify(merged) },
    });

    res.json(merged);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

// GET /api/restaurant/:slug/templates
router.get('/:slug/templates', async (_req, res) => {
  res.json([
    { id: 'classic',  name: 'Classic',  description: 'Dark elegant theme with gold accents' },
    { id: 'minimal',  name: 'Minimal',  description: 'Clean white design with thin borders' },
    { id: 'thermal',  name: 'Thermal',  description: 'Compact 58mm receipt style' },
    { id: 'premium',  name: 'Premium',  description: 'Gold & black luxury layout' },
    { id: 'modern',   name: 'Modern',   description: 'Colorful brand-focused design' },
  ]);
});

export default router;
