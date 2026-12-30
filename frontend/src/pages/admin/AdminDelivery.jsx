import { useState, useEffect, useMemo } from 'react';
import { Bike, MapPin, Clock, CheckCircle, XCircle, Phone, User as UserIcon, ChevronDown, ChevronUp, RefreshCw, UserPlus, Truck, LogOut, ShoppingBag, Package, ArrowRight, List, ClipboardList, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { validators } from '../../lib/validation';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

const STAGES = [
  { key: 'assigned', label: 'Assigned', color: '#f59e0b', icon: UserPlus },
  { key: 'picked_up', label: 'Picked Up', color: '#3b82f6', icon: Package },
  { key: 'in_transit', label: 'In Transit', color: '#8b5cf6', icon: Truck },
  { key: 'delivered', label: 'Delivered', color: '#22c55e', icon: CheckCircle },
];

const ALL_STATUSES = [
  ...STAGES,
  { key: 'pending', label: 'Pending', color: '#ff5e00', icon: Clock },
  { key: 'failed', label: 'Failed', color: '#ef4444', icon: XCircle },
];

const STATUS_STYLE = (status) => {
  const s = ALL_STATUSES.find(st => st.key === status);
  if (!s) return { bg: 'rgba(100,100,100,0.1)', color: '#888', border: 'rgba(100,100,100,0.2)' };
  return {
    bg: `${s.color}18`,
    color: s.color,
    border: `${s.color}30`,
  };
};

export default function AdminDelivery() {
  const {
    orders, restaurant, activeRestaurantSlug,
    deliveryExecutives, deliveries,
    fetchDeliveryExecutives, addDeliveryExecutive,
    updateDeliveryExecutive, deleteDeliveryExecutive,
    fetchDeliveries, assignDelivery, updateDeliveryStatus,
    simulateDeliveryOrder,
  } = useApp();

  const [activeTab, setActiveTab] = useState('ready');
  const [activeFilter, setActiveFilter] = useState('all');
  const [showAddExecutive, setShowAddExecutive] = useState(false);
  const [execName, setExecName] = useState('');
  const [execPhone, setExecPhone] = useState('');
  const [execEmail, setExecEmail] = useState('');
  const [expandedDelivery, setExpandedDelivery] = useState(null);
  const [selectedExecutive, setSelectedExecutive] = useState({});
  const [deliveryAddress, setDeliveryAddress] = useState({});
  const [deliveryInstructions, setDeliveryInstructions] = useState({});
  const [showSimModal, setShowSimModal] = useState(false);
  const [simName, setSimName] = useState('Ravi Kumar');
  const [simPhone, setSimPhone] = useState('9988776655');
  const [simAddress, setSimAddress] = useState('House 42, Sector 14, Near City Center Mall');
  const [simInstructions, setSimInstructions] = useState('Call before reaching');
  const [simStatus, setSimStatus] = useState('');

  useEffect(() => {
    if (activeRestaurantSlug) {
      fetchDeliveryExecutives();
      fetchDeliveries();
    }
  }, [activeRestaurantSlug]);

  const readyForPickup = useMemo(() => {
    return orders.filter(o => {
      if (o.status !== 'ready' || o.orderType !== 'delivery') return false;
      const del = deliveries.find(d => d.orderId === o.id);
      return !del || del.status === 'pending';
    });
  }, [orders, deliveries]);

  const activeDeliveries = useMemo(() => {
    return deliveries.filter(d => ['assigned', 'picked_up', 'in_transit'].includes(d.status));
  }, [deliveries]);

  const completedDeliveries = useMemo(() => {
    return deliveries.filter(d => ['delivered', 'failed'].includes(d.status));
  }, [deliveries]);

  const availableExecutives = useMemo(() => {
    return deliveryExecutives.filter(e => e.status === 'available');
  }, [deliveryExecutives]);

  const completedToday = useMemo(() => {
    const today = new Date().toDateString();
    return deliveries.filter(d => d.status === 'delivered' && new Date(d.deliveredTime).toDateString() === today);
  }, [deliveries]);

  const stats = [
    { label: 'Ready for Pickup', value: readyForPickup.length, icon: Package, color: '#ff5e00' },
    { label: 'Active Deliveries', value: activeDeliveries.length, icon: Truck, color: '#3b82f6' },
    { label: 'Executives Available', value: availableExecutives.length, icon: Bike, color: '#22c55e' },
    { label: 'Completed Today', value: completedToday.length, icon: CheckCircle, color: '#8b5cf6' },
  ];

  const handleAddExecutive = async (e) => {
    e.preventDefault();
    const sName = validators.sanitize(execName);
    const sPhone = validators.sanitize(execPhone);
    if (!sName || !sPhone) return;
    const nameErr = validators.personName(sName);
    if (nameErr) { alert(nameErr); return; }
    const phoneErr = validators.phone(sPhone);
    if (phoneErr) { alert(phoneErr); return; }
    const res = await addDeliveryExecutive({ name: sName, phone: sPhone, email: validators.sanitize(execEmail) });
    if (res?.success) {
      setExecName(''); setExecPhone(''); setExecEmail('');
      setShowAddExecutive(false);
    }
  };

  const handleAssign = async (orderId) => {
    const executiveId = selectedExecutive[orderId];
    if (!executiveId) return;
    const addr = deliveryAddress[orderId] || '';
    const instr = deliveryInstructions[orderId] || '';
    await assignDelivery({ orderId, executiveId, deliveryAddress: addr, deliveryInstructions: instr });
  };

  const handleStatusUpdate = async (orderId, status) => {
    const now = new Date().toISOString();
    const data = { orderId, status };
    if (status === 'picked_up') data.pickupTime = now;
    if (status === 'delivered') data.deliveredTime = now;
    await updateDeliveryStatus(data);
  };

  const getNextStage = (status) => {
    if (status === 'assigned') return { key: 'picked_up', label: 'Mark as Picked Up' };
    if (status === 'picked_up') return { key: 'in_transit', label: 'Mark In Transit' };
    if (status === 'in_transit') return { key: 'delivered', label: 'Mark Delivered' };
    return null;
  };

  const getOrderForDelivery = (orderId) => orders.find(o => o.id === orderId);
  const getExecutiveName = (id) => deliveryExecutives.find(e => e.id === id)?.name || 'Unassigned';

  const handleSimulate = async (e) => {
    e.preventDefault();
    const sName = validators.sanitize(simName);
    const sPhone = validators.sanitize(simPhone);
    if (sName) {
      const nErr = validators.personName(sName);
      if (nErr) { alert(nErr); setSimStatus(''); return; }
    }
    setSimStatus('creating');
    const res = await simulateDeliveryOrder({
      name: simName.trim(),
      phone: simPhone.trim(),
      address: simAddress.trim(),
      instructions: simInstructions.trim(),
    });
    if (res?.success) {
      setSimStatus('success');
      setTimeout(() => { setShowSimModal(false); setSimStatus(''); }, 1500);
    } else {
      setSimStatus('error');
      setTimeout(() => setSimStatus(''), 3000);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Delivery Management</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>
            {activeDeliveries.length} active · {deliveryExecutives.length} executives
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowSimModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
            style={{ background: '#ff5e00', color: '#fff', border: 'none' }}>
            <ShoppingBag className="w-3.5 h-3.5" /> Simulate Order
          </button>
          <button onClick={() => { fetchDeliveryExecutives(); fetchDeliveries(); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
            style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
              className="admin-card p-5">
              <Icon className="w-5 h-5 mb-2" style={{ color: stat.color }} />
              <p className="text-2xl font-black" style={{...SANS, color: 'var(--admin-text-primary)' }}>{stat.value}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{stat.label}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="flex gap-2 pb-2 overflow-x-auto" style={{ borderBottom: '1px solid var(--admin-divider)' }}>
        {[
          { key: 'ready', label: 'Ready for Pickup', count: readyForPickup.length, icon: Package },
          { key: 'active', label: 'Active Deliveries', count: activeDeliveries.length, icon: Truck },
          { key: 'completed', label: 'Completed', count: completedDeliveries.length, icon: CheckCircle },
          { key: 'executives', label: 'Executives', count: deliveryExecutives.length, icon: Bike },
        ].map(tab => {
          const TabIcon = tab.icon;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 flex items-center gap-2"
              style={{
                background: activeTab === tab.key ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)',
                color: activeTab === tab.key ? '#ff5e00' : 'var(--admin-text-muted)',
                border: activeTab === tab.key ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)',
              }}>
              <TabIcon className="w-3.5 h-3.5" /> {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {/* ── TAB: READY FOR PICKUP ── */}
      {activeTab === 'ready' && (
        <div className="space-y-3">
          {readyForPickup.length === 0 ? (
            <div className="admin-card p-16 text-center">
              <Package className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
              <p className="text-sm font-semibold" style={{...SANS, color: 'var(--admin-text-secondary)' }}>No orders ready for pickup</p>
              <p className="text-xs mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Orders with status 'Ready' will appear here for executive assignment</p>
            </div>
          ) : (
            readyForPickup.map((order, idx) => {
              const existingDel = deliveries.find(d => d.orderId === order.id);
              return (
                <motion.div key={order.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                  className="admin-card p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ background: 'rgba(255,94,0,0.1)', border: '1px solid rgba(255,94,0,0.2)' }}>
                        <Package className="w-5 h-5" style={{ color: '#ff5e00' }} />
                      </div>
                      <div>
                        <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>#{order.id}</p>
                        <div className="flex items-center gap-2 text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>
                          <span className="flex items-center gap-1"><UserIcon className="w-3 h-3" /> {order.customerName || 'Guest'}</span>
                          {order.customerPhone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {order.customerPhone}</span>}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full"
                      style={{ background: 'rgba(255,94,0,0.1)', color: '#ff5e00' }}>
                      Ready
                    </span>
                  </div>

                  {(order.address || order.deliveryAddress) && (
                    <div className="flex items-start gap-1.5 mb-3 text-xs" style={{ color: 'var(--admin-text-secondary)' }}>
                      <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                      <span>{order.address || order.deliveryAddress}</span>
                    </div>
                  )}

                  {order.items && (
                    <div className="mb-3 text-xs space-y-1" style={{ color: 'var(--admin-text-secondary)' }}>
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>Items</p>
                      {order.items.map((item, i) => (
                        <div key={i} className="flex justify-between">
                          <span>{item.name} x{item.quantity}</span>
                          <span style={{ color: 'var(--admin-text-primary)' }}>{restaurant?.currency}{item.price * item.quantity}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-bold pt-1" style={{ borderTop: '1px solid var(--admin-divider)', color: 'var(--admin-text-primary)' }}>
                        <span>Total</span>
                        <span>{restaurant?.currency}{order.total}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <select value={selectedExecutive[order.id] || (existingDel?.executiveId || '')}
                      onChange={e => setSelectedExecutive({...selectedExecutive, [order.id]: e.target.value})}
                      className="admin-input flex-1 rounded-xl px-3 py-2.5 text-xs">
                      <option value="">Select Executive</option>
                      {deliveryExecutives.filter(e => e.status === 'available').map(e => (
                        <option key={e.id} value={e.id}>{e.name} ({e.phone})</option>
                      ))}
                    </select>
                    <input type="text" placeholder="Address" value={deliveryAddress[order.id] || ''}
                      onChange={e => setDeliveryAddress({...deliveryAddress, [order.id]: e.target.value})}
                      className="admin-input flex-1 rounded-xl px-3 py-2.5 text-xs" />
                    <input type="text" placeholder="Instructions" value={deliveryInstructions[order.id] || ''}
                      onChange={e => setDeliveryInstructions({...deliveryInstructions, [order.id]: e.target.value})}
                      className="admin-input hidden sm:block flex-1 rounded-xl px-3 py-2.5 text-xs" />
                    <button onClick={() => handleAssign(order.id)}
                      disabled={!selectedExecutive[order.id]}
                      className="px-4 py-2.5 rounded-xl text-[10px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                      style={{ background: '#ff5e00', color: '#fff' }}>
                      Assign
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* ── TAB: ACTIVE DELIVERIES ── */}
      {activeTab === 'active' && (
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap">
            {[{ key: 'all', label: 'All' }, ...STAGES.filter(s => s.key !== 'delivered').map(s => ({ key: s.key, label: s.label }))].map(f => (
              <button key={f.key} onClick={() => setActiveFilter(f.key)}
                className="px-3.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                style={{
                  background: activeFilter === f.key ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)',
                  color: activeFilter === f.key ? '#ff5e00' : 'var(--admin-text-muted)',
                  border: activeFilter === f.key ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)',
                }}>
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3">
            {activeDeliveries.length === 0 ? (
              <div className="admin-card p-16 text-center">
                <Truck className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
                <p className="text-sm font-semibold" style={{...SANS, color: 'var(--admin-text-secondary)' }}>No active deliveries</p>
                <p className="text-xs mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Assign an executive to start tracking delivery</p>
              </div>
            ) : (
              activeDeliveries
                .filter(d => activeFilter === 'all' || d.status === activeFilter)
                .map((del, idx) => {
                  const order = getOrderForDelivery(del.orderId);
                  const stage = ALL_STATUSES.find(s => s.key === del.status);
                  const next = getNextStage(del.status);
                  const isExpanded = expandedDelivery === del.orderId;
                  const stageIdx = STAGES.findIndex(s => s.key === del.status);

                  return (
                    <motion.div key={del.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
                      className="admin-card overflow-hidden">
                      <div className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                              style={{ background: `${stage?.color}18`, border: `1px solid ${stage?.color}30` }}>
                              {stage?.icon ? <stage.icon className="w-5 h-5" style={{ color: stage.color }} /> : <Truck className="w-5 h-5" style={{ color: '#888' }} />}
                            </div>
                            <div>
                              <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>#{del.orderId}</p>
                              <p className="text-xs flex items-center gap-1" style={{...SANS, color: 'var(--admin-text-secondary)' }}>
                                <UserIcon className="w-3 h-3" /> {order?.customerName || 'Guest'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full"
                              style={{ background: `${stage?.color}18`, color: stage?.color || '#888' }}>
                              {del.status.replace('_', ' ')}
                            </span>
                            <button onClick={() => setExpandedDelivery(isExpanded ? null : del.orderId)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                              style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 text-xs" style={{...SANS, color: 'var(--admin-text-muted)' }}>
                            <span className="flex items-center gap-1"><Bike className="w-3 h-3" /> {getExecutiveName(del.executiveId)}</span>
                            <span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant?.currency || '₹'}{order?.total || 0}</span>
                          </div>
                        </div>
                      </div>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden"
                            style={{ borderTop: '1px solid var(--admin-divider)' }}>
                            <div className="p-4 space-y-4">
                              <div className="p-3 rounded-xl" style={{ background: 'var(--admin-bg-alt)', border: '1px solid var(--admin-divider)' }}>
                                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{...SANS, color: 'var(--admin-text-muted)' }}>Customer Details</p>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <span style={{ color: 'var(--admin-text-secondary)' }}>Name: <strong style={{ color: 'var(--admin-text-primary)' }}>{order?.customerName || 'Guest'}</strong></span>
                                  <span style={{ color: 'var(--admin-text-secondary)' }}>Phone: <strong style={{ color: 'var(--admin-text-primary)' }}>{order?.customerPhone || '-'}</strong></span>
                                  {(order?.address || order?.deliveryAddress || del.deliveryAddress) && (
                                    <span className="col-span-2 flex items-start gap-1" style={{ color: 'var(--admin-text-secondary)' }}>
                                      <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                                      <span><strong>Address:</strong> {del.deliveryAddress || order?.address || order?.deliveryAddress}</span>
                                    </span>
                                  )}
                                  {del.deliveryInstructions && (
                                    <span className="col-span-2" style={{ color: 'var(--admin-text-secondary)' }}>
                                      <strong>Instructions:</strong> {del.deliveryInstructions}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="p-3 rounded-xl" style={{ background: 'var(--admin-bg-alt)', border: '1px solid var(--admin-divider)' }}>
                                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{...SANS, color: 'var(--admin-text-muted)' }}>Executive Info</p>
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs"
                                    style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6' }}>
                                    {getExecutiveName(del.executiveId).charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold" style={{ color: 'var(--admin-text-primary)' }}>{getExecutiveName(del.executiveId)}</p>
                                    {del.executiveId && (
                                      <p className="text-[10px]" style={{ color: 'var(--admin-text-muted)' }}>
                                        {deliveryExecutives.find(e => e.id === del.executiveId)?.phone || ''}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center gap-1.5">
                                  {STAGES.map((s, i) => {
                                    const isDone = i < stageIdx;
                                    const isCurrent = i === stageIdx;
                                    return (
                                      <div key={s.key} className="flex-1 flex flex-col items-center">
                                        <div className="w-full h-1.5 rounded-full" style={{
                                          background: isDone ? s.color : isCurrent ? s.color : 'var(--admin-divider)',
                                          opacity: isCurrent ? 0.6 : 1,
                                        }} />
                                        <div className="flex items-center gap-1 mt-1">
                                          <s.icon className="w-2.5 h-2.5" style={{
                                            color: isDone || isCurrent ? s.color : 'var(--admin-text-muted)',
                                          }} />
                                          <span className="text-[8px] font-bold uppercase" style={{
                                            color: isDone || isCurrent ? s.color : 'var(--admin-text-muted)',
                                          }}>{s.label}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                {next && (
                                  <button onClick={() => handleStatusUpdate(del.orderId, next.key)}
                                    className="w-full py-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                                    style={{ background: '#1a1a2e', color: '#fff' }}>
                                    <ArrowRight className="w-3.5 h-3.5" /> {next.label}
                                  </button>
                                )}
                              </div>

                              {order?.items && (
                                <div className="text-xs space-y-1" style={{ color: 'var(--admin-text-secondary)' }}>
                                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{...SANS, color: 'var(--admin-text-muted)' }}>Items</p>
                                  {order.items.map((item, i) => (
                                    <div key={i} className="flex justify-between">
                                      <span>{item.name} x{item.quantity}</span>
                                      <span style={{ color: 'var(--admin-text-primary)' }}>{restaurant?.currency}{item.price * item.quantity}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* ── TAB: COMPLETED ── */}
      {activeTab === 'completed' && (
        <div className="space-y-3">
          {completedDeliveries.length === 0 ? (
            <div className="admin-card p-16 text-center">
              <ClipboardList className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
              <p className="text-sm font-semibold" style={{...SANS, color: 'var(--admin-text-secondary)' }}>No completed deliveries</p>
              <p className="text-xs mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Completed and failed deliveries will appear here</p>
            </div>
          ) : (
            completedDeliveries.map((del, idx) => {
              const order = getOrderForDelivery(del.orderId);
              const s = ALL_STATUSES.find(st => st.key === del.status);
              const isDelivered = del.status === 'delivered';
              return (
                <motion.div key={del.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
                  className="admin-card p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ background: `${s?.color}18`, border: `1px solid ${s?.color}30` }}>
                        {isDelivered ? <CheckCircle className="w-5 h-5" style={{ color: '#22c55e' }} /> : <XCircle className="w-5 h-5" style={{ color: '#ef4444' }} />}
                      </div>
                      <div>
                        <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>#{del.orderId}</p>
                        <div className="flex items-center gap-2 text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>
                          <span>{order?.customerName || 'Guest'}</span>
                          <span className="flex items-center gap-1"><Bike className="w-3 h-3" /> {getExecutiveName(del.executiveId)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full"
                        style={{ background: `${s?.color}18`, color: s?.color }}>
                        {del.status}
                      </span>
                      {del.deliveredTime && (
                        <p className="text-[9px] mt-1" style={{ color: 'var(--admin-text-muted)' }}>
                          {new Date(del.deliveredTime).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* ── TAB: EXECUTIVES ── */}
      {activeTab === 'executives' && (
        <div className="space-y-4">
          <button onClick={() => setShowAddExecutive(true)}
            className="flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all"
            style={{ background: 'var(--admin-stat-bg)', color: '#ff5e00', border: '1px solid rgba(255,94,0,0.2)' }}>
            <UserPlus className="w-4 h-4" /> Add Delivery Executive
          </button>

          <AnimatePresence>
            {showAddExecutive && (
              <motion.form onSubmit={handleAddExecutive} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                className="admin-card p-4 space-y-3 overflow-hidden">
                <p className="text-xs font-bold" style={{...SANS, color: 'var(--admin-text-primary)' }}>New Executive</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input required placeholder="Full Name" value={execName} onChange={e => setExecName(e.target.value)}
                    className="admin-input rounded-xl px-3 py-2.5 text-xs" />
                  <input required placeholder="Phone Number" value={execPhone} onChange={e => setExecPhone(e.target.value.replace(/\D/g,'').slice(0,10))}
                    className="admin-input rounded-xl px-3 py-2.5 text-xs" />
                  <input placeholder="Email (optional)" value={execEmail} onChange={e => setExecEmail(e.target.value)}
                    className="admin-input rounded-xl px-3 py-2.5 text-xs" />
                </div>
                <div className="flex gap-2">
                  <button type="submit" disabled={!execName.trim() || !execPhone.trim()}
                    className="px-5 py-2.5 rounded-xl text-[10px] font-bold cursor-pointer disabled:opacity-50"
                    style={{ background: '#1a1a2e', color: '#fff' }}>
                    Add Executive
                  </button>
                  <button type="button" onClick={() => setShowAddExecutive(false)}
                    className="px-5 py-2.5 rounded-xl text-[10px] font-bold cursor-pointer"
                    style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                    Cancel
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="grid gap-3">
            {deliveryExecutives.length === 0 ? (
              <div className="admin-card p-12 text-center">
                <Bike className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--admin-text-muted)' }} />
                <p className="text-sm font-semibold" style={{...SANS, color: 'var(--admin-text-secondary)' }}>No delivery executives yet</p>
                <p className="text-xs mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Add your first delivery executive to get started</p>
              </div>
            ) : (
              deliveryExecutives.map((exec, idx) => {
                const statusColors = {
                  available: { bg: 'rgba(34,197,94,0.1)', color: '#22c55e' },
                  busy: { bg: 'rgba(245,158,11,0.1)', color: '#f59e0b' },
                  offline: { bg: 'rgba(100,100,100,0.1)', color: '#888' },
                };
                const sc = statusColors[exec.status] || statusColors.offline;
                return (
                  <motion.div key={exec.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                    className="admin-card p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm"
                        style={{ background: sc.bg, color: sc.color, border: `1px solid ${sc.color}20` }}>
                        {exec.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>{exec.name}</p>
                        <div className="flex items-center gap-2 text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>
                          <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{exec.phone}</span>
                          {exec.email && <span>· {exec.email}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full" style={{ background: sc.bg, color: sc.color }}>
                        {exec.status}
                      </span>
                      <div className="flex gap-1">
                        {exec.status !== 'offline' && (
                          <button onClick={() => updateDeliveryExecutive(exec.id, { status: 'offline' })}
                            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                            style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                            <LogOut className="w-3 h-3" />
                          </button>
                        )}
                        {exec.status === 'offline' && (
                          <button onClick={() => updateDeliveryExecutive(exec.id, { status: 'available' })}
                            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                            style={{ border: '1px solid rgba(34,197,94,0.2)', color: '#22c55e' }}>
                            <CheckCircle className="w-3 h-3" />
                          </button>
                        )}
                        <button onClick={() => { if (confirm(`Remove ${exec.name}?`)) deleteDeliveryExecutive(exec.id); }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                          style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444' }}>
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ── SIMULATION MODAL ── */}
      <AnimatePresence>
        {showSimModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-2xl overflow-hidden"
              style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)' }}>
              <div className="p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,94,0,0.1)' }}>
                    <ShoppingBag className="w-5 h-5" style={{ color: '#ff5e00' }} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold" style={{...SANS, color: 'var(--admin-text-primary)' }}>Simulate Delivery Order</h2>
                    <p className="text-[10px]" style={{...SANS, color: 'var(--admin-text-muted)' }}>Receive a demo order from a delivery partner</p>
                  </div>
                </div>

                <form onSubmit={handleSimulate} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Customer Name</label>
                      <input required value={simName} onChange={e => setSimName(e.target.value)}
                        className="admin-input w-full rounded-xl px-3 py-2.5 text-xs" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Phone</label>
                      <input required value={simPhone} onChange={e => setSimPhone(e.target.value)}
                        className="admin-input w-full rounded-xl px-3 py-2.5 text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Delivery Address</label>
                    <textarea required value={simAddress} onChange={e => setSimAddress(e.target.value)} rows={2}
                      className="admin-input w-full rounded-xl px-3 py-2.5 text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Instructions (optional)</label>
                    <input value={simInstructions} onChange={e => setSimInstructions(e.target.value)}
                      className="admin-input w-full rounded-xl px-3 py-2.5 text-xs" />
                  </div>

                  <div className="pt-3 flex gap-2">
                    <button type="submit" disabled={simStatus === 'creating'}
                      className="flex-1 py-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 transition-all"
                      style={{ background: simStatus === 'success' ? '#22c55e' : '#ff5e00', color: '#fff' }}>
                      {simStatus === 'creating' ? 'Creating...' : simStatus === 'success' ? 'Order Created!' : simStatus === 'error' ? 'Failed - Try Again' : 'Create Demo Order'}
                    </button>
                    <button type="button" onClick={() => { setShowSimModal(false); setSimStatus(''); }}
                      className="px-5 py-3 rounded-xl text-xs font-bold cursor-pointer"
                      style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
