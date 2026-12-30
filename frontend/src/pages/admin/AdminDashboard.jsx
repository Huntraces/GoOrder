import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, TrendingUp, ShoppingBag, X, PlusCircle, CheckCircle, ChefHat, Check, Ban, Receipt, Printer, Share2, Download, CreditCard, BarChart3, DollarSign, Smartphone, Percent, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import ReceiptPrinter from '../../components/ReceiptPrinter';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

function OrderTimer({ timestamp }) {
  const [elapsed, setElapsed] = useState(() => Math.floor((Date.now() - new Date(timestamp)) / 1000));
  useEffect(() => {
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - new Date(timestamp)) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [timestamp]);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const isUrgent = elapsed >= 20 * 60;
  const isWarning = elapsed >= 10 * 60;
  const color = isUrgent ? '#ef4444' : isWarning ? '#f59e0b' : '#22c55e';
  const bgColor = isUrgent ? 'rgba(239,68,68,0.08)' : isWarning ? 'rgba(245,158,11,0.08)' : 'rgba(34,197,94,0.08)';
  const bdColor = isUrgent ? 'rgba(239,68,68,0.2)' : isWarning ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)';
  return (
    <motion.div animate={isUrgent ? { scale: [1, 1.04, 1] } : {}}
      transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
      style={{ ...SANS, display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 800, color, background: bgColor, border: `1px solid ${bdColor}`, borderRadius: '0.6rem', padding: '3px 8px', letterSpacing: '0.06em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }} />
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </motion.div>
  );
}

function RevenueChart({ orders }) {
  const chartData = useMemo(() => {
    const days = {};
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('en', { weekday: 'short' });
      days[key] = 0;
    }
    orders.forEach(o => {
      if (o.status !== 'cancelled' && o.timestamp) {
        const d = new Date(o.timestamp).toLocaleDateString('en', { weekday: 'short' });
        if (days[d] !== undefined) days[d] += o.total;
      }
    });
    return Object.entries(days).map(([day, rev]) => ({ day, rev }));
  }, [orders]);
  const maxRev = Math.max(...chartData.map(d => d.rev), 1);

  return (
    <div className="admin-card p-6">
      <h3 className="font-bold text-sm mb-4" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Weekly Revenue Trend</h3>
      <div className="flex items-end justify-between gap-2 h-32">
        {chartData.map((d, idx) => (
          <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5">
            <motion.div initial={{ height: 0 }} animate={{ height: `${(d.rev / maxRev) * 100}%` }}
              transition={{ duration: 0.6, delay: idx * 0.08 }} style={{ width: '100%', borderRadius: '8px 8px 0 0', background: d.rev > 0 ? 'linear-gradient(180deg, #ff5e00, #ff8a65)' : 'var(--admin-divider)' }}
              className="min-h-[4px]" />
            <span className="text-[8px] font-bold" style={{ color: 'var(--admin-text-muted)' }}>{d.day}</span>
            <span className="text-[7px] font-bold" style={{ color: d.rev > 0 ? '#ff5e00' : 'var(--admin-text-muted)' }}>{d.rev > 0 ? `₹${d.rev}` : ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TopSellingItems({ orders }) {
  const topItems = useMemo(() => {
    const counts = {};
    orders.forEach(o => {
      if (o.status !== 'cancelled') {
        (o.items || []).forEach(item => {
          counts[item.name] = (counts[item.name] || 0) + item.quantity;
        });
      }
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [orders]);
  const maxCount = Math.max(...topItems.map(i => i[1]), 1);

  if (topItems.length === 0) return null;

  return (
    <div className="admin-card p-6">
      <h3 className="font-bold text-sm mb-4" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Top Selling Items</h3>
      <div className="space-y-3">
        {topItems.map(([name, count], idx) => (
          <div key={name}>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold" style={{ color: 'var(--admin-text-primary)' }}>{name}</span>
              <span className="font-bold" style={{ color: '#ff5e00' }}>x{count}</span>
            </div>
            <div className="w-full rounded-full overflow-hidden" style={{ background: 'var(--admin-divider)', height: 6 }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(count / maxCount) * 100}%` }} transition={{ duration: 0.6, delay: idx * 0.05 }}
                className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #ff5e00, #ff8a65)' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { orders, setOrders, updateOrderStatus, deleteOrder, menu, tables, restaurant } = useApp();
  const [printOrder, setPrintOrder] = useState(null);
  const receiptRef = useRef(null);
  const [activeTab, setActiveTab] = useState('new');
  const prevNewOrdersCount = useRef(0);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (restaurant?.slug) {
        try {
          const fresh = await api.getOrders(restaurant.slug);
          setOrders(fresh);
        } catch (err) {}
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [restaurant?.slug]);

  const playDing = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator(), gain1 = ctx.createGain();
      osc1.connect(gain1); gain1.connect(ctx.destination);
      osc1.type = 'sine'; osc1.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain1.gain.setValueAtTime(0.12, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc1.start(ctx.currentTime); osc1.stop(ctx.currentTime + 0.35);
      const osc2 = ctx.createOscillator(), gain2 = ctx.createGain();
      osc2.connect(gain2); gain2.connect(ctx.destination);
      osc2.type = 'sine'; osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain2.gain.setValueAtTime(0.12, ctx.currentTime + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc2.start(ctx.currentTime + 0.12); osc2.stop(ctx.currentTime + 0.5);
      if ('speechSynthesis' in window) {
        setTimeout(() => { const u = new SpeechSynthesisUtterance("New order received"); u.rate = 1.15; window.speechSynthesis.speak(u); }, 600);
      }
    } catch (err) { console.log('AudioContext blocked:', err); }
  };

  const newOrders = orders.filter(o => o.status === 'new');
  useEffect(() => {
    const newCount = newOrders.length;
    if (newCount > prevNewOrdersCount.current) {
      if (prevNewOrdersCount.current > 0 || (orders.length > 0 && localStorage.getItem('mynu_has_mounted_dashboard'))) playDing();
    }
    prevNewOrdersCount.current = newCount;
    localStorage.setItem('mynu_has_mounted_dashboard', 'true');
  }, [newOrders.length, orders.length]);

  const pendingApprovalOrders = orders.filter(o => o.status === 'pending_cash' || o.status === 'pending_payment');
  const approvedOrders = orders.filter(o => o.status !== 'cancelled' && o.status !== 'pending_cash' && o.status !== 'pending_payment');
  const activeOrders = approvedOrders.filter(o => o.status !== 'served');
  const completedOrders = orders.filter(o => o.status === 'served');
  const todayRevenue = approvedOrders.reduce((sum, o) => sum + o.total, 0);
  const activeTablesCount = [...new Set(activeOrders.map(o => o.tableId).filter(Boolean))].length;
  const avgOrderValue = completedOrders.length > 0 ? Math.round(todayRevenue / completedOrders.length) : 0;

  const stats = [
    { name: "Today's Orders", value: approvedOrders.length.toString(), icon: ShoppingBag },
    { name: 'Total Revenue', value: `₹${todayRevenue.toLocaleString()}`, icon: DollarSign },
    { name: 'Avg Order Value', value: `₹${avgOrderValue.toLocaleString()}`, icon: TrendingUp },
    { name: 'Active Tables', value: `${activeTablesCount}/${tables.length}`, icon: Users },
  ];

  const kanbanColumns = [
    { id: 'new', title: 'New Orders', list: orders.filter(o => o.status === 'new') },
    { id: 'preparing', title: 'Preparing', list: orders.filter(o => o.status === 'preparing') },
    { id: 'ready', title: 'Ready to Serve', list: orders.filter(o => o.status === 'ready') },
  ];

  const shareWhatsApp = (order) => {
    const cur = restaurant.currency || '₹';
    let text = `🧾 *${restaurant.name}*\nOrder: ${order.id}\n`;
    text += `━━━━━━━━━━━\n`;
    (order.items || []).forEach(item => { text += `${item.name} ×${item.quantity}  ${cur}${(item.price * item.quantity).toFixed(2)}\n`; });
    text += `━━━━━━━━━━━\n`;
    text += `Total: ${cur}${order.total.toFixed(2)}\n🙏 Thank You!`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const downloadBill = (order) => {
    const cur = restaurant.currency || '₹';
    const html = `<!DOCTYPE html><html><head><title>Receipt</title><style>body{font-family:monospace;width:300px;margin:20px auto;padding:20px;color:#000}table{width:100%;border-collapse:collapse}td,th{padding:4px 0;font-size:12px;text-align:left}th{border-bottom:1px solid #000}.r{text-align:right}.t{font-size:16px;font-weight:bold;border-top:2px solid #000;padding-top:8px}.c{text-align:center;padding-top:20px;border-top:1px dashed #000}</style></head><body>
    <h2 class="c" style="margin:0">${restaurant.name}</h2>
    <p class="c" style="font-size:10px;margin:2px 0">${restaurant.category || ''}</p>
    <p class="c" style="font-size:10px">${new Date(order.timestamp).toLocaleString()}</p>
    <p class="c" style="font-size:10px">Order: ${order.id}</p>
    <table><tr><th>Qty</th><th>Item</th><th class="r">Amt</th></tr>
    ${(order.items || []).map(item => `<tr><td>${item.quantity}</td><td>${item.name}</td><td class="r">${cur}${(item.price * item.quantity).toFixed(2)}</td></tr>`).join('')}
    </table>
    <table><tr><td>Subtotal</td><td class="r">${cur}${order.subtotal.toFixed(2)}</td></tr>
    <tr><td>Tax</td><td class="r">${cur}${order.tax.toFixed(2)}</td></tr>
    <tr><td>Service</td><td class="r">${cur}${order.serviceCharge.toFixed(2)}</td></tr>
    ${order.discount ? `<tr><td>Discount</td><td class="r">-${cur}${order.discount.toFixed(2)}</td></tr>` : ''}
    <tr class="t"><td><strong>Total</strong></td><td class="r"><strong>${cur}${order.total.toFixed(2)}</strong></td></tr></table>
    <p class="c" style="font-weight:bold;margin-top:20px">Thank You For Dining With Us!</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Bill-${order.id}.html`; a.click();
  };

  const getTableName = (tId) => tId ? (tables.find(t => t.id === tId)?.name || tId.replace('-', ' ')) : 'Delivery';

  const StatCard = ({ stat, idx }) => {
    const Icon = stat.icon;
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.06 }}
        className="admin-card p-6 flex-1 flex items-center justify-between cursor-default relative overflow-hidden"
        style={{ background: 'var(--admin-card-bg)' }}>
        <div style={{
          position: 'absolute', top: '-30%', right: '-10%', width: 120, height: 120, borderRadius: '50%',
          background: 'rgba(255,94,0,0.1)',
          filter: 'blur(40px)',
          pointerEvents: 'none',
        }} />
        <div className="relative space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>{stat.name}</p>
          <p className="text-2xl font-bold leading-none" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>{stat.value}</p>
        </div>
        <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center">
          <Icon className="w-5 h-5" style={{ color: '#ff5e00' }} />
        </div>
      </motion.div>
    );
  };

  const OrderCard = ({ order }) => (
    <motion.div layoutId={order.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
      className="admin-card p-5 flex flex-col space-y-4">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-bold leading-tight" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>{getTableName(order.tableId)}</h3>
            <OrderTimer timestamp={order.timestamp} />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
            {order.id} · {new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <span className="font-bold px-3 py-1 rounded-xl shrink-0" style={{ ...SERIF, fontSize: '0.85rem', color: '#ff5e00', background: 'var(--admin-accent-soft)', border: '1px solid rgba(255,94,0,0.15)' }}>
          ₹{order.total}
        </span>
      </div>
      <div className="p-3.5 rounded-xl" style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)' }}>
        <ul className="text-xs space-y-2" style={SANS}>
          {order.items.map((item, idx) => (
            <li key={idx} className="flex justify-between" style={{ color: 'var(--admin-text-secondary)' }}>
              <span style={{ color: 'var(--admin-text-primary)', fontWeight: 500 }}>{item.name}</span>
              <span style={{ color: 'var(--admin-text-muted)', fontWeight: 700 }}>x{item.quantity}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="text-[10px] flex items-center justify-between" style={{ ...SANS, borderTop: '1px solid var(--admin-divider)', paddingTop: '0.75rem', color: 'var(--admin-text-muted)' }}>
        <span>{order.customerName || 'Walk-in'}</span>
        <div className="flex items-center gap-2">
          <button onClick={() => shareWhatsApp(order)} className="p-1.5 rounded-lg transition-colors cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: '#25D366' }}>
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => downloadBill(order)} className="p-1.5 rounded-lg transition-colors cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
            <Download className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setPrintOrder(order)} className="p-1.5 rounded-lg transition-colors cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        {order.status === 'new' && (
          <>
            <button onClick={() => updateOrderStatus(order.id, 'preparing')} className="admin-btn-primary flex-1 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5" style={SANS}>
              <ChefHat className="w-3.5 h-3.5" /> Prepare
            </button>
            <button onClick={() => updateOrderStatus(order.id, 'cancelled')} className="px-3 rounded-xl transition-all cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
              <Ban className="w-4 h-4" />
            </button>
            <button onClick={() => { if (confirm('Delete this order?')) deleteOrder(order.id); }} className="px-3 rounded-xl transition-all cursor-pointer" style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444' }}>
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
        {order.status === 'preparing' && (
          <>
            <button onClick={() => updateOrderStatus(order.id, 'ready')} className="flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ ...SANS, background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#fff', boxShadow: '0 4px 12px rgba(22,163,74,0.2)' }}>
              <CheckCircle className="w-3.5 h-3.5" /> Make Ready
            </button>
            <button onClick={() => updateOrderStatus(order.id, 'cancelled')} className="px-3 rounded-xl transition-all cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
              <Ban className="w-4 h-4" />
            </button>
            <button onClick={() => { if (confirm('Delete this order?')) deleteOrder(order.id); }} className="px-3 rounded-xl transition-all cursor-pointer" style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444' }}>
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
        {order.status === 'ready' && (
          <button onClick={() => updateOrderStatus(order.id, 'served')} className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ ...SANS, background: '#000', color: '#fff', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
            <Check className="w-4 h-4 text-green-400" /> Served & Complete
          </button>
        )}
        {(order.status === 'served' || order.status === 'cancelled') && (
          <button onClick={() => { if (confirm('Delete this order?')) deleteOrder(order.id); }} className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ ...SANS, border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', background: 'rgba(239,68,68,0.05)' }}>
            <Trash2 className="w-3.5 h-3.5" /> Delete Order
          </button>
        )}
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Dashboard</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>Real-time Restaurant Operations Hub</p>
        </div>
        <button onClick={() => navigate(`/admin/${restaurant?.slug}/pos`)}
          className="admin-btn-primary rounded-2xl flex items-center gap-2.5 px-6 py-4 text-xs font-bold">
          <PlusCircle className="w-4.5 h-4.5" />
          Create Counter Order (POS)
        </button>
      </div>

      <div className="flex gap-5">
        {stats.map((stat, idx) => <StatCard key={stat.name} stat={stat} idx={idx} />)}
      </div>

      {pendingApprovalOrders.length > 0 && (
        <div
          onClick={() => navigate(`/admin/${restaurant?.slug}/live-orders`)}
          className="admin-card p-4 flex items-center justify-between gap-4 cursor-pointer transition-all"
          style={{ background: 'rgba(255,94,0,0.08)', border: '1px solid rgba(255,94,0,0.25)' }}
        >
          <div className="flex items-center gap-3">
            <CreditCard className="w-5 h-5 shrink-0" style={{ color: '#ff5e00' }} />
            <div>
              <p className="text-xs font-bold" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>
                {pendingApprovalOrders.length} {pendingApprovalOrders.length === 1 ? 'order is' : 'orders are'} waiting for Cash / Payment approval
              </p>
              <p className="text-[11px]" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
                Approve payment in Live Orders to move them into New Orders on your Dashboard.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-xl shrink-0"
            style={{ ...SANS, background: '#ff5e00', color: '#fff' }}>
            Review in Live Orders →
          </span>
        </div>
      )}

      <div className="flex p-1.5 rounded-2xl gap-1 lg:hidden" style={{ background: 'var(--admin-bg-alt)', border: '1px solid var(--admin-divider)' }}>
        {kanbanColumns.map(col => (
          <button key={col.id} onClick={() => setActiveTab(col.id)}
            className={cn("flex-1 py-3 text-center text-xs font-bold rounded-xl transition-all relative cursor-pointer", activeTab === col.id ? "" : "")}
            style={{ color: activeTab === col.id ? '#ff5e00' : 'var(--admin-text-muted)' }}>
            {activeTab === col.id && (
              <motion.div layoutId="kanbanTab" className="absolute inset-0 rounded-xl" style={{ background: 'var(--admin-accent-soft)', border: '1px solid rgba(255,94,0,0.15)' }} transition={{ type: "spring", stiffness: 380, damping: 30 }} />
            )}
            <span className="relative z-10 flex items-center justify-center gap-1.5">
              {col.title.split(' ')[0]}
              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black" style={{ background: activeTab === col.id ? 'var(--admin-stat-bg)' : 'var(--admin-divider)', color: activeTab === col.id ? '#ff5e00' : 'var(--admin-text-muted)' }}>
                {col.list.length}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-2 lg:mt-6">
        {kanbanColumns.map(col => (
          <div key={col.id} className={cn("space-y-4", activeTab === col.id ? "block" : "hidden lg:block")}>
            <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl" style={{ background: 'var(--admin-accent-soft)', border: '1px solid rgba(255,94,0,0.15)' }}>
              <h2 className="font-bold text-xs tracking-widest uppercase" style={{ ...SANS, color: '#ff5e00' }}>{col.title}</h2>
              <span className="font-bold text-xs px-2.5 py-0.5 rounded-full" style={{ ...SANS, background: 'var(--admin-stat-bg)', color: '#ff5e00' }}>{col.list.length}</span>
            </div>
            <div className="space-y-4 max-h-[66vh] overflow-y-auto pr-1 scrollbar-none">
              <AnimatePresence mode="popLayout">
                {col.list.length > 0 ? col.list.map(order => <OrderCard key={order.id} order={order} />) : (
                  <div className="border border-dashed rounded-2xl py-12 text-center text-xs font-semibold" style={{ ...SANS, borderColor: 'var(--admin-divider)', color: 'var(--admin-text-muted)', background: 'var(--admin-bg-alt)' }}>
                    No orders in this stage.
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevenueChart orders={orders} />
        <TopSellingItems orders={orders} />
      </div>

      {/* PRINT RECEIPT MODAL */}
      <AnimatePresence>
        {printOrder && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPrintOrder(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm rounded-[2.5rem] p-6 shadow-2xl z-50 flex flex-col space-y-6 print:p-0 print:m-0 print:shadow-none print:max-w-full"
              style={{ background: '#fff' }}>
              <div className="flex justify-between items-center pb-2 print:hidden" style={{ borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                <h2 className="text-xl font-bold" style={{ ...SERIF, color: '#000' }}>Bill Receipt</h2>
                <button onClick={() => setPrintOrder(null)} className="w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer" style={{ background: 'rgba(0,0,0,0.04)', color: '#000' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-white rounded-xl shadow-inner overflow-hidden" style={{ border: '1px solid rgba(0,0,0,0.04)' }}>
                <ReceiptPrinter order={printOrder} ref={receiptRef} />
              </div>
              <div className="space-y-3 print:hidden">
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => shareWhatsApp(printOrder)} className="py-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    style={{ border: '1px solid rgba(0,0,0,0.1)', color: '#000', background: '#fff' }}>
                    <Share2 className="w-4 h-4" /> WhatsApp
                  </button>
                  <button onClick={() => downloadBill(printOrder)} className="py-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    style={{ border: '1px solid rgba(0,0,0,0.1)', color: '#000', background: '#fff' }}>
                    <Download className="w-4 h-4" /> Download
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setPrintOrder(null)} className="py-3.5 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer"
                    style={{ ...SANS, border: '1px solid rgba(0,0,0,0.1)', color: '#000', background: '#fff' }}>Close</button>
                  <button onClick={() => window.print()} className="admin-btn-primary py-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
                    <Printer className="w-4 h-4" /> Print
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
