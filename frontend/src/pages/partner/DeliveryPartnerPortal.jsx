import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bike, MapPin, Clock, CheckCircle, XCircle, Phone, Package, Truck, Navigation, User, ArrowLeft, LogOut, RefreshCw, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { validators } from '../../lib/validation';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

const STATUS_COLORS = {
  assigned: { bg: 'rgba(245,158,11,0.1)', color: '#f59e0b', border: 'rgba(245,158,11,0.2)' },
  picked_up: { bg: 'rgba(59,130,246,0.1)', color: '#3b82f6', border: 'rgba(59,130,246,0.2)' },
  in_transit: { bg: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: 'rgba(139,92,246,0.2)' },
  delivered: { bg: 'rgba(34,197,94,0.1)', color: '#22c55e', border: 'rgba(34,197,94,0.2)' },
  failed: { bg: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'rgba(239,68,68,0.2)' },
};

const NEXT_ACTIONS = {
  assigned: { label: '🛵 Start Pickup', nextStatus: 'picked_up', color: '#3b82f6' },
  picked_up: { label: '🚚 Start Delivery', nextStatus: 'in_transit', color: '#8b5cf6' },
  in_transit: { label: '✅ Mark Delivered', nextStatus: 'delivered', color: '#22c55e' },
};

export default function DeliveryPartnerPortal() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [executive, setExecutive] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [locationInterval, setLocationInterval] = useState(null);

  const fetchDeliveries = useCallback(async () => {
    if (!executive) return;
    try {
      const res = await fetch(`/api/partner/${executive.id}/deliveries`);
      const data = await res.json();
      setDeliveries(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, [executive]);

  useEffect(() => {
    if (executive) fetchDeliveries();
    const interval = setInterval(fetchDeliveries, 10000);
    return () => clearInterval(interval);
  }, [executive, fetchDeliveries]);

  useEffect(() => {
    if (!executive || !navigator.geolocation) return;
    const id = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          fetch('/api/partner/location', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ executiveId: executive.id, lat: pos.coords.latitude, lng: pos.coords.longitude }),
          }).catch(() => {});
        },
        () => {},
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
      );
    }, 15000);
    setLocationInterval(id);
    return () => clearInterval(id);
  }, [executive]);

  const handleLogin = async (e) => {
    e.preventDefault();
    const sPhone = validators.sanitize(phone);
    if (!sPhone) return;
    const phoneErr = validators.phone(sPhone);
    if (phoneErr) { setLoginError(phoneErr); return; }
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/partner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setExecutive(data.executive);
        localStorage.setItem('partner_executive', JSON.stringify(data.executive));
      } else {
        setLoginError(data.error || 'Login failed');
      }
    } catch {
      setLoginError('Connection error');
    }
    setIsLoggingIn(false);
  };

  const handleLogout = () => {
    if (locationInterval) clearInterval(locationInterval);
    localStorage.removeItem('partner_executive');
    setExecutive(null);
    setDeliveries([]);
  };

  const handleStatusUpdate = async (orderId, status) => {
    setActionLoading(orderId);
    try {
      const res = await fetch('/api/partner/status', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status }),
      });
      const data = await res.json();
      if (data.success) {
        setDeliveries(prev => prev.map(d => d.orderId === orderId ? { ...d, ...data.delivery, status } : d));
      }
    } catch (err) {
      console.error(err);
    }
    setActionLoading(null);
  };

  if (!executive) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          style={{ width: '100%', maxWidth: 400 }}>
          <div className="text-center mb-8">
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#FFF8F5', border: '1px solid #FFE0D0', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <Bike size={32} color="#FF8A65" />
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111', margin: '0 0 4px' }}>Partner Login</h1>
            <p style={{ fontSize: 13, color: '#888', margin: 0 }}>Enter your registered phone number</p>
          </div>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '14px 18px', borderRadius: 16, background: '#FAFAFA', border: '1px solid #F0F0F0', display: 'flex', alignItems: 'center', gap: 12 }}>
              <Phone size={18} color="#CCCCCC" />
              <input
                type="tel" required placeholder="10-digit mobile number" value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                style={{ flex: 1, border: 'none', outline: 'none', fontSize: 16, fontWeight: 500, color: '#111', background: 'transparent', fontFamily: "'DM Sans', sans-serif" }}
              />
            </div>
            {loginError && <p style={{ fontSize: 12, color: '#ef4444', textAlign: 'center', margin: 0 }}>{loginError}</p>}
            <button type="submit" disabled={phone.length < 10 || isLoggingIn}
              style={{ width: '100%', padding: '16px', borderRadius: 30, border: 'none', background: phone.length < 10 ? '#CCCCCC' : '#111', color: '#FFF', fontSize: 15, fontWeight: 600, cursor: phone.length < 10 ? 'not-allowed' : 'pointer', fontFamily: "'DM Sans', sans-serif" }}>
              {isLoggingIn ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </motion.div>
      </motion.div>
    );
  }

  const activeDeliveries = deliveries.filter(d => !['delivered', 'failed'].includes(d.status));
  const completedDeliveries = deliveries.filter(d => ['delivered', 'failed'].includes(d.status));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      style={{ minHeight: '100vh', background: '#F8F9FA', fontFamily: "'DM Sans', sans-serif", paddingBottom: 32 }}>
      {/* Header */}
      <div style={{ background: '#111', padding: '20px 20px 24px', color: '#FFF' }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bike size={22} color="#FFF" />
            </div>
            <div>
              <p style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>{executive.name}</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', margin: '2px 0 0' }}>{executive.phone}</p>
            </div>
          </div>
          <button onClick={handleLogout} style={{ width: 40, height: 40, borderRadius: 12, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
            <LogOut size={18} />
          </button>
        </div>
        <div className="flex gap-3">
          <div className="flex-1 p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <p style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{activeDeliveries.length}</p>
            <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', margin: '2px 0 0', letterSpacing: 0.5 }}>ACTIVE</p>
          </div>
          <div className="flex-1 p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <p style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{completedDeliveries.length}</p>
            <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', margin: '2px 0 0', letterSpacing: 0.5 }}>DELIVERED</p>
          </div>
          <button onClick={fetchDeliveries}
            style={{ width: 52, height: 52, borderRadius: 14, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.08)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      <div style={{ padding: '20px' }}>
        {/* Active Deliveries */}
        {activeDeliveries.length > 0 && (
          <div className="mb-6">
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111', margin: '0 0 12px' }}>Active Deliveries</h2>
            <div className="space-y-3">
              {activeDeliveries.map((del, idx) => {
                const order = del.order;
                const sc = STATUS_COLORS[del.status] || STATUS_COLORS.assigned;
                const nextAction = NEXT_ACTIONS[del.status];
                const isExpanded = expandedId === del.orderId;
                return (
                  <motion.div key={del.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                    style={{ background: '#FFF', borderRadius: 20, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
                    <div className="p-4" onClick={() => setExpandedId(isExpanded ? null : del.orderId)} style={{ cursor: 'pointer' }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div style={{ width: 36, height: 36, borderRadius: 12, background: sc.bg, border: `1px solid ${sc.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package size={16} color={sc.color} />
                          </div>
                          <div>
                            <p style={{ fontSize: 13, fontWeight: 700, color: '#111', margin: 0 }}>#{del.orderId}</p>
                            <p style={{ fontSize: 11, color: '#888', margin: '2px 0 0' }}>{order?.customerName || 'Guest'}</p>
                          </div>
                        </div>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: sc.bg, color: sc.color }}>
                          {del.status.replace('_', ' ')}
                        </span>
                      </div>
                      {order?.deliveryAddress && (
                        <p style={{ fontSize: 10, color: '#aaa', margin: '6px 0 0', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={10} /> {order.deliveryAddress}
                        </p>
                      )}
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden"
                          style={{ borderTop: '1px solid #F0F0F0' }}>
                          <div className="p-4 space-y-3">
                            {/* Customer Info */}
                            {order && (
                              <div style={{ fontSize: 12, color: '#666' }}>
                                <p className="flex items-center gap-2 mb-1"><Phone size={12} color="#888" /> {order.customerPhone || 'No phone'}</p>
                                {order.deliveryAddress && <p className="flex items-start gap-2"><MapPin size={12} color="#888" className="mt-0.5" /> {order.deliveryAddress}</p>}
                              </div>
                            )}

                            {/* Items */}
                            {order?.items && (
                              <div>
                                <p style={{ fontSize: 10, fontWeight: 700, color: '#aaa', letterSpacing: 1, margin: '0 0 6px' }}>ITEMS</p>
                                {order.items.map((item, i) => (
                                  <div key={i} className="flex justify-between" style={{ fontSize: 12, color: '#555', padding: '2px 0' }}>
                                    <span>{item.name} × {item.quantity}</span>
                                    <span>₹{item.price * item.quantity}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Action Button */}
                            {nextAction && (
                              <button onClick={(e) => { e.stopPropagation(); handleStatusUpdate(del.orderId, nextAction.nextStatus); }}
                                disabled={actionLoading === del.orderId}
                                style={{ width: '100%', padding: '14px', borderRadius: 14, border: 'none', background: nextAction.color, color: '#FFF', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}>
                                {actionLoading === del.orderId ? 'Updating...' : nextAction.label}
                              </button>
                            )}

                            {/* Call Customer */}
                            {order?.customerPhone && (
                              <a href={`tel:${order.customerPhone}`}
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', padding: '12px', borderRadius: 14, border: '1px solid #22c55e', color: '#22c55e', fontSize: 12, fontWeight: 700, textDecoration: 'none', fontFamily: "'DM Sans', sans-serif" }}>
                                <Phone size={14} /> Call Customer
                              </a>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* Completed */}
        {completedDeliveries.length > 0 && (
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111', margin: '0 0 12px' }}>Delivery History</h2>
            <div className="space-y-2">
              {completedDeliveries.map((del) => {
                const sc = STATUS_COLORS[del.status] || STATUS_COLORS.delivered;
                return (
                  <div key={del.id} style={{ background: '#FFF', borderRadius: 14, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 6px rgba(0,0,0,0.03)' }}>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 600, color: '#111', margin: 0 }}>#{del.orderId}</p>
                      <p style={{ fontSize: 11, color: '#888', margin: '2px 0 0' }}>{del.order?.customerName || 'Guest'}</p>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: sc.bg, color: sc.color }}>
                      {del.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {deliveries.length === 0 && (
          <div className="text-center" style={{ padding: '60px 20px' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#F0F0F0', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <Bike size={28} color="#CCC" />
            </div>
            <p style={{ fontSize: 16, fontWeight: 600, color: '#888', margin: 0 }}>No deliveries yet</p>
            <p style={{ fontSize: 12, color: '#bbb', margin: '6px 0 0' }}>You'll see your assigned orders here</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
