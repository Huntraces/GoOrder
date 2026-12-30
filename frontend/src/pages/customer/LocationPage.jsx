import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, Clock, Navigation, ChevronRight, Star, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function LocationPage() {
  const navigate = useNavigate();
  const { restaurantSlug, tableId } = useParams();
  const { restaurant, activeTableId, activeRestaurantSlug, tables } = useApp();

  const slug = restaurantSlug || activeRestaurantSlug || restaurant?.slug || 'goorder-restaurant';
  const tid = tableId || activeTableId || 'table-1';
  const tableObj = tables.find(t => t.id === tid);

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
          <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>Location</h1>
          <p style={{ fontSize: 12, color: '#AAAAAA', margin: '2px 0 0' }}>Find us here</p>
        </div>
      </div>

      {/* ── Map Image ── */}
      <div style={{ margin: '16px 20px 20px', borderRadius: 24, overflow: 'hidden', height: 200,
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
      }}>
        <img
          src="https://images.unsplash.com/photo-1569336415962-a4bd9f2cdc8b?w=800&q=80"
          alt="Restaurant location map"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>

      {/* ── Restaurant Card ── */}
      <div style={{ margin: '0 20px 20px', padding: 20, borderRadius: 24,
        background: '#FAFAFA', border: '1px solid #F0F0F0',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 16, overflow: 'hidden',
            background: '#F0F0F0', flexShrink: 0,
          }}>
            <img
              src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=100&q=80"
              alt={restaurant?.name || 'Restaurant'}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111111', margin: 0 }}>
              {restaurant?.name || 'GoOrder Restaurant'}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Star size={12} color="#FF8A65" fill="#FF8A65" />
              <span style={{ fontSize: 12, fontWeight: 600, color: '#888888' }}>4.8</span>
              <span style={{ fontSize: 12, color: '#CCCCCC' }}>(2.3k reviews)</span>
            </div>
          </div>
        </div>

        {/* Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { icon: MapPin, label: 'Address', value: '123, Gourmet Street, Food District, New York, NY 10001' },
            { icon: Phone, label: 'Phone', value: '+1 (555) 123-4567' },
            { icon: Clock, label: 'Hours', value: 'Mon–Sun: 10:00 AM – 11:00 PM' },
            { icon: Navigation, label: 'Your Table', value: tableObj?.name || `Table #${tid}` },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={item.label} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 10,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: idx === 3 ? '#FFF8F5' : '#F5F5F5', flexShrink: 0, marginTop: 2,
                }}>
                  <Icon size={14} color={idx === 3 ? '#FF8A65' : '#888888'} />
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#AAAAAA', margin: '0 0 2px', letterSpacing: 0.3, textTransform: 'uppercase' }}>
                    {item.label}
                  </p>
                  <p style={{ fontSize: 14, fontWeight: 500, color: '#111111', margin: 0, lineHeight: 1.4 }}>
                    {item.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div style={{ padding: '0 20px', display: 'flex', gap: 12 }}>
        <button
          onClick={() => window.open('https://maps.google.com', '_blank')}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            padding: '14px', borderRadius: 30, border: '1.5px solid #111111',
            background: '#FFFFFF', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#111111',
          }}
        >
          <ExternalLink size={15} /> Directions
        </button>
        <button
          onClick={() => navigate(`/menu/${slug}/${tid}`)}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            padding: '14px', borderRadius: 30, border: 'none',
            background: '#111111', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#FFFFFF',
            boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
          }}
        >
          Browse Menu <ChevronRight size={15} />
        </button>
      </div>
    </motion.div>
  );
}
