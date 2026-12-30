import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Loader, ShieldCheck, AlertCircle, ArrowLeft, CreditCard, CheckCircle, XCircle, Crown, TrendingUp, Store, Calendar } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';

const SANS = { fontFamily: "'DM Sans', sans-serif" };
const SERIF = { fontFamily: "'Cormorant Garamond', serif" };

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PaymentPage() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const location = useLocation();
  const state = location.state;
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [status, setStatus] = useState('confirm');
  const [error, setError] = useState('');
  const [razorpayReady, setRazorpayReady] = useState(false);
  const rzpRef = useRef(null);

  useEffect(() => {
    if (!state?.orderRes) {
      navigate(`/admin/${slug}/subscription`, { replace: true });
      return;
    }
    if (state?.error) {
      setError(state.error);
      setStatus('error');
      return;
    }
  }, []);

  const openCheckout = async () => {
    if (!razorpayReady) {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError('Payment gateway failed to load. Please try again.');
        setStatus('error');
        return;
      }
      setRazorpayReady(true);
    }

    const { orderRes, billingCycle } = state;
    const plan = state.plan || {};
    const key = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T5oNNPbViL2gZi';

    const options = {
      key,
      amount: orderRes.amount,
      currency: orderRes.currency || 'INR',
      name: 'GoOrder',
      description: `GoOrder ${plan.name || ''} Plan — ${billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'} Subscription`,
      order_id: orderRes.order_id,
      handler: async function (response) {
        setStatus('verifying');
        try {
          const vRes = await api.verifyPayment({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          });
          if (!vRes) throw new Error('Payment verification failed');
          await api.upgradeSubscription(state.backendPlan?.id, billingCycle);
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
              billingCycle,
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
        ondismiss: () => setStatus('confirm'),
        confirm_close: true,
      },
      theme: { color: '#ff5e00' },
    };

    const rzp = new window.Razorpay(options);
    rzpRef.current = rzp;
    rzp.on('payment.failed', (r) => {
      navigate(`/admin/${slug}/payment/status`, {
        state: {
          status: 'failed',
          error: r.error?.description || 'Payment was declined by the bank. Please try again.',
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
  };

  if (!state?.orderRes) return null;

  const { orderRes, billingCycle } = state;
  const plan = state.plan || {};
  const amount = (orderRes.amount / 100).toFixed(2);
  const isAnnual = billingCycle === 'ANNUAL';

  const amountNum = Number(amount) || 0;
  const baseAmount = Math.round((amountNum / 1.18) * 100) / 100;
  const gstAmount = Math.round((amountNum - baseAmount) * 100) / 100;
  const fmt = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center gap-2.5 mb-1">
        <button onClick={() => navigate(`/admin/${slug}/subscription`)}
          className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
          style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
          <ArrowLeft className="w-3 h-3" /> Back to Plans
        </button>
      </div>

      <div className="max-w-lg mx-auto">
        {status === 'confirm' && (
          <div className="admin-card p-8 space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Confirm Payment</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--admin-text-muted)' }}>Review your order before proceeding</p>
            </div>

            <div className="p-5 rounded-2xl space-y-4"
              style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(160,82,45,0.04)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.08)'}` }}>
              <div className="flex items-center gap-3 pb-3" style={{ borderBottom: `1px solid var(--admin-divider)` }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)' }}>
                  {plan.name === 'DinePro' ? <Crown className="w-5 h-5" style={{ color: '#ff5e00' }} /> : <TrendingUp className="w-5 h-5" style={{ color: '#f59e0b' }} />}
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: 'var(--admin-text-primary)' }}>{plan.name || 'Plan'} — {isAnnual ? 'Annual' : 'Monthly'}</p>
                  <p className="text-xs" style={{ color: 'var(--admin-text-muted)' }}>GoOrder subscription</p>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span style={{ color: 'var(--admin-text-muted)' }}>Plan</span>
                  <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{plan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--admin-text-muted)' }}>Billing Cycle</span>
                  <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--admin-text-primary)' }}>
                    <Calendar className="w-3 h-3" style={{ color: 'var(--admin-text-muted)' }} />
                    {isAnnual ? 'Annual' : 'Monthly'}
                  </span>
                </div>
              </div>

              <div className="h-px" style={{ background: 'var(--admin-divider)' }} />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span style={{ color: 'var(--admin-text-muted)' }}>Plan Amount</span>
                  <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>₹{fmt(baseAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--admin-text-muted)' }}>GST (18%)</span>
                  <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>₹{fmt(gstAmount)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-base font-bold" style={{ color: 'var(--admin-text-primary)' }}>Total Amount</span>
                <span className="text-2xl font-bold" style={{ ...SERIF, color: isDark ? '#fff' : '#8b3a20' }}>₹{amount}</span>
              </div>
              {isAnnual && (
                <p className="text-xs text-right" style={{ color: '#22c55e' }}>Billed annually · Save up to 17%</p>
              )}
            </div>

            <div className="p-3 rounded-xl flex items-start gap-2.5"
              style={{ background: isDark ? 'rgba(255,94,0,0.06)' : 'rgba(255,94,0,0.08)', border: '1px solid rgba(255,94,0,0.12)' }}>
              <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#ff5e00' }} />
              <p className="text-xs leading-relaxed" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
                Secure payment via <strong style={{ color: 'var(--admin-text-primary)' }}>Razorpay</strong>. Your payment information is encrypted and secure.
              </p>
            </div>

            <button onClick={openCheckout}
              className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
              style={{ ...SANS, background: isDark ? 'linear-gradient(135deg, #555, #222)' : 'linear-gradient(135deg, #c0705a, #8b3a20)', color: '#fff' }}>
              <CreditCard className="w-4 h-4" /> Pay ₹{amount} Now
            </button>

            <p className="text-xs text-center" style={{ color: 'var(--admin-text-muted)' }}>
              By proceeding, you agree to our Terms of Service
            </p>
          </div>
        )}

        {status === 'verifying' && (
          <div className="admin-card p-10 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto"
              style={{ background: 'rgba(59,130,246,0.1)' }}>
              <Loader className="w-8 h-8 animate-spin" style={{ color: '#3b82f6' }} />
            </div>
            <div>
              <h2 className="text-xl font-bold" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>Verifying Payment</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--admin-text-muted)' }}>Confirming your payment with Razorpay...</p>
            </div>
            <div className="flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--admin-text-muted)' }}>
              <ShieldCheck className="w-3 h-3" /> Do not close this page
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="admin-card p-10 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto"
              style={{ background: 'rgba(239,68,68,0.1)' }}>
              <XCircle className="w-8 h-8" style={{ color: '#ef4444' }} />
            </div>
            <div>
              <h2 className="text-xl font-bold" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>Something Went Wrong</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--admin-text-muted)' }}>{error || 'Unable to process your request.'}</p>
            </div>
            <div className="flex gap-3 justify-center pt-2">
              <button onClick={() => navigate(`/admin/${slug}/subscription`)}
                className="px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ ...SANS, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.12)'}`, color: 'var(--admin-text-primary)' }}>
                Go Back
              </button>
              <button onClick={openCheckout}
                className="px-6 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-2 cursor-pointer"
                style={{ ...SANS, background: isDark ? 'linear-gradient(135deg, #555, #222)' : 'linear-gradient(135deg, #c0705a, #8b3a20)' }}>
                <CreditCard className="w-4 h-4" /> Try Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
