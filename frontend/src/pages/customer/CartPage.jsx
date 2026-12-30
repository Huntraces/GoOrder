import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Minus, Utensils, Percent, Trash2, ChevronRight, X, Check, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function CartPage() {
  const { cart, updateCartQty, removeFromCart, restaurant, activeTableId, tables } = useApp();
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');

  const VALID_PROMOS = { 'SAVE10': 10, 'WELCOME5': 5, 'GOORDER20': 20 };

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax = Number(((subtotal * restaurant.taxRate) / 100).toFixed(2));
  const serviceCharge = subtotal > 0 ? restaurant.serviceCharge : 0;
  const discountAmount = promoApplied ? Number(((subtotal - tax - serviceCharge) * promoDiscount / 100).toFixed(2)) : 0;
  const grandTotal = Number(Math.max(0, subtotal + tax + serviceCharge - discountAmount).toFixed(2));
  const tableObj = tables.find(t => t.id === activeTableId);

  const applyPromo = () => {
    const code = promoCode.trim().toUpperCase();
    if (VALID_PROMOS[code]) {
      setPromoDiscount(VALID_PROMOS[code]);
      setPromoApplied(true);
      setPromoError('');
    } else {
      setPromoError('Invalid promo code');
      setPromoDiscount(0);
      setPromoApplied(false);
    }
  };

  const removePromo = () => {
    setPromoCode('');
    setPromoDiscount(0);
    setPromoApplied(false);
    setPromoError('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 100 }}
    >
      {/* ── Top Navigation ── */}
      <div style={{ padding: '16px 20px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <Link
          to={`/menu/${restaurant.slug}/${activeTableId}`}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', flexShrink: 0,
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </Link>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>My Cart</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>
            {tableObj?.name || 'Table'} · {restaurant.name}
          </p>
        </div>
      </div>

      {cart.length > 0 ? (
        <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* ── Items ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {cart.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  padding: 14, borderRadius: 20,
                  background: '#FAFAFA', border: '1px solid #F0F0F0',
                }}
              >
                {/* Thumbnail */}
                <div style={{
                  width: 64, height: 64, borderRadius: 16, overflow: 'hidden',
                  flexShrink: 0, background: '#F0F0F0',
                }}>
                  <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{
                      width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                      background: item.isVeg ? '#4CAF50' : '#FF5252',
                    }} />
                    <p style={{ fontSize: 14, fontWeight: 600, color: '#111111', margin: 0, lineClamp: 1 }}>
                      {item.name}
                    </p>
                  </div>
                  <p style={{ fontSize: 14, fontWeight: 700, color: '#FF8A65', margin: '6px 0 0' }}>
                    ₹{item.price.toFixed(2)}
                  </p>
                </div>

                {/* Quantity Selector */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 0,
                  background: '#FFFFFF', borderRadius: 30,
                  border: '1px solid #EEEEEE', padding: '2px',
                }}>
                  <button
                    onClick={() => updateCartQty(item.id, item.quantity - 1)}
                    style={{
                      width: 34, height: 34, borderRadius: '50%', border: 'none',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'transparent', cursor: 'pointer',
                    }}
                  >
                    {item.quantity === 1 ? (
                      <Trash2 size={13} color="#FF5252" strokeWidth={2} />
                    ) : (
                      <Minus size={13} color="#888888" strokeWidth={2} />
                    )}
                  </button>
                  <span style={{
                    fontSize: 14, fontWeight: 700, color: '#111111',
                    width: 28, textAlign: 'center',
                  }}>
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQty(item.id, item.quantity + 1)}
                    style={{
                      width: 34, height: 34, borderRadius: '50%', border: 'none',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: '#111111', cursor: 'pointer',
                    }}
                  >
                    <Plus size={13} color="#FFFFFF" strokeWidth={2} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          {/* ── Promo Code ── */}
          <div style={{ borderRadius: 16, overflow: 'hidden' }}>
            <div onClick={() => { if (!promoApplied) setPromoOpen(!promoOpen); }}
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', background: promoApplied ? '#E8F5E9' : '#FFF8F5', border: `1px solid ${promoApplied ? '#C8E6C9' : '#FFE0D0'}`, borderRadius: promoOpen ? '16px 16px 0 0' : 16, cursor: 'pointer' }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: promoApplied ? '#4CAF50' : '#FF8A65' }}>
                {promoApplied ? <Check size={16} color="#FFFFFF" /> : <Percent size={16} color="#FFFFFF" />}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: promoApplied ? '#2E7D32' : '#111111', margin: 0 }}>
                  {promoApplied ? `${promoDiscount}% OFF Applied!` : 'Apply Promo Code'}
                </p>
                <p style={{ fontSize: 11, color: promoApplied ? '#4CAF50' : '#AAAAAA', margin: '2px 0 0' }}>
                  {promoApplied ? `Code: ${promoCode}` : 'Extra discounts on your order'}
                </p>
              </div>
              {promoApplied ? (
                <button onClick={(e) => { e.stopPropagation(); removePromo(); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#888', padding: 4 }}>
                  <X size={14} />
                </button>
              ) : (
                <ChevronRight size={16} color="#CCCCCC" style={{ transform: promoOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
              )}
            </div>
            <AnimatePresence>
              {promoOpen && !promoApplied && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                  style={{ background: '#FFFFFF', border: '1px solid #FFE0D0', borderTop: 'none', borderRadius: '0 0 16px 16px', padding: promoOpen ? '12px 14px' : '0 14px', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input value={promoCode} onChange={e => setPromoCode(e.target.value)} placeholder="Enter code"
                      style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #E0E0E0', fontSize: 13, fontWeight: 500, outline: 'none' }} />
                    <button onClick={applyPromo}
                      style={{ padding: '10px 18px', borderRadius: 10, border: 'none', background: '#111111', color: '#FFFFFF', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                      Apply
                    </button>
                  </div>
                  {promoError && <p style={{ fontSize: 11, color: '#FF5252', margin: '8px 0 0' }}>{promoError}</p>}
                  <p style={{ fontSize: 10, color: '#AAAAAA', margin: '8px 0 0' }}>Try: SAVE10, WELCOME5, GOORDER20</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Bill Summary ── */}
          <div style={{
            padding: 20, borderRadius: 20,
            background: '#FAFAFA', border: '1px solid #F0F0F0',
          }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#111111', margin: '0 0 14px', letterSpacing: 0.3 }}>
              BILL DETAILS
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { label: 'Subtotal', value: `₹${subtotal.toFixed(2)}` },
                ...(promoApplied ? [{ label: `Promo (${promoDiscount}% OFF)`, value: `− ₹${discountAmount.toFixed(2)}`, accent: true }] : []),
                { label: `GST (${restaurant.taxRate}%)`, value: `₹${tax.toFixed(2)}` },
                { label: 'Service Charge', value: `₹${serviceCharge.toFixed(2)}` },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, color: row.accent ? '#4CAF50' : '#888888', fontWeight: row.accent ? 600 : 400 }}>
                    {row.label}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: row.accent ? '#4CAF50' : '#111111' }}>
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ height: 1, background: '#EEEEEE', margin: '12px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#111111' }}>Total</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: '#FF8A65' }}>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* ── Checkout Button ── */}
          <Link
            to="/checkout"
            style={{
              display: 'block', textDecoration: 'none',
              textAlign: 'center', padding: '16px', borderRadius: 30,
              background: '#111111', color: '#FFFFFF',
              fontSize: 16, fontWeight: 600, letterSpacing: 0.3,
              boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
              marginTop: 4,
            }}
          >
            Proceed to Checkout
          </Link>
        </div>
      ) : (
        /* ── Empty State ── */
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '70vh', padding: '0 40px', textAlign: 'center',
        }}>
          <div style={{
            width: 88, height: 88, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#FFF8F5', marginBottom: 20,
          }}>
            <Utensils size={36} color="#FF8A65" strokeWidth={1.5} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: '0 0 8px' }}>Your cart is empty</h2>
          <p style={{ fontSize: 14, color: '#AAAAAA', margin: '0 0 28px', lineHeight: 1.5, maxWidth: 260 }}>
            Browse our menu and add your favourite dishes to get started
          </p>
          <Link
            to={`/menu/${restaurant.slug}/${activeTableId}`}
            style={{
              display: 'inline-block', padding: '14px 36px', borderRadius: 30,
              background: '#111111', color: '#FFFFFF',
              fontSize: 14, fontWeight: 600, letterSpacing: 0.3, textDecoration: 'none',
              boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
            }}
          >
            Browse Menu
          </Link>
        </div>
      )}
    </motion.div>
  );
}
