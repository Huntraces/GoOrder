import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Phone, ShoppingBag, MapPin, Bike } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { validators } from '../../lib/validation';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, placeOrder, restaurant, activeTableId, activeRestaurantSlug, tables } = useApp();
  const storageKey = (k) => `${k}_${activeRestaurantSlug || 'default'}_${activeTableId || 'default'}`;
  const [name, setName] = useState(() => localStorage.getItem(storageKey('mynu_customer_name')) || '');
  const [phone, setPhone] = useState(() => localStorage.getItem(storageKey('mynu_customer_phone')) || '');
  const [orderType, setOrderType] = useState('dine-in');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (cart.length === 0 && !isSubmitting) navigate('/cart');
  }, [cart, navigate, isSubmitting]);

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax = Number(((subtotal * restaurant.taxRate) / 100).toFixed(2));
  const deliveryFee = orderType === 'delivery' ? 30 : 0;
  const serviceCharge = subtotal > 0 ? restaurant.serviceCharge : 0;
  const grandTotal = Number((subtotal + tax + serviceCharge + deliveryFee).toFixed(2));
  const tableObj = tables.find(t => t.id === activeTableId);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    const nameTrim = validators.sanitize(name);
    const phoneTrim = validators.sanitize(phone);
    const addressTrim = validators.sanitize(deliveryAddress);
    const instructionsTrim = validators.sanitize(deliveryInstructions);
    if (!nameTrim || isSubmitting) return;
    const nameErr = validators.personName(nameTrim);
    if (nameErr) { alert(nameErr); return; }
    if (phoneTrim) {
      const phoneErr = validators.phone(phoneTrim);
      if (phoneErr) { alert(phoneErr); return; }
    }
    localStorage.setItem(storageKey('mynu_customer_name'), nameTrim);
    localStorage.setItem(storageKey('mynu_customer_phone'), phoneTrim);
    setIsSubmitting(true);
    try {
      const orderId = await placeOrder({
        name: nameTrim,
        phone: phoneTrim,
        tableId: orderType === 'delivery' ? 'delivery' : activeTableId,
        orderType,
        deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : '',
        deliveryInstructions: orderType === 'delivery' ? deliveryInstructions.trim() : '',
      });
      navigate(`/payment/${orderId}`);
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 100 }}
    >
      {/* ── Top Navigation ── */}
      <div style={{ padding: '16px 20px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <button
          onClick={() => navigate('/cart')}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', border: 'none', cursor: 'pointer', flexShrink: 0,
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>Checkout</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>
            {restaurant.name}
          </p>
        </div>
      </div>

      <form onSubmit={handlePlaceOrder} style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* ── Order Type Selector ── */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { key: 'dine-in', label: 'Dine In', icon: 'M19 21v-2a4 4 0 00-4-4H9a4 4 0 00-4 4v2' },
            { key: 'delivery', label: 'Delivery', icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4' },
            { key: 'pickup', label: 'Pickup', icon: 'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z' },
          ].map(opt => (
            <button key={opt.key} type="button" onClick={() => setOrderType(opt.key)}
              style={{
                flex: 1, padding: '12px 8px', borderRadius: 14,
                border: orderType === opt.key ? '2px solid #111111' : '1px solid #EEEEEE',
                background: orderType === opt.key ? '#FFFFFF' : '#FAFAFA',
                cursor: 'pointer', fontSize: 11, fontWeight: 600,
                color: orderType === opt.key ? '#111111' : '#888888',
                fontFamily: "'DM Sans', sans-serif",
              }}>
              {opt.label}
            </button>
          ))}
        </div>

        {/* ── Contact Details ── */}
        <div style={{ padding: 20, borderRadius: 20, background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111111', margin: '0 0 16px', letterSpacing: 0.3 }}>
            YOUR DETAILS
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Name */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#888888', marginBottom: 6, display: 'block', letterSpacing: 0.3 }}>
                Full Name
              </label>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                background: '#FFFFFF', borderRadius: 14,
                padding: '0 16px', border: '1px solid #EEEEEE',
              }}>
                <User size={16} color="#CCCCCC" strokeWidth={1.5} />
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  style={{
                    flex: 1, padding: '14px 0', fontSize: 15, fontWeight: 500,
                    color: '#111111', background: 'transparent', border: 'none',
                    outline: 'none', fontFamily: "'DM Sans', sans-serif",
                  }}
                />
              </div>
            </div>
            {/* Phone */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#888888', marginBottom: 6, display: 'block', letterSpacing: 0.3 }}>
                Phone Number
              </label>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                background: '#FFFFFF', borderRadius: 14,
                padding: '0 16px', border: '1px solid #EEEEEE',
              }}>
                <Phone size={16} color="#CCCCCC" strokeWidth={1.5} />
                <input
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  style={{
                    flex: 1, padding: '14px 0', fontSize: 15, fontWeight: 500,
                    color: '#111111', background: 'transparent', border: 'none',
                    outline: 'none', fontFamily: "'DM Sans', sans-serif",
                  }}
                />
              </div>
            </div>

            {/* Delivery Address */}
            {orderType === 'delivery' && (
              <>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: '#888888', marginBottom: 6, display: 'block', letterSpacing: 0.3 }}>
                    <MapPin size={14} color="#FF8A65" style={{ display: 'inline', marginRight: 4 }} /> Delivery Address
                  </label>
                  <textarea
                    required
                    placeholder="House / Flat / Street / Landmark"
                    value={deliveryAddress}
                    onChange={e => setDeliveryAddress(e.target.value)}
                    rows={2}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: 14, fontWeight: 500,
                      color: '#111111', background: '#FFFFFF', border: '1px solid #EEEEEE',
                      borderRadius: 14, outline: 'none', resize: 'none',
                      fontFamily: "'DM Sans', sans-serif", boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: '#888888', marginBottom: 6, display: 'block', letterSpacing: 0.3 }}>
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Leave at door, call on arrival, etc."
                    value={deliveryInstructions}
                    onChange={e => setDeliveryInstructions(e.target.value)}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: 14, fontWeight: 500,
                      color: '#111111', background: '#FFFFFF', border: '1px solid #EEEEEE',
                      borderRadius: 14, outline: 'none', boxSizing: 'border-box',
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── Order Summary ── */}
        <div style={{ padding: 20, borderRadius: 20, background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111111', margin: '0 0 14px', letterSpacing: 0.3 }}>
            ORDER SUMMARY
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {cart.map((item, idx) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#FF8A65' }}>{item.quantity}x</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#111111' }}>{item.name}</span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#111111' }}>₹{item.price * item.quantity}</span>
              </div>
            ))}
          </div>
          <div style={{ height: 1, background: '#EEEEEE', margin: '12px 0' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { label: 'Subtotal', value: `₹${subtotal.toFixed(2)}` },
              { label: `GST (${restaurant.taxRate}%)`, value: `₹${tax.toFixed(2)}` },
              { label: 'Service Charge', value: `₹${serviceCharge.toFixed(2)}` },
              orderType === 'delivery' && { label: 'Delivery Fee', value: `₹${deliveryFee.toFixed(2)}` },
            ].filter(Boolean).map(row => (
              <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, color: '#888888' }}>{row.label}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#111111' }}>{row.value}</span>
              </div>
            ))}
          </div>
          <div style={{ height: 1, background: '#EEEEEE', margin: '12px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#111111' }}>Total</span>
            <span style={{ fontSize: 22, fontWeight: 800, color: '#FF8A65' }}>₹{grandTotal.toFixed(2)}</span>
          </div>
        </div>

        {/* ── Payment Note ── */}
        <div style={{
          padding: '14px 18px', borderRadius: 16,
          background: '#FFF8F5', border: '1px solid #FFE0D0',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#FF8A65', flexShrink: 0,
          }}>
            <ShoppingBag size={16} color="#FFFFFF" />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, fontWeight: 600, color: '#111111', margin: 0 }}>
              Pay directly to restaurant
            </p>
            <p style={{ fontSize: 11, color: '#888888', margin: '2px 0 0' }}>
              We are not involved in the transaction
            </p>
          </div>
        </div>

        {/* ── Place Order Button ── */}
        <button
          type="submit"
          disabled={!name.trim() || isSubmitting}
          style={{
            width: '100%', padding: '17px', borderRadius: 30, border: 'none',
            background: !name.trim() || isSubmitting ? '#CCCCCC' : '#111111',
            color: '#FFFFFF', fontSize: 16, fontWeight: 600, letterSpacing: 0.3,
            cursor: !name.trim() || isSubmitting ? 'not-allowed' : 'pointer',
            fontFamily: "'DM Sans', sans-serif",
            boxShadow: !name.trim() || isSubmitting ? 'none' : '0 6px 24px rgba(0,0,0,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'all 0.2s',
          }}
        >
          {isSubmitting ? (
            <>
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }}
                style={{
                  width: 18, height: 18, borderRadius: '50%', display: 'inline-block',
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderTopColor: '#FFFFFF',
                }}
              />
              Processing...
            </>
          ) : (
            <>Place Order · ₹{grandTotal.toFixed(2)}</>
          )}
        </button>
      </form>
    </motion.div>
  );
}
