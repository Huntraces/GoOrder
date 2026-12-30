import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, ChefHat, AlertTriangle, Sparkles, Star, Clock, ArrowLeft, Bike, MapPin, Package, Truck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

const DINE_IN_STATUSES = [
  { key: 'pending_payment', label: 'Payment Pending', desc: 'Awaiting payment verification', icon: Clock, color: '#FF8A65', bg: '#FFF8F5', border: '#FFE0D0', glow: 'rgba(255,138,101,0.2)' },
  { key: 'pending_cash', label: 'Cash Approval Pending', desc: 'Pay cash at counter — awaiting owner approval', icon: Clock, color: '#f59e0b', bg: '#FFFBEB', border: '#FDE68A', glow: 'rgba(245,158,11,0.2)' },
  { key: 'new', label: 'Order Received', desc: 'Your order has been confirmed', icon: CheckCircle2, color: '#FF8A65', bg: '#FFF8F5', border: '#FFE0D0', glow: 'rgba(255,138,101,0.2)' },
  { key: 'preparing', label: 'Chef Cooking', desc: 'Being freshly prepared for you', icon: ChefHat, color: '#FF8A65', bg: '#FFF8F5', border: '#FFE0D0', glow: 'rgba(255,138,101,0.2)' },
  { key: 'ready', label: 'Ready to Serve', desc: 'Your order is at the pass', icon: Star, color: '#4CAF50', bg: '#E8F5E9', border: '#C8E6C9', glow: 'rgba(76,175,80,0.2)' },
  { key: 'served', label: 'Enjoy Your Meal', desc: 'Bon Appétit!', icon: Sparkles, color: '#111111', bg: '#F5F5F5', border: '#EEEEEE', glow: 'rgba(0,0,0,0.05)' },
];

const DELIVERY_STATUSES = [
  { key: 'pending_cash', label: 'Cash Approval Pending', desc: 'Waiting for restaurant to approve cash payment', icon: Clock, color: '#f59e0b', bg: '#FFFBEB', border: '#FDE68A', glow: 'rgba(245,158,11,0.2)' },
  { key: 'new', label: 'Order Received', desc: 'Order confirmed and kitchen is preparing', icon: CheckCircle2, color: '#FF8A65', bg: '#FFF8F5', border: '#FFE0D0', glow: 'rgba(255,138,101,0.2)' },
  { key: 'preparing', label: 'Chef Cooking', desc: 'Being freshly prepared for you', icon: ChefHat, color: '#FF8A65', bg: '#FFF8F5', border: '#FFE0D0', glow: 'rgba(255,138,101,0.2)' },
  { key: 'ready', label: 'Ready for Pickup', desc: 'Packed and waiting for delivery executive', icon: Package, color: '#4CAF50', bg: '#E8F5E9', border: '#C8E6C9', glow: 'rgba(76,175,80,0.2)' },
  { key: 'assigned', label: 'Executive Assigned', desc: 'Delivery partner is on the way to restaurant', icon: Bike, color: '#f59e0b', bg: '#FFFBEB', border: '#FDE68A', glow: 'rgba(245,158,11,0.2)' },
  { key: 'picked_up', label: 'Picked Up', desc: 'Order picked up from restaurant', icon: Package, color: '#3b82f6', bg: '#EFF6FF', border: '#BFDBFE', glow: 'rgba(59,130,246,0.2)' },
  { key: 'in_transit', label: 'On the Way', desc: 'Your delivery is on its way to you', icon: Truck, color: '#8b5cf6', bg: '#F5F3FF', border: '#DDD6FE', glow: 'rgba(139,92,246,0.2)' },
  { key: 'delivered', label: 'Delivered! 🎉', desc: 'Enjoy your meal!', icon: Sparkles, color: '#22c55e', bg: '#F0FDF4', border: '#BBF7D0', glow: 'rgba(34,197,94,0.2)' },
];

const STATUS_COPY = {
  pending_payment: { headline: 'Payment Pending', sub: 'Please complete the payment to confirm your order.' },
  pending_cash:    { headline: 'Cash Payment Pending Approval', sub: 'Pay cash at the counter — waiting for the restaurant owner to approve.' },
  new:            { headline: 'Order Received!',    sub: 'Hang tight — the kitchen has your order.' },
  preparing: { headline: 'Kitchen at Work…',   sub: 'Your chef is crafting something delicious.' },
  ready:     { headline: 'Ready to Serve!',    sub: 'Preparing for delivery.' },
  assigned:  { headline: 'Executive Assigned!', sub: 'A delivery partner is heading to the restaurant.' },
  picked_up: { headline: 'Order Picked Up!',   sub: 'Your food is on the move.' },
  in_transit:{ headline: 'On the Way!',        sub: 'Your delivery executive is heading your way.' },
  delivered: { headline: 'Delivered! 🎉',       sub: 'Enjoy your meal! Rate your experience.' },
  served:    { headline: 'Enjoy Your Meal! 🎉', sub: 'Thank you for dining with us.' },
  cancelled: { headline: 'Order Cancelled',    sub: 'Please speak with our staff.' },
};

const pseudoRandom = (seed) => {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
};

export default function OrderStatusPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { orders, setOrders, activeTableId, activeRestaurantSlug, restaurant, tables, joinOrderRoom, deliveries } = useApp();
  const prevStatusRef = useRef(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [fetchedOrder, setFetchedOrder] = useState(null);

  let order = null;
  if (orderId === 'latest') {
    const tableOrders = orders.filter(o => o.tableId === activeTableId);
    order = tableOrders.length > 0 ? tableOrders[0] : null;
  } else {
    order = orders.find(o => o.id === orderId) || fetchedOrder;
  }

  useEffect(() => {
    if (!order && orderId && orderId !== 'latest') {
      api.getPublicOrder(orderId)
        .then((o) => {
          setFetchedOrder(o);
          setOrders(prev => (prev.some(x => x.id === o.id) ? prev : [o, ...prev]));
        })
        .catch(() => {});
    }
  }, [order, orderId, setOrders]);

  const isDelivery = order?.orderType === 'delivery';
  const deliveryInfo = isDelivery ? (order?.delivery || deliveries.find(d => d.orderId === order?.id)) : null;
  const STATUSES = (isDelivery ? DELIVERY_STATUSES : DINE_IN_STATUSES).filter(
    (step) => {
      if (!isDelivery && step.key === 'pending_cash' && order?.status !== 'pending_cash') return false;
      if (!isDelivery && step.key === 'pending_payment' && order?.status === 'pending_cash') return false;
      if (isDelivery && step.key === 'pending_cash' && order?.status !== 'pending_cash') return false;
      return true;
    }
  );

  // Join socket room and poll for live status updates

  useEffect(() => {
    if (order?.id) joinOrderRoom(order.id);
  }, [order?.id]);

  useEffect(() => {
    if (!order || order.status === 'served' || order.status === 'delivered' || order.status === 'cancelled') return;
    const interval = setInterval(async () => {
      try {
        const updated = await api.getPublicOrder(order.id);
        if (updated) {
          setFetchedOrder(updated);
          setOrders(prev => prev.map(o => o.id === updated.id ? updated : o));
        }
      } catch {}
    }, 4000);
    return () => clearInterval(interval);
  }, [order?.id, order?.status, setOrders]);

  useEffect(() => {
    if (!order) return;
    const prev = prevStatusRef.current;
    if (prev && prev !== order.status && (order.status === 'served' || order.status === 'delivered')) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 3500);
    }
    prevStatusRef.current = order.status;
  }, [order?.status]);

  const tableObj  = tables.find(t => t.id === (order?.tableId || activeTableId));
  const tableName = isDelivery ? '🚚 Delivery' : (tableObj ? tableObj.name : 'Table');

  if (!order) {
    return (
      <div style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 40px', textAlign: 'center' }}>
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', background: '#FFF8F5', border: '1px solid #FFE0D0',
          }}>
            <AlertTriangle size={36} color="#FF8A65" />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: '0 0 8px' }}>No Active Order</h2>
          <p style={{ fontSize: 14, color: '#888888', margin: '0 0 28px', maxWidth: 260, lineHeight: 1.5 }}>
            We couldn't find any recent orders for {tableName}. Browse our menu to get started.
          </p>
          <button
            onClick={() => navigate(`/menu/${restaurant.slug}/${activeTableId}`)}
            style={{
              padding: '14px 36px', borderRadius: 30, border: 'none',
              background: '#111111', color: '#FFFFFF', fontSize: 14, fontWeight: 600,
              cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
            }}
          >
            Browse Menu
          </button>
        </motion.div>
      </div>
    );
  }

  const getStatusIdx  = s => (s === 'cancelled' ? -1 : STATUSES.findIndex(x => x.key === s));
  const currentIdx    = getStatusIdx(order.status);
  const isCancelled   = order.status === 'cancelled';
  const isTerminal    = order.status === 'served' || order.status === 'delivered';
  const activeStep    = STATUSES[currentIdx >= 0 ? currentIdx : 0] || STATUSES[0];
  const copy          = STATUS_COPY[order.status] || STATUS_COPY.new;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 40 }}
    >
      {/* ── Celebration burst ── */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {[...Array(16)].map((_, i) => (
              <motion.div
                key={i}
                style={{ position: 'absolute', width: 8, height: 8, borderRadius: '50%', background: i % 3 === 0 ? '#FF8A65' : i % 3 === 1 ? '#FFD54F' : '#111' }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{
                  x: Math.cos((i / 16) * Math.PI * 2) * (120 + pseudoRandom(i + 1) * 80),
                  y: Math.sin((i / 16) * Math.PI * 2) * (120 + pseudoRandom(i + 17) * 80),
                  scale: [0, 1.5, 0], opacity: [1, 1, 0],
                }}
                transition={{ duration: 1.2, delay: i * 0.04, ease: 'easeOut' }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Top Navigation ── */}
      <div style={{ padding: '16px 20px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <button
          onClick={() => navigate(`/menu/${restaurant.slug}/${activeTableId}`)}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', border: 'none', cursor: 'pointer', flexShrink: 0,
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>Order Status</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>
            {isDelivery ? '🚚 Delivery' : tableName} · {restaurant.name}
          </p>
        </div>
        {!isCancelled && !isTerminal && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 14px', borderRadius: 20,
            background: '#E8F5E9',
          }}>
            <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.6, repeat: Infinity }}
              style={{ width: 8, height: 8, borderRadius: '50%', background: '#4CAF50', display: 'inline-block' }}
            />
            <span style={{ fontSize: 11, fontWeight: 700, color: '#4CAF50', letterSpacing: 0.5 }}>LIVE</span>
          </div>
        )}
      </div>

      {/* ── Status Hero Card ── */}
      <div style={{ margin: '0 20px 20px', borderRadius: 24, overflow: 'hidden', background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={order.status}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ height: 3, background: isCancelled ? '#FF5252' : `linear-gradient(90deg, ${activeStep.color}, ${activeStep.color}88)` }}
          />
        </AnimatePresence>
        <div style={{ padding: 24 }}>
          {/* Icon + Headline */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
            <div style={{ position: 'relative' }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={order.status}
                  initial={{ scale: 0.5, rotate: -15, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.5, rotate: 15, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                  style={{
                    width: 56, height: 56, borderRadius: 18,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isCancelled ? '#FFF0F0' : activeStep.bg,
                    border: `1px solid ${isCancelled ? '#FFCDD2' : activeStep.border}`,
                  }}
                >
                  {isCancelled ? (
                    <AlertTriangle size={24} color="#FF5252" />
                  ) : order.status === 'preparing' ? (
                    <motion.div animate={{ rotate: [0, -8, 8, -5, 0] }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.5 }}>
                      <ChefHat size={24} color={activeStep.color} />
                    </motion.div>
                  ) : (
                    <activeStep.icon size={24} color={activeStep.color} />
                  )}
                </motion.div>
              </AnimatePresence>
              {!isCancelled && !isTerminal && (
                <motion.div
                  animate={{ scale: [1, 1.4, 1], opacity: [0.4, 0, 0.4] }}
                  transition={{ duration: 2.2, repeat: Infinity }}
                  style={{ position: 'absolute', inset: 0, borderRadius: 18, border: `1.5px solid ${activeStep.color}`, pointerEvents: 'none' }}
                />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={order.status}
                  initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <h2 style={{ fontSize: 22, fontWeight: 800, color: '#111111', margin: '0 0 4px', letterSpacing: -0.3 }}>
                    {copy.headline}
                  </h2>
                  <p style={{ fontSize: 13, color: '#888888', margin: 0 }}>{copy.sub}</p>
                  <p style={{ fontSize: 10, fontWeight: 700, color: '#CCCCCC', margin: '6px 0 0', letterSpacing: 0.5 }}>
                    #{order.id}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* ── Timeline ── */}
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', left: 14, top: 12, bottom: 12, width: 2, borderRadius: 4, background: '#EEEEEE' }} />
            {!isCancelled && currentIdx >= 0 && (
              <motion.div
                style={{ position: 'absolute', left: 14, top: 12, width: 2, borderRadius: 4, background: activeStep.color }}
                initial={{ height: 0 }}
                animate={{ height: `${(currentIdx / (STATUSES.length - 1)) * 82}%` }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.5 }}
              />
            )}

            {STATUSES.map((step, idx) => {
              const StepIcon   = step.icon;
              const isCompleted = idx < currentIdx;
              const isActive    = idx === currentIdx;
              const isDimmed    = !isCompleted && !isActive;

              return (
                <motion.div
                  key={step.key}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: isDimmed && !isCompleted ? 0.35 : 1, x: 0 }}
                  transition={{ delay: 0.25 + idx * 0.08, duration: 0.4 }}
                  style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0', position: 'relative' }}
                >
                  {/* Node */}
                  <div style={{
                    width: 30, height: 30, borderRadius: 10,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, zIndex: 10, position: 'relative',
                    background: isCompleted ? '#E8F5E9' : isActive ? step.bg : '#F5F5F5',
                    border: `1.5px solid ${isCompleted ? '#4CAF50' : isActive ? step.border : '#E0E0E0'}`,
                    boxShadow: isActive ? `0 0 12px ${step.glow}` : 'none',
                  }}>
                    <StepIcon size={14} color={isCompleted ? '#4CAF50' : isActive ? step.color : '#BBBBBB'} />
                  </div>

                  {/* Label */}
                  <div style={{ flex: 1 }}>
                    <p style={{
                      fontSize: 14, fontWeight: isActive ? 700 : 600,
                      color: isActive ? '#111111' : isCompleted ? '#666666' : '#BBBBBB',
                      margin: 0, lineHeight: 1.2,
                    }}>
                      {step.label}
                    </p>
                    <AnimatePresence>
                      {isActive && (
                        <motion.p
                          initial={{ opacity: 0, height: 0, marginTop: 0 }}
                          animate={{ opacity: 1, height: 'auto', marginTop: 4 }}
                          exit={{ opacity: 0, height: 0, marginTop: 0 }}
                          style={{ fontSize: 12, color: '#AAAAAA', margin: 0, lineHeight: 1.3 }}
                        >
                          {step.desc}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Indicator */}
                  {isActive && (
                    <motion.div
                      animate={{ scale: [1, 1.3, 1] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                      style={{ width: 8, height: 8, borderRadius: '50%', background: step.color, flexShrink: 0 }}
                    />
                  )}
                  {isCompleted && (
                    <CheckCircle2 size={16} color="#4CAF50" style={{ flexShrink: 0 }} />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Delivery Address Card ── */}
      {isDelivery && order.deliveryAddress && (
        <div style={{ margin: '0 20px 20px', borderRadius: 24, overflow: 'hidden', background: '#FFF8F5', border: '1px solid #FFE0D0' }}>
          <div style={{ padding: '16px 20px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#FF8A65', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <MapPin size={18} color="#FFFFFF" />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: '#FF8A65', margin: '0 0 4px', letterSpacing: 0.5 }}>
                DELIVERY ADDRESS
              </p>
              <p style={{ fontSize: 13, fontWeight: 500, color: '#333', margin: 0 }}>{order.deliveryAddress}</p>
              {order.deliveryInstructions && (
                <p style={{ fontSize: 11, color: '#888', margin: '4px 0 0', fontStyle: 'italic' }}>
                  📝 {order.deliveryInstructions}
                </p>
              )}
              {deliveryInfo?.executive && (
                <div className="mt-2 pt-2" style={{ borderTop: '1px solid #FFE0D0' }}>
                  <p style={{ fontSize: 10, fontWeight: 700, color: '#f59e0b', margin: '0 0 2px' }}>Your Delivery Executive</p>
                  <p style={{ fontSize: 12, fontWeight: 600, color: '#333', margin: 0 }}>{deliveryInfo.executive.name} · 📞 {deliveryInfo.executive.phone}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Order Items Summary ── */}
      <div style={{ margin: '0 20px 20px', borderRadius: 24, overflow: 'hidden', background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
        <div style={{ padding: '18px 20px 12px', borderBottom: '1px solid #F0F0F0' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111111', margin: 0, letterSpacing: 0.3 }}>
            YOUR ORDER
          </p>
        </div>
        <div style={{ padding: '12px 20px' }}>
          {order.items.map((item, idx) => (
            <motion.div
              key={item.id ?? idx}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.35 + idx * 0.06 }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  width: 24, height: 24, borderRadius: 8,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: '#FFF8F5', border: '1px solid #FFE0D0',
                  fontSize: 11, fontWeight: 800, color: '#FF8A65',
                }}>
                  {item.quantity}
                </span>
                <span style={{ fontSize: 14, fontWeight: 500, color: '#111111' }}>{item.name}</span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#111111' }}>₹{item.price * item.quantity}</span>
            </motion.div>
          ))}
        </div>
        <div style={{ padding: '12px 20px 18px', borderTop: '1px solid #F0F0F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#111111', letterSpacing: 0.3 }}>Grand Total</span>
          <span style={{ fontSize: 22, fontWeight: 800, color: '#FF8A65' }}>₹{order.total}</span>
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div style={{ padding: '0 20px', display: 'flex', gap: 12 }}>
        <button
          onClick={() => navigate(`/menu/${restaurant.slug}/${isDelivery ? 'delivery' : activeTableId}`)}
          style={{
            flex: 1, padding: '15px', borderRadius: 30, border: '1.5px solid #111111',
            background: '#FFFFFF', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#111111',
          }}
        >
          + Order More
        </button>
        <button
          onClick={() => navigate('/')}
          style={{
            flex: 1, padding: '15px', borderRadius: 30, border: 'none',
            background: '#111111', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#FFFFFF',
            boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
          }}
        >
          {isDelivery ? 'Back to Home' : 'Home'}
        </button>
      </div>
    </motion.div>
  );
}
