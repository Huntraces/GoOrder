import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, User, ShoppingBag, MapPin, CreditCard, Settings, HelpCircle, LogOut, ChevronRight, Edit3, Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { getAvatarUrl } from '../../lib/utils';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

const MENU_ITEMS = [
  { icon: User, label: 'Personal Information', desc: 'Name, email, phone', route: '/profile/personal-info' },
  { icon: ShoppingBag, label: 'My Orders', desc: 'View all your orders', route: '/order-status/latest' },
  { icon: MapPin, label: 'Addresses', desc: 'Manage delivery addresses', route: 'menu' },
  { icon: CreditCard, label: 'Payment Methods', desc: 'Cards, UPI, wallets', route: 'menu' },
  { icon: Settings, label: 'Settings', desc: 'App preferences', route: 'menu' },
  { icon: HelpCircle, label: 'Help & Support', desc: 'FAQs, contact us', route: 'menu' },
  { icon: LogOut, label: 'Logout', desc: 'Sign out from account', route: 'logout', danger: true },
];

export default function ProfilePage() {
  const navigate = useNavigate();
  const params = useParams();
  const { restaurant, activeTableId, activeRestaurantSlug } = useApp();

  const slug = params.restaurantSlug || activeRestaurantSlug || restaurant?.slug || 'goorder-restaurant';
  const tid = params.tableId || activeTableId || 'table-1';
  const storageKey = (k) => `${k}_${slug}_${tid}`;

  const customerName = localStorage.getItem(storageKey('mynu_customer_name')) || 'Guest';
  const customerPhone = localStorage.getItem(storageKey('mynu_customer_phone')) || '';
  const customerPhoto = localStorage.getItem(storageKey('mynu_customer_photo')) || '';

  const handleMenuClick = (item) => {
    if (item.route === 'logout') {
      localStorage.removeItem(storageKey('mynu_customer_name'));
      localStorage.removeItem(storageKey('mynu_customer_phone'));
      localStorage.removeItem(storageKey('mynu_customer_email'));
      localStorage.removeItem(storageKey('mynu_customer_photo'));
      navigate('/');
    } else if (item.route === 'menu') {
      navigate(`/menu/${slug}/${tid}`);
    } else if (item.route) {
      navigate(item.route);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif" }}>
      {/* ── Back Button ── */}
      <div style={{ padding: '16px 20px 0' }}>
        <button
          onClick={() => navigate(`/menu/${slug}/${tid}`)}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', border: 'none', cursor: 'pointer',
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
      </div>

      {/* ── Header Avatar Section ── */}
      <div style={{ padding: '24px 20px 32px', textAlign: 'center' }}>
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: 16 }}>
          <div style={{
            width: 96, height: 96, borderRadius: '50%', overflow: 'hidden',
            border: '3px solid #FFFFFF', boxShadow: '0 8px 30px rgba(0,0,0,0.1)',
          }}>
            <img
              src={customerPhoto || getAvatarUrl(customerName)}
              alt="Profile"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <div style={{
            position: 'absolute', bottom: 4, right: 4, width: 26, height: 26, borderRadius: '50%',
            background: '#FF8A65', border: '3px solid #FFFFFF',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(255,138,101,0.4)',
          }}>
            <Check size={13} color="#FFFFFF" strokeWidth={3} />
          </div>
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#111111', margin: '0 0 4px', letterSpacing: -0.3 }}>
          {customerName}
        </h1>
        {customerPhone && (
          <p style={{ fontSize: 14, color: '#888888', margin: 0, fontWeight: 400 }}>
            {customerPhone}
          </p>
        )}
        <button onClick={() => navigate('/profile/personal-info')}
          style={{ marginTop: 12, padding: '8px 20px', borderRadius: 20, border: '1px solid #E0E0E0', background: '#F5F5F5', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#555', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Edit3 size={12} /> Edit Profile
        </button>
      </div>

      {/* ── Menu List ── */}
      <div style={{ padding: '0 20px' }}>
        {MENU_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              onClick={() => handleMenuClick(item)}
              style={{
                display: 'flex', alignItems: 'center', gap: 16,
                padding: '16px 0', cursor: 'pointer',
                borderBottom: idx < MENU_ITEMS.length - 1 ? '1px solid #F0F0F0' : 'none',
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: '#F8F8F8', flexShrink: 0,
              }}>
                <Icon size={18} color={item.danger ? '#FF3B30' : '#111111'} strokeWidth={1.5} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{
                  fontSize: 15, fontWeight: 600, color: item.danger ? '#FF3B30' : '#111111',
                  margin: 0, lineHeight: 1.3,
                }}>
                  {item.label}
                </p>
                <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>
                  {item.desc}
                </p>
              </div>
              <ChevronRight size={18} color="#CCCCCC" strokeWidth={1.5} style={{ flexShrink: 0 }} />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}