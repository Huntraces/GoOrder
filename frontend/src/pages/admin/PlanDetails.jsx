import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Crown, TrendingUp, Zap, Check, ArrowLeft, ChevronRight, Sparkles, ShieldCheck, Clock, Store, Mail, CreditCard, BadgeCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';

const SANS = { fontFamily: "'DM Sans', sans-serif" };
const SERIF = { fontFamily: "'Cormorant Garamond', serif" };

const GST_RATE = 0.18;
const parseNum = (p) => parseFloat(String(p || '').replace(/[^0-9.]/g, ''));
const fmtRupee = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
const gstBreakdown = (p) => {
  const base = parseNum(p);
  const total = Math.round(base * (1 + GST_RATE) * 100) / 100;
  const tax = Math.round((total - base) * 100) / 100;
  return { base, tax, total };
};

const PUBLIC_PLANS = [
  { key: 'litebite', name: 'LiteBite', color: '#94a3b8', icon: Zap, desc: 'Perfect for small cafés and food stalls just starting out.', priceMonthly: 'Free', priceAnnual: 'Free', features: ['Digital QR Menu', 'Easy setup in minutes', 'Instant updates anytime', 'Basic reporting'] },
  { key: 'smartserve', name: 'SmartServe', color: '#f59e0b', icon: TrendingUp, desc: 'For restaurants that want full digital ordering and management.', priceMonthly: '₹999', priceAnnual: '₹9,990', strikethroughPrice: '₹2,499', strikethroughPriceAnnual: '₹11,988', features: ['Menu, items & categories', 'Orders & KOT (Kitchen Order Tickets)', 'Staff & customer management', 'Payments & reports dashboard', 'Thermal printer integration'] },
  { key: 'dinepro', name: 'DinePro', color: '#ff5e00', icon: Crown, desc: 'Best for growing restaurants and multi-location businesses.', priceMonthly: '₹1,999', priceAnnual: '₹19,990', strikethroughPrice: '₹4,499', strikethroughPriceAnnual: '₹23,988', features: ['All SmartServe features', 'Reservations + table booking', 'Waiter request system', 'Exportable reports', 'Payment gateway integrations', 'Priority support'] },
  { key: 'chainmaster', name: 'ChainMaster', color: '#a855f7', icon: Crown, desc: 'Built for large restaurants, chains, and franchises.', priceMonthly: '₹4,999', priceAnnual: '₹49,990', strikethroughPrice: '₹10,999', strikethroughPriceAnnual: '₹59,988', features: ['All DinePro features', 'Multi-branch control panel', 'Delivery executive management', 'Expense tracking tools', 'Theme settings & customer-facing display', 'Dedicated success manager'] },
];

const savePercent = (strike, actual) => {
  const s = parseInt(strike.replace(/[^0-9]/g, ''));
  const a = parseInt(actual.replace(/[^0-9]/g, ''));
  if (!s || !a) return 0;
  return Math.round(((s - a) / s) * 100);
};

export default function PlanDetails() {
  const navigate = useNavigate();
  const { planKey } = useParams();
  const location = useLocation();
  const { currentUser, restaurant } = useApp();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const slug = currentUser?.restaurantSlug;

  const plan = PUBLIC_PLANS.find(p => p.key === planKey);
  const initialCycle = location.state?.billingCycle === 'annual' ? 'annual' : 'monthly';
  const [billingCycle, setBillingCycle] = useState(initialCycle);
  const [loading, setLoading] = useState(false);
  const [backendPlan, setBackendPlan] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [mobile, setMobile] = useState(restaurant?.mobile || '');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [agreedToPayment, setAgreedToPayment] = useState(false);
  const [savingMobile, setSavingMobile] = useState(false);

  useEffect(() => {
    if (!plan) { navigate(`/admin/${slug}/subscription`, { replace: true }); return; }
    api.getPlans().then(res => {
      const bp = res.plans?.find(p => p.key === planKey);
      if (bp) setBackendPlan(bp);
    }).catch(() => {});
    api.getMySubscription().then(res => {
      if (res?.subscription) setSubscription(res.subscription);
    }).catch(() => {});
  }, [planKey]);

  useEffect(() => {
    if (restaurant?.mobile) setMobile(restaurant.mobile);
  }, [restaurant?.mobile]);

  if (!plan) return null;

  const isAnnual = billingCycle === 'annual';
  const price = isAnnual ? plan.priceAnnual : plan.priceMonthly;
  const strikePrice = isAnnual ? plan.strikethroughPriceAnnual : plan.strikethroughPrice;
  const period = isAnnual ? '/year' : '/month';
  const Icon = plan.icon;
  const savings = savePercent(strikePrice, price);
  const saveAmt = strikePrice && price
    ? parseInt(strikePrice.replace(/[^0-9]/g, '')) - parseInt(price.replace(/[^0-9]/g, ''))
    : 0;

  const currentPlanName = subscription?.plan?.name || subscription?.planType || 'Free';
  const currentPlanKey = subscription?.plan?.key || subscription?.planType?.toLowerCase() || 'free';
  const needsMobile = !restaurant?.mobile;
  const isMobileValid = !needsMobile || (mobile && /^[0-9]{10}$/.test(mobile));
  const canProceed = !!backendPlan?.id && agreedToTerms && agreedToPayment && isMobileValid;
  const gst = gstBreakdown(price);

  const handleProceed = async () => {
    if (!backendPlan?.id || !agreedToTerms || !agreedToPayment) return;
    setLoading(true);
    try {
      if (!restaurant?.mobile && mobile) {
        setSavingMobile(true);
        await api.updateRestaurant(slug, { mobile, name: restaurant?.name || currentUser?.restaurantName || slug });
        setSavingMobile(false);
      }
      const basePrice = isAnnual ? backendPlan.priceAnnual : backendPlan.priceMonthly;
      const amountPaise = Math.round(Number(basePrice) * (1 + GST_RATE) * 100);
      const orderRes = await api.createPaymentOrder(amountPaise, backendPlan.id, billingCycle.toUpperCase());
      if (!orderRes?.order_id) throw new Error('Failed to create payment order');

      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = () => reject(new Error('Failed to load payment gateway'));
          document.body.appendChild(s);
        });
      }

      const key = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T5oNNPbViL2gZi';
      const bc = billingCycle.toUpperCase();

      const options = {
        key,
        amount: orderRes.amount,
        currency: orderRes.currency || 'INR',
        name: 'GoOrder',
        description: `GoOrder ${plan.name} Plan — ${bc === 'ANNUAL' ? 'Annual' : 'Monthly'} Subscription`,
        order_id: orderRes.order_id,
        handler: async function (response) {
          try {
            const vRes = await api.verifyPayment({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (!vRes) throw new Error('Payment verification failed');
            await api.upgradeSubscription(backendPlan.id, bc);
            window.dispatchEvent(new CustomEvent('subscription-updated'));
            navigate(`/admin/${slug}/payment/status`, {
              state: {
                status: 'success',
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                encryptedPaymentId: vRes.encryptedPaymentId,
                invoiceNumber: vRes.invoiceNumber,
                invoiceId: vRes.invoiceId,
                planName: plan.name,
                amount: (orderRes.amount / 100).toFixed(2),
                billingCycle: bc,
              },
            });
          } catch (err) {
            navigate(`/admin/${slug}/payment/status`, {
              state: {
                status: 'verification_failed',
                error: err.message,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                planName: plan.name,
                planKey: plan.key,
                amount: (orderRes.amount / 100).toFixed(2),
              },
            });
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
          confirm_close: true,
        },
        theme: { color: '#ff5e00' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (r) => {
        navigate(`/admin/${slug}/payment/status`, {
          state: {
            status: 'failed',
            error: r.error?.description || 'Payment was declined.',
            code: r.error?.code,
            razorpayPaymentId: r.error?.metadata?.payment_id,
            razorpayOrderId: orderRes.order_id,
            planName: plan.name,
            planKey: plan.key,
            amount: (orderRes.amount / 100).toFixed(2),
          },
        });
      });
      rzp.open();
    } catch (err) {
      setLoading(false);
      navigate(`/admin/${slug}/payment/status`, {
        state: { status: 'error', error: err.message, planName: plan.name, planKey: plan.key },
      });
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <button onClick={() => navigate(`/admin/${slug}/subscription`)}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
              <ArrowLeft className="w-3 h-3" /> Back to Plans
            </button>
          </div>
          <h1 className="text-3xl font-bold tracking-wide" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>
            Upgrade to {plan.name}
          </h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
            Review plan details and confirm your upgrade
          </p>
        </div>
      </div>

      <div className="admin-card p-5">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="flex items-center gap-4 flex-1">
            <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-lg"
              style={{ background: 'transparent' }}>
              {restaurant?.logo ? (
                <img src={restaurant.logo} alt="" className="w-full h-full object-cover" />
              ) : (
                (restaurant?.name || currentUser?.restaurantName || slug || 'G')?.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold truncate" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>{restaurant?.name || currentUser?.restaurantName || slug}</p>
              <p className="text-xs truncate mt-0.5" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>{currentUser?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:border-l sm:pl-6"
            style={{ borderColor: 'var(--admin-divider)' }}>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>Current Plan</p>
              <p className="text-sm font-bold mt-0.5" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>{currentPlanName}</p>
            </div>
            <div className="hidden sm:block w-12 text-center">
              <ArrowLeft className="w-4 h-4 rotate-180" style={{ color: 'var(--admin-text-muted)' }} />
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>Upgrading To</p>
              <p className="text-sm font-bold mt-0.5" style={{ ...SANS, color: plan.color }}>{plan.name}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="admin-card p-5 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
          <BadgeCheck className="w-3.5 h-3.5" /> Confirm Your Information
        </h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>Restaurant</p>
            <p className="text-sm font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant?.name || currentUser?.restaurantName || slug}</p>
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>Email</p>
            <p className="text-sm font-bold" style={{ color: 'var(--admin-text-primary)' }}>{currentUser?.email}</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>Mobile Number</p>
          {restaurant?.mobile ? (
            <p className="text-sm font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant.mobile}</p>
          ) : (
            <div>
              <input type="tel" value={mobile} onChange={e => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                placeholder="Enter 10-digit mobile number"
                className="rounded-lg py-2 px-3 text-sm focus:outline-none transition-all w-60"
                style={{ ...SANS, background: 'var(--admin-input-bg)', border: `1px solid ${mobile && !isMobileValid ? '#ef4444' : 'var(--admin-input-border)'}`, color: 'var(--admin-text-primary)' }} />
              {needsMobile && mobile && !isMobileValid && (
                <p className="text-[11px] mt-1" style={{ color: '#ef4444' }}>Please enter a valid 10-digit mobile number</p>
              )}
            </div>
          )}
        </div>
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={agreedToTerms} onChange={e => setAgreedToTerms(e.target.checked)}
            className="mt-0.5 w-4 h-4 cursor-pointer accent-[#ff5e00]"
            style={{ filter: agreedToTerms ? 'hue-rotate(0deg)' : 'none' }} />
          <p className="text-[11px] leading-relaxed" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
            By checking this box, you confirm that you have read and agree to the{' '}
            <a href="http://localhost:5173/terms.html" target="_blank" rel="noopener noreferrer" className="font-bold underline cursor-pointer" style={{ color: '#ff5e00' }}>GoOrder Terms and Conditions</a>,{' '}
            <a href="http://localhost:5173/privacy.html" target="_blank" rel="noopener noreferrer" className="font-bold underline cursor-pointer" style={{ color: '#ff5e00' }}>Privacy Policy</a>, and{' '}
            <a href="http://localhost:5173/disclaimer.html" target="_blank" rel="noopener noreferrer" className="font-bold underline cursor-pointer" style={{ color: '#ff5e00' }}>Disclaimer</a>.
            You confirm that you are the owner of the restaurant account or are duly authorised to act on behalf of the restaurant business, and that the information provided is accurate and complete.
          </p>
        </label>
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={agreedToPayment} onChange={e => setAgreedToPayment(e.target.checked)}
            className="mt-0.5 w-4 h-4 cursor-pointer accent-[#ff5e00]"
            style={{ filter: agreedToPayment ? 'hue-rotate(0deg)' : 'none' }} />
          <p className="text-[11px] leading-relaxed" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
            You authorise GoOrder to process payment for the selected subscription or services and acknowledge that applicable fees, taxes, and charges may apply, as described in our{' '}
            <a href="http://localhost:5173/refund.html" target="_blank" rel="noopener noreferrer" className="font-bold underline cursor-pointer" style={{ color: '#ff5e00' }}>Refund Policy</a>.
            You also agree that GoOrder may contact you regarding your account, billing, subscription, and other service-related communications.
          </p>
        </label>
      </div>

      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-3 space-y-6">
          <div className="admin-card p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: `${plan.color}18`, border: `1px solid ${plan.color}33` }}>
                <Icon className="w-5 h-5" style={{ color: plan.color }} />
              </div>
              <div>
                <h2 className="text-xl font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>{plan.name}</h2>
                <p className="text-xs mt-0.5" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>{plan.desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl p-1" style={{
              background: 'var(--admin-card-bg)',
              border: '1px solid var(--admin-card-border)',
              boxShadow: 'var(--admin-card-shadow)',
            }}>
              <button onClick={() => setBillingCycle('monthly')}
                className="flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
                style={{
                  ...SANS,
                  background: billingCycle === 'monthly'
                    ? `linear-gradient(135deg, ${isDark ? '#b87040' : '#c0705a'}, ${isDark ? '#8b4513' : '#8b3a20'})`
                    : 'transparent',
                  color: billingCycle === 'monthly' ? '#fff' : 'var(--admin-text-muted)',
                  boxShadow: billingCycle === 'monthly' ? `0 2px 8px ${isDark ? 'rgba(0,0,0,0.4)' : 'rgba(139,58,32,0.2)'}` : 'none',
                }}>
                Monthly
              </button>
              <button onClick={() => setBillingCycle('annual')}
                className="flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                style={{
                  ...SANS,
                  background: billingCycle === 'annual'
                    ? `linear-gradient(135deg, ${isDark ? '#b87040' : '#c0705a'}, ${isDark ? '#8b4513' : '#8b3a20'})`
                    : 'transparent',
                  color: billingCycle === 'annual' ? '#fff' : 'var(--admin-text-muted)',
                  boxShadow: billingCycle === 'annual' ? `0 2px 8px ${isDark ? 'rgba(0,0,0,0.4)' : 'rgba(139,58,32,0.2)'}` : 'none',
                }}>
                Annual
                {savings > 0 && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(34,197,94,0.12)', color: '#22c55e' }}>Save {savings}%</span>
                )}
              </button>
            </div>

            <div className="p-5 rounded-xl" style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(160,82,45,0.04)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.08)'}` }}>
              <div className="flex items-baseline gap-3">
                {strikePrice && (
                  <span className="line-through text-lg" style={{ color: 'var(--admin-text-muted)' }}>{strikePrice}</span>
                )}
                <span className="text-4xl font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>{price}</span>
                <span className="text-sm" style={{ color: 'var(--admin-text-muted)' }}>{period}</span>
              </div>
              {savings > 0 && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ background: 'rgba(34,197,94,0.1)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.2)' }}>
                  <Sparkles className="w-3 h-3" /> You save {savings}% — ₹{isAnnual ? (saveAmt * 12).toLocaleString('en-IN') + '/year' : saveAmt.toLocaleString('en-IN') + '/month'}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
                <Check className="w-3 h-3 inline mr-1.5" style={{ color: plan.color }} />
                What's Included
              </h3>
              {plan.features.map((feat, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ background: `${plan.color}18` }}>
                    <Check className="w-3 h-3" style={{ color: plan.color }} />
                  </div>
                  <span className="text-sm" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="admin-card p-6 sticky" style={{ top: '6rem' }}>
            <h3 className="text-lg font-bold mb-4" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Order Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span>Account</span>
                <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant?.name || slug}</span>
              </div>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span>Plan</span>
                <span className="font-bold" style={{ color: plan.color }}>{plan.name}</span>
              </div>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span>Billing</span>
                <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{isAnnual ? 'Annual' : 'Monthly'}</span>
              </div>
              <div className="h-px" style={{ background: 'var(--admin-divider)' }} />
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span>Plan Amount</span>
                <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{price}</span>
              </div>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span>GST (18%)</span>
                <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>₹{fmtRupee(gst.tax)}</span>
              </div>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-muted)' }}>
                <span className="text-base font-bold" style={{ color: 'var(--admin-text-primary)' }}>Total</span>
                <span className="text-xl font-bold" style={{ color: plan.color }}>₹{fmtRupee(gst.total)}</span>
              </div>
            </div>

            {savings > 0 && (
              <div className="mt-3 p-3 rounded-xl flex items-start gap-2.5"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)' }}>
                <Sparkles className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#22c55e' }} />
                <p className="text-xs leading-relaxed" style={{ ...SANS, color: '#22c55e' }}>
                  {isAnnual
                    ? <>You're saving <strong>₹{saveAmt.toLocaleString('en-IN')}/month</strong> — that's <strong>₹{(saveAmt * 12).toLocaleString('en-IN')}/year</strong> with annual billing!</>
                    : <>You're saving <strong>₹{saveAmt.toLocaleString('en-IN')}</strong> on this plan!</>
                  }
                </p>
              </div>
            )}

            <div className="mt-4 p-3 rounded-xl flex items-start gap-2.5"
              style={{ background: isDark ? 'rgba(255,94,0,0.06)' : 'rgba(255,94,0,0.08)', border: '1px solid rgba(255,94,0,0.12)' }}>
              <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#ff5e00' }} />
              <p className="text-xs leading-relaxed" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
                Secure payment via <strong style={{ color: 'var(--admin-text-primary)' }}>Razorpay</strong>. Your payment information is encrypted and secure.
              </p>
            </div>

            <button onClick={handleProceed} disabled={loading || !canProceed}
              className="w-full mt-5 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                ...SANS,
                background: loading ? (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(160,82,45,0.3)') : (isDark ? 'linear-gradient(135deg, #555, #222)' : 'linear-gradient(135deg, #c0705a, #8b3a20)'),
                color: loading ? 'var(--admin-text-muted)' : '#fff',
              }}>
              {loading ? (
                <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>Proceed to Payment <ChevronRight className="w-4 h-4" /></>
              )}
            </button>

            <div className="mt-4 flex items-center gap-2 justify-center text-xs" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
              <Clock className="w-3 h-3" /> Your subscription activates immediately after payment
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
