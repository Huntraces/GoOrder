import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { API_BASE } from '../../lib/config';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const GST_MULTIPLIER = 1.18;
const applyGst = (paise) => Math.round(paise * GST_MULTIPLIER);

// GoOrder subscription plans (restaurant pays GoOrder)
const plans = [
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
      'Basic reporting',
    ],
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
      'Thermal printer integration',
    ],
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
      'Priority support',
    ],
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
      'Dedicated success manager',
    ],
  },
];

const featureSections = [
  {
    category: 'Top Features',
    items: [
      { label: 'QR Code Menu', free: true, plus: true, premium: true },
      { label: 'Digital Menu', free: true, plus: true, premium: true },
      { label: 'Online Ordering', free: true, plus: true, premium: true },
      { label: 'Table Ordering', free: true, plus: true, premium: true },
      { label: 'Contactless Ordering', free: true, plus: true, premium: true },
      { label: 'Item & Menu Management', free: true, plus: true, premium: true },
      { label: 'Item Availability Control', free: true, plus: true, premium: true },
      { label: 'Advanced Modifiers', free: false, plus: true, premium: true },
      { label: 'Bulk Edit Menu Items', free: false, plus: true, premium: true },
    ],
  },
  {
    category: 'Payments',
    items: [
      { label: 'UPI Payments (GPay, PhonePe, Paytm)', free: true, plus: true, premium: true },
      { label: 'Credit / Debit Cards', free: true, plus: true, premium: true },
      { label: 'Apple Pay & Google Pay', free: true, plus: true, premium: true },
      { label: 'Cash Payments', free: true, plus: true, premium: true },
      { label: 'QR Code Payments at Table', free: true, plus: true, premium: true },
      { label: 'Discounts & Refunds', free: true, plus: true, premium: true },
      { label: 'Service Charges', free: false, plus: true, premium: true },
      { label: 'Automatic Gratuity', free: false, plus: false, premium: true },
      { label: 'Instant Payouts', free: false, plus: true, premium: true },
    ],
  },
  {
    category: 'Checks & Billing',
    items: [
      { label: 'Digital Billing System', free: true, plus: true, premium: true },
      { label: 'Split Checks', free: true, plus: true, premium: true },
      { label: 'Reopen Checks', free: false, plus: true, premium: true },
      { label: 'Auto-Numbering', free: true, plus: true, premium: true },
      { label: 'Close of Day Reporting', free: false, plus: true, premium: true },
      { label: 'House Accounts', free: false, plus: true, premium: true },
      { label: 'Preauthorize Bar Tabs', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Kitchen & Operations',
    items: [
      { label: 'Kitchen Display System (KDS)', free: false, plus: true, premium: true },
      { label: 'Floor Plan Management', free: true, plus: true, premium: true },
      { label: 'Course Management', free: false, plus: false, premium: true },
      { label: 'Seat Management', free: false, plus: true, premium: true },
      { label: 'Waiter Request System', free: true, plus: true, premium: true },
      { label: 'Order-Ready Texts', free: false, plus: true, premium: true },
      { label: 'Drive-Thru Mode', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Reservations & Tables',
    items: [
      { label: 'Table Management', free: true, plus: true, premium: true },
      { label: 'Reservation System', free: false, plus: true, premium: true },
      { label: 'Send & Stay (Hold Table)', free: false, plus: false, premium: true },
      { label: 'Third-Party Order Integration', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Reporting & Analytics',
    items: [
      { label: 'Sales Dashboard', free: true, plus: true, premium: true },
      { label: 'Real-Time Analytics', free: true, plus: true, premium: true },
      { label: 'Daily Sales Summary Email', free: false, plus: true, premium: true },
      { label: 'Reconciliation Report', free: false, plus: true, premium: true },
      { label: 'Menu Performance Reports', free: false, plus: true, premium: true },
      { label: 'Kitchen Performance Reports', free: false, plus: true, premium: true },
      { label: 'Custom Work Week', free: false, plus: true, premium: true },
      { label: 'Deferred Sales Tracking', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Staff & Team',
    items: [
      { label: 'Staff Management', free: true, plus: true, premium: true },
      { label: 'Team Sales & Activity Reports', free: false, plus: true, premium: true },
      { label: 'Shift Management', free: false, plus: true, premium: true },
      { label: 'Team Chat', free: false, plus: true, premium: true },
      { label: 'Tip Pooling & Commissions', free: false, plus: false, premium: true },
      { label: 'Custom Permission Sets', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Marketing & Loyalty',
    items: [
      { label: 'Customized Digital Receipts', free: true, plus: true, premium: true },
      { label: 'Customer Directory', free: false, plus: true, premium: true },
      { label: 'Coupons & Promotions', free: false, plus: true, premium: true },
      { label: 'Loyalty Rewards Program', free: false, plus: true, premium: true },
      { label: 'Email Marketing', free: false, plus: false, premium: true },
      { label: 'SMS / Text Marketing', free: false, plus: false, premium: true },
      { label: 'Gift Cards (Physical & eGift)', free: false, plus: false, premium: true },
      { label: 'Google Reviews Monitoring', free: false, plus: false, premium: true },
    ],
  },
  {
    category: 'Platform & Admin',
    items: [
      { label: 'Multi-Venue Management', free: false, plus: true, premium: true },
      { label: 'White-Label Branding', free: false, plus: false, premium: true },
      { label: 'API Access', free: false, plus: false, premium: true },
      { label: 'Dedicated Account Manager', free: false, plus: false, premium: true },
      { label: 'Custom Domain', free: false, plus: false, premium: true },
      { label: 'New Hire Onboarding', free: false, plus: true, premium: true },
    ],
  },
  {
    category: 'Support',
    items: [
      { label: 'Chat Support', free: true, plus: true, premium: true },
      { label: 'Email Support', free: true, plus: true, premium: true },
      { label: 'Phone Support', free: false, plus: true, premium: true },
      { label: '24/7 Priority Support', free: false, plus: false, premium: true },
    ],
  },
];

const faqs = [
  { q: 'Is there any setup fee?', a: 'No. GoOrder is completely free to start. You only pay when you need more restaurants or advanced features.' },
  { q: 'Can I try before committing?', a: 'Absolutely. The Free plan is free forever with no time limit. Upgrade whenever you are ready.' },
  { q: 'What payment methods are supported?', a: 'We support UPI (GPay, PhonePe, Paytm), credit/debit cards, and cash. More options coming soon.' },
  { q: 'Can I manage multiple locations?', a: 'Yes. The Plus plan supports up to 3 restaurants, and Premium has unlimited venues.' },
];

function CheckIcon({ color = '#2b26c3' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" className="shrink-0">
      <path d="M20 6L9 17L4 12" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ddd" strokeWidth="1.5">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function FeatureCategory({ section }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-6 py-3.5 bg-[#f7f7f7] border-b border-[#e8e8e8] flex items-center gap-3 cursor-pointer hover:bg-[#f0f0f0] transition-colors text-left"
      >
        <div className="w-1 h-4 rounded-full bg-[#1a1a1a]" />
        <span className="flex-1 text-xs md:text-sm font-bold tracking-[0.15em] uppercase text-[#1a1a1a]">{section.category}</span>
        <span className="text-[11px] text-[#9a9a9a] font-medium">{section.items.length} features</span>
        <svg className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" strokeWidth="2" strokeLinecap="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && section.items.map((item) => (
        <div key={item.label} className="grid grid-cols-[1fr_60px_60px_60px] md:grid-cols-[1fr_85px_85px_85px] gap-2 px-6 py-4 border-b border-[#e8e8e8] last:border-b-0 items-center hover:bg-[#fafafa] transition-colors">
          <span className="text-sm md:text-base text-[#5a5a5a]">{item.label}</span>
          <span className={`flex justify-center ${item.free ? 'text-[#2b26c3]' : 'text-[#ddd]'}`}>
            {item.free ? <CheckIcon /> : <CrossIcon />}
          </span>
          <span className={`flex justify-center ${item.plus ? 'text-[#2b26c3]' : 'text-[#ddd]'}`}>
            {item.plus ? <CheckIcon /> : <CrossIcon />}
          </span>
          <span className={`flex justify-center ${item.premium ? 'text-[#2b26c3]' : 'text-[#ddd]'}`}>
            {item.premium ? <CheckIcon /> : <CrossIcon />}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Razorpay helpers ──────────────────────────────────────────────────────────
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
  if (!loaded) {
    alert('Payment gateway failed to load. Please try again.');
    return;
  }

  let rpOrder;
  try {
    console.log(`[Razorpay] Creating order — plan: ${plan.name}, amount: ${amountPaise} paise (₹${amountPaise / 100})`);
    const res = await fetch(
      `${API_BASE}/api/payment/create-order`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `go_${plan.key.slice(0, 5)}_${billingCycle.slice(0, 1)}_${Date.now().toString().slice(-6)}`,
        }),
      }
    );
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
      try {
        const vRes = await fetch(
          `${API_BASE}/api/payment/verify-payment`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            }),
          }
        );
        if (!vRes.ok) throw new Error('Verification failed');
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

export default function PublicPricing() {
  const navigate = useNavigate();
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
    try {
      const baseAmount = billingCycle === 'monthly' ? plan.amountPaiseMonthly : plan.amountPaiseAnnual;
      await openRazorpayCheckout({ plan, amountPaise: applyGst(baseAmount), billingCycle, navigate });
    } finally {
      setPaying(null);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      {/* ── Hero ── */}
      <section className="relative pt-28 pb-16 md:pt-36 md:pb-20 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#f0f0ff_0%,_#ffffff_65%)] pointer-events-none" />
        <div className="relative max-w-5xl mx-auto px-5 md:px-8 text-center">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[0.6rem] font-bold tracking-[0.25em] uppercase text-[#2b26c3] mb-4"
          >
            Pricing
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="text-4xl md:text-6xl font-semibold text-[#1a1a1a] tracking-tight leading-tight mb-4"
            style={SERIF}
          >
            Simple, transparent pricing for every restaurant
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-base md:text-lg text-[#9a9a9a] max-w-2xl mx-auto mb-10"
          >
            Start free and scale as you grow. Whether you run a café, a family restaurant, or a multi-branch chain, GoOrder has a plan that fits your needs — with <span className="font-semibold text-[#1a1a1a]">0% commission on all orders</span>.
          </motion.p>

          {/* Billing Toggle */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="inline-flex items-center gap-1 bg-[#f5f5f5] rounded-full p-1 mb-12"
          >
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${
                billingCycle === 'monthly'
                  ? 'bg-white text-[#1a1a1a] shadow-sm'
                  : 'text-[#9a9a9a] hover:text-[#5a5a5a]'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('annual')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${
                billingCycle === 'annual'
                  ? 'bg-white text-[#1a1a1a] shadow-sm'
                  : 'text-[#9a9a9a] hover:text-[#5a5a5a]'
              }`}
            >
              Annual
              <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full">Save up to 17%</span>
            </button>
          </motion.div>
        </div>
      </section>

      {/* ── Pricing Cards ── */}
      <section className="pb-20 md:pb-28">
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {plans.map((plan, idx) => {
              const isGradient = plan.gradient;
              const isPopular = plan.popular;
              const price = billingCycle === 'monthly' ? plan.priceMonthly : plan.priceAnnual;
              const period = billingCycle === 'monthly' ? plan.periodMonthly : plan.periodAnnual;

              return (
                <motion.div
                  key={plan.key}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.07 }}
                  className={`relative flex flex-col rounded-2xl overflow-hidden border transition-shadow duration-300
                    ${isGradient
                      ? 'border-transparent shadow-2xl'
                      : isPopular
                      ? 'border-[#1a1a1a] shadow-[0_0_0_1px_#1a1a1a,0_8px_30px_-6px_rgba(0,0,0,0.15)]'
                      : 'border-[#e8e8e8] shadow-sm hover:shadow-md'
                    }
                  `}
                  style={
                    isGradient
                      ? {
                          background: 'linear-gradient(135deg, #1a0533 0%, #2b26c3 50%, #0f172a 100%)',
                        }
                      : { background: '#ffffff' }
                  }
                >
                  {/* Shiny overlay for ChainMaster */}
                  {isGradient && (
                    <>
                      <div className="absolute inset-0 pointer-events-none" style={{
                        background: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%, rgba(255,255,255,0.05) 100%)',
                      }} />
                      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
                      <div className="absolute -top-10 -right-10 w-40 h-40 bg-purple-400/20 rounded-full blur-2xl pointer-events-none" />
                      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-400/20 rounded-full blur-2xl pointer-events-none" />
                    </>
                  )}

                  <div className="relative z-10 p-6 flex flex-col flex-1">
                    <div className="mb-4">
                      <h3
                        className={`text-lg font-bold mb-1 ${isGradient ? 'text-white' : 'text-[#1a1a1a]'}`}
                        style={SERIF}
                      >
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
                            {(billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                              <span className="text-lg line-through text-[#bbb]" style={SERIF}>
                                {billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice}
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
                          {(billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                            <p className="text-[11px] mt-1 font-medium text-green-600">
                              {billingCycle === 'annual' ? (plan.saveLabelAnnual || plan.saveLabel) : plan.saveLabel}
                            </p>
                          )}
                          {plan.key !== 'litebite' && plan.key !== 'chainmaster' && (
                            <p className="text-[10px] mt-0.5 font-medium text-[#8a8a8a]">+ 18% GST applicable</p>
                          )}
                        </>
                      )}
                    </div>

                    {/* CTA button — right below price, above features */}
                    {/* Primary CTA */}
                    <button
                      onClick={() => handlePlanCTA(plan)}
                      disabled={paying === plan.key}
                      className={`w-full py-3 rounded-xl text-sm font-bold tracking-wide transition-all duration-200 mb-3 disabled:opacity-60 disabled:cursor-wait
                        ${isGradient
                          ? 'bg-white text-[#1a1a1a] hover:bg-white/90 shadow-lg'
                          : isPopular
                          ? 'bg-[#1a1a1a] text-white hover:bg-[#333]'
                          : 'bg-[#f5f5f5] text-[#1a1a1a] hover:bg-[#ebebeb] border border-[#e8e8e8]'
                        }
                      `}
                    >
                      {paying === plan.key ? 'Processing…' : plan.cta}
                    </button>

                    {/* Pay Now — direct payment shortcut */}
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
                        className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 mb-5 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-wait
                          ${isGradient
                            ? 'bg-white/10 text-white border border-white/20 hover:bg-white/20'
                            : 'bg-transparent text-[#1a1a1a] border border-[#d0d0d0] hover:border-[#1a1a1a] hover:bg-[#fafafa]'
                          }
                        `}
                      >
                        {paying === plan.key + '_pay' ? (
                          <>
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeOpacity="0.25" /><path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" /></svg>
                            Processing…
                          </>
                        ) : (
                          <>
                            Pay Now
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                          </>
                        )}
                      </button>
                    )}

                    {/* Spacer for free plan so features align */}
                    {plan.key === 'litebite' && <div className="mb-5" />}

                    <ul className="space-y-2.5 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <CheckIcon color={isGradient ? '#a78bfa' : '#1a1a1a'} />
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

      {/* ── Feature Comparison Table ── */}
      <section className="py-16 md:py-24 bg-[#fafafa]">
        <div className="relative max-w-5xl mx-auto px-5 md:px-8">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <p className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-[#1a1a1a] mb-3">Compare Plans</p>
            <h2 className="text-2xl md:text-3xl font-semibold text-[#1a1a1a] tracking-tight mb-2" style={SERIF}>
              Everything included, across every plan
            </h2>
          </motion.div>

          <div className="bg-white rounded-2xl border border-[#e8e8e8] overflow-hidden shadow-[0_2px_20px_-4px_rgba(0,0,0,0.04)]">
            <div className="grid grid-cols-[1fr_60px_60px_60px] md:grid-cols-[1fr_85px_85px_85px] gap-2 px-6 py-3.5 bg-[#f7f7f7] border-b border-[#e8e8e8]">
              <span className="text-[0.55rem] md:text-[0.6rem] font-bold tracking-[0.15em] uppercase text-[#1a1a1a]">Feature</span>
              <span className="text-[0.55rem] md:text-[0.6rem] font-bold tracking-[0.15em] uppercase text-[#1a1a1a] text-center">Free</span>
              <span className="text-[0.55rem] md:text-[0.6rem] font-bold tracking-[0.15em] uppercase text-[#1a1a1a] text-center">Plus</span>
              <span className="text-[0.55rem] md:text-[0.6rem] font-bold tracking-[0.15em] uppercase text-[#1a1a1a] text-center">Premium</span>
            </div>
            {featureSections.map((section) => (
              <FeatureCategory key={section.category} section={section} />
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-16 md:py-24 bg-[#f7f7f7]">
        <div className="max-w-2xl mx-auto px-5 md:px-8">
          <motion.h2
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center text-2xl md:text-3xl font-semibold text-[#1a1a1a] tracking-tight mb-10"
            style={SERIF}
          >
            Frequently Asked Questions
          </motion.h2>
          <div className="space-y-2">
            {faqs.map((faq) => (
              <motion.details
                key={faq.q}
                initial={{ opacity: 0, y: 5 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-white rounded-lg border border-[#e8e8e8] overflow-hidden group"
              >
                <summary className="px-5 py-4 text-xs md:text-sm text-[#5a5a5a] font-medium cursor-pointer hover:text-[#1a1a1a] transition-colors list-none flex items-center justify-between">
                  {faq.q}
                  <svg className="w-3.5 h-3.5 text-[#ccc] group-open:rotate-180 transition-transform shrink-0 ml-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 9L12 15L18 9" />
                  </svg>
                </summary>
                <p className="px-5 pb-4 text-xs md:text-sm text-[#9a9a9a] leading-relaxed">{faq.a}</p>
              </motion.details>
            ))}
          </div>
        </div>
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mt-12"
        >
          <p className="text-[#9a9a9a] text-sm mb-2">Still have questions?</p>
          <button onClick={() => navigate('/contact')} className="text-[#1a1a1a] text-sm font-bold hover:underline">
            Contact us
          </button>
        </motion.div>
      </section>
    </div>
  );
}