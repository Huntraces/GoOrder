import { useState, useEffect } from 'react';
import { Bell, Check, X, Clock, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminWaiterRequests() {
  const { tables, orders, activeRestaurantSlug } = useApp();
  const [requests, setRequests] = useState([]);

  // Resolve a human-readable table label from tableId or stored tableName
  const getTableLabel = (req) => {
    if (req.tableName && !req.tableName.match(/^[a-z0-9]{20,}$/i)) return req.tableName;
    const tableObj = tables.find(t => t.id === req.tableId);
    if (tableObj?.name) return tableObj.name;
    return req.tableName || `Table ${req.tableId?.slice(0, 8) || '?'}`;
  };

  useEffect(() => {
    if (!activeRestaurantSlug) return;
    api.getWaiterRequests(activeRestaurantSlug).then(setRequests).catch(() => {});

    const interval = setInterval(async () => {
      try {
        const fresh = await api.getWaiterRequests(activeRestaurantSlug);
        setRequests(fresh);
      } catch (err) {}
    }, 8000);
    return () => clearInterval(interval);
  }, [activeRestaurantSlug]);

  const handleAction = async (id, status) => {
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r));
    await api.updateWaiterRequest(activeRestaurantSlug, id, { status });
  };

  const handleQuickAction = async (service) => {
    const newReq = {
      tableId: 'counter',
      tableName: 'Counter',
      service, status: 'pending', time: 'just now',
    };
    const saved = await api.addWaiterRequest(activeRestaurantSlug, newReq);
    setRequests(prev => [saved, ...prev]);
  };

  const pendingCount = requests.filter(r => r.status === 'pending').length;
  const showRequests = requests.filter(r => r.status !== 'dismissed');

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Waiter Requests</h1>
        <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>
          {pendingCount} pending requests
        </p>
      </div>

      {showRequests.length === 0 ? (
        <div className="admin-card p-16 text-center">
          <Bell className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
          <p className="text-lg font-semibold" style={{...SERIF, color: 'var(--admin-text-secondary)' }}>No requests yet</p>
          <p className="text-sm mt-2" style={{...SANS, color: 'var(--admin-text-muted)' }}>Customer requests will appear here</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {showRequests.map((req, idx) => (
            <motion.div key={req.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
              className="admin-card p-5 flex items-center justify-between"
              style={{ background: req.status === 'pending' ? 'var(--admin-accent-soft)' : 'var(--admin-card-bg)', borderColor: req.status === 'pending' ? 'rgba(255,94,0,0.15)' : 'var(--admin-card-border)' }}>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center">
                  <Bell className="w-5 h-5" style={{ color: req.status === 'pending' ? '#ff5e00' : 'var(--admin-text-muted)' }} />
                </div>
                <div>
                  <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>{getTableLabel(req)}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>{req.service}</span>
                    <span className="text-[10px] flex items-center gap-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>
                      <Clock className="w-3 h-3" /> {req.time || 'recent'}
                    </span>
                  </div>
                </div>
              </div>
              {req.status === 'pending' ? (
                <div className="flex gap-2">
                  <button onClick={() => handleAction(req.id, 'completed')} className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all"
                    style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)' }}>
                    <Check className="w-4 h-4" style={{ color: '#22c55e' }} />
                  </button>
                  <button onClick={() => handleAction(req.id, 'dismissed')} className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all"
                    style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <X className="w-4 h-4" style={{ color: '#ef4444' }} />
                  </button>
                </div>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                  style={{ background: req.status === 'completed' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)', color: req.status === 'completed' ? '#22c55e' : '#ef4444' }}>
                  {req.status}
                </span>
              )}
            </motion.div>
          ))}
        </div>
      )}

      <div className="admin-card p-6">
        <p style={{ ...SANS, letterSpacing: '0.15em' }} className="text-[10px] uppercase font-bold mb-4" style={{ color: 'var(--admin-text-muted)' }}>Quick Actions</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {['Water Refill', 'Bill Request', 'Order Help', 'Cleaning'].map(action => (
            <button key={action} onClick={() => handleQuickAction(action)} className="admin-card p-4 rounded-xl text-center cursor-pointer transition-all active:scale-95"
              style={{ background: 'var(--admin-bg-alt)' }}>
              <p className="font-semibold text-xs" style={{...SANS, color: 'var(--admin-text-primary)' }}>{action}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
