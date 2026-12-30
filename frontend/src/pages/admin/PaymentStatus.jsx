import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, ShieldCheck, Copy, ArrowRight, Home, RefreshCw, FileText, AlertCircle, Download, Loader2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';

const SANS = { fontFamily: "'DM Sans', sans-serif" };
const SERIF = { fontFamily: "'Cormorant Garamond', serif" };

const CONFETTI_COLORS = ['#ff5e00', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6'];

function ConfettiExplosion() {
  const particles = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 0.8,
    duration: 2 + Math.random() * 2,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    size: 5 + Math.random() * 8,
    rotation: Math.random() * 360,
  }));

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {particles.map(p => (
        <motion.div
          key={p.id}
          className="absolute rounded-sm"
          style={{ left: `${p.x}%`, top: '-10px', width: p.size, height: p.size * 0.6, background: p.color, rotate: p.rotation }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: window.innerHeight + 50, opacity: [1, 1, 0], rotate: p.rotation + 360 * (Math.random() > 0.5 ? 1 : -1) }}
          transition={{ duration: p.duration, delay: p.delay, ease: [0.25, 0.46, 0.45, 0.94] }}
        />
      ))}
    </div>
  );
}

function ParticleBurst() {
  const rings = Array.from({ length: 3 }, (_, ringIdx) =>
    Array.from({ length: 12 }, (_, i) => ({
      id: `${ringIdx}-${i}`, angle: (i / 12) * 360, radius: 40 + ringIdx * 35,
      delay: ringIdx * 0.12, color: CONFETTI_COLORS[(ringIdx + i) % CONFETTI_COLORS.length], size: 4 + ringIdx * 2,
    }))
  ).flat();

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      {rings.map(p => (
        <motion.div key={p.id} className="absolute rounded-full"
          style={{ width: p.size, height: p.size, background: p.color, boxShadow: `0 0 6px ${p.color}66` }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
          animate={{ x: [0, Math.cos((p.angle * Math.PI) / 180) * p.radius], y: [0, Math.sin((p.angle * Math.PI) / 180) * p.radius], opacity: [0, 1, 1, 0], scale: [0, 1.2, 0.8, 0] }}
          transition={{ duration: 1.2, delay: 0.3 + p.delay, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}

export default function PaymentStatus() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const location = useLocation();
  const state = location.state || {};
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const isSuccess = state.status === 'success';

  useEffect(() => {
    if (!state.status) navigate(`/admin/${slug}/subscription`, { replace: true });
  }, []);

  if (!state.status) return null;

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadReceipt = async () => {
    if (!state.invoiceId) return;
    setDownloading(true);
    try {
      const { blob, filename } = await api.downloadInvoice(state.invoiceId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Receipt download failed:', err.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {isSuccess && <ConfettiExplosion />}
      {isSuccess && <ParticleBurst />}

      <div className="max-w-lg mx-auto relative">
        <AnimatePresence mode="wait">
          <motion.div key={state.status}
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
            {isSuccess ? (
              <div className="admin-card p-8 text-center space-y-6">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
                  className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto"
                  style={{ background: 'rgba(34,197,94,0.1)' }}>
                  <CheckCircle className="w-10 h-10" style={{ color: '#22c55e' }} />
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="space-y-2">
                  <h1 className="text-3xl font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Payment Successful!</h1>
                  <p className="text-sm" style={{ color: 'var(--admin-text-muted)' }}>
                    Your {state.planName || ''} subscription is now active.
                  </p>
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
                  className="p-5 rounded-2xl text-left space-y-3"
                  style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(160,82,45,0.04)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.08)'}` }}>
                  {state.amount && (
                    <div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--admin-text-muted)' }}>Amount Paid</span>
                        <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>₹{state.amount}</span>
                      </div>
                      <p className="text-[9px] text-right mt-0.5" style={{ color: 'var(--admin-text-muted)' }}>
                        Inclusive of 18% GST
                      </p>
                    </div>
                  )}
                  {state.billingCycle && (
                    <div className="flex justify-between text-sm">
                      <span style={{ color: 'var(--admin-text-muted)' }}>Billing Cycle</span>
                      <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{state.billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'}</span>
                    </div>
                  )}
                  {state.invoiceNumber && (
                    <div className="flex justify-between text-sm">
                      <span style={{ color: 'var(--admin-text-muted)' }}>Invoice</span>
                      <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{state.invoiceNumber}</span>
                    </div>
                  )}
                  <div className="h-px" style={{ background: 'var(--admin-divider)' }} />
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span style={{ color: 'var(--admin-text-muted)' }}>Payment ID</span>
                      <span className="text-xs font-mono" style={{ color: 'var(--admin-text-muted)' }}>{state.razorpayPaymentId || '-'}</span>
                    </div>
                    {state.encryptedPaymentId && (
                      <div className="mt-2 p-3 rounded-xl"
                        style={{ background: isDark ? 'rgba(255,94,0,0.06)' : 'rgba(255,94,0,0.08)', border: '1px solid rgba(255,94,0,0.12)' }}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--admin-text-muted)' }}>
                            <ShieldCheck className="w-3 h-3" style={{ color: '#ff5e00' }} />
                            Secure Reference Code
                          </span>
                          <button onClick={() => handleCopy(state.encryptedPaymentId)}
                            className="text-xs flex items-center gap-1 cursor-pointer transition-colors"
                            style={{ color: 'var(--admin-text-muted)' }}>
                            <Copy className="w-3 h-3" />{copied ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                        <p className="text-sm font-mono tracking-wider font-bold"
                          style={{ color: '#ff5e00', letterSpacing: '0.15em' }}>
                          {state.encryptedPaymentId}
                        </p>
                        <p className="text-[10px] mt-1.5" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
                          Use this code when contacting support for faster resolution
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
                  className="space-y-3">
                  {state.invoiceId && (
                    <button onClick={handleDownloadReceipt} disabled={downloading}
                      className="w-full px-6 py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
                      style={{ ...SANS, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)', color: '#16a34a' }}>
                      {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      {downloading ? 'Preparing Receipt...' : 'Download Payment Receipt'}
                    </button>
                  )}
                  <div className="flex gap-3 justify-center">
                    <button onClick={() => navigate(`/admin/${slug}/subscription`)}
                      className="px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer"
                      style={{ ...SANS, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.12)'}`, color: 'var(--admin-text-primary)' }}>
                      <Home className="w-4 h-4" /> Back to Billing
                    </button>
                    <button onClick={() => navigate(`/admin/${slug}`)}
                      className="px-6 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2 cursor-pointer"
                      style={{ ...SANS, background: isDark ? 'linear-gradient(135deg, #555, #222)' : 'linear-gradient(135deg, #c0705a, #8b3a20)' }}>
                      Go to Dashboard <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              </div>
            ) : (
              <div className="admin-card p-8 text-center space-y-6"
                style={{ borderColor: 'rgba(239,68,68,0.15)' }}>
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                  className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto"
                  style={{ background: 'rgba(239,68,68,0.1)' }}>
                  <XCircle className="w-10 h-10" style={{ color: '#ef4444' }} />
                </motion.div>

                <div className="space-y-2">
                  <h1 className="text-3xl font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Payment Failed</h1>
                  <p className="text-sm" style={{ color: 'var(--admin-text-muted)' }}>
                    {state.status === 'verification_failed' ? 'Payment verification with Razorpay failed.' : 'Your payment could not be processed.'}
                  </p>
                </div>

                <div className="p-5 rounded-2xl text-left space-y-3"
                  style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(160,82,45,0.04)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.08)'}` }}>
                  <div className="p-3 rounded-xl flex items-start gap-2.5"
                    style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.12)' }}>
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#ef4444' }} />
                    <p className="text-xs leading-relaxed" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
                      {state.error || 'An unexpected error occurred. Please try again.'}
                    </p>
                  </div>
                  <div className="space-y-2 text-sm">
                    {state.code && (
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--admin-text-muted)' }}>Error Code</span>
                        <span className="font-mono text-xs" style={{ color: 'var(--admin-text-secondary)' }}>{state.code}</span>
                      </div>
                    )}
                    {state.razorpayPaymentId && (
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--admin-text-muted)' }}>Payment ID</span>
                        <span className="font-mono text-xs" style={{ color: 'var(--admin-text-secondary)' }}>{state.razorpayPaymentId}</span>
                      </div>
                    )}
                    {state.razorpayOrderId && (
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--admin-text-muted)' }}>Order ID</span>
                        <span className="font-mono text-xs" style={{ color: 'var(--admin-text-secondary)' }}>{state.razorpayOrderId}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 justify-center">
                  <button onClick={() => navigate(`/admin/${slug}/subscription`)}
                    className="px-6 py-3 rounded-xl text-sm font-bold cursor-pointer"
                    style={{ ...SANS, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.12)'}`, color: 'var(--admin-text-primary)' }}>
                    Back to Plans
                  </button>
                  <button onClick={() => navigate(`/admin/${slug}/upgrade/${state.planKey || 'dinepro'}`)}
                    className="px-6 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2 cursor-pointer"
                    style={{ ...SANS, background: isDark ? 'linear-gradient(135deg, #555, #222)' : 'linear-gradient(135deg, #c0705a, #8b3a20)' }}>
                    <RefreshCw className="w-4 h-4" /> Try Again
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
