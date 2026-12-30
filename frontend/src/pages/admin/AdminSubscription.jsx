import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CreditCard, Crown, Zap, Clock, AlertTriangle, ArrowUpRight, ArrowDownRight,
  FileText, Receipt, Calendar, DollarSign, Loader2, RefreshCw, ExternalLink,
  TrendingUp, HelpCircle, Timer, Check, X, Download
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

const PLAN_META = {
  FREE: { name: 'LiteBite', color: '#94a3b8', icon: Zap, key: 'litebite' },
  SMARTSERVE: { name: 'SmartServe', color: '#f59e0b', icon: TrendingUp, key: 'smartserve' },
  DINEPRO: { name: 'DinePro', color: '#ff5e00', icon: Crown, key: 'dinepro' },
};

const STATUS_STYLES = {
  ACTIVE: { label: 'Active', color: '#22c55e', bg: 'rgba(34,197,94,0.12)' },
  TRIAL: { label: 'Trial', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
  FREE: { label: 'Free', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
  GRACE: { label: 'Grace', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  PAST_DUE: { label: 'Past Due', color: '#f97316', bg: 'rgba(249,115,22,0.12)' },
  RESTRICTED: { label: 'Restricted', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  EXPIRED: { label: 'Expired', color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
  CANCELLED: { label: 'Cancelled', color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
  SUSPENDED: { label: 'Suspended', color: '#dc2626', bg: 'rgba(220,38,38,0.12)' },
  DELETED: { label: 'Deleted', color: '#991b1b', bg: 'rgba(153,27,27,0.12)' },
};

const PUBLIC_PLANS = [
  {
    key: 'litebite', name: 'LiteBite', desc: 'Perfect for small cafés and food stalls just starting out. One-time experience — limited time valid*',
    priceMonthly: 'Free', priceAnnual: 'Free',
    strikethroughPrice: '₹499', strikethroughPriceAnnual: '₹5,988', saveLabel: 'Save ₹499/month*',
    periodMonthly: '', periodAnnual: '',
    cta: 'Free', features: ['Digital QR Menu', 'Easy setup in minutes', 'Instant updates anytime', 'Basic reporting'],
  },
  {
    key: 'smartserve', name: 'SmartServe', desc: 'For restaurants that want full digital ordering and management.',
    priceMonthly: '₹999', priceAnnual: '₹9,990',
    strikethroughPrice: '₹2,499', strikethroughPriceAnnual: '₹11,988', saveLabel: 'Save ₹1,499/month*',
    saveLabelAnnual: 'Save ₹1,998/year', periodMonthly: 'per month', periodAnnual: 'year',
    popular: true, cta: 'Upgrade to SmartServe',
    features: ['Menu, items & categories', 'Orders & KOT (Kitchen Order Tickets)', 'Staff & customer management', 'Payments & reports dashboard', 'Thermal printer integration'],
  },
  {
    key: 'dinepro', name: 'DinePro', desc: 'Best for growing restaurants and multi-location businesses.',
    priceMonthly: '₹1,999', priceAnnual: '₹19,990',
    strikethroughPrice: '₹4,499', strikethroughPriceAnnual: '₹23,988', saveLabel: 'Save ₹2,499/month*',
    saveLabelAnnual: 'Save ₹3,998/year', periodMonthly: 'per month', periodAnnual: 'year',
    cta: 'Upgrade to DinePro',
    features: ['All SmartServe features', 'Reservations + table booking', 'Waiter request system', 'Exportable reports', 'Payment gateway integrations', 'Priority support'],
  },
  {
    key: 'chainmaster', name: 'ChainMaster', desc: 'Built for large restaurants, chains, and franchises.',
    priceMonthly: '₹4,999', priceAnnual: '₹49,990',
    strikethroughPrice: '₹10,999', strikethroughPriceAnnual: '₹59,988', saveLabel: 'Save ₹5,999/month*',
    saveLabelAnnual: 'Save ₹9,998/year', periodMonthly: 'per month', periodAnnual: 'year',
    gradient: true, cta: 'Contact Sales',
    features: ['All DinePro features', 'Multi-branch control panel', 'Delivery executive management', 'Expense tracking tools', 'Theme settings & customer-facing display', 'Dedicated success manager'],
  },
];

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function useCountdown(targetDate) {
  const [remaining, setRemaining] = useState(null);
  useEffect(() => {
    if (!targetDate) { setRemaining(null); return; }
    const update = () => {
      const diff = new Date(targetDate) - Date.now();
      if (diff <= 0) { setRemaining({ days: 0, hours: 0, minutes: 0 }); return; }
      setRemaining({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
      });
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [targetDate]);
  return remaining;
}

function CheckIcon({ color }) {
  if (!color) color = 'var(--admin-accent)';
  return <Check className="w-4 h-4 shrink-0" style={{ color, strokeWidth: 2.5 }} />;
}

export default function AdminSubscription() {
  const navigate = useNavigate();
  const { restaurant } = useApp();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [sub, setSub] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [actionLoading, setActionLoading] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const skeletonTimer = useRef(null);

  const fetchAll = async () => {
    setError(null);
    setLoading(true);
    setShowSkeleton(false);
    clearTimeout(skeletonTimer.current);
    skeletonTimer.current = setTimeout(() => setShowSkeleton(true), 200);
    try {
      const [subRes, invRes, payRes, histRes] = await Promise.all([
        api.getMySubscription().catch(() => ({ subscription: null })),
        api.getMyInvoices().catch(() => ({ invoices: [] })),
        api.getMyPayments().catch(() => ({ payments: [] })),
        api.getMyHistory().catch(() => ({ history: [] })),
      ]);
      setSub(subRes.subscription);
      setInvoices(invRes.invoices || []);
      setPayments(payRes.payments || []);
      setHistory(histRes.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      clearTimeout(skeletonTimer.current);
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); return () => clearTimeout(skeletonTimer.current); }, []);

  const [downloadingInvoice, setDownloadingInvoice] = useState(null);

  const handleDownloadInvoice = async (invoiceId) => {
    setDownloadingInvoice(invoiceId);
    try {
      const { blob, filename } = await api.downloadInvoice(invoiceId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Failed to download receipt');
    } finally {
      setDownloadingInvoice(null);
    }
  };

  const planMeta = PLAN_META[sub?.planType] || PLAN_META.FREE;
  const PlanIcon = planMeta.icon;
  const statusStyle = STATUS_STYLES[sub?.status] || STATUS_STYLES.ACTIVE;
  const canReactivate = sub?.status === 'CANCELLED' || sub?.status === 'EXPIRED' || sub?.status === 'GRACE' || sub?.status === 'PAST_DUE' || sub?.status === 'RESTRICTED';

  const countdownDate = sub?.trialEndsAt || sub?.currentPeriodEnd || sub?.graceEndsAt;
  const countdown = useCountdown(countdownDate);
  const isCountdownUrgent = countdown && countdown.days <= 3 && sub?.status !== 'FREE';

  const handleReactivate = async () => {
    setActionLoading('reactivate');
    try {
      await api.reactivateSubscription();
      await fetchAll();
      window.dispatchEvent(new CustomEvent('subscription-updated'));
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpgrade = async (planKey) => {
    if (planKey === 'chainmaster') { navigate('/contact'); return; }
    setActionLoading(planKey);
    try {
      if (planKey === 'litebite') {
        if (sub?.planType === 'SMARTSERVE' || sub?.planType === 'DINEPRO') {
          const backendPlans = await api.getPlans();
          const target = backendPlans.plans.find(p => p.key === 'free');
          if (target) await api.downgradeSubscription(target.id);
        }
        await fetchAll();
        window.dispatchEvent(new CustomEvent('subscription-updated'));
        setActionLoading(null);
        return;
      }

      navigate(`/admin/${restaurant?.slug}/upgrade/${planKey}`, { state: { billingCycle } });
      setActionLoading(null);
      return;
    } catch (err) {
      setError(err.message);
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-10 pb-12">
      <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}.skeleton-shimmer{animation:shimmer 1.5s ease-in-out infinite;background-size:200% 100%}`}</style>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)'}}>Subscription & Billing</h1>
            {sub && (
              <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                style={{ background: statusStyle.bg, color: statusStyle.color, border: `1px solid ${statusStyle.color}33` }}>
                {statusStyle.label}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)'}}>
            Manage your plan, invoices & payments
          </p>
        </div>
        <div className="flex gap-2">
          {canReactivate && (
            <motion.button
              onClick={handleReactivate}
              disabled={actionLoading === 'reactivate'}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{ border: '1px solid rgba(34,197,94,0.2)', color: '#22c55e', background: 'rgba(34,197,94,0.06)' }}>
              {actionLoading === 'reactivate' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {actionLoading === 'reactivate' ? 'Reactivating...' : 'Reactivate'}
            </motion.button>
          )}
        </div>
      </div>

      {loading && showSkeleton ? (
        <div className="space-y-10 pb-12">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-9 w-56 rounded-lg         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
            <div className="h-5 w-14 rounded-full         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 admin-card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-32 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  <div className="h-3 w-24 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                </div>
              </div>
              <div className="h-8 w-36 rounded mb-6         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-5" style={{ borderTop: '1px solid var(--admin-divider)' }}>
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-3 w-20 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                    <div className="h-4 w-24 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="admin-card p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-4 w-24 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                    <div className="h-3 w-16 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="admin-card p-6 rounded-2xl">
                <div className="space-y-3 mb-4">
                  <div className="h-4 w-16 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  <div className="h-5 w-28 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  <div className="h-3 w-48 rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                </div>
                <div className="h-7 w-32 rounded mb-5         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                <div className="h-11 w-full rounded-xl mb-5         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                <div className="space-y-2.5">
                  {[...Array(4)].map((_, j) => (
                    <div key={j} className="h-4 w-full rounded         skeleton-shimmer" style={{ background: isDark ? 'linear-gradient(90deg,rgba(255,255,255,0.04) 0,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 100%)' : 'linear-gradient(90deg,rgba(160,82,45,0.06) 0,rgba(160,82,45,0.14) 50%,rgba(160,82,45,0.06) 100%)' }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : error && !sub ? (
        <div className="admin-card p-8 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto mb-3" style={{ color: '#f59e0b' }} />
          <p className="text-sm font-bold mb-1" style={{ color: 'var(--admin-text-primary)' }}>Could not load subscription data</p>
          <p className="text-xs mb-4" style={{ color: 'var(--admin-text-muted)' }}>{error}</p>
          <button onClick={fetchAll} className="admin-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">Retry</button>
        </div>
      ) : (
        <>
          {error && sub && (
            <div className="admin-card p-4 flex items-start gap-3"
              style={{ borderColor: 'rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.06)' }}>
              <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" style={{ color: '#ef4444' }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: '#ef4444' }}>Something went wrong</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'rgba(239,68,68,0.7)' }}>{error}</p>
              </div>
              <button onClick={() => setError(null)}
                className="text-[10px] font-bold shrink-0 cursor-pointer"
                style={{ color: 'var(--admin-text-muted)' }}>
                Dismiss
              </button>
            </div>
          )}
          {/* Current Plan Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 admin-card p-6 relative overflow-hidden">
              <div style={{
                position: 'absolute', top: '-40%', right: '-10%', width: 200, height: 200, borderRadius: '50%',
                background: isDark ? 'rgba(255,94,0,0.05)' : 'rgba(255,94,0,0.06)',
                pointerEvents: 'none',
              }} />
              <div className="flex items-start justify-between relative">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center">
                      <PlanIcon className="w-6 h-6" style={{ color: planMeta.color }} />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold" style={{...SERIF, color: 'var(--admin-text-primary)'}}>
                        {planMeta.name}
                      </h2>
                      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: planMeta.color }}>
                        {sub?.planType} · {sub?.planType === 'FREE' ? '3 DAYS' : sub?.billingCycle || 'MONTHLY'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black" style={{...SERIF, color: 'var(--admin-text-primary)'}}>
                      {sub?.planType === 'SMARTSERVE' ? (sub?.billingCycle === 'ANNUAL' ? '₹9,990' : '₹999') : sub?.planType === 'DINEPRO' ? (sub?.billingCycle === 'ANNUAL' ? '₹19,990' : '₹1,999') : 'Free'}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: 'var(--admin-text-muted)' }}>
                      {sub?.planType === 'FREE' ? '/3 days' : `/${sub?.billingCycle === 'ANNUAL' ? 'yr' : 'mo'}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-5" style={{ borderTop: '1px solid var(--admin-divider)' }}>
                {[
                  { label: 'Current Period Start', value: formatDate(sub?.currentPeriodStart), icon: Calendar },
                  { label: 'Next Billing Date', value: formatDate(sub?.currentPeriodEnd), icon: Clock },
                  { label: 'Trial Ends', value: formatDate(sub?.trialEndsAt), icon: Clock },
                  { label: 'Grace Period Ends', value: formatDate(sub?.graceEndsAt), icon: AlertTriangle },
                ].map((d, i) => {
                  const DIcon = d.icon;
                  const isUrgent = d.label === 'Next Billing Date' && sub?.status === 'PAST_DUE';
                  return (
                    <div key={i}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <DIcon className="w-3 h-3" style={{ color: isUrgent ? '#ef4444' : 'var(--admin-text-muted)' }} />
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: isUrgent ? '#ef4444' : 'var(--admin-text-muted)' }}>
                          {d.label}
                        </p>
                      </div>
                      <p className="text-xs font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                        {d.value === '—' ? <span style={{ color: 'var(--admin-text-muted)' }}>N/A</span> : d.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              {sub?.pendingDowngradePlanId && (
                <div className="mt-4 p-3 rounded-xl flex items-center gap-2.5"
                  style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.15)' }}>
                  <ArrowDownRight className="w-4 h-4" style={{ color: '#f59e0b' }} />
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: '#f59e0b' }}>Scheduled Downgrade</p>
                    <p className="text-[9px]" style={{ color: 'rgba(245,158,11,0.7)' }}>
                      Will take effect at next billing: {formatDate(sub.currentPeriodEnd)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {countdown && countdownDate && sub?.planType !== 'FREE' && (
                <div className="admin-card p-4 flex items-center gap-3"
                  style={{ borderColor: isCountdownUrgent ? 'rgba(239,68,68,0.25)' : 'rgba(245,158,11,0.2)' }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: isCountdownUrgent ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)' }}>
                    <Timer className="w-4 h-4" style={{ color: isCountdownUrgent ? '#ef4444' : '#f59e0b' }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: isCountdownUrgent ? '#ef4444' : '#f59e0b' }}>
                      {countdown.days}d {countdown.hours}h {countdown.minutes}m
                    </p>
                    <p className="text-[9px] font-bold uppercase tracking-wider mt-0.5" style={{ color: 'var(--admin-text-muted)' }}>
                      {sub?.trialEndsAt && sub?.status === 'TRIAL' ? 'Trial Remaining' : 'Plan Remaining'}
                    </p>
                  </div>
                </div>
              )}
              {[
                { label: 'Total Paid', value: `₹${payments.filter(p => p.status === 'SUCCESS').reduce((s, p) => s + p.amount, 0).toLocaleString()}`, icon: DollarSign, color: '#22c55e' },
                { label: 'Invoices', value: `${invoices.length} total`, icon: FileText, color: '#3b82f6' },
              ].map((s, i) => {
                const SIcon = s.icon;
                return (
                  <div key={i} className="admin-card p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: `${s.color}12`, border: `1px solid ${s.color}18` }}>
                      <SIcon className="w-4 h-4" style={{ color: s.color }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: 'var(--admin-text-primary)' }}>{s.value}</p>
                      <p className="text-[9px] font-bold uppercase tracking-wider mt-0.5" style={{ color: 'var(--admin-text-muted)' }}>{s.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Plan Cards — exact same design as public pricing */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-bold text-lg" style={{...SERIF, color: 'var(--admin-text-primary)'}}>
                  {sub?.planType === 'FREE' ? 'Choose Your Plan' : 'Explore Plans'}
                </h3>
                <p className="text-[10px] mt-0.5" style={{...SANS, color: 'var(--admin-text-muted)'}}>
                  * Prices exclude GST — 18% GST is added at checkout
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl p-1" style={{
                background: 'var(--admin-card-bg)',
                border: '1px solid var(--admin-card-border)',
                boxShadow: 'var(--admin-card-shadow)',
              }}>
                <button onClick={() => setBillingCycle('monthly')}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{
                    background: billingCycle === 'monthly'
                      ? `linear-gradient(135deg, ${isDark ? '#b87040' : '#c0705a'}, ${isDark ? '#8b4513' : '#8b3a20'})`
                      : 'transparent',
                    color: billingCycle === 'monthly' ? '#fff' : 'var(--admin-text-muted)',
                    boxShadow: billingCycle === 'monthly' ? `0 2px 8px ${isDark ? 'rgba(0,0,0,0.4)' : 'rgba(139,58,32,0.2)'}` : 'none',
                  }}>
                  Monthly
                </button>
                <button onClick={() => setBillingCycle('annual')}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                  style={{
                    background: billingCycle === 'annual'
                      ? `linear-gradient(135deg, ${isDark ? '#b87040' : '#c0705a'}, ${isDark ? '#8b4513' : '#8b3a20'})`
                      : 'transparent',
                    color: billingCycle === 'annual' ? '#fff' : 'var(--admin-text-muted)',
                    boxShadow: billingCycle === 'annual' ? `0 2px 8px ${isDark ? 'rgba(0,0,0,0.4)' : 'rgba(139,58,32,0.2)'}` : 'none',
                  }}>
                  Annual
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(34,197,94,0.12)', color: '#22c55e' }}>Save up to 17%</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {PUBLIC_PLANS.map((plan, idx) => {
                const isGradient = plan.gradient;
                const isPopular = plan.popular;
                const price = billingCycle === 'monthly' ? plan.priceMonthly : plan.priceAnnual;
                const period = billingCycle === 'monthly' ? plan.periodMonthly : plan.periodAnnual;
                const isCurrent = sub && plan.key === planMeta.key && (!sub.billingCycle || sub.billingCycle.toLowerCase() === billingCycle);

                return (
                  <motion.div
                    key={plan.key}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.07 }}
                    className="relative flex flex-col rounded-2xl overflow-hidden border transition-shadow duration-300"
                    style={{
                      background: isGradient
                        ? `linear-gradient(135deg, ${isDark ? '#1a0802' : '#2a0f04'} 0%, ${isDark ? '#7a3018' : '#a05028'} 50%, ${isDark ? '#0a0402' : '#120804'} 100%)`
                        : 'var(--admin-card-bg)',
                      borderColor: isCurrent
                        ? '#ff5e00'
                        : isGradient
                        ? 'transparent'
                        : isPopular
                        ? (isDark ? '#e8b080' : '#8b3a20')
                        : 'var(--admin-card-border)',
                      boxShadow: isGradient
                        ? `0 8px 32px ${isDark ? 'rgba(0,0,0,0.6)' : 'rgba(80,30,5,0.2)'}`
                        : isCurrent
                        ? '0 0 0 2px #ff5e00, 0 8px 24px rgba(255,94,0,0.15)'
                        : isPopular
                        ? isDark ? '0 0 0 1px rgba(232,176,128,0.3),0 8px 24px rgba(0,0,0,0.3)' : '0 0 0 1px #8b3a20, 0 8px 30px -6px rgba(139,58,32,0.15)'
                        : 'var(--admin-card-shadow)',
                    }}
                  >
                    {isGradient && (
                      <>
                        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, rgba(255,200,150,0.1) 0%, transparent 50%, rgba(255,150,80,0.05) 100%)' }} />
                        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-200/20 to-transparent pointer-events-none" />
                        <div className="absolute -top-10 -right-10 w-40 h-40" style={{ background: isDark ? 'rgba(200,120,60,0.15)' : 'rgba(200,100,40,0.15)', borderRadius: '50%', filter: 'blur(40px)' }} />
                        <div className="absolute -bottom-10 -left-10 w-40 h-40" style={{ background: isDark ? 'rgba(180,80,40,0.12)' : 'rgba(180,80,30,0.12)', borderRadius: '50%', filter: 'blur(40px)' }} />
                      </>
                    )}

                    <div className="relative z-10 p-6 flex flex-col flex-1">
                      <div className="mb-4">
                        {isCurrent && (
                          <span className="text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-2 inline-block"
                            style={{ background: 'rgba(255,94,0,0.12)', color: '#ff5e00' }}>
                            Current Plan
                          </span>
                        )}
                        <h3 className="text-lg font-bold mb-1" style={{...SERIF, color: isGradient ? '#fff' : (isDark ? 'rgba(240,210,180,0.95)' : 'rgba(55,25,8,0.95)')}}>
                          {plan.name}
                        </h3>
                        <p className="text-xs leading-relaxed" style={{ color: isGradient ? 'rgba(255,255,255,0.6)' : (isDark ? 'rgba(200,155,115,0.6)' : 'rgba(120,70,40,0.6)') }}>
                          {plan.desc}
                        </p>
                      </div>

                      <div className="mb-5">
                        {isGradient ? (
                          <div className="space-y-1">
                            <span className="text-3xl font-bold tracking-tight" style={{...SERIF, color: '#fff'}}>
                              Custom
                            </span>
                            <p className="text-[11px] font-medium" style={{ color: 'rgba(255,255,255,0.6)' }}>
                              Tailored pricing for your scale
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-end gap-2">
                              {(billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                              <span className="text-lg line-through" style={{...SERIF, color: isDark ? 'rgba(200,155,115,0.35)' : 'rgba(160,82,45,0.35)'}}>
                                {billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice}
                              </span>
                              )}
                              <span className="text-3xl font-bold tracking-tight" style={{...SERIF, color: isDark ? 'rgba(240,210,180,0.95)' : 'rgba(55,25,8,0.95)'}}>
                                {price}
                              </span>
                              {period && (
                                <span className="text-xs mb-1" style={{ color: isDark ? 'rgba(200,155,115,0.5)' : 'rgba(120,70,40,0.5)'}}>
                                  /{period}
                                </span>
                              )}
                            </div>
                            {(billingCycle === 'annual' ? plan.strikethroughPriceAnnual : plan.strikethroughPrice) && (
                              <p className="text-[11px] mt-1 font-medium" style={{ color: '#22c55e' }}>
                                {billingCycle === 'annual' ? (plan.saveLabelAnnual || plan.saveLabel) : plan.saveLabel}
                              </p>
                            )}
                            {plan.key !== 'litebite' && plan.key !== 'chainmaster' && (
                              <p className="text-[10px] mt-1 font-medium" style={{ color: isDark ? 'rgba(200,155,115,0.45)' : 'rgba(120,70,40,0.5)' }}>
                                + 18% GST applicable
                              </p>
                            )}
                          </>
                        )}
                      </div>

                      <button
                        onClick={() => handleUpgrade(plan.key)}
                        disabled={actionLoading === plan.key || isCurrent || (plan.key === 'litebite' && sub?.planType !== 'FREE')}
                        className="w-full py-3 rounded-xl text-sm font-bold tracking-wide transition-all duration-200 mb-3 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{
                          background: isCurrent
                            ? 'transparent'
                            : isGradient
                            ? (isDark ? 'rgba(255,255,255,0.9)' : '#fff')
                            : isPopular
                            ? `linear-gradient(135deg, ${isDark ? '#b87040' : '#c0705a'}, ${isDark ? '#8b4513' : '#8b3a20'})`
                            : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.06)'),
                          color: isCurrent
                            ? (isDark ? 'rgba(200,155,115,0.5)' : '#bbb')
                            : isGradient
                            ? (isDark ? '#1a0a04' : '#1a0a04')
                            : isPopular
                            ? '#fff'
                            : (isDark ? '#e8b080' : '#8b3a20'),
                          border: isCurrent ? `1px solid ${isDark ? 'rgba(200,155,115,0.2)' : '#d0c0b0'}` : 'none',
                        }}
                      >
                        {actionLoading === plan.key ? 'Processing...' : isCurrent ? 'Current Plan' : plan.key === 'litebite' && sub?.planType !== 'FREE' ? 'Expired' : plan.cta}
                      </button>

                      <div className="mb-5" />

                        <ul className="space-y-2.5 flex-1">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2.5">
                              <CheckIcon color={isGradient ? '#e8b080' : (isDark ? '#e8b080' : '#8b3a20')} />
                              <span className="text-sm leading-relaxed" style={{ color: isGradient ? 'rgba(255,255,255,0.8)' : (isDark ? 'rgba(200,155,115,0.85)' : 'rgba(100,55,25,0.75)') }}>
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

          {/* Activity Timeline */}
          {history.length > 0 && (
            <div>
              <h3 className="font-bold text-base mb-4" style={{...SERIF, color: 'var(--admin-text-primary)'}}>Activity Timeline</h3>
              <div className="admin-card p-6">
                <div className="space-y-1">
                  {history.slice(0, 10).map((ev, i) => (
                    <div key={ev.id} className="flex items-start gap-3 py-2"
                      style={{ borderBottom: i < Math.min(history.length, 10) - 1 ? '1px solid var(--admin-divider)' : 'none' }}>
                      <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: 'var(--admin-accent)' }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold" style={{ color: 'var(--admin-text-primary)' }}>
                          {ev.eventType?.replace(/_/g, ' ')}
                        </p>
                        {ev.description && (
                          <p className="text-[10px] mt-0.5" style={{ color: 'var(--admin-text-muted)' }}>{ev.description}</p>
                        )}
                      </div>
                      <p className="text-[9px] shrink-0 font-medium" style={{ color: 'var(--admin-text-muted)' }}>
                        {formatDateTime(ev.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Invoices */}
          <div>
            <h3 className="font-bold text-base mb-4" style={{...SERIF, color: 'var(--admin-text-primary)'}}>
              Invoices <span className="text-xs font-normal" style={{ color: 'var(--admin-text-muted)' }}>({invoices.length})</span>
            </h3>
            {invoices.length === 0 ? (
              <div className="admin-card p-8 text-center">
                <Receipt className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--admin-text-muted)' }} />
                <p className="text-xs font-semibold" style={{ color: 'var(--admin-text-muted)' }}>No invoices yet</p>
              </div>
            ) : (
              <div className="admin-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs" style={{...SANS}}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--admin-divider)' }}>
                        {['Invoice #', 'Plan', 'Period', 'Amount', 'Status', 'Date', ''].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-[9px] font-bold uppercase tracking-wider"
                            style={{ color: 'var(--admin-text-muted)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv, i) => {
                        const invStatus = inv.status === 'PAID'
                          ? { color: '#22c55e', bg: 'rgba(34,197,94,0.1)' }
                          : inv.status === 'PENDING'
                          ? { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' }
                          : { color: '#ef4444', bg: 'rgba(239,68,68,0.1)' };
                        return (
                          <tr key={inv.id} className="transition-colors"
                            style={{ borderBottom: i < invoices.length - 1 ? '1px solid var(--admin-divider)' : 'none' }}>
                            <td className="px-4 py-3 font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                              {inv.invoiceNumber || `INV-${inv.id}`}
                            </td>
                            <td className="px-4 py-3" style={{ color: 'var(--admin-text-secondary)' }}>
                              {inv.planName || sub?.planType || '—'}
                            </td>
                            <td className="px-4 py-3" style={{ color: 'var(--admin-text-secondary)' }}>
                              {inv.billingPeriodStart ? formatDate(inv.billingPeriodStart) : '—'}
                            </td>
                            <td className="px-4 py-3 font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                              ₹{inv.total?.toLocaleString() || inv.amount?.toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-1 rounded-md text-[9px] font-bold"
                                style={{ background: invStatus.bg, color: invStatus.color }}>
                                {inv.status}
                              </span>
                            </td>
                            <td className="px-4 py-3" style={{ color: 'var(--admin-text-muted)' }}>
                              {formatDate(inv.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              {inv.status === 'PAID' ? (
                                <button onClick={() => handleDownloadInvoice(inv.id)} disabled={downloadingInvoice === inv.id}
                                  className="flex items-center gap-1 text-[9px] font-bold cursor-pointer transition-colors hover:opacity-70 disabled:opacity-50"
                                  style={{ color: '#3b82f6', background: 'none', border: 'none' }}>
                                  {downloadingInvoice === inv.id
                                    ? <Loader2 className="w-3 h-3 animate-spin" />
                                    : <Download className="w-3 h-3" />} {downloadingInvoice === inv.id ? 'Preparing...' : 'Invoice'}
                                </button>
                              ) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Payment History */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base" style={{...SERIF, color: 'var(--admin-text-primary)'}}>
                Payment History <span className="text-xs font-normal" style={{ color: 'var(--admin-text-muted)' }}>({payments.length})</span>
              </h3>
              <button onClick={fetchAll} disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                style={{ ...SANS, color: 'var(--admin-text-muted)', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-card-border)' }}>
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                Sync with Razorpay
              </button>
            </div>
            {payments.length === 0 ? (
              <div className="admin-card p-8 text-center">
                <CreditCard className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--admin-text-muted)' }} />
                <p className="text-xs font-semibold" style={{ color: 'var(--admin-text-muted)' }}>No payments recorded</p>
              </div>
            ) : (
              <div className="admin-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs" style={{...SANS}}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--admin-divider)' }}>
                        {['Payment ID', 'Amount', 'Status', 'Method', 'Date', 'Order ID'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-[9px] font-bold uppercase tracking-wider"
                            style={{ color: 'var(--admin-text-muted)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p, i) => {
                        const pStatus = p.status === 'SUCCESS'
                          ? { color: '#22c55e', bg: 'rgba(34,197,94,0.1)' }
                          : p.status === 'PENDING'
                          ? { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' }
                          : p.status === 'REFUNDED'
                          ? { color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' }
                          : { color: '#ef4444', bg: 'rgba(239,68,68,0.1)' };
                        return (
                          <tr key={p.id} className="transition-colors"
                            style={{ borderBottom: i < payments.length - 1 ? '1px solid var(--admin-divider)' : 'none' }}>
                            <td className="px-4 py-3 font-mono text-[10px] font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                              {p.razorpayPaymentId ? p.razorpayPaymentId.slice(-12) : `PAY-${p.id}`}
                            </td>
                            <td className="px-4 py-3 font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                              ₹{p.amount?.toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-1 rounded-md text-[9px] font-bold"
                                style={{ background: pStatus.bg, color: pStatus.color }}>
                                {p.status}
                              </span>
                            </td>
                            <td className="px-4 py-3" style={{ color: 'var(--admin-text-secondary)' }}>
                              {p.paymentMethod || p.currency || 'INR'}
                            </td>
                            <td className="px-4 py-3" style={{ color: 'var(--admin-text-muted)' }}>
                              {formatDateTime(p.createdAt)}
                            </td>
                            <td className="px-4 py-3 font-mono text-[10px]" style={{ color: 'var(--admin-text-muted)' }}>
                              {p.razorpayOrderId ? p.razorpayOrderId.slice(-8) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Support / Contact Footer */}
          <motion.div
            onClick={() => navigate('/contact')}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="admin-card p-5 flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--admin-accent-soft)' }}>
              <HelpCircle className="w-5 h-5" style={{ color: 'var(--admin-accent)' }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold" style={{ color: 'var(--admin-text-primary)' }}>
                Need help with your subscription?
              </p>
              <p className="text-[10px]" style={{ color: 'var(--admin-text-muted)' }}>
                Contact our support team for plan changes, billing questions, or cancellations.
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 shrink-0" style={{ color: 'var(--admin-text-muted)' }} />
          </motion.div>
        </>
      )}
    </div>
  );
}
