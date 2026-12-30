import { Router } from 'express';
import prisma from '../db/index.js';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { slugParam, menuItemNameRule, descriptionRule, priceRule, categoryRule, booleanRule, urlRule, numericIdParam, handleValidationErrors } from '../middleware/validate.js';

const router = Router();

// GET /api/menu/:slug
router.get('/:slug', [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const items = await prisma.menuItem.findMany({
      where: { restaurantSlug: req.params.slug },
    });
    const sanitized = items.map(item => ({
      ...item,
      name: item.name,
      description: item.description || '',
      category: item.category,
    }));
    res.json(sanitized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch menu items' });
  }
});

// POST /api/menu/:slug
router.post('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  menuItemNameRule,
  descriptionRule,
  priceRule,
  categoryRule,
  booleanRule('isVeg'),
  urlRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, description, price, category, isVeg, image } = req.body;
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
    });

    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    let item;

    if (restaurant.isDemoMode) {
      item = await prisma.$transaction(async (tx) => {
        await tx.table.deleteMany({ where: { restaurantSlug: req.params.slug } });
        await tx.menuItem.deleteMany({ where: { restaurantSlug: req.params.slug } });
        await tx.order.deleteMany({ where: { restaurantSlug: req.params.slug } });

        await tx.restaurant.update({
          where: { slug: req.params.slug },
          data: { isDemoMode: false },
        });

        return await tx.menuItem.create({
          data: {
            restaurantSlug: req.params.slug,
            name: name.trim(),
            description: description || '',
            price: parseFloat(price),
            category: category.trim(),
            isVeg: Boolean(isVeg),
            image: image || null,
          },
        });
      });
    } else {
      item = await prisma.menuItem.create({
        data: {
          restaurantSlug: req.params.slug,
          name: name.trim(),
          description: description || '',
          price: parseFloat(price),
          category: category.trim(),
          isVeg: Boolean(isVeg),
          image: image || null,
        },
      });
    }

    audit.menu.created(req.params.slug, item.id, name, req.user?.sub);
    res.json({ success: true, id: item.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

// PUT /api/menu/:id
router.put('/:id', authenticate, [
  numericIdParam,
  menuItemNameRule,
  descriptionRule,
  priceRule,
  categoryRule,
  booleanRule('isVeg'),
  urlRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, description, price, category, isVeg, image } = req.body;
  try {
    const existing = await prisma.menuItem.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Menu item not found' });

    if (req.user?.restaurantSlug && existing.restaurantSlug !== req.user.restaurantSlug) {
      audit.authz.idorBlocked(req.user.sub, req.user.restaurantSlug, existing.restaurantSlug, req.originalUrl, req);
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.menuItem.update({
      where: { id: parseInt(req.params.id) },
      data: {
        name: name.trim(),
        description: description || '',
        price: parseFloat(price),
        category: category.trim(),
        isVeg: Boolean(isVeg),
        image: image || null,
      },
    });
    audit.menu.updated(existing.restaurantSlug, parseInt(req.params.id), req.user?.sub);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

// DELETE /api/menu/:id
router.delete('/:id', authenticate, [
  numericIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const existing = await prisma.menuItem.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Menu item not found' });

    if (req.user?.restaurantSlug && existing.restaurantSlug !== req.user.restaurantSlug) {
      audit.authz.idorBlocked(req.user.sub, req.user.restaurantSlug, existing.restaurantSlug, req.originalUrl, req);
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.menuItem.delete({
      where: { id: parseInt(req.params.id) },
    });
    audit.menu.deleted(existing.restaurantSlug, parseInt(req.params.id), req.user?.sub);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete menu item' });
  }
});

export default router;
