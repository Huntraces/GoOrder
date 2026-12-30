import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, Copy, ArrowLeft, ExternalLink, AlertCircle, CreditCard, Building, Landmark } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

const PAYMENT_METHODS = [
  { key: 'upi', label: 'UPI', icon: SmartphoneIcon },
  { key: 'cash', label: 'Cash', icon: CashIcon },
  { key: 'card', label: 'Card', icon: CardIcon },
];

function SmartphoneIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2" /><line x1="12" y1="18" x2="12" y2="18" /></svg>; }
function CashIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></svg>; }
function CardIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>; }

export default function PaymentConfirmationPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { orders, setOrders, restaurant, activeTableId, tables, confirmOrderPayment, joinOrderRoom } = useApp();

  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('upi');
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
          setOrders((prev) => (prev.some((x) => x.id === o.id) ? prev : [o, ...prev]));
        })
        .catch(() => {});
    }
  }, [order, orderId, setOrders]);

  const isDelivery = order?.orderType === 'delivery';
  const tableObj = tables.find(t => t.id === (order?.tableId || activeTableId));
  const tableName = isDelivery ? '🚚 Delivery' : (tableObj?.name || `Table ${activeTableId?.replace('table-', '') || '?'}`);

  const upiId = restaurant?.upiId || `pay@${restaurant?.slug || 'goorder'}.upi`;
  const upiLink = `upi://pay?pa=${upiId}&am=${order?.total || 0}&tn=Order%20${orderId}&cu=INR`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(upiLink)}&color=0-0-0&bgcolor=255-255-255`;

  const handleCopy = (text) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePaid = async () => {
    if (!order) return;
    setConfirming(true);
    try {
      joinOrderRoom(order.id);
      await confirmOrderPayment(order.id, paymentMethod);
      navigate(`/order-status/${order.id}`);
    } catch (err) {
      alert(err?.message || 'Could not confirm payment. Please try again.');
      setConfirming(false);
    }
  };

  if (!order) {
    return (
      <div style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, textAlign: 'center' }}>
        <div>
          <AlertCircle size={48} color="#FF8A65" style={{ marginBottom: 16 }} />
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: '0 0 8px' }}>No pending payment</h2>
          <p style={{ fontSize: 14, color: '#888888', margin: '0 0 24px' }}>Place an order first to proceed with payment</p>
          <button onClick={() => navigate(`/menu/${restaurant?.slug || 'goorder-restaurant'}/${activeTableId}`)}
            style={{ padding: '14px 36px', borderRadius: 30, border: 'none', background: '#111111', color: '#FFFFFF', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            Browse Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 40 }}>
      
      <div style={{ padding: '16px 20px 8px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <button onClick={() => navigate(-1)}
          style={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F5F5F5', border: 'none', cursor: 'pointer', flexShrink: 0 }}>
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>Payment</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>Complete your payment</p>
        </div>
      </div>

      {/* Customer Info */}
      <div style={{ margin: '8px 20px 16px', padding: '14px 18px', borderRadius: 16, background: '#FFF8F5', border: '1px solid #FFE0D0', display: 'flex', alignItems: 'center', gap: 12 }}>
        <Building size={18} color="#FF8A65" />
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: '#111111', margin: 0 }}>{order.customerName || 'Guest'}</p>
          <p style={{ fontSize: 11, color: '#888888', margin: '2px 0 0' }}>{tableName} {order.customerPhone ? `· ${order.customerPhone}` : ''}</p>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#FF8A65', background: '#FFF0E8', padding: '4px 10px', borderRadius: 99 }}>#{order.id}</span>
      </div>

      {/* Payment Card */}
      <div style={{ margin: '0 20px 16px', padding: 24, borderRadius: 24, background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#888888', margin: '0 0 4px', letterSpacing: 1, textTransform: 'uppercase' }}>Amount to Pay</p>
          <p style={{ fontSize: 36, fontWeight: 900, color: '#111111', margin: 0, letterSpacing: -1 }}>₹{order.total}</p>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '4px 0 0' }}>{restaurant?.name || 'Restaurant'}</p>
        </div>

        {paymentMethod === 'upi' && (
          <>
            <div style={{ width: 180, height: 180, margin: '0 auto 16px', borderRadius: 20, overflow: 'hidden', background: '#FFFFFF', border: '2px solid #EEEEEE', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
              <img src={qrUrl} alt="UPI QR Code" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: 12, background: '#FFFFFF', border: '1px solid #EEEEEE', marginBottom: 12 }}>
              <div>
                <p style={{ fontSize: 10, fontWeight: 600, color: '#888888', margin: '0 0 2px', letterSpacing: 0.3, textTransform: 'uppercase' }}>UPI ID</p>
                <p style={{ fontSize: 14, fontWeight: 600, color: '#111111', margin: 0 }}>{upiId}</p>
              </div>
              <button onClick={() => handleCopy(upiId)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 14px', borderRadius: 8, border: 'none', background: copied ? '#E8F5E9' : '#111111', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: copied ? '#4CAF50' : '#FFFFFF' }}>
                <Copy size={12} /> {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <a href={upiLink} target="_blank" rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px', borderRadius: 12, border: '1.5px dashed #FF8A65', background: '#FFF8F5', cursor: 'pointer', textDecoration: 'none', fontSize: 13, fontWeight: 600, color: '#FF8A65' }}>
              <ExternalLink size={15} /> Pay via UPI App
            </a>
          </>
        )}
        {paymentMethod === 'cash' && (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <CashIcon />
            <p style={{ fontSize: 14, fontWeight: 600, color: '#111111', margin: '12px 0 4px' }}>Pay ₹{order.total} in cash at the counter or to your waiter.</p>
            <p style={{ fontSize: 12, color: '#888888', margin: 0 }}>Your order will appear in the restaurant Live Orders for payment approval.</p>
          </div>
        )}
        {paymentMethod === 'card' && (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <CardIcon /><p style={{ fontSize: 14, color: '#888888', margin: '12px 0 0' }}>Pay ₹{order.total} by card at the counter.</p>
          </div>
        )}
      </div>

      {/* Payment Method Selector */}
      <div style={{ margin: '0 20px 16px', display: 'flex', gap: 8 }}>
        {PAYMENT_METHODS.map(m => (
          <button key={m.key} onClick={() => setPaymentMethod(m.key)}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px 8px', borderRadius: 14, border: paymentMethod === m.key ? '2px solid #111111' : '1px solid #EEEEEE', background: paymentMethod === m.key ? '#FFFFFF' : '#FAFAFA', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: paymentMethod === m.key ? '#111111' : '#888888' }}>
            <m.icon /> {m.label}
          </button>
        ))}
      </div>

      <div style={{ padding: '0 20px' }}>
        <button onClick={handlePaid} disabled={confirming}
          style={{ width: '100%', padding: '17px', borderRadius: 30, border: 'none', background: confirming ? '#CCCCCC' : '#111111', color: '#FFFFFF', fontSize: 16, fontWeight: 600, letterSpacing: 0.3, cursor: confirming ? 'not-allowed' : 'pointer', fontFamily: "'DM Sans', sans-serif", boxShadow: confirming ? 'none' : '0 6px 24px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'all 0.2s' }}>
          {confirming ? (
            <><motion.span animate={{ rotate: 360 }} transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }} style={{ width: 18, height: 18, borderRadius: '50%', display: 'inline-block', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#FFFFFF' }} /> Confirming...</>
          ) : paymentMethod === 'cash' ? (
            <>Place Cash Order · Pay at Counter</>
          ) : (
            <>I've Completed the Payment</>
          )}
        </button>
      </div>

      {/* Disclaimer */}
      <div style={{ padding: '20px 20px 0', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '14px 16px', borderRadius: 14, background: '#FFF8F5', border: '1px solid #FFE0D0' }}>
          <AlertCircle size={16} color="#FF8A65" style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ textAlign: 'left' }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: '#111111', margin: '0 0 2px' }}>We are not involved in the transaction</p>
            <p style={{ fontSize: 10, color: '#888888', margin: 0, lineHeight: 1.4 }}>Payment verification is the restaurant's responsibility.</p>
          </div>
        </div>
      </div>

      {/* Order Recap */}
      {order.items && order.items.length > 0 && (
        <div style={{ margin: '20px 20px 0', padding: 20, borderRadius: 20, background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111111', margin: '0 0 14px', letterSpacing: 0.3 }}>YOUR ORDER</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {order.items.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#FF8A65' }}>{item.quantity}x</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#111111' }}>{item.name}</span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#111111' }}>₹{item.price * item.quantity}</span>
              </div>
            ))}
          </div>
          <div style={{ height: 1, background: '#EEEEEE', margin: '12px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#111111' }}>Total</span>
            <span style={{ fontSize: 18, fontWeight: 800, color: '#FF8A65' }}>₹{order.total}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}
