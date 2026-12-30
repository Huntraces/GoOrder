import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useRef, useState, useEffect } from 'react';
import { API_BASE } from '../../lib/config';
import heroVideo from '../../assets/goorderbg.mp4';
import storyVideo from '../../assets/storygoorder.mp4';
import appImage1 from '../../assets/image copy 2.png';
import appImage2 from '../../assets/image copy 4.png';
import appImage3 from '../../assets/image copy 5.png';
import appImage4 from '../../assets/image copy 6.png';
import appImage5 from '../../assets/image copy 3.png';
import appImage6 from '../../assets/image copy 7.png';
import appImage7 from '../../assets/image copy 8.png';

const features = [
  { title: 'QR Menu', desc: 'Guests scan a QR code at their table and instantly access your full digital menu with photos, descriptions, and dietary filters.', img: appImage1 },
  { title: 'Digital Payments', desc: 'Support UPI, credit/debit cards, and cash. Guests pay directly from their phone — no wallet or app required.', img: appImage2 },
  { title: 'Instant Orders', desc: 'Orders go directly to the kitchen display system in real time. No paper slips, no miscommunication.', img: appImage3 },
  { title: 'Table Management', desc: 'Visual floor plan with live table status. Know exactly which tables are occupied, ordering, or ready for clearance.', img: appImage4 },
  { title: 'Real-Time Analytics', desc: 'Track sales, peak hours, popular items, and order volume from a single live dashboard.', img: appImage5 },
  { title: 'Multi-Venue Support', desc: 'Manage unlimited restaurant locations from one account. Each venue gets its own menu, staff, and analytics.', img: appImage6 },
];

const faqs = [
  { q: 'Is there any setup fee?', a: 'No. GoOrder is completely free to start. You only pay when you need more restaurants or advanced features.' },
  { q: 'Can I try before committing?', a: 'Absolutely. The Starter plan is free forever with no time limit. Upgrade whenever you are ready.' },
  { q: 'What payment methods are supported?', a: 'We support UPI (GPay, PhonePe, Paytm), credit/debit cards, and cash. More options coming soon.' },
  { q: 'Can I manage multiple locations?', a: 'Yes. The Growth plan supports up to 3 restaurants, and Enterprise has unlimited venues.' },
];

function Counter({ from = 0, to, suffix = '' }) {
  const [count, setCount] = useState(from);
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setInView(true); observer.disconnect(); } }, { threshold: 0.3 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!inView) return;
    let start = from;
    const totalFrames = 60;
    const inc = (to - from) / totalFrames;
    let frame = 0;
    const timer = setInterval(() => { frame++; start += inc; if (frame >= totalFrames) { setCount(to); clearInterval(timer); } else { setCount(start); } }, 25);
    return () => clearInterval(timer);
  }, [inView, from, to]);
  return <span ref={ref}>{Math.round(count)}{suffix}</span>;
}

// ── Razorpay subscription checkout modal ────────────────────────────────────
async function loadRazorpayScript() {
  // Check if Razorpay is already loaded and is a valid constructor
  if (typeof window.Razorpay === 'function') return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

async function openRazorpayCheckout({ plan, amountPaise, billingCycle, navigate }) {
  const loaded = await loadRazorpayScript();
  if (!loaded) { alert('Payment gateway failed to load. Please try again.'); return; }

  // Create Razorpay order from GoOrder backend
  let rpOrder;
  try {
    console.log(`[Razorpay] Creating order — plan: ${plan.name}, amount: ${amountPaise} paise (₹${amountPaise / 100})`);
    const res = await fetch(`${API_BASE}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `go_${plan.key.slice(0, 5)}_${billingCycle.slice(0, 1)}_${Date.now().toString().slice(-6)}`,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Server error ${res.status}`);
    }
    rpOrder = await res.json();
  } catch (err) {
    console.error('[Razorpay] Order creation failed:', err);
    alert(`Payment error: ${err.message}`);
    return;
  }

  const options = {
    key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T5oNNPbViL2gZi',
    amount: rpOrder.amount,
    currency: rpOrder.currency,
    name: 'GoOrder',
    description: `GoOrder ${plan.name} Plan — ${billingCycle === 'monthly' ? 'Monthly' : 'Annual'} Subscription`,
    order_id: rpOrder.order_id,
    handler: async function (response) {
      // Verify payment signature on GoOrder backend
      try {
        const vRes = await fetch(`${API_BASE}/api/payment/verify-payment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          }),
        });
        if (!vRes.ok) throw new Error('Verification failed');
        // Payment verified — redirect to registration
        navigate(`/admin/register?plan=${plan.key}&billing=${billingCycle}`);
      } catch {
        alert('Payment verification failed. Please contact support.');
      }
    },
    prefill: { name: '', email: '', contact: '' },
    notes: { plan: plan.name, billing: billingCycle },
    theme: { color: '#2b26c3' },
  };

  try {
    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (r) => {
      alert(`Payment failed: ${r.error.description}`);
    });
    rzp.open();
  } catch (err) {
    console.error('[Razorpay] Checkout error:', err);
    alert('Payment could not be started. Please try again or contact support.');
  }
}

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const GST_MULTIPLIER = 1.18;
const applyGst = (paise) => Math.round(paise * GST_MULTIPLIER);

const homePlans = [
  {
    key: 'litebite',
    name: 'LiteBite',
    desc: 'Perfect for small cafés and food stalls just starting out. One-time experience — limited time valid*',
    priceMonthly: 'Free',
    priceAnnual: 'Free',
    strikethroughPrice: '₹499',
    strikethroughPriceAnnual: '₹5,988',
    saveLabel: 'Save ₹499/month*',
    periodMonthly: '',
    periodAnnual: '',
    cta: 'Get Started',
    amountPaiseMonthly: 0,
    amountPaiseAnnual: 0,
    features: [
      'Digital QR Menu',
      'Easy setup in minutes',
      'Instant updates anytime',
      'Basic reporting'
    ]
  },
  {
    key: 'smartserve',
    name: 'SmartServe',
    desc: 'For restaurants that want full digital ordering and management.',
    priceMonthly: '₹999',
    priceAnnual: '₹9,990',
    strikethroughPrice: '₹2,499',
    strikethroughPriceAnnual: '₹11,988',
    saveLabel: 'Save ₹1,499/month*',
    saveLabelAnnual: 'Save ₹1,998/year',
    periodMonthly: 'per month',
    periodAnnual: 'year',
    savings: '(instead of ₹29,988)',
    popular: true,
    cta: '14-Day Free Trial*',
    amountPaiseMonthly: 99900,
    amountPaiseAnnual: 2400000,
    features: [
      'Menu, items & categories',
      'Orders & KOT (Kitchen Order Tickets)',
      'Staff & customer management',
      'Payments & reports dashboard',
      'Thermal printer integration'
    ]
  },
  {
    key: 'dinepro',
    name: 'DinePro',
    desc: 'Best for growing restaurants and multi-location businesses.',
    priceMonthly: '₹1,999',
    priceAnnual: '₹19,990',
    strikethroughPrice: '₹4,499',
    strikethroughPriceAnnual: '₹23,988',
    saveLabel: 'Save ₹2,499/month*',
    saveLabelAnnual: 'Save ₹3,998/year',
    periodMonthly: 'per month',
    periodAnnual: 'year',
    savings: '(instead of ₹84,000)',
    cta: '14-Day Free Trial*',
    amountPaiseMonthly: 199900,
    amountPaiseAnnual: 6700000,
    features: [
      'All SmartServe features',
      'Reservations + table booking',
      'Waiter request system',
      'Exportable reports',
      'Payment gateway integrations',
      'Priority support'
    ]
  },
  {
    key: 'chainmaster',
    name: 'ChainMaster',
    desc: 'Built for large restaurants, chains, and franchises.',
    priceMonthly: '₹4,999',
    priceAnnual: '₹49,990',
    strikethroughPrice: '₹10,999',
    strikethroughPriceAnnual: '₹59,988',
    saveLabel: 'Save ₹5,999/month*',
    saveLabelAnnual: 'Save ₹9,998/year',
    periodMonthly: 'per month',
    periodAnnual: 'year',
    savings: '(instead of ₹2,04,000)',
    gradient: true,
    cta: 'Contact Sales',
    amountPaiseMonthly: 499900,
    amountPaiseAnnual: 17000000,
    features: [
      'All DinePro features',
      'Multi-branch control panel',
      'Delivery executive management',
      'Expense tracking tools',
      'Theme settings & customer-facing display',
      'Dedicated success manager'
    ]
  }
];

function HomeCheckIcon({ color = '#2b26c3' }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" className="shrink-0"><path d="M20 6L9 17L4 12" /></svg>;
}

export default function PublicHome() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const [soundOn, setSoundOn] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(true);
  const [showVideo, setShowVideo] = useState(false);
  const [paying, setPaying] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');

  const handlePlanCTA = async (plan) => {
    if (plan.key === 'litebite') {
      navigate('/admin/register');
      return;
    }
    if (plan.cta === '14-Day Free Trial*') {
      navigate(`/admin/register?plan=${plan.key}&billing=${billingCycle}`);
      return;
    }
    if (plan.cta === 'Contact Sales') {
      navigate('/contact');
      return;
    }
    setPaying(plan.key);
    const baseAmount = billingCycle === 'monthly' ? plan.amountPaiseMonthly : plan.amountPaiseAnnual;
    await openRazorpayCheckout({ plan, amountPaise: applyGst(baseAmount), billingCycle, navigate });
    setPaying(null);
  };



  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    video.volume = 0.4;
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        setSoundOn(true);
        setAudioBlocked(false);
      }).catch(() => {
        setAudioBlocked(true);
        video.muted = true;
      });
    }
    const unmute = () => {
      if (video.muted) {
        video.muted = false;
        video.volume = 0.4;
        video.play();
        setSoundOn(true);
        setAudioBlocked(false);
      }
    };
    document.addEventListener('click', unmute, { once: true });
    document.addEventListener('touchstart', unmute, { once: true });
    document.addEventListener('keydown', unmute, { once: true });
    return () => {
      document.removeEventListener('click', unmute);
      document.removeEventListener('touchstart', unmute);
      document.removeEventListener('keydown', unmute);
    };
  }, []);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    if (soundOn) {
      video.muted = true;
      setSoundOn(false);
    } else {
      video.muted = false;
      video.volume = 0.4;
      video.play();
      setSoundOn(true);
    }
  };

  return (
    <div>
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="relative min-h-[85vh] md:min-h-screen flex items-center overflow-hidden bg-white">
        <div className="absolute inset-0">
          <video ref={videoRef} autoPlay loop playsInline className="h-full w-full object-cover">
            <source src={heroVideo} type="video/mp4" />
          </video>
        </div>

        <div className="absolute inset-0 bg-gradient-to-r from-white/60 via-white/30 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white/80" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 md:px-8 pt-28 pb-24">
          <div className="max-w-2xl">
            <motion.h1 initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
              className="text-[2rem] sm:text-4xl md:text-6xl lg:text-7xl font-semibold text-[#1a1a1a] leading-[1.08] tracking-tight mb-5"
            >
              QR code ordering<br />
              for restaurants
            </motion.h1>

            <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}
              className="text-[#5a5a5a] text-base md:text-lg leading-relaxed max-w-lg mb-8"
            >
              Increase efficiency and improve the customer experience with easy-to-manage QR code ordering.
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.4 }}
              className="flex flex-col sm:flex-row items-center gap-4"
            >
              <motion.button onClick={() => navigate('/admin/register')}
                className="px-7 py-3.5 rounded-md text-sm font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors"
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              >
                Start now
              </motion.button>
              <motion.button onClick={() => setShowVideo(true)}
                className="inline-flex items-center gap-3 text-sm font-medium text-[#5a5a5a] hover:text-[#1a1a1a] transition-colors group"
                whileHover={{ x: 3 }}
              >
                <span className="relative w-10 h-10 rounded-full bg-[#1a1a1a] flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.15)] group-hover:shadow-[0_6px_20px_rgba(0,0,0,0.2)] transition-shadow">
                  <span className="absolute inset-0 rounded-full bg-[#1a1a1a] group-hover:scale-110 transition-transform duration-300" />
                  <svg className="relative z-10 ml-0.5" width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="6 3 20 12 6 21 6 3" /></svg>
                </span>
                <span className="relative">
                  Watch the video
                  <span className="absolute -bottom-0.5 left-0 right-0 h-px bg-[#ccc] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
                </span>
              </motion.button>
            </motion.div>
          </div>
        </div>

        <motion.div className="absolute bottom-8 left-1/2 -translate-x-1/2" animate={{ y: [0, 6, 0] }} transition={{ duration: 2, repeat: Infinity }}>
          <div className="w-5 h-8 rounded-full border-2 border-[#ccc] flex justify-center pt-1.5">
            <div className="w-1 h-2 rounded-full bg-[#ccc]" />
          </div>
        </motion.div>

        <button onClick={toggleSound}
          className="absolute bottom-8 right-5 md:right-8 z-20 w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm border border-[#e5e5e5] flex items-center justify-center hover:bg-white transition-all"
          aria-label={soundOn ? 'Mute' : 'Unmute'}
        >
          {soundOn ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
          )}
        </button>
      </section>

      {/* ── TRUST BAR ─────────────────────────────────────────── */}
      <section className="py-12 md:py-16 bg-white border-b border-[#f0f0f0]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-[#9a9a9a] text-xs font-bold tracking-widest uppercase">
            <span className="text-[#1a1a1a] text-sm font-normal tracking-normal">Trusted by <span className="font-bold">500+</span> restaurants</span>
            <span className="h-4 w-px bg-[#e5e5e5]" />
            <span>4.9 ★★★★★</span>
            <span className="h-4 w-px bg-[#e5e5e5]" />
            <span>99.9% Uptime</span>
            <span className="h-4 w-px bg-[#e5e5e5]" />
            <span>2-min Setup</span>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-[#f7f7f7]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-14 md:mb-20"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">How It Works</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-4">QR Code Ordering in 3 Steps</h2>
            <p className="text-[#9a9a9a] text-sm max-w-lg mx-auto">From scan to pay in under 30 seconds. No training, no app, no hassle.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl mx-auto">
            {[
              { step: '01', title: 'Scan the QR', desc: 'Guests scan the unique QR code at their table using their phone camera. No app download needed.' },
              { step: '02', title: 'Browse & Order', desc: 'Your full digital menu opens instantly. Guests browse, customize, and place their order.' },
              { step: '03', title: 'Pay & Enjoy', desc: 'Orders go directly to the kitchen. Guests can pay via UPI, card, or cash — right at the table.' },
            ].map((item, i) => (
              <motion.div key={item.step} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="bg-white rounded-lg border border-[#e8e8e8] p-6 md:p-8 hover:shadow-md hover:border-[#ddd] transition-all"
              >
                <span className="text-[0.5rem] font-bold tracking-[0.2em] text-[#1a1a1a] mb-3 block">{item.step}</span>
                <h3 className="text-base md:text-lg font-semibold text-[#1a1a1a] mb-2">{item.title}</h3>
                <p className="text-[#9a9a9a] text-sm leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── STREAMLINE FEATURES ───────────────────────────────── */}
      <section className="py-20 md:py-28 bg-white relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-white via-white/50 to-white pointer-events-none" />
        <div className="absolute top-40 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-[#1a1a1a]/[0.02] rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-6"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">Mobile with APP</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-4">
              Automate your ordering
            </h2>
            <p className="text-[#9a9a9a] text-sm max-w-2xl mx-auto">
              Place a QR code on your tables and let your customers order from the convenience and comfort of their seats using your very own branded digital menu.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mt-12">
            {[
              { icon: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z', title: 'Increase Revenue', desc: 'Increase your average table value by 30% with suggestive upsells and digital menu optimization.', stat: '30%', statLabel: 'Avg. increase' },
              { icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z', title: 'Eliminate Queues', desc: 'Eliminate queues and elevate your customer\'s experience with contactless ordering from their seat.', stat: '0', statLabel: 'Wait time' },
              { icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z', title: 'Redeploy Staff', desc: 'Streamline your ordering flow and redeploy staff to focus on what matters most — your guests.', stat: '60%', statLabel: 'Staff efficiency' },
            ].map((item, i) => (
              <motion.div key={item.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="relative group"
              >
                <div className="relative bg-white rounded-2xl p-8 border border-[#e8e8e8] hover:border-[#1a1a1a]/10 transition-all duration-500 h-full backdrop-blur-xl shadow-[0_2px_20px_-4px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_-8px_rgba(0,0,0,0.08)]">
                  <div className="w-12 h-12 rounded-xl bg-[#1a1a1a] flex items-center justify-center mb-5">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d={item.icon} />
                    </svg>
                  </div>
                  <div className="text-3xl font-bold text-[#1a1a1a] mb-1 tracking-tight">{item.stat}</div>
                  <div className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#9a9a9a] mb-4">{item.statLabel}</div>
                  <h3 className="text-base font-semibold text-[#1a1a1a] mb-2">{item.title}</h3>
                  <p className="text-[#9a9a9a] text-sm leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-center mt-12"
          >
            <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-[#f7f7f7] border border-[#e8e8e8] text-[#9a9a9a] text-xs mb-6">
              <span className="w-2 h-2 rounded-full bg-[#1a1a1a]" />
              Ideal for busy bars, restaurants &amp; casual dining
            </div>
            <div>
              <motion.button onClick={() => navigate('/admin/register')}
                className="px-8 py-3.5 rounded-md text-sm font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors"
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              >
                Enquire now
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-14 md:mb-20"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">Features</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-4">Everything You Need to Run Smarter</h2>
            <p className="text-[#9a9a9a] text-sm max-w-lg mx-auto">Streamline operations, reduce wait times, and increase revenue with GoOrder&apos;s all-in-one platform.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feat, i) => (
              <motion.div key={feat.title} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.4, delay: i * 0.04 }}
                className="bg-white rounded-lg border border-[#e8e8e8] overflow-hidden hover:shadow-lg hover:border-[#ddd] transition-all duration-300 group"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#f7f7f7]">
                  <img src={feat.img} alt={feat.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <div className="p-5 md:p-6">
                  <h3 className="text-base md:text-lg font-semibold text-[#1a1a1a] mb-2">{feat.title}</h3>
                  <p className="text-[#9a9a9a] text-sm leading-relaxed">{feat.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── RAPID PAYMENTS ─────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-white relative overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-[#1a1a1a]/[0.015] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-[#1a1a1a]/[0.015] rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
              <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">Mobile with APP</p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-6">
                Rapid payments<br />built in!
              </h2>
              <p className="text-[#9a9a9a] text-sm leading-relaxed mb-8 max-w-md">
                Your customers can now enjoy lightning-fast ordering with secure payments via Apple and Google Pay. Within a few taps, your customers can effortlessly order food &amp; drinks to their tables in seconds!
              </p>
              <motion.button onClick={() => navigate('/admin/register')}
                className="px-7 py-3 rounded-md text-sm font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors"
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              >
                Learn more
              </motion.button>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="relative flex items-center justify-center"
            >
              <div className="relative w-full max-w-sm">
                <div className="absolute inset-0 bg-gradient-to-br from-[#1a1a1a]/5 to-transparent rounded-3xl blur-xl" />
                <div className="relative bg-white rounded-3xl p-8 border border-[#e8e8e8] shadow-[0_4px_30px_-8px_rgba(0,0,0,0.06)]">
                  <div className="flex items-center justify-center gap-6">
                    <div className="w-16 h-16 rounded-2xl bg-[#1a1a1a] flex items-center justify-center">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>
                    </div>
                    <div className="w-16 h-16 rounded-2xl bg-white border border-[#e8e8e8] flex items-center justify-center shadow-sm">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="1.5"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M7 15h0M11 15h0M15 15h0M19 15h0" /></svg>
                    </div>
                  </div>
                  <div className="mt-6 grid grid-cols-4 gap-2">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="h-8 rounded-lg bg-[#f7f7f7] border border-[#e8e8e8] flex items-center justify-center">
                        <div className="w-4 h-4 rounded" style={{ background: i === 0 ? '#1a1a1a' : i === 1 ? '#555' : i === 2 ? '#999' : '#ccc' }} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 p-3 rounded-xl bg-[#f7f7f7] border border-[#e8e8e8] text-center">
                    <p className="text-[0.4rem] font-bold tracking-[0.2em] uppercase text-[#9a9a9a]">Secure Payment</p>
                    <div className="flex items-center justify-center gap-3 mt-1.5">
                      <span className="text-[10px] font-semibold text-[#1a1a1a]">Apple Pay</span>
                      <span className="w-3 h-px bg-[#e5e5e5]" />
                      <span className="text-[10px] font-semibold text-[#1a1a1a]">Google Pay</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── APP SHOWCASE ──────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-[#f7f7f7]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-14 md:mb-20"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">The App</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-4">Beautiful Interface, Zero Learning Curve</h2>
            <p className="text-[#9a9a9a] text-sm max-w-lg mx-auto">Designed for your guests. Intuitive, fast, and accessible from any smartphone.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {[
              { label: 'Digital Menu', desc: 'Browse with photos, filters & dietary tags', img: appImage4 },
              { label: 'Order Tracking', desc: 'Real-time status from kitchen to table', img: appImage7 },
              { label: 'Payment at Table', desc: 'Pay with UPI, card, or cash instantly', img: appImage2 },
            ].map((item, i) => (
              <motion.div key={item.label} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
                className="bg-white rounded-lg border border-[#e8e8e8] overflow-hidden hover:shadow-lg hover:border-[#ddd] transition-all duration-300 group"
              >
                <div className="aspect-[3/4] overflow-hidden bg-[#f7f7f7]">
                  <img src={item.img} alt={item.label} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <div className="p-5">
                  <h4 className="text-[#1a1a1a] font-semibold text-base mb-1">{item.label}</h4>
                  <p className="text-[#9a9a9a] text-sm">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIAL ───────────────────────────────────────── */}
      <section className="py-20 md:py-24 bg-white border-b border-[#f0f0f0]">
        <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <svg className="block mb-6 mx-auto" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round">
              <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" />
              <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
            </svg>
            <blockquote className="text-base md:text-xl text-[#1a1a1a] leading-relaxed mb-8 max-w-2xl mx-auto font-medium">
              &ldquo;GoOrder completely transformed how our guests order. Setup took minutes, and our customers love the seamless experience. Our staff can finally focus on service instead of taking orders.&rdquo;
            </blockquote>
            <div className="flex items-center justify-center gap-4">
              <div className="w-10 h-10 rounded-full bg-[#1a1a1a] flex items-center justify-center text-white font-bold text-sm">VM</div>
              <div className="text-left">
                <p className="text-[#1a1a1a] text-sm font-semibold">Vishal Muley</p>
                <p className="text-[#9a9a9a] text-xs">Owner, Khau Restro</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── PRODUCT SHOWCASE ──────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-white relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#1a1a1a]/[0.015] rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-14 md:mb-20"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-4">One platform, unlimited opportunity</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-[#1a1a1a] tracking-tight mb-4">
              Automate your order flow<br />and let customers order themselves
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {[
              { title: 'Point of Sale', desc: 'Powerful POS terminals that can keep up', icon: 'M5 12h14M12 5l7 7-7 7', badge: 'POS' },
              { title: 'Self Service Kiosk', desc: 'Automate customer ordering and drive revenue', icon: 'M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7M9 12h6', badge: 'KIOSK' },
              { title: 'Kitchen Display', desc: 'Keep your kitchen organized and track cooking status', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5', badge: 'KDS' },
              { title: 'Online Ordering', desc: 'Cut commission and let customers order direct', icon: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6', badge: 'WEB' },
              { title: 'Payments', desc: 'Flexible payment solutions for any business', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6', badge: 'PAY' },
            ].map((product, i) => (
              <motion.div key={product.title} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
                className={`relative bg-white rounded-2xl border border-[#e8e8e8] p-6 md:p-7 hover:shadow-[0_8px_30px_-8px_rgba(0,0,0,0.06)] hover:border-[#1a1a1a]/10 transition-all duration-500 group ${i >= 3 ? 'md:col-span-1' : ''}`}
                style={i === 4 ? {} : {}}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round"><path d={product.icon} /></svg>
                  </div>
                  <span className="text-[0.4rem] font-bold tracking-[0.2em] text-[#9a9a9a]">{product.badge}</span>
                </div>
                <h3 className="text-base md:text-lg font-semibold text-[#1a1a1a] mb-1.5">{product.title}</h3>
                <p className="text-[#9a9a9a] text-sm leading-relaxed mb-5">{product.desc}</p>
                <motion.button
                  className="inline-flex items-center gap-2 text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] group-hover:gap-3 transition-all"
                >
                  Discover more
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                </motion.button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-10"
          >
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="text-[0.6rem] font-bold tracking-[0.25em] uppercase text-[#2b26c3] mb-4"
            >
              Pricing
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="text-4xl md:text-6xl font-semibold text-[#1a1a1a] tracking-tight leading-tight mb-4"
              style={SERIF}
            >
              Simple, transparent pricing for every restaurant
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="text-base md:text-lg text-[#9a9a9a] max-w-2xl mx-auto mb-10"
            >
              Start free and scale as you grow. Whether you run a café, a family restaurant, or a multi-branch chain, GoOrder has a plan that fits your needs — with <span className="font-semibold text-[#1a1a1a]">0% commission on all orders</span>.
            </motion.p>

            {/* Billing Toggle */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}
              className="inline-flex items-center gap-1 bg-[#f5f5f5] rounded-full p-1 mb-12"
            >
              <button onClick={() => setBillingCycle('monthly')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${billingCycle === 'monthly' ? 'bg-white text-[#1a1a1a] shadow-sm' : 'text-[#9a9a9a] hover:text-[#5a5a5a]'}`}
              >
                Monthly
              </button>
              <button onClick={() => setBillingCycle('annual')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${billingCycle === 'annual' ? 'bg-white text-[#1a1a1a] shadow-sm' : 'text-[#9a9a9a] hover:text-[#5a5a5a]'}`}
              >
                Annual
                <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full">Save up to 17%</span>
              </button>
            </motion.div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {homePlans.map((plan, i) => {
              const isAnnual = billingCycle === 'annual';
              const price = isAnnual ? plan.priceAnnual : plan.priceMonthly;
              const period = isAnnual ? plan.periodAnnual : plan.periodMonthly;
              const isGradient = plan.gradient;
              const isPopular = plan.popular;

              return (
                <motion.div
                  key={plan.key}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07 }}
                  className={`relative flex flex-col rounded-2xl overflow-hidden border transition-shadow duration-300 ${
                    isGradient
                      ? 'border-transparent shadow-2xl'
                      : isPopular
                      ? 'border-[#1a1a1a] shadow-[0_0_0_1px_#1a1a1a,0_8px_30px_-6px_rgba(0,0,0,0.15)]'
                      : 'border-[#e8e8e8] shadow-sm hover:shadow-md'
                  }`}
                  style={
                    isGradient
                      ? { background: 'linear-gradient(135deg, #1a0533 0%, #2b26c3 50%, #0f172a 100%)' }
                      : { background: '#ffffff' }
                  }
                >
                  {isGradient && (
                    <>
                      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%, rgba(255,255,255,0.05) 100%)' }} />
                      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
                      <div className="absolute -top-10 -right-10 w-40 h-40 bg-purple-400/20 rounded-full blur-2xl pointer-events-none" />
                      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-400/20 rounded-full blur-2xl pointer-events-none" />
                    </>
                  )}

                  <div className="relative z-10 p-6 flex flex-col flex-1">
                    <div className="mb-4">
                      <h3 className={`text-lg font-bold mb-1 ${isGradient ? 'text-white' : 'text-[#1a1a1a]'}`} style={SERIF}>
                        {plan.name}
                      </h3>
                      <p className={`text-xs leading-relaxed ${isGradient ? 'text-white/60' : 'text-[#9a9a9a]'}`}>
                        {plan.desc}
                      </p>
                    </div>

                    <div className="mb-5">
                      {isGradient ? (
                        <div className="space-y-1">
                          <span className="text-3xl font-bold tracking-tight text-white" style={SERIF}>
                            Custom
                          </span>
                          <p className="text-[11px] font-medium text-white/60">
                            Tailored pricing for your scale
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-end gap-2">
                            {(isAnnual ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                              <span className="text-lg line-through text-[#bbb]" style={SERIF}>
                                {isAnnual ? plan.strikethroughPriceAnnual : plan.strikethroughPrice}
                              </span>
                            )}
                            <span className="text-3xl font-bold tracking-tight text-[#1a1a1a]" style={SERIF}>
                              {price}
                            </span>
                            {period && (
                              <span className="text-xs mb-1 text-[#9a9a9a]">
                                /{period}
                              </span>
                            )}
                          </div>
                          {(isAnnual ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                            <p className="text-[11px] mt-1 font-medium text-green-600">
                              {isAnnual ? (plan.saveLabelAnnual || plan.saveLabel) : plan.saveLabel}
                            </p>
                          )}
                          {plan.key !== 'litebite' && plan.key !== 'chainmaster' && (
                            <p className="text-[10px] mt-0.5 font-medium text-[#8a8a8a]">+ 18% GST applicable</p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Primary CTA */}
                    <button
                      onClick={() => handlePlanCTA(plan)}
                      disabled={paying === plan.key}
                      className={`w-full py-3 rounded-xl text-sm font-bold tracking-wide transition-all duration-200 mb-3 disabled:opacity-60 disabled:cursor-wait ${
                        isGradient
                          ? 'bg-white text-[#1a1a1a] hover:bg-white/90 shadow-lg'
                          : isPopular
                          ? 'bg-[#1a1a1a] text-white hover:bg-[#333]'
                          : 'bg-[#f5f5f5] text-[#1a1a1a] hover:bg-[#ebebeb] border border-[#e8e8e8]'
                      }`}
                    >
                      {paying === plan.key ? 'Processing\u2026' : plan.cta}
                    </button>

                    {/* Pay Now */}
                    {plan.key !== 'litebite' && plan.key !== 'chainmaster' && (
                      <button
                        onClick={async () => {
                          setPaying(plan.key + '_pay');
                          try {
                            const baseAmount = billingCycle === 'monthly' ? plan.amountPaiseMonthly : plan.amountPaiseAnnual;
                            await openRazorpayCheckout({ plan, amountPaise: applyGst(baseAmount), billingCycle, navigate });
                          } finally {
                            setPaying(null);
                          }
                        }}
                        disabled={paying === plan.key + '_pay'}
                        className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 mb-5 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-wait ${
                          isGradient
                            ? 'bg-white/10 text-white border border-white/20 hover:bg-white/20'
                            : 'bg-transparent text-[#1a1a1a] border border-[#d0d0d0] hover:border-[#1a1a1a] hover:bg-[#fafafa]'
                        }`}
                      >
                        {paying === plan.key + '_pay' ? (
                          <>
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeOpacity="0.25" /><path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" /></svg>
                            Processing\u2026
                          </>
                        ) : (
                          <>
                            Pay Now
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                          </>
                        )}
                      </button>
                    )}

                    {plan.key === 'litebite' && <div className="mb-5" />}

                    <ul className="space-y-2.5 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <HomeCheckIcon color={isGradient ? '#a78bfa' : '#1a1a1a'} />
                          <span className={`text-sm leading-relaxed ${isGradient ? 'text-white/80' : 'text-[#5a5a5a]'}`}>
                            {f}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────── */}
      <section className="py-16 md:py-24 bg-white">
        <div className="max-w-2xl mx-auto px-5 md:px-8">
          <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-center text-2xl md:text-3xl font-semibold text-[#1a1a1a] tracking-tight mb-10"
          >
            Frequently Asked Questions
          </motion.h2>
          <div className="space-y-2">
            {faqs.map((faq) => (
              <motion.details key={faq.q} initial={{ opacity: 0, y: 5 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="bg-white rounded-lg border border-[#e8e8e8] overflow-hidden group"
              >
                <summary className="px-5 py-4 text-xs md:text-sm text-[#5a5a5a] font-medium cursor-pointer hover:text-[#1a1a1a] transition-colors list-none flex items-center justify-between">
                  {faq.q}
                  <svg className="w-3.5 h-3.5 text-[#ccc] group-open:rotate-180 transition-transform shrink-0 ml-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9L12 15L18 9" /></svg>
                </summary>
                <p className="px-5 pb-4 text-xs md:text-sm text-[#9a9a9a] leading-relaxed">{faq.a}</p>
              </motion.details>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────── */}
      <section className="py-20 md:py-28 bg-[#0d0d0d] text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,94,0,0.08)_0%,transparent_60%)]" />
        <div className="relative z-10 max-w-lg mx-auto px-5 md:px-8">
          <motion.h2 initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white tracking-tight mb-5"
          >
            Ready to Transform Your Restaurant?
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-white/35 text-sm md:text-base mb-8"
          >
            Join 500+ restaurants already using GoOrder. Start your free trial today — no credit card required.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <motion.button onClick={() => navigate('/admin/register')}
              className="inline-flex px-8 py-3.5 rounded-md text-sm font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors"
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
            >
              Start Free Trial
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* ── STATS COUNTERS ────────────────────────────────────── */}
      <section className="py-14 md:py-18 bg-white border-b border-[#f0f0f0]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: 500, suffix: '+', label: 'Restaurants Onboarded' },
              { value: 50, suffix: 'K+', label: 'Happy Customers' },
              { value: 99.9, suffix: '%', label: 'Uptime' },
              { value: 2, suffix: ' min', label: 'Average Setup Time' },
            ].map((stat) => (
              <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center">
                <div className="text-2xl md:text-4xl font-bold text-[#1a1a1a] tracking-tight mb-1"><Counter from={0} to={stat.value} suffix={stat.suffix} /></div>
                <p className="text-[#9a9a9a] text-xs md:text-sm font-medium">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── VIDEO MODAL ───────────────────────────────────────── */}
      <AnimatePresence>
        {showVideo && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowVideo(false)}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
            />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8"
            >
              <div className="relative w-full max-w-4xl bg-black rounded-xl overflow-hidden shadow-2xl">
                <button onClick={() => setShowVideo(false)}
                  className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
                <video
                  key={storyVideo}
                  src={storyVideo}
                  className="w-full aspect-video object-cover"
                  controls
                  autoPlay
                  playsInline
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
