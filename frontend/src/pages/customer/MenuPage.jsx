import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Minus, Search, Heart, Star, ShoppingBag, SlidersHorizontal, Bell, ArrowLeft, Flame, Compass, UserRound, LayoutGrid } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import { cn, getAvatarUrl } from '../../lib/utils';
import { useToast } from '../../components/PremiumToast';

const CATEGORY_IMAGES = {
  'All':       'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=120&q=80',
  'Starters':  'https://images.unsplash.com/photo-1562967914-608f82629710?w=120&q=80',
  'Mains':     'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=120&q=80',
  'Breads':    'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=120&q=80',
  'Desserts':  'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=120&q=80',
  'Beverages': 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=120&q=80',
};

export default function MenuPage() {
  const { restaurantSlug, tableId } = useParams();
  const navigate = useNavigate();
  const { menu, cart, addToCart, updateCartQty, setActiveTableId, setActiveRestaurantSlug, callStaff } = useApp();
  const { showToast } = useToast();

  const [activeCategory, setActiveCategory] = useState('All');
  const [activeNav, setActiveNav]           = useState('home');
  const [searchQuery, setSearchQuery]       = useState('');
  const [selectedItem, setSelectedItem]     = useState(null);
  const [sheetQty, setSheetQty]             = useState(1);
  const [showVegOnly, setShowVegOnly]       = useState(false);
  const [showPopup, setShowPopup]           = useState(false);
  const slug = restaurantSlug;
  const tid = tableId;
  const storageKey = (k) => `${k}_${slug || 'default'}_${tid || 'default'}`;

  const [lastAdded, setLastAdded] = useState(null);
  const [custName, setCustName] = useState(() => localStorage.getItem(storageKey('mynu_customer_name')) || '');
  const [custPhone, setCustPhone] = useState(() => localStorage.getItem(storageKey('mynu_customer_phone')) || '');
  const [custPhoto, setCustPhoto] = useState(() => localStorage.getItem(storageKey('mynu_customer_photo')) || '');
  const [tokenValid, setTokenValid] = useState(null); // null=checking, true=valid, false=invalid
  const [staffCooldown, setStaffCooldown] = useState(() => {
    const last = localStorage.getItem('lastStaffCall');
    return last ? Date.now() - Number(last) < 150000 : false;
  });

  useEffect(() => {
    if (tableId)        setActiveTableId(tableId);
    if (restaurantSlug) setActiveRestaurantSlug(restaurantSlug);
  }, [tableId, restaurantSlug]);

  // Validate token with backend — prevents table-hopping via URL tampering
  useEffect(() => {
    const raw = localStorage.getItem(`table_token_${restaurantSlug}_${tableId}`);
    if (!raw) { setTokenValid(false); return; }
    api.verifyTableToken(restaurantSlug, tableId, raw).then(setTokenValid);
  }, [restaurantSlug, tableId]);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey('mynu_customer_name'));
    if (!saved) setShowPopup(true);
    else        setCustName(saved);
  }, []);

  const handleAdd = (item, qty = 1) => {
    addToCart(item, qty);
    setLastAdded({ name: item.name, price: item.price });
    clearTimeout(window._cartTimer);
    window._cartTimer = setTimeout(() => setLastAdded(null), 3000);
  };

  const saveDetails = (e) => {
    e.preventDefault();
    if (!custName.trim()) return;
    localStorage.setItem(storageKey('mynu_customer_name'),  custName.trim());
    localStorage.setItem(storageKey('mynu_customer_phone'), custPhone.trim());
    setShowPopup(false);
  };

  const rawCategories = [...new Set(menu.map(i => i.category))];
  const fallbackCats = ['Starters', 'Mains', 'Breads', 'Desserts', 'Beverages'];
  const mergedCats = [...rawCategories, ...fallbackCats.filter(c => !rawCategories.includes(c))];
  
  // The user wants exactly 5 categories, with 'All' exactly in the middle (index 2)
  const categories = [
    mergedCats[0],
    mergedCats[1],
    'All',
    mergedCats[2],
    mergedCats[3]
  ];
  const getQty     = (id) => cart.find(i => i.id === id)?.quantity || 0;
  const cartCount  = cart.reduce((s, i) => s + i.quantity, 0);

  const filtered = menu.filter(item => {
    const catOk    = activeCategory === 'All' || item.category === activeCategory;
    const searchOk = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const vegOk    = !showVegOnly || item.isVeg;
    return catOk && searchOk && vegOk;
  });

  const openItem = (item) => { setSelectedItem(item); setSheetQty(getQty(item.id) || 1); };
  const addItem  = () => {
    const q = getQty(selectedItem.id);
    q > 0 ? updateCartQty(selectedItem.id, sheetQty) : handleAdd(selectedItem, sheetQty);
    setSelectedItem(null);
  };

  if (tokenValid === null) {
    return (
      <div className="min-h-screen w-full bg-white flex items-center justify-center" style={{ fontFamily: "'Outfit', sans-serif" }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#ff5e00] border-t-transparent rounded-full animate-spin" />
          <p className="text-zinc-400 text-sm">Verifying...</p>
        </div>
      </div>
    );
  }

  if (tokenValid === false) {
    return (
      <div className="min-h-screen w-full bg-white flex flex-col items-center justify-center text-center px-6" style={{ fontFamily: "'Outfit', sans-serif" }}>
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-6 border border-red-500/20">
          <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m0-6V9m0 12a9 9 0 110-18 9 9 0 010 18z" />
          </svg>
        </div>
        <h1 className="text-[#111111] text-2xl font-bold mb-2">Access Denied</h1>
        <p className="text-zinc-500 text-sm max-w-sm mb-8">
          Please scan the QR code printed on your table to access the menu and place orders.
        </p>
        <div className="text-[#ff5e00] text-[10px] uppercase tracking-widest font-bold">
          Security Verification Required
        </div>
      </div>
    );
  }

  return (
    /* Root: white background fills entire screen */
    <div style={{ minHeight: '100vh', background: '#ffffff', paddingBottom: '120px', fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        .dish-card {
          transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
        }
        .dish-card:hover {
          transform: translateY(-6px) scale(1.02);
          box-shadow: 0 20px 45px -12px rgba(0,0,0,0.15), 0 8px 16px rgba(0,0,0,0.06) !important;
        }
      `}</style>

      {/* ─── WHITE HEADER ─── */}
      <div style={{ padding: '40px 20px 100px 20px', background: '#ffffff', borderBottom: '1px solid #f0f0f0' }}>

        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%', overflow: 'hidden',
              border: '2px solid #eeeeee', boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
            }}>
              <img
                src={custPhoto || getAvatarUrl(custName || 'Guest')}
                alt="avatar"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#111111' }}>Hi {custName || 'Guest'} 👋</span>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => {
              if (staffCooldown) {
                const rem = Math.ceil((150000 - (Date.now() - Number(localStorage.getItem('lastStaffCall')))) / 60000);
                showToast(`Please wait ${rem} min before calling staff again`);
                return;
              }
              callStaff('assistance');
              localStorage.setItem('lastStaffCall', Date.now().toString());
              setStaffCooldown(true);
              setTimeout(() => setStaffCooldown(false), 150000);
              showToast('Staff is on the way to your table');
            }} style={{ width: 40, height: 40, borderRadius: '50%', background: 'white', border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', opacity: staffCooldown ? 0.4 : 1 }}>
              <Bell size={17} color="#111" />
            </button>
            <button
              onClick={() => navigate('/cart')}
              style={{ width: 40, height: 40, borderRadius: '50%', background: 'white', border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative' }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#111" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8l1.5 10A2 2 0 0 0 7.5 20h9a2 2 0 0 0 1.9-1.8L20 8"/>
                <path d="M16 8V6a4 4 0 0 0-8 0v2"/>
                <line x1="2" y1="8" x2="22" y2="8"/>
              </svg>
              {cartCount > 0 && <span style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: '50%', background: '#ff5e00', border: '2px solid white' }} />}
            </button>
          </div>
        </div>

        {/* Headline */}
        <h1 style={{ fontSize: 30, fontWeight: 800, color: '#111111', margin: '0 0 24px 0', letterSpacing: -0.5, whiteSpace: 'nowrap' }}>
          Hungry? <span style={{ fontWeight: 400, color: '#888888' }}>Order & Eat.</span>
        </h1>

        {/* Search */}
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1, height: 52, background: 'white', borderRadius: 99, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.04)', display: 'flex', alignItems: 'center', position: 'relative' }}>
            <Search size={18} color="#aaa" style={{ position: 'absolute', left: 18 }} />
            <input
              type="text"
              placeholder="Search for fast food.."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ width: '100%', height: '100%', paddingLeft: 46, paddingRight: 16, background: 'transparent', border: 'none', outline: 'none', fontSize: 14, fontWeight: 500, color: '#111' }}
            />
          </div>
          <button
            onClick={() => setShowVegOnly(v => !v)}
            style={{ width: 52, height: 52, borderRadius: '50%', background: showVegOnly ? '#ff5e00' : '#111111', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', border: 'none', flexShrink: 0 }}
          >
            <SlidersHorizontal size={18} color="white" />
          </button>
        </div>
      </div>

      {/* ─── GRAY CATEGORY BAND ───
          This band sits on top of the white header, curving upwards into it.
      ─── */}
      <div style={{
        background: '#f6f7f8', /* Light gray from screenshot */
        borderTopLeftRadius:  '50% 50px',
        borderTopRightRadius: '50% 50px',
        marginTop: -60, /* Pulls up over white header */
        paddingTop: 36,
        paddingBottom: 76, /* Extra space so bottom curve doesn't cover categories */
        position: 'relative',
        zIndex: 10
      }}>

        {/* CATEGORIES — arched layout with 'All' in the center */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, padding: '0 16px', position: 'relative', zIndex: 20 }}>
          {categories.map((cat, i) => {
            const isActive = activeCategory === cat;
            // Arc stagger: center item highest (0 drop), edges drop down
            const drops = [18, 7, 0, 7, 18];
            return (
              <div
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                  cursor: 'pointer', marginTop: drops[i] || 0,
                }}
              >
                <div style={{
                  width: 56, height: 56, borderRadius: '50%', overflow: 'hidden',
                  background: 'white', /* White circle background */
                  boxShadow: isActive ? '0 6px 20px rgba(0,0,0,0.12)' : '0 4px 14px rgba(0,0,0,0.06)', 
                  border: isActive ? '2px solid #111' : '2px solid transparent',
                  transition: 'all 0.2s',
                  flexShrink: 0, padding: 4 /* padding inside circle so image has border */
                }}>
                  <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden' }}>
                    <img src={CATEGORY_IMAGES[cat] || CATEGORY_IMAGES['All']} alt={cat} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: isActive ? 800 : 600, color: isActive ? '#111' : '#999', letterSpacing: 0.3 }}>{cat}</span>
                  <div style={{ height: 2.5, width: isActive ? 20 : 0, background: '#111', borderRadius: 99, transition: 'width 0.25s' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── WHITE MENU GRID (Bottom Curve) ──
          This white section sits on top of the gray band, curving upwards into it.
      */}
      <div style={{
        background: '#ffffff',
        borderTopLeftRadius: '50% 50px',
        borderTopRightRadius: '50% 50px',
        marginTop: -60, /* Pulls UP over the gray band */
        paddingTop: 40,
        position: 'relative',
        zIndex: 30 /* Higher than the gray band */
      }}>

        {/* MENU ITEMS GRID */}
        <div style={{ padding: '8px 16px 32px' }}>
          {filtered.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '48px 0', color: '#aaa', fontSize: 14 }}>No dishes found.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '52px 14px', paddingTop: 32 }}>
              {filtered.map(item => {
                const qty = getQty(item.id);
                return (
                  <motion.div
                    className="dish-card"
                    key={item.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => openItem(item)}
                    style={{
                      background: 'white', borderRadius: 26, padding: '14px 14px 16px',
                      paddingTop: 60, display: 'flex', flexDirection: 'column', alignItems: 'center',
                      position: 'relative', boxShadow: '0 12px 40px -12px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.04)',
                      border: '1.5px solid #f0f0f0', cursor: 'pointer',
                    }}
                  >
                    {/* Floating food image */}
                    <div style={{ position: 'absolute', top: -40, left: '50%', transform: 'translateX(-50%)', width: 96, height: 96 }}>
                      <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', border: '2.5px solid #111', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }} />
                    </div>

                    {/* Badge */}
                    <span style={{ background: '#111', color: 'white', fontSize: 9, fontWeight: 800, letterSpacing: 0.5, padding: '4px 10px', borderRadius: 99, marginBottom: 12 }}>-25%</span>

                    {/* Name & desc */}
                    <h3 style={{ fontSize: 13, fontWeight: 700, color: '#111', textAlign: 'center', margin: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>{item.name}</h3>
                    <p style={{ fontSize: 10, color: '#aaa', margin: '4px 0 0', textAlign: 'center', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>{item.description || 'With Spicy Sauce'}</p>

                    {/* Price & button */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginTop: 18 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#ff5e00' }}>₹</span>
                        <span style={{ fontSize: 18, fontWeight: 800, color: '#111' }}>{item.price}</span>
                      </div>

                      {qty > 0 ? (
                        <div style={{ display: 'flex', alignItems: 'center', background: '#111', borderRadius: 99, padding: '4px 6px', gap: 6 }} onClick={e => e.stopPropagation()}>
                          <button style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: 2, display: 'flex' }} onClick={() => updateCartQty(item.id, qty - 1)}><Minus size={12} strokeWidth={3} /></button>
                          <span style={{ fontSize: 12, fontWeight: 800, color: 'white' }}>{qty}</span>
                          <button style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: 2, display: 'flex' }} onClick={() => updateCartQty(item.id, qty + 1)}><Plus size={12} strokeWidth={3} /></button>
                        </div>
                      ) : (
                        <button
                          style={{ width: 32, height: 32, borderRadius: '50%', background: 'white', color: '#111', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}
                          onClick={e => { e.stopPropagation(); handleAdd(item, 1); }}
                        >
                          <Plus size={16} strokeWidth={2.5} />
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── ITEM ADDED TOAST ─── */}
      <AnimatePresence>
        {lastAdded && (
          <motion.div
            initial={{ x: -120, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            onClick={() => navigate('/cart')}
            whileTap={{ scale: 0.95 }}
            style={{
              position: 'fixed', top: 185, left: 20,
              zIndex: 9999, cursor: 'pointer', borderRadius: 14,
              background: 'linear-gradient(135deg, #ff5e00 0%, #d64600 100%)',
              boxShadow: '0 8px 28px rgba(255,94,0,0.3), 0 0 0 1px rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 14px', maxWidth: 220,
              overflow: 'hidden',
            }}
          >
            {/* Shimmer */}
            <motion.div
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
              style={{
                position: 'absolute', inset: 0, borderRadius: 14,
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
                pointerEvents: 'none',
              }}
            />
            <div style={{
              width: 24, height: 24, borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.75)', letterSpacing: 0.2 }}>
                Added to Cart
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#fff', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {lastAdded.name}
              </div>
            </div>
            <motion.div
              animate={{ rotate: [0, -15, 0, 15, 0] }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── FIXED BOTTOM NAV ─── */}
      <svg style={{ position: 'absolute', width: 0, height: 0 }}>
        <filter id="thick-outline">
          {/* Smooth, perfectly circular expansion to avoid boxy edges - increased thickness */}
          <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 26 -5" result="thickened" />
          <feFlood floodColor="#000" floodOpacity="1" result="color" />
          <feComposite in="color" in2="thickened" operator="in" result="outline" />
          {/* Merge outline behind the original icons */}
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </svg>

      <div style={{ position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 50 }}>
        
        {/* LAYER 1: Background shapes with outline filter (creates the thick border) */}
        <div style={{ 
          filter: 'url(#thick-outline) drop-shadow(0 12px 20px rgba(0,0,0,0.5))',
          display: 'flex', alignItems: 'center', justifyContent: 'center' 
        }}>
          {[
            { id: 'tag' }, { id: 'map' }, { id: 'home' }, { id: 'cart' }, { id: 'profile' }
          ].map((item) => {
            const isActive = activeNav === item.id;
            return (
              <motion.div
                key={`bg-${item.id}`}
                animate={{ backgroundColor: isActive ? '#ff5e00' : '#111' }}
                style={{ width: 60, height: 60, borderRadius: '50%', margin: '0 -3px' }}
              />
            );
          })}
        </div>

        {/* LAYER 2: Foreground crisp icons & interactions (NO FILTER) */}
        <div style={{ 
          position: 'absolute', inset: 0, 
          display: 'flex', alignItems: 'center', justifyContent: 'center' 
        }}>
          {[
            { id: 'tag', viewBox: '0 0 24 24', path: <path d="M11.72,3.58l-5.4,5.4A3,3,0,0,0,5.43,11.1L8.9,18.57a3,3,0,0,0,4.24,0l5.4-5.4a3,3,0,0,0,.88-2.12V5.5A2,2,0,0,0,17.5,3.5H11.91A1.19,1.19,0,0,0,11.72,3.58ZM14.5,9.5a1,1,0,1,1,1-1A1,1,0,0,1,14.5,9.5Z" /> },
            { id: 'map', viewBox: '0 0 24 24', path: <path d="M12,2a8,8,0,0,0-8,8c0,5.4,7.05,11.5,7.35,11.76a1,1,0,0,0,1.3,0C13,21.5,20,15.4,20,10A8,8,0,0,0,12,2Zm0,11a3,3,0,1,1,3-3A3,3,0,0,1,12,13Z" /> },
            { id: 'home', viewBox: '0 0 24 24', path: <path d="M19.78,9.22l-6.26-5.4a2.5,2.5,0,0,0-3,0l-6.26,5.4A2.5,2.5,0,0,0,3.37,11.1v6.4A2.5,2.5,0,0,0,5.87,20h2.63A1.5,1.5,0,0,0,10,18.5v-3a1.5,1.5,0,0,1,1.5-1.5h1a1.5,1.5,0,0,1,1.5,1.5v3a1.5,1.5,0,0,0,1.5,1.5h2.63a2.5,2.5,0,0,0,2.5-2.5v-6.4A2.5,2.5,0,0,0,19.78,9.22Z" /> },
            { id: 'cart', badge: cartCount, viewBox: '0 0 24 24', path: <path d="M2.25 2.25a.75.75 0 000 1.5h1.386c.17 0 .318.114.362.278l2.558 9.592a3.752 3.752 0 00-2.806 3.63c0 .414.336.75.75.75h15.75a.75.75 0 000-1.5H5.378A2.25 2.25 0 017.5 15h11.218a.75.75 0 00.674-.421 60.358 60.358 0 002.96-7.228.75.75 0 00-.525-.965A60.864 60.864 0 005.68 4.509l-.232-.867A1.875 1.875 0 003.636 2.25H2.25zM3.75 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zM16.5 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0z" fill="currentColor"/> },
            { id: 'profile', viewBox: '0 0 24 24', path: <><circle cx="12" cy="7" r="4.5" fill="currentColor"/><path d="M4.5,21.5v-1a6,6,0,0,1,6-6h3a6,6,0,0,1,6,6v1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></> }
          ].map((item) => {
            const isActive = activeNav === item.id;
            
            return (
              <button
                key={`fg-${item.id}`}
                onClick={() => {
                  setActiveNav(item.id);
                  if (item.id === 'home') navigate(`/menu/${slug}/${tid}`);
                  if (item.id === 'tag') navigate('/offers');
                  if (item.id === 'map') navigate(`/location/${slug}/${tid}`);
                  if (item.id === 'cart') navigate('/cart');
                  if (item.id === 'profile') navigate('/profile');
                }}
                style={{ 
                  width: 60, height: 60, borderRadius: '50%', border: 'none', background: 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  cursor: 'pointer', position: 'relative', outline: 'none', margin: '0 -3px'
                }}
              >
                <motion.div 
                  animate={{ scale: isActive ? 1.15 : 0.95 }}
                  transition={{ type: "spring", stiffness: 500, damping: 25 }}
                >
                  <svg width="24" height="24" viewBox={item.viewBox} fill="white" color="white">
                    {item.path}
                  </svg>
                </motion.div>
                
                {item.badge > 0 && (
                  <span style={{ position: 'absolute', top: 12, right: 12, width: 8, height: 8, borderRadius: '50%', background: '#ff5e00', border: '2px solid #111', zIndex: 20 }} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── ITEM DETAIL SHEET ─── */}
      <AnimatePresence>
        {selectedItem && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedItem(null)} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }} />
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 26, stiffness: 200 }}
              style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 70, background: 'white', borderTopLeftRadius: 36, borderTopRightRadius: 36, height: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -8px 40px rgba(0,0,0,0.15)' }}
            >
              <div style={{ position: 'absolute', top: 16, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', zIndex: 10 }}>
                <button onClick={() => setSelectedItem(null)} style={{ width: 40, height: 40, borderRadius: '50%', background: 'white', boxShadow: '0 2px 10px rgba(0,0,0,0.12)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><ArrowLeft size={18} /></button>
                <button style={{ width: 40, height: 40, borderRadius: '50%', background: 'white', boxShadow: '0 2px 10px rgba(0,0,0,0.12)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Heart size={18} /></button>
              </div>
              <div style={{ height: '40%', background: '#f5f5f5', borderTopLeftRadius: 36, borderTopRightRadius: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={selectedItem.image} alt={selectedItem.name} style={{ width: 180, height: 180, objectFit: 'cover', borderRadius: '50%', border: '6px solid white', boxShadow: '0 8px 32px rgba(0,0,0,0.15)' }} />
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ fontSize: 22, fontWeight: 800, color: '#111', margin: '0 0 8px' }}>{selectedItem.name}</h2>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: '#888', fontWeight: 600, marginBottom: 16 }}>
                    <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 3 }}><Star size={12} fill="currentColor" />{selectedItem.rating || '4.8'}</span>
                    <span>•</span><span>15–20 min</span><span>•</span><span>🔥 300 kcal</span>
                  </div>
                  <p style={{ color: '#888', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>{selectedItem.description || 'Carefully prepared with fresh ingredients by our expert chefs.'}</p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderTop: '1px solid #f0f0f0', borderBottom: '1px solid #f0f0f0' }}>
                    <span style={{ fontWeight: 700, color: '#111' }}>Quantity</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#f5f5f5', borderRadius: 99, padding: '4px 6px' }}>
                      <button onClick={() => setSheetQty(q => Math.max(1, q - 1))} style={{ width: 32, height: 32, borderRadius: '50%', background: 'white', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.1)' }}><Minus size={14} color="#888" /></button>
                      <span style={{ fontWeight: 800, color: '#111', width: 16, textAlign: 'center' }}>{sheetQty}</span>
                      <button onClick={() => setSheetQty(q => q + 1)} style={{ width: 32, height: 32, borderRadius: '50%', background: '#111', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Plus size={14} color="white" /></button>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 20 }}>
                  <div>
                    <span style={{ fontSize: 11, color: '#aaa' }}>Total</span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#aaa' }}>₹</span>
                      <span style={{ fontSize: 24, fontWeight: 900, color: '#111' }}>{(selectedItem.price * sheetQty).toFixed(2)}</span>
                    </div>
                  </div>
                  <button onClick={addItem} style={{ flex: 1, height: 52, borderRadius: 99, background: '#111', color: 'white', fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
                    <ShoppingBag size={17} /> Add to Cart
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─── WELCOME POPUP ─── */}
      <AnimatePresence>
        {showPopup && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }} />
            <div style={{ position: 'fixed', inset: 0, zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} style={{ width: '100%', maxWidth: 360, background: 'white', borderRadius: 28, padding: 24, boxShadow: '0 16px 60px rgba(0,0,0,0.2)' }}>
                <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px' }}>Welcome! 🎉</h2>
                <p style={{ color: '#888', fontSize: 14, margin: '0 0 20px' }}>Enter your details to start ordering.</p>
                <form onSubmit={saveDetails}>
                  <label style={{ fontSize: 10, fontWeight: 700, color: '#aaa', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6, marginLeft: 4 }}>Full Name</label>
                  <input required type="text" placeholder="Your name" value={custName} onChange={e => setCustName(e.target.value)}
                    style={{ width: '100%', padding: '12px 16px', borderRadius: 14, border: '1px solid #e5e5e5', background: '#fafafa', fontSize: 14, fontWeight: 500, marginBottom: 14, boxSizing: 'border-box', outline: 'none' }} />
                  <label style={{ fontSize: 10, fontWeight: 700, color: '#aaa', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6, marginLeft: 4 }}>Phone (Optional)</label>
                  <input type="tel" placeholder="10-digit number" value={custPhone} onChange={e => setCustPhone(e.target.value.replace(/\D/g,'').slice(0,10))}
                    style={{ width: '100%', padding: '12px 16px', borderRadius: 14, border: '1px solid #e5e5e5', background: '#fafafa', fontSize: 14, fontWeight: 500, marginBottom: 20, boxSizing: 'border-box', outline: 'none' }} />
                  <button type="submit" disabled={!custName.trim()}
                    style={{ width: '100%', padding: '15px', borderRadius: 14, background: custName.trim() ? '#111' : '#ccc', color: 'white', fontWeight: 700, fontSize: 15, border: 'none', cursor: custName.trim() ? 'pointer' : 'not-allowed', boxShadow: '0 4px 14px rgba(0,0,0,0.2)' }}>
                    Start Browsing
                  </button>
                </form>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
