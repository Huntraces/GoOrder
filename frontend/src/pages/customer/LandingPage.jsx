import { motion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import goorderLogo from '../../assets/goorderY.png';
import openingBowlGif from '../../assets/67fd76b0-1168-11ee-8e2f-3b0c2f76b26d_transparent.gif';
import { useRef, useState, useEffect } from 'react';

// Dynamically load all images in the folder
const imageModules = import.meta.glob('../../assets/landing-backgrounds/*.*', { eager: true, import: 'default' });
const BACKGROUNDS = Object.values(imageModules);


// Pure deterministic pseudo-random generator
const pseudoRandom = (seed) => {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
};
const randomRange = (seed, min, max) => {
  const r = pseudoRandom(seed);
  return min + r * (max - min);
};

// Static ember particles
const EMBERS = [...Array(12)].map((_, i) => ({
  id: i,
  size: randomRange(i + 1, 2, 4),
  delay: randomRange(i + 2, 0, 7),
  duration: randomRange(i + 3, 9, 18),
  left: `${randomRange(i + 4, 5, 95)}%`,
}));

// Premium Custom SVGs for Action Buttons
const PremiumScanIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="9.5" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
    <motion.g
      animate={{ rotate: 360 }}
      transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
      style={{ originX: '12px', originY: '12px' }}
    >
      <path d="M12 2.5L12 5" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
      <path d="M12 19L12 21.5" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
      <path d="M2.5 12L5 12" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
      <path d="M19 12L21.5 12" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
    </motion.g>
    <path d="M6.5 4.5H7.5C8.05228 4.5 8.5 4.94772 8.5 5.5V6" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M17.5 4.5H16.5C15.9477 4.5 15.5 4.94772 15.5 5.5V6" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M6.5 19.5H7.5C8.05228 19.5 8.5 19.0523 8.5 18.5V18" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M17.5 19.5H16.5C15.9477 19.5 15.5 19.0523 15.5 18.5V18" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M4 8.5V7.5C4 6.94772 4.44772 6.5 5 6.5H5.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M20 8.5V7.5C20 6.94772 19.5523 6.5 19 6.5H18.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M4 15.5V16.5C4 17.0523 4.44772 17.5 5 17.5H5.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M20 15.5V16.5C20 17.0523 19.5523 17.5 19 17.5H18.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <motion.g
      animate={{ y: [-5, 5, -5] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      <path d="M6 12H18" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3 6" />
    </motion.g>
    <motion.circle
      cx="12" cy="12" r="2" fill="#ff5e00" fillOpacity="0.15" stroke="#ff5e00" strokeWidth="0.75"
      animate={{ r: [2, 2.8, 2], opacity: [0.15, 0.4, 0.15] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    />
  </svg>
);

const PremiumOrderIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 18V15C4 11.134 7.13401 8 11 8C14.866 8 18 11.134 18 15V18" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M2 18H20" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <motion.circle 
      cx="11" cy="5" r="1.5" fill="#ff5e00"
      animate={{ opacity: [1, 0.4, 1], scale: [1, 1.2, 1] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    />
    <path d="M11 8V7" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round"/>
    <motion.path 
      d="M21 13L21 18" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round"
      animate={{ opacity: [1, 0.2, 1] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
    />
    <motion.path 
      d="M21 10.5C21 10.5 21 11 21 11" stroke="#ff5e00" strokeWidth="2" strokeLinecap="round"
      animate={{ opacity: [0.2, 1, 0.2] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
    />
  </svg>
);

const PremiumPayIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="6" width="18" height="13" rx="2" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5"/>
    <path d="M3 10H21" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5"/>
    <motion.circle 
      cx="15.5" cy="14.5" r="1.5" fill="#ff5e00"
      animate={{ opacity: [1, 0.3, 1], scale: [1, 1.25, 1] }}
      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
    />
    <path d="M7 14.5H10" stroke="#ff5e00" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);



export default function LandingPage() {
  const navigate = useNavigate();
  const { restaurantSlug, tableId } = useParams();
  const { restaurant, isLoading, setActiveRestaurantSlug, activeRestaurantSlug, tables } = useApp();
  const touchStartY = useRef(null);
  const [bgIndex, setBgIndex] = useState(() => 
    BACKGROUNDS.length > 0 ? Math.floor(Math.random() * BACKGROUNDS.length) : 0
  );
  const [tokenValid, setTokenValid] = useState(null); // null=checking, true=valid, false=invalid

  // Set the active restaurant from URL params if available
  useEffect(() => {
    if (restaurantSlug && restaurantSlug !== activeRestaurantSlug) {
      setActiveRestaurantSlug(restaurantSlug);
    }
  }, [restaurantSlug, activeRestaurantSlug, setActiveRestaurantSlug]);

  // Capture, persist, and VALIDATE table token from URL query params
  useEffect(() => {
    const queryParams = new URLSearchParams(window.location.search);
    const token = queryParams.get('token');
    if (token && restaurantSlug && tableId) {
      localStorage.setItem(`table_token_${restaurantSlug}_${tableId}`, token);
      api.verifyTableToken(restaurantSlug, tableId, token).then(setTokenValid);
    } else if (token && (!restaurantSlug || !tableId)) {
      setTokenValid(false);
    } else {
      setTokenValid(null);
    }
  }, [restaurantSlug, tableId]);

  const targetSlug = restaurantSlug || restaurant?.slug || 'goorder-restaurant';
  const targetTable = tableId || 'table-1';

  // Extract table from URL query params for fallback (e.g. ?table=5)
  const queryParams = new URLSearchParams(window.location.search);
  const tableNum = queryParams.get('table');
  const finalTable = tableNum ? `table-${tableNum}` : targetTable;

  // Look up the table object to find its user-friendly name (e.g. "Table 1" instead of CUID)
  const activeTable = tables?.find(t => t.id === finalTable || t.tableNumber === finalTable);
  const displayTableName = activeTable ? activeTable.name : (tableNum || finalTable);

  // Make sure table is formatted nicely if not a number
  const isClosed = !isLoading && restaurant && !restaurant.isOpen;

  // Build the correct URL depending on whether we have a restaurant object
  const demoMenuPath = `/menu/${targetSlug}/${finalTable}`;

  const goNow = () => {
    if (tokenValid === false) return;
    navigate(demoMenuPath);
  };

  if (isLoading || !restaurant) {
    return (
      <div className="min-h-screen w-full bg-[#050505] flex items-center justify-center text-white"
        style={{ fontFamily: "'DM Sans', sans-serif" }}>
        Loading...
      </div>
    );
  }



  const handleTouchStart = (e) => {
    touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e) => {
    if (touchStartY.current === null) return;
    const delta = touchStartY.current - e.changedTouches[0].clientY;
    if (delta >= 30) goNow();
    touchStartY.current = null;
  };

  return (
    <div 
      className="min-h-screen w-full bg-[#050505] flex items-center justify-center md:py-6 cursor-pointer"
      onClick={goNow}
    >
      <div
        className="w-full h-screen md:h-[88vh] md:max-w-[430px] md:rounded-[2.8rem] md:border md:border-white/8 md:shadow-[0_24px_80px_rgba(255,94,0,0.12)] overflow-hidden relative flex flex-col cursor-pointer"
        style={{ background: '#030304' }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >

        {/* ── Cinematic Background ─────────────────────────────────── */}
        <div className="absolute inset-0 z-0">
          {BACKGROUNDS.map((imgUrl, i) => (
            <motion.img
              key={imgUrl}
              src={imgUrl}
              alt="Premium Dining Ambiance"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ 
                filter: 'brightness(0.35) saturate(1.1)',
                zIndex: i === bgIndex ? 1 : 0
              }}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ 
                opacity: i === bgIndex ? 1 : 0,
                scale: i === bgIndex ? 1.08 : 1.02
              }}
              transition={{ 
                opacity: { duration: 1.5, ease: 'easeInOut' },
                scale: { duration: 6, ease: 'easeOut' }
              }}
            />
          ))}
          {/* Strong bottom fade so bottom content is readable */}
          <div className="absolute inset-0" style={{
            background: 'linear-gradient(to top, rgba(3,3,4,0.98) 0%, rgba(3,3,4,0.80) 40%, rgba(3,3,4,0.2) 70%, rgba(3,3,4,0.05) 100%)'
          }} />
          {/* Left vignette */}
          <div className="absolute inset-0" style={{
            background: 'linear-gradient(to right, rgba(3,3,4,0.5) 0%, rgba(3,3,4,0) 55%)'
          }} />

        </div>

        {/* ── Rising Embers ────────────────────────────────────────── */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          {EMBERS.map(ember => (
            <motion.div
              key={ember.id}
              className="absolute bottom-0 rounded-full"
              style={{
                width: ember.size,
                height: ember.size,
                left: ember.left,
                background: 'radial-gradient(circle, #ff5e00 0%, rgba(255,94,0,0.1) 80%)',
                boxShadow: '0 0 6px #ff5e00',
              }}
              animate={{
                y: ['105vh', '-10vh'],
                x: [0, randomRange(ember.id + 10, -25, 25), 0],
                opacity: [0, 0.6, 0.6, 0],
              }}
              transition={{
                duration: ember.duration,
                repeat: Infinity,
                delay: ember.delay,
                ease: 'linear',
              }}
            />
          ))}
        </div>

        {/* ── Foreground Content ────────────────────────────────────── */}
        <div className="relative z-10 flex flex-col h-full">

          {/* ── Top Bar ──────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="flex items-center justify-between px-6 pt-10 pb-2"
          >
            {/* Logo on the left, increased size and shifted to align perfectly with text below */}
            <div className="flex items-center">
              <img src={goorderLogo} alt="Goorder Logo" className="h-32 w-auto object-contain drop-shadow-lg -ml-4" />
            </div>

            {/* Open Status Pill */}
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border"
              style={{ 
                background: isClosed ? 'rgba(239,68,68,0.08)' : 'rgba(255,94,0,0.08)', 
                borderColor: isClosed ? 'rgba(239,68,68,0.25)' : 'rgba(255,94,0,0.25)' 
              }}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${isClosed ? 'bg-red-500' : 'bg-[#ff5e00]'} ${isClosed ? '' : 'animate-pulse'}`} />
              <span
                className={`${isClosed ? 'text-red-500' : 'text-[#ff5e00]'} text-[0.65rem] font-bold tracking-widest uppercase`}
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {isClosed ? 'Closed' : 'Open'}
              </span>
            </div>
          </motion.div>

          <div className="flex-1" />

          <div className="px-6 pb-6 flex flex-col gap-3">

            {/* Table + headline */}
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="flex items-center gap-2"
            >
              <span
                className="text-[#ff5e00] text-[0.7rem] font-bold tracking-[0.25em] uppercase"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Table
              </span>
              <span className="text-white/30 text-[0.65rem]">·</span>
              <span
                className="text-white/70 text-[0.7rem] font-bold tracking-[0.25em] uppercase"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {displayTableName}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ fontFamily: "'Cormorant Garamond', serif" }}
              className="text-white leading-[1.05] flex flex-col gap-0"
            >
              <span className="text-[3rem] font-semibold tracking-tight">
                The Smart Way
              </span>
              <span className="text-[3rem] font-medium tracking-tight italic" style={{ color: '#ff5e00' }}>
                to Order.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.5 }}
              className="text-white/60 text-[0.82rem] leading-relaxed max-w-[300px]"
              style={{ fontFamily: "'DM Sans', sans-serif" }}
            >
              Welcome! Browse our curated menu, place your order directly from your screen, and we'll take care of the rest.
            </motion.p>

            {/* 3 Action Icon Buttons - Glass Pill Row */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.6 }}
              className="flex items-center rounded-2xl overflow-hidden"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {[
                { icon: <PremiumScanIcon />, label: 'Scan', action: goNow },
                { icon: <PremiumOrderIcon />, label: 'Order', action: goNow },
                { icon: <PremiumPayIcon />, label: 'Pay', action: (e) => { e.stopPropagation(); navigate(`/payment/latest`); } },
              ].map(({ icon, label, action }, idx) => (
                <button
                  key={label}
                  onClick={(e) => { e.stopPropagation(); action(e); }}
                  className="flex flex-col items-center gap-2 flex-1 py-3.5 transition-all active:scale-95 relative"
                  style={{
                    borderRight: idx < 2 ? '1px solid rgba(255,255,255,0.06)' : 'none',
                  }}
                >
                  <span>{icon}</span>
                  <span
                    className="text-white/50 text-[0.55rem] font-bold tracking-widest uppercase"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {label}
                  </span>
                </button>
              ))}
            </motion.div>

            {/* Main CTA Button - Bowl GIF */}
            <div className="flex justify-center py-2 relative z-20">
              <motion.button
                onClick={goNow}
                disabled={isClosed}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.7, type: 'spring' }}
                whileHover={!isClosed ? { scale: 1.05 } : {}}
                whileTap={!isClosed ? { scale: 0.95 } : {}}
                className={`relative flex flex-col items-center justify-center transition-all ${isClosed ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {/* The Bowl GIF */}
                <div className="relative -mt-[20px] -mb-[20px]">
                  <img 
                    src={openingBowlGif} 
                    alt="Open Menu" 
                    className="w-[180px] h-[180px] object-contain relative z-10"
                  />
                </div>
                
                {/* Text below bowl */}
                <span 
                  className={`mt-2 text-[0.7rem] font-bold tracking-[0.25em] uppercase ${isClosed ? 'text-zinc-500' : 'text-[#ff5e00]'}`}
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {isClosed ? 'Closed' : 'Open Menu'}
                </span>
              </motion.button>
            </div>

            {/* Invalid QR Banner */}
            {tokenValid === false && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="text-center px-4 py-3 rounded-2xl"
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
                <p className="text-red-400 text-[0.7rem] font-bold tracking-[0.15em] uppercase" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Invalid QR Code
                </p>
                <p className="text-red-400/60 text-[0.6rem] mt-1" style={{ fontFamily: "'DM Sans', sans-serif" }}>
                  Please scan the QR code printed on your table.
                </p>
              </motion.div>
            )}

            {/* Footer Tag */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.9 }}
              className="text-center text-zinc-500 text-[0.6rem] font-bold tracking-[0.2em] uppercase"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Powered by Goorder · Tap to Begin
            </motion.p>

          </div>
        </div>
      </div>
    </div>
  );
}
