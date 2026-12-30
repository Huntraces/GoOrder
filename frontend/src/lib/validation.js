const SUSPICIOUS = /[<>]|javascript:|on\w+\s*=|eval\s*\(|\.innerHTML|document\.cookie|alert\s*\(/i;
const SQL_INJECTION = /(\bUNION\b.*\bSELECT\b)|(\bDROP\b.*\bTABLE\b)|('--)|(\bOR\b\s+\d+\s*=\s*\d)|(\bEXEC\b)/i;

function isSuspicious(value) {
  if (typeof value !== 'string') return false;
  return SUSPICIOUS.test(value) || SQL_INJECTION.test(value);
}

export const validators = {
  required: (value, label = 'Field') => {
    if (!value || (typeof value === 'string' && !value.trim())) return `${label} is required`;
    return null;
  },

  email: (value) => {
    if (!value || !value.trim()) return 'Email is required';
    if (isSuspicious(value)) return 'Email contains invalid content';
    if ((value.match(/@/g) || []).length > 1) return 'Invalid email format';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return 'Invalid email format';
    if (value.length > 254) return 'Email must not exceed 254 characters';
    return null;
  },

  password: (value) => {
    if (!value) return 'Password is required';
    if (isSuspicious(value)) return 'Password contains invalid content';
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (value.length > 128) return 'Password must not exceed 128 characters';
    if (!/[A-Z]/.test(value)) return 'Password must contain an uppercase letter';
    if (!/[a-z]/.test(value)) return 'Password must contain a lowercase letter';
    if (!/[0-9]/.test(value)) return 'Password must contain a number';
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(value)) return 'Password must contain a special character';
    return null;
  },

  phone: (value) => {
    if (!value) return null;
    if (isSuspicious(value)) return 'Phone contains invalid content';
    const digits = value.replace(/[^0-9]/g, '');
    if (digits.length !== 10) return 'Phone must be exactly 10 digits';
    return null;
  },

  otp: (value) => {
    if (!value) return 'OTP is required';
    if (!/^\d{6}$/.test(value)) return 'OTP must be exactly 6 digits';
    return null;
  },

  restaurantName: (value) => {
    if (!value || !value.trim()) return 'Restaurant name is required';
    if (isSuspicious(value)) return 'Restaurant name contains invalid content';
    if (value.trim().length > 100) return 'Restaurant name must not exceed 100 characters';
    if (!/^[a-zA-Z0-9\s&\-'.]+$/.test(value.trim())) return 'Restaurant name contains invalid characters';
    return null;
  },

  personName: (value) => {
    if (!value || !value.trim()) return 'Name is required';
    if (isSuspicious(value)) return 'Name contains invalid content';
    if (value.trim().length > 60) return 'Name must not exceed 60 characters';
    if (!/^[a-zA-Z\s'-]+$/.test(value.trim())) return 'Name contains invalid characters';
    return null;
  },

  tableName: (value) => {
    if (!value || !value.trim()) return 'Table name is required';
    if (isSuspicious(value)) return 'Table name contains invalid content';
    if (value.trim().length > 30) return 'Table name must not exceed 30 characters';
    return null;
  },

  menuItemName: (value) => {
    if (!value || !value.trim()) return 'Item name is required';
    if (isSuspicious(value)) return 'Item name contains invalid content';
    if (value.trim().length > 100) return 'Item name must not exceed 100 characters';
    return null;
  },

  description: (value) => {
    if (!value) return null;
    if (isSuspicious(value)) return 'Description contains invalid content';
    if (value.length > 1000) return 'Description must not exceed 1000 characters';
    return null;
  },

  price: (value) => {
    if (value === undefined || value === null || value === '') return 'Price is required';
    const num = parseFloat(value);
    if (isNaN(num) || num < 0) return 'Price must be a valid positive number';
    if (typeof value === 'string' && /[eE]/.test(value)) return 'Invalid price format';
    const parts = String(num).split('.');
    if (parts[1] && parts[1].length > 2) return 'Price must have at most 2 decimal places';
    return null;
  },

  category: (value) => {
    if (!value || !value.trim()) return 'Category is required';
    if (isSuspicious(value)) return 'Category contains invalid content';
    if (value.trim().length > 50) return 'Category must not exceed 50 characters';
    return null;
  },

  quantity: (value) => {
    const num = parseInt(value);
    if (isNaN(num) || num < 1) return 'Quantity must be at least 1';
    return null;
  },

  address: (value) => {
    if (!value) return null;
    if (isSuspicious(value)) return 'Address contains invalid content';
    if (value.length > 300) return 'Address must not exceed 300 characters';
    return null;
  },

  upiId: (value) => {
    if (!value) return null;
    if (isSuspicious(value)) return 'UPI ID contains invalid content';
    if (value.length > 50) return 'UPI ID must not exceed 50 characters';
    if (!/^[\w.\-]+@[\w.\-]+$/.test(value)) return 'Invalid UPI ID format (e.g., name@bank)';
    return null;
  },

  url: (value) => {
    if (!value) return null;
    if (isSuspicious(value)) return 'URL contains invalid content';
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:') return 'Only HTTPS URLs are allowed';
      return null;
    } catch {
      return 'Invalid URL format';
    }
  },

  discount: (value) => {
    if (value === undefined || value === null || value === '') return null;
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 100) return 'Discount must be between 0 and 100';
    return null;
  },

  positiveInt: (value, label = 'Value') => {
    const num = parseInt(value);
    if (isNaN(num) || num < 1) return `${label} must be a positive integer`;
    return null;
  },

  maxLength: (max) => (value, label = 'Field') => {
    if (value && value.length > max) return `${label} must not exceed ${max} characters`;
    return null;
  },

  enum: (values) => (value, label = 'Field') => {
    if (value && !values.includes(value)) return `${label} must be one of: ${values.join(', ')}`;
    return null;
  },

  boolean: (value, label = 'Field') => {
    if (value !== undefined && value !== null && typeof value !== 'boolean') return `${label} must be true or false`;
    return null;
  },

  sanitize: (value) => {
    if (typeof value !== 'string') return value;
    return value
      .trim()
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/\0/g, '');
  },

  escapeHtml: (value) => {
    if (typeof value !== 'string') return value;
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  },
};

export function validateForm(values, rules) {
  const errors = {};
  for (const [field, fieldRules] of Object.entries(rules)) {
    for (const rule of Array.isArray(fieldRules) ? fieldRules : [fieldRules]) {
      const error = rule(values[field]);
      if (error) {
        errors[field] = error;
        break;
      }
    }
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
