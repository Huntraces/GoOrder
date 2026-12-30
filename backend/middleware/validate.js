import { body, param, query, validationResult } from 'express-validator';

const SUSPICIOUS_PATTERNS = /[<>]|javascript:|on\w+\s*=|eval\s*\(|\.innerHTML|document\.cookie|alert\s*\(|prompt\s*\(|confirm\s*\(/i;
const SQL_PATTERNS = /(\bUNION\b.*\bSELECT\b)|(\bSELECT\b.*\bFROM\b)|(\bDROP\b.*\bTABLE\b)|(\bDELETE\b.*\bFROM\b)|(\bINSERT\b.*\bINTO\b)|('--)|(\bOR\b\s+\d+\s*=\s*\d)|(\bAND\b\s+\d+\s*=\s*\d)|('.*\bOR\b)|('.*\bAND\b)|(\bEXEC\b|\bEXECUTE\b)|(\bXP_\w+)/i;
const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const NULL_BYTE = /\0/;
const SCRIPT_TAG = /<script[\s>]/i;
const EVENT_HANDLER = /^\s*on\w+\s*=/i;

function containsSuspiciousContent(value) {
  if (typeof value !== 'string') return false;
  return SUSPICIOUS_PATTERNS.test(value) || SQL_PATTERNS.test(value) || SCRIPT_TAG.test(value) || CONTROL_CHARS.test(value) || NULL_BYTE.test(value);
}

function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  let sanitized = value.trim();
  sanitized = sanitized.replace(CONTROL_CHARS, '');
  sanitized = sanitized.replace(NULL_BYTE, '');
  sanitized = sanitized.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  return sanitized;
}

export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const firstError = errors.array()[0];
    return res.status(400).json({ error: firstError.msg });
  }
  next();
};

export const common = {
  rejectSuspicious: (field, label) => body(field).customSanitizer(value => {
    if (typeof value === 'string' && containsSuspiciousContent(value)) {
      throw new Error(`${label} contains invalid content`);
    }
    return value;
  }),
  trim: (field) => body(field).trim().escape(),
  optionalTrim: (field) => body(field).optional().trim().escape(),
};

export const emailRule = body('email')
  .trim()
  .notEmpty().withMessage('Email is required')
  .isEmail().withMessage('Invalid email format')
  .normalizeEmail({ gmail_remove_dots: false, all_lowercase: true })
  .isLength({ max: 254 }).withMessage('Email must not exceed 254 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Email contains invalid content');
    if ((value.match(/@/g) || []).length > 1) throw new Error('Invalid email (multiple @)');
    return true;
  });

export const passwordRule = body('password')
  .trim()
  .notEmpty().withMessage('Password is required')
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  .isLength({ max: 128 }).withMessage('Password must not exceed 128 characters')
  .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
  .matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
  .matches(/[0-9]/).withMessage('Password must contain a number')
  .matches(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/).withMessage('Password must contain a special character')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Password contains invalid content');
    return true;
  });

export const loginPasswordRule = body('password')
  .trim()
  .notEmpty().withMessage('Password is required')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Password contains invalid content');
    return true;
  });

export const nameRule = (field = 'name', opts = {}) => {
  const { maxLength = 60, label = field === 'name' ? 'Name' : field, allowNumbers = false, allowSpecial = "\\s\\-'", required = true } = opts;
  let rule = required ? body(field).trim().notEmpty().withMessage(`${label} is required`) : body(field).optional().trim();
  rule = rule
    .isLength({ max: maxLength }).withMessage(`${label} must not exceed ${maxLength} characters`)
    .custom(value => {
      if (!value) return true;
      if (containsSuspiciousContent(value)) throw new Error(`${label} contains invalid content`);
      const allowed = allowNumbers ? `[a-zA-Z0-9${allowSpecial}]+` : `[a-zA-Z${allowSpecial}]+`;
      if (value && !new RegExp(`^${allowed}$`).test(value)) {
        throw new Error(`${label} contains invalid characters`);
      }
      return true;
    });
  return rule;
};

export const phoneRule = body('phone')
  .optional({ values: 'falsy' })
  .trim()
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Phone contains invalid content');
    if (!/^\d{10}$/.test(value.replace(/[^0-9]/g, ''))) {
      throw new Error('Phone must be exactly 10 digits');
    }
    return true;
  });

export const mobileRule = body('mobile')
  .optional({ values: 'falsy' })
  .trim()
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Mobile contains invalid content');
    if (!/^\d{10}$/.test(value.replace(/[^0-9]/g, ''))) {
      throw new Error('Mobile must be exactly 10 digits');
    }
    return true;
  });

export const otpRule = body('otp')
  .trim()
  .notEmpty().withMessage('OTP is required')
  .isLength({ min: 6, max: 6 }).withMessage('OTP must be exactly 6 digits')
  .matches(/^\d{6}$/).withMessage('OTP must only contain digits');

export const restaurantNameRule = body('name')
  .trim()
  .notEmpty().withMessage('Restaurant name is required')
  .isLength({ max: 100 }).withMessage('Restaurant name must not exceed 100 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Restaurant name contains invalid content');
    if (!/^[a-zA-Z0-9\s&\-'.]+$/.test(value)) throw new Error('Restaurant name contains invalid characters');
    return true;
  });

export const slugParam = param('slug')
  .trim()
  .notEmpty().withMessage('Restaurant slug is required')
  .matches(/^[a-zA-Z0-9-]+$/).withMessage('Invalid restaurant slug format')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Slug contains invalid content');
    return true;
  });

export const idParam = param('id')
  .trim()
  .notEmpty().withMessage('ID is required')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('ID contains invalid content');
    return true;
  });

export const numericIdParam = param('id')
  .trim()
  .notEmpty().withMessage('ID is required')
  .isInt({ min: 1 }).withMessage('ID must be a positive integer')
  .toInt();

export const tableNameRule = body('name')
  .trim()
  .notEmpty().withMessage('Table name is required')
  .isLength({ max: 30 }).withMessage('Table name must not exceed 30 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Table name contains invalid content');
    return true;
  });

export const menuItemNameRule = body('name')
  .trim()
  .notEmpty().withMessage('Menu item name is required')
  .isLength({ max: 100 }).withMessage('Menu item name must not exceed 100 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Menu item name contains invalid content');
    return true;
  });

export const descriptionRule = body('description')
  .optional({ values: 'falsy' })
  .trim()
  .isLength({ max: 1000 }).withMessage('Description must not exceed 1000 characters')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Description contains invalid content');
    return true;
  });

export const priceRule = body('price')
  .notEmpty().withMessage('Price is required')
  .isFloat({ min: 0.01 }).withMessage('Price must be a positive number')
  .custom(value => {
    if (typeof value === 'string' && (value.includes('e') || value.includes('E'))) {
      throw new Error('Invalid price format (scientific notation not allowed)');
    }
    const num = parseFloat(value);
    if (isNaN(num) || num < 0) throw new Error('Price must be a valid positive number');
    const decimalParts = String(num).split('.');
    if (decimalParts[1] && decimalParts[1].length > 2) throw new Error('Price must have at most 2 decimal places');
    return true;
  });

export const categoryRule = body('category')
  .trim()
  .notEmpty().withMessage('Category is required')
  .isLength({ max: 50 }).withMessage('Category must not exceed 50 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Category contains invalid content');
    return true;
  });

export const quantityRule = body('quantity')
  .optional()
  .isInt({ min: 1 }).withMessage('Quantity must be at least 1')
  .toInt();

export const discountRule = body('discount')
  .optional()
  .isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100');

export const addressRule = body('deliveryAddress')
  .optional({ values: 'falsy' })
  .trim()
  .isLength({ max: 300 }).withMessage('Address must not exceed 300 characters')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Address contains invalid content');
    return true;
  });

export const instructionsRule = body('deliveryInstructions')
  .optional({ values: 'falsy' })
  .trim()
  .isLength({ max: 500 }).withMessage('Instructions must not exceed 500 characters')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Instructions contain invalid content');
    return true;
  });

export const urlRule = body('image')
  .optional({ values: 'falsy' })
  .trim()
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Image URL contains invalid content');
    try {
      const url = new URL(value);
      if (!['https:'].includes(url.protocol)) throw new Error('Only HTTPS URLs are allowed for images');
      return true;
    } catch {
      throw new Error('Invalid image URL format');
    }
  });

export const logoRule = body('logo')
  .optional({ values: 'falsy' })
  .trim()
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Logo contains invalid content');
    if (value.startsWith('data:image/')) return true;
    try {
      const url = new URL(value);
      if (!['https:'].includes(url.protocol)) throw new Error('Only HTTPS URLs are allowed for logo');
      return true;
    } catch {
      throw new Error('Invalid logo URL or image data');
    }
  });

export const booleanRule = (field) => body(field)
  .optional()
  .isBoolean().withMessage(`${field} must be a boolean`)
  .toBoolean();

export const enumRule = (field, values, label) => body(field)
  .optional()
  .isIn(values).withMessage(`${label} must be one of: ${values.join(', ')}`);

export const orderTypeRule = body('orderType')
  .optional()
  .isIn(['dine-in', 'delivery', 'pickup']).withMessage('Order type must be dine-in, delivery, or pickup');

export const orderStatusRule = body('status')
  .optional()
  .trim()
  .isIn(['pending', 'pending_payment', 'pending_cash', 'new', 'preparing', 'ready', 'served', 'completed', 'cancelled', 'PENDING']).withMessage('Invalid order status');

export const taxRateRule = body('taxRate')
  .optional()
  .isFloat({ min: 0, max: 100 }).withMessage('Tax rate must be between 0 and 100');

export const serviceChargeRule = body('serviceCharge')
  .optional()
  .isFloat({ min: 0 }).withMessage('Service charge must be a non-negative number');

export const deliveryFeeRule = body('deliveryFee')
  .optional()
  .isFloat({ min: 0 }).withMessage('Delivery fee must be a non-negative number');

export const subtotalRule = body('subtotal')
  .optional()
  .isFloat({ min: 0 }).withMessage('Subtotal must be a non-negative number');

export const currencyRule = body('currency')
  .optional()
  .trim()
  .isLength({ max: 10 }).withMessage('Currency must not exceed 10 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Currency contains invalid content');
    return true;
  });

export const upiIdRule = body('upiId')
  .optional({ values: 'falsy' })
  .trim()
  .isLength({ max: 50 }).withMessage('UPI ID must not exceed 50 characters')
  .matches(/^[\w.\-]+@[\w.\-]+$/).withMessage('Invalid UPI ID format')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('UPI ID contains invalid content');
    return true;
  });

export const credentialRule = body('credential')
  .trim()
  .notEmpty().withMessage('Credential token is required')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Credential contains invalid content');
    return true;
  });

export const coordinatesRule = (field) => body(field)
  .optional()
  .isFloat({ min: -90, max: 90 }).withMessage(`Invalid ${field} coordinate`);

export const tableShapeRule = body('shape')
  .optional()
  .isIn(['rectangle', 'circle']).withMessage('Shape must be rectangle or circle');

export const staffNameRule = nameRule('name', { label: 'Staff name' });

export const executiveNameRule = nameRule('name', { label: 'Executive name' });

export const deliveryStatusRule = body('status')
  .notEmpty().withMessage('Status is required')
  .isIn(['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed']).withMessage('Invalid delivery status');

export const isActiveRule = booleanRule('isActive');

export const executiveStatusRule = body('status')
  .optional()
  .isIn(['available', 'busy', 'offline']).withMessage('Status must be available, busy, or offline');

export const amountRule = body('amount')
  .notEmpty().withMessage('Amount is required')
  .isInt({ min: 100 }).withMessage('Amount must be at least 100 paise');

export const razorpayParamsRule = [
  body('razorpay_payment_id').trim().notEmpty().withMessage('Payment ID is required'),
  body('razorpay_order_id').trim().notEmpty().withMessage('Order ID is required'),
  body('razorpay_signature').trim().notEmpty().withMessage('Signature is required'),
];

export const orderIdParam = param('id')
  .trim()
  .notEmpty().withMessage('Order ID is required')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Order ID contains invalid content');
    return true;
  });

export const executiveIdParam = param('executiveId')
  .trim()
  .notEmpty().withMessage('Executive ID is required')
  .isInt({ min: 1 }).withMessage('Executive ID must be a positive integer')
  .toInt();

export const searchRule = (field = 'search') => query(field)
  .optional()
  .trim()
  .isLength({ max: 100 }).withMessage('Search query must not exceed 100 characters')
  .custom(value => {
    if (containsSuspiciousContent(value)) throw new Error('Search contains invalid content');
    return true;
  });

export const coordinateLatRule = body('lat')
  .notEmpty().withMessage('Latitude is required')
  .isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude');

export const coordinateLngRule = body('lng')
  .notEmpty().withMessage('Longitude is required')
  .isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude');

export const executiveIdBodyRule = body('executiveId')
  .notEmpty().withMessage('Executive ID is required')
  .isInt({ min: 1 }).withMessage('Executive ID must be a positive integer')
  .toInt();

export const simulateNameRule = body('name')
  .optional({ values: 'falsy' })
  .trim()
  .isLength({ max: 60 }).withMessage('Name must not exceed 60 characters')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Name contains invalid content');
    return true;
  });

export const paginationRule = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100').toInt(),
];

export const serviceTypeRule = body('service')
  .optional()
  .trim()
  .isLength({ max: 50 }).withMessage('Service type must not exceed 50 characters')
  .custom(value => {
    if (!value) return true;
    if (containsSuspiciousContent(value)) throw new Error('Service type contains invalid content');
    return true;
  });

export const validateOrderCreate = [
  body('restaurantSlug').trim().notEmpty().withMessage('Restaurant slug is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.id').isInt({ min: 1 }).withMessage('Item ID must be a positive integer'),
  body('items.*.name').trim().notEmpty().withMessage('Item name is required'),
  body('items.*.price').isFloat({ min: 0 }).withMessage('Item price must be a non-negative number'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Item quantity must be at least 1'),
  subtotalRule,
  taxRateRule,
  serviceChargeRule,
  deliveryFeeRule,
  orderTypeRule,
  addressRule,
  instructionsRule,
];
