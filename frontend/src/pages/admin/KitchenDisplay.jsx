import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, CheckCircle, ChefHat, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function KitchenDisplay() {
  const { orders, updateOrderStatus, restaurant, setOrders } = useApp();

  useEffect(() => {
    const interval = setInterval(async () => {
      if (restaurant?.slug) {
        try { const fresh = await api.getOrders(restaurant.slug); setOrders(fresh); } catch (err) {}
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [restaurant?.slug, setOrders]);

  const activeOrders = orders.filter(o => o.status === 'new' || o.status === 'preparing');

  const handleStatusChange = (orderId, currentStatus) => {
    updateOrderStatus(orderId, currentStatus === 'new' ? 'preparing' : 'ready');
  };

  const getElapsedTime = (isoString) => Math.floor((new Date() - new Date(isoString)) / 60000);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Kitchen Display</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Live Kitchen Order Tickets (KOT)</p>
        </div>
      </div>

      {activeOrders.length === 0 ? (
        <div className="admin-card p-16 text-center">
          <CheckCircle className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
          <p className="text-lg font-semibold" style={{...SERIF,  color: 'var(--admin-text-secondary)' }}>All orders completed</p>
          <p className="text-sm mt-2" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Kitchen is up to date</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeOrders.map((order, idx) => {
            const elapsed = getElapsedTime(order.timestamp);
            const isUrgent = elapsed >= 20;
            const isWarning = elapsed >= 10;
            return (
              <motion.div key={order.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: idx * 0.05 }}
                className="admin-card p-6 flex flex-col space-y-4"
                style={{ borderColor: isUrgent ? 'rgba(239,68,68,0.3)' : isWarning ? 'rgba(245,158,11,0.3)' : 'var(--admin-card-border)' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>#{order.id}</h3>
                    <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{...SANS,  color: 'var(--admin-text-muted)' }}>
                      {order.orderType === 'delivery' ? '🚚 Delivery' : order.tableId || '—'} · {new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isUrgent && <AlertTriangle className="w-5 h-5" style={{ color: '#ef4444' }} />}
                    <span className="text-xs font-bold px-3 py-1.5 rounded-full" style={{
                      background: isUrgent ? 'rgba(239,68,68,0.1)' : isWarning ? 'rgba(245,158,11,0.1)' : 'rgba(34,197,94,0.1)',
                      color: isUrgent ? '#ef4444' : isWarning ? '#f59e0b' : '#22c55e',
                      border: `1px solid ${isUrgent ? 'rgba(239,68,68,0.2)' : isWarning ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)'}`,
                    }}>
                      {elapsed}m
                    </span>
                  </div>
                </div>

                <div className="space-y-2" style={{ borderTop: '1px solid var(--admin-divider)', paddingTop: '1rem' }}>
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="font-medium" style={{...SANS,  color: 'var(--admin-text-primary)' }}>{item.name}</span>
                      <span className="font-bold" style={{...SANS,  color: '#ff5e00' }}>x{item.quantity}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[10px] font-bold uppercase px-3 py-1.5 rounded-full"
                    style={{ background: order.status === 'new' ? 'rgba(34,197,94,0.1)' : 'rgba(245,158,11,0.1)', color: order.status === 'new' ? '#22c55e' : '#f59e0b' }}>
                    {order.status}
                  </span>
                  <button onClick={() => handleStatusChange(order.id, order.status)}
                    className="ml-auto admin-btn-primary px-5 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    {order.status === 'new' ? <ChefHat className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    {order.status === 'new' ? 'Start Preparing' : 'Mark Ready'}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
