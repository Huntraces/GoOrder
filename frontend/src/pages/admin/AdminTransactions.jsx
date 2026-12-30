import { useState, useMemo } from 'react';
import { Wallet, ArrowUpRight, Clock, CheckCircle, XCircle, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminTransactions() {
  const { orders, deleteOrder, restaurant } = useApp();
  const [filter, setFilter] = useState('all');

  const transactions = useMemo(() => {
    const cur = restaurant.currency || '₹';
    return orders.map(o => ({
      id: o.id,
      orderId: o.id,
      amount: o.total,
      method: o.orderType === 'delivery' ? 'Delivery' : o.orderType === 'pickup' ? 'Pickup' : o.tableId === 'counter' ? 'Counter' : 'Dine-in',
      status: o.status === 'served' ? 'completed' : (o.status === 'pending_payment' || o.status === 'pending_cash') ? 'pending' : o.status === 'new' ? 'pending' : o.status === 'cancelled' ? 'failed' : 'completed',
      time: o.timestamp ? new Date(o.timestamp).toLocaleString() : '',
      customerName: o.customerName || 'Guest',
    }));
  }, [orders, restaurant.currency]);

  const totalRevenue = transactions.filter(t => t.status === 'completed').reduce((s, t) => s + t.amount, 0);
  const pendingAmt = transactions.filter(t => t.status === 'pending').reduce((s, t) => s + t.amount, 0);
  const filtered = transactions.filter(t => filter === 'all' || t.status === filter);

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Payments</h1>
        <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{transactions.length} transactions</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Revenue', value: `${restaurant.currency || '₹'}${totalRevenue.toLocaleString()}`, icon: Wallet },
          { label: 'Pending', value: `${restaurant.currency || '₹'}${pendingAmt.toLocaleString()}`, icon: Clock },
          { label: 'Transactions', value: transactions.length, icon: ArrowUpRight },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="admin-card p-5">
              <Icon className="w-5 h-5 mb-2" style={{ color: '#ff5e00' }} />
              <p className="text-2xl font-black" style={{...SANS, color: 'var(--admin-text-primary)' }}>{stat.value}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{stat.label}</p>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        {['all', 'completed', 'pending', 'failed'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            style={{ background: filter === f ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: filter === f ? '#ff5e00' : 'var(--admin-text-muted)', border: filter === f ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
            {f}
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {filtered.length === 0 ? (
          <div className="admin-card p-12 text-center">
            <p className="text-sm" style={{...SANS, color: 'var(--admin-text-muted)' }}>No transactions found</p>
          </div>
        ) : (
          filtered.map((tx, idx) => (
            <motion.div key={tx.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
              className="admin-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: tx.status === 'completed' ? 'rgba(34,197,94,0.1)' : tx.status === 'failed' ? 'rgba(239,68,68,0.1)' : 'rgba(255,94,0,0.1)', border: `1px solid ${tx.status === 'completed' ? 'rgba(34,197,94,0.2)' : tx.status === 'failed' ? 'rgba(239,68,68,0.2)' : 'rgba(255,94,0,0.2)'}` }}>
                  {tx.status === 'completed' ? <CheckCircle className="w-5 h-5" style={{ color: '#22c55e' }} /> : tx.status === 'failed' ? <XCircle className="w-5 h-5" style={{ color: '#ef4444' }} /> : <Clock className="w-5 h-5" style={{ color: '#ff5e00' }} />}
                </div>
                <div>
                  <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>{tx.orderId}</p>
                  <p className="text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>{tx.customerName} · {tx.method} · {tx.time}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="font-bold" style={{...SANS, color: 'var(--admin-text-primary)' }}>{restaurant.currency || '₹'}{tx.amount}</p>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{ background: tx.status === 'completed' ? 'rgba(34,197,94,0.1)' : tx.status === 'failed' ? 'rgba(239,68,68,0.1)' : 'rgba(255,94,0,0.1)', color: tx.status === 'completed' ? '#22c55e' : tx.status === 'failed' ? '#ef4444' : '#ff5e00' }}>
                    {tx.status}
                  </span>
                </div>
                <button onClick={() => { if (confirm('Delete this transaction?')) deleteOrder(tx.id); }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444' }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
