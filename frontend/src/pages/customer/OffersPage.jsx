import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Tag, Percent, Clock, Copy, Zap, Gift, Coffee, IceCream, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

const OFFERS = [
  {
    icon: Zap,
    label: 'Happy Hours',
    desc: 'Get 25% OFF on all beverages',
    code: 'HAPPY25',
    color: '#FF8A65',
    bg: '#FFF8F5',
    expiry: 'Valid till 7 PM today',
  },
  {
    icon: Gift,
    label: 'Weekend Special',
    desc: 'Flat ₹150 off on orders above ₹599',
    code: 'WEEKEND150',
    color: '#7C4DFF',
    bg: '#F5F0FF',
    expiry: 'Valid on Sat & Sun',
  },
  {
    icon: Coffee,
    label: 'Free Dessert',
    desc: 'Free dessert on orders above ₹999',
    code: 'DESSERT99',
    color: '#E91E63',
    bg: '#FFF0F5',
    expiry: 'Limited time offer',
  },
  {
    icon: IceCream,
    label: 'New User Offer',
    desc: '20% OFF on your first order',
    code: 'WELCOME20',
    color: '#00BCD4',
    bg: '#F0FAFF',
    expiry: 'First order only',
  },
];

export default function OffersPage() {
  const navigate = useNavigate();
  const { restaurantSlug, tableId } = useParams();
  const { restaurant, activeTableId, activeRestaurantSlug } = useApp();

  const slug = restaurantSlug || activeRestaurantSlug || restaurant?.slug || 'goorder-restaurant';
  const tid = tableId || activeTableId || 'table-1';

  const handleCopy = (code) => {
    navigator.clipboard?.writeText(code);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 40 }}
    >
      {/* ── Top Navigation ── */}
      <div style={{ padding: '16px 20px 8px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <button
          onClick={() => navigate(`/menu/${slug}/${tid}`)}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', border: 'none', cursor: 'pointer', flexShrink: 0,
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>Offers</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>Exclusive deals & discounts</p>
        </div>
      </div>

      {/* ── Hero Banner ── */}
      <div style={{ margin: '20px 20px 24px', padding: '24px 20px', borderRadius: 24,
        background: 'linear-gradient(135deg, #FF8A65 0%, #FF6B35 100%)',
        boxShadow: '0 8px 32px rgba(255,138,101,0.35)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <Tag size={18} color="#FFFFFF" />
          <span style={{ ...SANS, fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.8)', letterSpacing: 1, textTransform: 'uppercase' }}>
            Today's Deal
          </span>
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#FFFFFF', margin: '0 0 4px', letterSpacing: -0.3 }}>
          Flat 30% OFF
        </h2>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)', margin: '0 0 16px', fontWeight: 400 }}>
          On all orders above ₹499. Use code below.
        </p>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'rgba(255,255,255,0.2)', borderRadius: 12, padding: '10px 16px',
          backdropFilter: 'blur(4px)',
        }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: '#FFFFFF', letterSpacing: 2 }}>FLAT30</span>
          <button
            onClick={() => handleCopy('FLAT30')}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: '#FFFFFF', border: 'none', borderRadius: 8,
              padding: '8px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 12, color: '#FF6B35',
            }}
          >
            <Copy size={13} /> Copy Code
          </button>
        </div>
      </div>

      {/* ── Section Title ── */}
      <div style={{ padding: '0 20px', marginBottom: 14 }}>
        <h3 style={{ fontSize: 17, fontWeight: 700, color: '#111111', margin: 0 }}>All Offers</h3>
        <p style={{ fontSize: 12, color: '#AAAAAA', margin: '4px 0 0' }}>{OFFERS.length} offers available</p>
      </div>

      {/* ── Offer Cards ── */}
      <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {OFFERS.map((offer, idx) => {
          const Icon = offer.icon;
          return (
            <motion.div
              key={offer.code}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              style={{
                borderRadius: 20, padding: 18,
                background: offer.bg, border: `1px solid ${offer.color}22`,
              }}
            >
              <div style={{ display: 'flex', gap: 14 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 16,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: offer.color, flexShrink: 0,
                }}>
                  <Icon size={22} color="#FFFFFF" />
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 15, fontWeight: 700, color: '#111111', margin: '0 0 2px' }}>
                    {offer.label}
                  </h4>
                  <p style={{ fontSize: 12, color: '#888888', margin: '0 0 10px' }}>
                    {offer.desc}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      background: '#FFFFFF', borderRadius: 8,
                      padding: '6px 12px', border: '1px dashed #DDDDDD',
                    }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#111111', letterSpacing: 1 }}>
                        {offer.code}
                      </span>
                    </div>
                    <button
                      onClick={() => handleCopy(offer.code)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 4,
                        background: '#111111', border: 'none', borderRadius: 8,
                        padding: '6px 12px', cursor: 'pointer',
                        fontSize: 11, fontWeight: 600, color: '#FFFFFF',
                      }}
                    >
                      <Copy size={11} /> Copy
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 12 }}>
                <Clock size={11} color="#AAAAAA" />
                <span style={{ fontSize: 10, color: '#AAAAAA', fontWeight: 500 }}>{offer.expiry}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ── Bottom Spacer ── */}
      <div style={{ height: 20 }} />
    </motion.div>
  );
}
