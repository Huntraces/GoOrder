import { useState, useEffect, useRef } from 'react';
import { Clock, ChefHat, CheckCircle, Package, User, Trash2, Banknote } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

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
  return (
    <span style={{ ...SANS, fontSize: '0.7rem', fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
}

const isPendingApproval = (status) => status === 'pending_cash' || status === 'pending_payment';

export default function AdminLiveOrders() {
  const { orders, updateOrderStatus, deleteOrder, restaurant, tables, setOrders } = useApp();
  const [filter, setFilter] = useState('all');
  const [approvingId, setApprovingId] = useState(null);
  const pollingRef = useRef(null);

  useEffect(() => {
    if (!restaurant?.slug) return;
    const fetchOrders = async () => {
      try {
        const data = await api.getOrders(restaurant.slug);
        if (setOrders) setOrders(data);
      } catch (_) {}
    };
    fetchOrders();
    pollingRef.current = setInterval(fetchOrders, 5000);
    return () => clearInterval(pollingRef.current);
  }, [restaurant?.slug, setOrders]);

  const activeOrders = orders.filter(o => ['pending_cash', 'pending_payment', 'new', 'preparing'].includes(o.status));
  const pendingApprovalCount = activeOrders.filter(o => isPendingApproval(o.status)).length;

  const filteredOrders = activeOrders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'pending_approval') return isPendingApproval(o.status);
    return o.status === filter;
  });

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setApprovingId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      alert(err?.message || 'Failed to update order status');
    } finally {
      setApprovingId(null);
    }
  };

  const getTableName = (order) => {
    if (order.orderType === 'delivery') return 'Delivery';
    if (!order.tableId) return 'Counter / Walk-in';
    return tables.find(t => t.id === order.tableId)?.name || order.tableId;
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-wide" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Live Orders</h1>
        <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
          {activeOrders.length} active orders{pendingApprovalCount > 0 ? ` · ${pendingApprovalCount} awaiting payment approval` : ''}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All' },
          { key: 'pending_approval', label: `Cash / Pending Approval${pendingApprovalCount > 0 ? ` (${pendingApprovalCount})` : ''}` },
          { key: 'new', label: 'New' },
          { key: 'preparing', label: 'Preparing' },
        ].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            style={{ background: filter === f.key ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: filter === f.key ? '#ff5e00' : 'var(--admin-text-muted)', border: filter === f.key ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
            {f.label}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="admin-card p-16 text-center">
          <CheckCircle className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
          <p className="text-lg font-semibold" style={{ ...SERIF, color: 'var(--admin-text-secondary)' }}>All caught up!</p>
          <p className="text-sm mt-2" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>No active orders in this view right now</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredOrders.map((order, idx) => {
            const awaitingPayment = isPendingApproval(order.status);
            const isCash = order.status === 'pending_cash';
            const badgeColor = order.status === 'preparing'
              ? '#f59e0b'
              : awaitingPayment
                ? '#ff5e00'
                : '#22c55e';
            const badgeBg = order.status === 'preparing'
              ? 'rgba(245,158,11,0.1)'
              : awaitingPayment
                ? 'rgba(255,94,0,0.1)'
                : 'rgba(34,197,94,0.1)';
            const badgeLabel = isCash
              ? 'Cash — Needs Approval'
              : order.status === 'pending_payment'
                ? 'Pending Payment'
                : order.status;

            return (
              <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                className="admin-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ background: badgeBg, border: `1px solid ${badgeColor}33` }}>
                      {isCash
                        ? <Banknote className="w-5 h-5" style={{ color: badgeColor }} />
                        : order.status === 'preparing'
                          ? <ChefHat className="w-5 h-5" style={{ color: badgeColor }} />
                          : <Clock className="w-5 h-5" style={{ color: badgeColor }} />}
                    </div>
                    <div>
                      <p className="font-bold text-sm" style={{ ...SANS, color: 'var(--admin-text-primary)' }}>
                        #{order.id} · {getTableName(order)}
                      </p>
                      <p className="text-xs flex items-center gap-1.5 mt-0.5" style={{ ...SANS, color: 'var(--admin-text-secondary)' }}>
                        <User className="w-3 h-3" /> {order.customerName || 'Guest'}
                        {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                        {order.orderType === 'delivery' && (
                          <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,94,0,0.1)', color: '#ff5e00' }}>
                            Delivery
                          </span>
                        )}
                      </p>
                      {order.orderType === 'delivery' && order.deliveryAddress && (
                        <p className="text-[10px] mt-0.5" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
                          {order.deliveryAddress}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderTimer timestamp={order.timestamp} />
                    <span className="text-[10px] font-bold uppercase px-3 py-1.5 rounded-full"
                      style={{ background: badgeBg, color: badgeColor }}>
                      {badgeLabel}
                    </span>
                  </div>
                </div>

                {order.items && order.items.length > 0 && (
                  <div className="p-3 rounded-xl space-y-1.5" style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)' }}>
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-xs" style={SANS}>
                        <span style={{ color: 'var(--admin-text-primary)', fontWeight: 500 }}>{item.name}</span>
                        <span style={{ color: 'var(--admin-text-muted)', fontWeight: 700 }}>x{item.quantity}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs flex items-center gap-3" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>
                    <span>{(order.items || []).reduce((s, i) => s + i.quantity, 0)} items</span>
                    <span className="font-bold text-sm" style={{ color: 'var(--admin-text-primary)' }}>₹{order.total}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {awaitingPayment && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'new')}
                        disabled={approvingId === order.id}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                        style={{ background: 'rgba(34,197,94,0.14)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}>
                        <CheckCircle className="w-3.5 h-3.5" />
                        {approvingId === order.id ? 'Approving...' : isCash ? 'Approve Cash Payment' : 'Approve Payment'}
                      </button>
                    )}
                    {order.status === 'new' && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'preparing')}
                        disabled={approvingId === order.id}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                        style={{ background: 'rgba(245,158,11,0.12)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.25)' }}>
                        <ChefHat className="w-3.5 h-3.5" /> Accept Order
                      </button>
                    )}
                    {order.status === 'preparing' && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'ready')}
                        disabled={approvingId === order.id}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                        style={{ background: 'rgba(34,197,94,0.12)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.25)' }}>
                        {order.orderType === 'delivery' ? <Package className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                        {order.orderType === 'delivery' ? 'Mark Packed' : 'Mark Ready'}
                      </button>
                    )}
                    <button onClick={() => { if (confirm('Delete this order?')) deleteOrder(order.id); }}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl text-[10px] font-bold cursor-pointer transition-all"
                      style={{ color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
