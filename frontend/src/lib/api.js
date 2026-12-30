import { API_BASE } from './config';

function getAuthHeaders() {
  const session = localStorage.getItem('mynu_session_user');
  if (!session) return {};
  try {
    const parsed = JSON.parse(session);
    if (parsed.token) {
      return { 'Authorization': `Bearer ${parsed.token}` };
    }
  } catch {}
  return {};
}

function getHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...extra,
  };
}

export const api = {
  sendOTP: async (email) => {
    const res = await fetch(`${API_BASE}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
    return data;
  },

  register: async (restaurantName, email, password, otp) => {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantName, email, password, otp })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to register');
    if (data.token) {
      const existing = JSON.parse(localStorage.getItem('mynu_session_user') || '{}');
      existing.token = data.token;
      existing.refreshToken = data.refreshToken;
      localStorage.setItem('mynu_session_user', JSON.stringify(existing));
    }
    return data;
  },

  login: async (email, password) => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to login');
    return data;
  },

  googleLogin: async (credential) => {
    const res = await fetch(`${API_BASE}/api/auth/google-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to login with Google');
    return data;
  },

  refreshToken: async (refreshToken) => {
    const res = await fetch(`${API_BASE}/api/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    });
    const data = await res.json();
    if (!res.ok) throw new Error('Failed to refresh token');
    return data;
  },

  getRestaurant: async (slug) => {
    const res = await fetch(`${API_BASE}/api/restaurant/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch restaurant');
    return res.json();
  },

  updateRestaurant: async (slug, data) => {
    const res = await fetch(`${API_BASE}/api/restaurant/${slug}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to update restaurant');
    }
    return res.json();
  },

  getMenu: async (slug) => {
    const res = await fetch(`${API_BASE}/api/menu/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch menu');
    return res.json();
  },

  addMenuItem: async (slug, item) => {
    const res = await fetch(`${API_BASE}/api/menu/${slug}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(item)
    });
    if (!res.ok) throw new Error('Failed to add menu item');
    return res.json();
  },

  updateMenuItem: async (id, item) => {
    const res = await fetch(`${API_BASE}/api/menu/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(item)
    });
    if (!res.ok) throw new Error('Failed to update menu item');
    return res.json();
  },

  deleteMenuItem: async (id) => {
    const res = await fetch(`${API_BASE}/api/menu/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete menu item');
    return res.json();
  },

  getTables: async (slug) => {
    const res = await fetch(`${API_BASE}/api/tables/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch tables');
    return res.json();
  },

  getTableQrTokens: async (slug) => {
    const res = await fetch(`${API_BASE}/api/tables/${slug}/admin-qr-tokens`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch QR tokens');
    return res.json();
  },

  addTable: async (slug, name) => {
    const res = await fetch(`${API_BASE}/api/tables/${slug}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to add table');
    return data;
  },

  regenerateTableToken: async (slug, id) => {
    const res = await fetch(`${API_BASE}/api/tables/${slug}/${id}/regenerate-token`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to regenerate token');
    return res.json();
  },

  verifyTableToken: async (restaurantSlug, tableId, token) => {
    try {
      const res = await fetch(`${API_BASE}/api/tables/verify-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantSlug, tableId, token }),
      });
      const data = await res.json();
      return data.valid === true;
    } catch {
      return false;
    }
  },

  getOrders: async (slug) => {
    const res = await fetch(`${API_BASE}/api/orders/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch orders');
    return res.json();
  },

  getPublicOrder: async (id) => {
    const res = await fetch(`${API_BASE}/api/orders/public/${id}`);
    if (!res.ok) throw new Error('Failed to fetch order');
    return res.json();
  },

  placeOrder: async (orderData, token) => {
    const res = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Table-Token': token } : getAuthHeaders()),
      },
      body: JSON.stringify(orderData),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to place order');
    return data;
  },

  confirmOrderPayment: async (id, paymentMethod, token) => {
    const res = await fetch(`${API_BASE}/api/orders/${id}/confirm-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Table-Token': token } : getAuthHeaders()),
      },
      body: JSON.stringify({ paymentMethod }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to confirm payment');
    return data;
  },

  updateOrderStatus: async (id, status) => {
    const res = await fetch(`${API_BASE}/api/orders/${id}/status`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to update order status');
    return data;
  },

  deleteOrder: async (id) => {
    const res = await fetch(`${API_BASE}/api/orders/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete order');
    return res.json();
  },

  getDeliveryExecutives: async (slug) => {
    const res = await fetch(`${API_BASE}/api/delivery/executives/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  addDeliveryExecutive: async (slug, data) => {
    const res = await fetch(`${API_BASE}/api/delivery/executives/${slug}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to add executive');
    return res.json();
  },

  updateDeliveryExecutive: async (slug, id, data) => {
    const res = await fetch(`${API_BASE}/api/delivery/executives/${slug}/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update executive');
    return res.json();
  },

  deleteDeliveryExecutive: async (slug, id) => {
    const res = await fetch(`${API_BASE}/api/delivery/executives/${slug}/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete executive');
    return res.json();
  },

  getDeliveries: async (slug) => {
    const res = await fetch(`${API_BASE}/api/delivery/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  assignDelivery: async (data) => {
    const res = await fetch(`${API_BASE}/api/delivery/assign`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to assign delivery');
    return res.json();
  },

  updateDeliveryStatus: async (data) => {
    const res = await fetch(`${API_BASE}/api/delivery/status`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update delivery status');
    return res.json();
  },

  simulateDeliveryOrder: async (slug, data) => {
    const res = await fetch(`${API_BASE}/api/delivery/simulate/${slug}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to simulate delivery order');
    return res.json();
  },

  getStaff: async (slug) => {
    const res = await fetch(`${API_BASE}/api/staff/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  addStaff: async (slug, member) => {
    const res = await fetch(`${API_BASE}/api/staff/${slug}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(member)
    });
    if (!res.ok) throw new Error('Failed to add staff');
    return res.json();
  },

  updateStaff: async (slug, id, data) => {
    const res = await fetch(`${API_BASE}/api/staff/${slug}/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update staff');
    return res.json();
  },

  deleteStaff: async (slug, id) => {
    const res = await fetch(`${API_BASE}/api/staff/${slug}/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete staff');
    return res.json();
  },

  getWaiterRequests: async (slug) => {
    const res = await fetch(`${API_BASE}/api/waiter-requests/${slug}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  addWaiterRequest: async (slug, data, token) => {
    const res = await fetch(`${API_BASE}/api/waiter-requests/${slug}`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(token && { 'X-Table-Token': token })
      },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  updateWaiterRequest: async (slug, id, data) => {
    const res = await fetch(`${API_BASE}/api/waiter-requests/${slug}/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  createPaymentOrder: async (amount, planId, billingCycle) => {
    const body = { amount };
    if (planId) body.planId = planId;
    if (billingCycle) body.billingCycle = billingCycle;
    const res = await fetch(`${API_BASE}/api/payment/create-order`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to create payment order');
    return data;
  },

  verifyPayment: async (data) => {
    const res = await fetch(`${API_BASE}/api/payment/verify-payment`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Payment verification failed');
    return res.json();
  },

  // ── Subscription & Billing ──────────────────────────────────────────────

  getMySubscription: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch subscription');
    return res.json();
  },

  getMyInvoices: async (status) => {
    const params = status ? `?status=${status}` : '';
    const res = await fetch(`${API_BASE}/api/subscriptions/me/invoices${params}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch invoices');
    return res.json();
  },

  downloadInvoice: async (invoiceId) => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/invoices/${invoiceId}/pdf?download=1`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to download receipt');
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : `receipt-${invoiceId}.pdf`;
    return { blob, filename };
  },

  getMyPayments: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/payments`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch payments');
    return res.json();
  },

  getMyFeatures: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/features`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch features');
    return res.json();
  },

  getMyHistory: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/history`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch history');
    return res.json();
  },

  getMyTimeline: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/timeline`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch timeline');
    return res.json();
  },

  getPlans: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/plans`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch plans');
    return res.json();
  },

  cancelSubscription: async (reason) => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/cancel`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ reason })
    });
    if (!res.ok) throw new Error('Failed to cancel subscription');
    return res.json();
  },

  reactivateSubscription: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/reactivate`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to reactivate subscription');
    return res.json();
  },

  upgradeSubscription: async (planId, billingCycle) => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/upgrade`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ planId, billingCycle })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Failed to upgrade subscription (${res.status})`);
    }
    return res.json();
  },

  downgradeSubscription: async (planId) => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/downgrade`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ planId })
    });
    if (!res.ok) throw new Error('Failed to downgrade subscription');
    return res.json();
  },

  scheduleDowngrade: async (planId) => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/downgrade/schedule`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ planId })
    });
    if (!res.ok) throw new Error('Failed to schedule downgrade');
    return res.json();
  },

  forgotPassword: async (email) => {
    const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to send reset email');
    return data;
  },

  resetPassword: async (token, password) => {
    const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to reset password');
    return data;
  },

  cancelScheduledDowngrade: async () => {
    const res = await fetch(`${API_BASE}/api/subscriptions/me/downgrade/schedule`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to cancel scheduled downgrade');
    return res.json();
  }
};
