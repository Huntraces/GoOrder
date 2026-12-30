import { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Plus, Minus, Trash2, Printer, CreditCard, Tag, Users, CheckCircle, Download, Share2, Smartphone, User, Percent, DollarSign } from 'lucide-react';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

function genOrderId() { return `#${Math.floor(1000 + Math.random() * 9000)}`; }

export default function POSPage() {
  const { menu, tables, restaurant, setOrders, orders } = useApp();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [orderType, setOrderType] = useState('dine-in');
  const [selectedTable, setSelectedTable] = useState('');
  const [cart, setCart] = useState([]);
  const [orderId] = useState(genOrderId);
  const [discountPct, setDiscountPct] = useState(0);
  const [discountAmt, setDiscountAmt] = useState(0);
  const [discountMode, setDiscountMode] = useState('pct');
  const [showDiscount, setShowDiscount] = useState(false);
  const [pax, setPax] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notification, setNotification] = useState(null);
  const [billModal, setBillModal] = useState(null);
  const receiptRef = useRef(null);
  const [shouldSplit, setShouldSplit] = useState(false);
  const [noPrintReceipt, setNoPrintReceipt] = useState(false);

  const categories = useMemo(() => ['All', ...new Set(menu.map(i => i.category).filter(Boolean))], [menu]);
  const filteredMenu = useMemo(() => menu.filter(item => {
    const matchesCat = activeCategory === 'All' || item.category === activeCategory;
    return matchesCat && item.name.toLowerCase().includes(search.toLowerCase());
  }), [menu, search, activeCategory]);

  const addToCart = (item) => setCart(prev => { const e = prev.find(i => i.id === item.id); return e ? prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i) : [...prev, { ...item, quantity: 1 }]; });
  const updateQty = (id, delta) => setCart(prev => prev.map(i => i.id === id ? (i.quantity + delta <= 0 ? null : { ...i, quantity: i.quantity + delta }) : i).filter(Boolean));
  const removeItem = (id) => setCart(prev => prev.filter(i => i.id !== id));

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxAmount = Number((subtotal * restaurant.taxRate / 100).toFixed(2));
  const serviceCharge = restaurant.serviceCharge;
  const preDiscountTotal = subtotal + taxAmount + serviceCharge;
  const finalDiscount = discountMode === 'pct' ? Number((preDiscountTotal * discountPct / 100).toFixed(2)) : Number(discountAmt.toFixed(2));
  const grandTotal = Number(Math.max(0, preDiscountTotal - finalDiscount).toFixed(2));
  const perPerson = Math.ceil(grandTotal / pax);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2000);
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    const newOrder = {
      id: orderId, restaurantSlug: restaurant.slug,
      tableId: selectedTable || 'counter', customerName, customerPhone,
      items: cart.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
      subtotal, tax: taxAmount, serviceCharge, discount: finalDiscount,
      total: grandTotal, status: 'new', orderType, pax,
      timestamp: new Date().toISOString(),
    };
    setOrders([newOrder, ...orders]);
    try { await api.placeOrder(newOrder); showNotification('Order placed!'); } catch (err) { showNotification('Order saved locally'); }
    setBillModal(newOrder);
    setNoPrintReceipt(true);
    setCart([]); setCustomerName(''); setCustomerPhone(''); setDiscountPct(0); setDiscountAmt(0); setPax(1);
  };

  const printReceipt = () => {
    if (!billModal) return;
    setNoPrintReceipt(true);
    setTimeout(() => {
      const printWin = window.open('', '_blank');
      printWin.document.write(getReceiptHTML(billModal));
      printWin.document.close();
      printWin.focus();
      setTimeout(() => { printWin.print(); }, 500);
    }, 200);
  };

  const shareWhatsApp = () => {
    if (!billModal) return;
    const text = getWhatsAppText(billModal);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const downloadBill = () => {
    if (!billModal) return;
    const html = getReceiptHTML(billModal);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bill-${billModal.id.replace('#', '')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Bill downloaded!');
  };

  const getWhatsAppText = (order) => {
    const cur = restaurant.currency || '₹';
    const tableName = order.orderType === 'delivery' ? '🚚 Delivery' : tables.find(t => t.id === order.tableId)?.name || order.tableId || 'Counter';
    let text = `🧾 *${restaurant.name}*\n`;
    text += `_${restaurant.category}_\n`;
    text += `━━━━━━━━━━━━━━━━━\n`;
    text += `📋 Order: ${order.id}\n`;
    text += `📅 ${new Date(order.timestamp).toLocaleString()}\n`;
    text += `🪑 Table: ${tableName}\n`;
    if (order.customerName) text += `👤 ${order.customerName}${order.customerPhone ? ` (${order.customerPhone})` : ''}\n`;
    text += `━━━━━━━━━━━━━━━━━\n`;
    order.items.forEach(item => {
      text += `${item.name} ×${item.quantity}  ${cur}${(item.price * item.quantity).toFixed(2)}\n`;
    });
    text += `━━━━━━━━━━━━━━━━━\n`;
    text += `Subtotal:      ${cur}${order.subtotal.toFixed(2)}\n`;
    text += `Tax (${restaurant.taxRate}%):  ${cur}${order.tax.toFixed(2)}\n`;
    text += `Service:       ${cur}${order.serviceCharge.toFixed(2)}\n`;
    if (order.discount > 0) text += `Discount:     -${cur}${order.discount.toFixed(2)}\n`;
    text += `*Total:        ${cur}${order.total.toFixed(2)}*\n`;
    text += `━━━━━━━━━━━━━━━━━\n`;
    text += `💳 Pay: ${restaurant?.upiId || `pay@${restaurant?.slug}.upi`}\n`;
    text += `━━━━━━━━━━━━━━━━━\n`;
    text += `🙏 Thank You For Dining With Us!`;
    return text;
  };

  const getReceiptHTML = (order) => {
    const cur = restaurant.currency || '₹';
    const tableName = order.orderType === 'delivery' ? '🚚 Delivery' : tables.find(t => t.id === order.tableId)?.name || order.tableId || 'Counter';
    const itemsHtml = order.items.map(item =>
      `<tr style="border-bottom:1px solid #eee"><td style="padding:6px 4px;font-size:11px;font-weight:700;color:#1a1a2e">${item.quantity}</td><td style="padding:6px 4px;font-size:11px;color:#333">${item.name}</td><td style="padding:6px 4px;font-size:11px;font-weight:600;color:#333;text-align:right">${cur}${(item.price * item.quantity).toFixed(2)}</td></tr>`
    ).join('');
    const discountHtml = order.discount > 0 ? `<tr><td style="color:#22c55e;padding:4px 0;font-size:11px">Discount</td><td style="color:#22c55e;padding:4px 0;font-size:11px;text-align:right">-${cur}${order.discount.toFixed(2)}</td></tr>` : '';
    return `<!DOCTYPE html><html><head><title>Receipt - ${order.id}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&display=swap');
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'DM Sans', sans-serif; width: 320px; margin: 0 auto; padding: 0; background: #fff; color: #111; }
      .header { text-align: center; padding: 24px 20px 16px; }
      .logo { width: 44px; height: 44px; border-radius: 50%; background: #1a1a2e; margin: 0 auto 10px; display: flex; align-items: center; justify-content: center; }
      .logo span { color: #fff; font-size: 18px; font-weight: 800; }
      .header h1 { font-size: 20px; font-weight: 800; }
      .header p { font-size: 10px; color: #888; margin-top: 2px; font-weight: 600; }
      .divider { height: 1px; background: linear-gradient(90deg, transparent, #ddd, transparent); margin: 0 20px; }
      .meta { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; font-size: 10px; color: #888; }
      .meta .tag { padding: 2px 8px; border-radius: 99px; background: #f0f0f0; font-weight: 700; color: #555; }
      .customer { display: flex; justify-content: space-between; align-items: center; margin: 0 20px 12px; padding: 10px 14px; background: #f8f9fa; border-radius: 12px; border: 1px solid #eee; }
      .customer .info { display: flex; align-items: center; gap: 8px; }
      .customer .avatar { width: 26px; height: 26px; border-radius: 50%; background: #1a1a2e; display: flex; align-items: center; justify-content: center; }
      .customer .avatar svg { width: 12px; height: 12px; fill: #fff; }
      .customer .name { font-size: 11px; font-weight: 700; color: #333; }
      .customer .phone { font-size: 10px; color: #888; }
      .section-label { display: flex; align-items: center; gap: 8px; padding: 0 20px; margin-bottom: 8px; }
      .section-label hr { flex: 1; border: none; height: 1px; background: #eee; }
      .section-label span { font-size: 9px; font-weight: 800; color: #aaa; letter-spacing: 2px; }
      table.items { width: calc(100% - 40px); margin: 0 20px; border-collapse: collapse; }
      table.items th { text-align: left; font-size: 9px; padding: 6px 4px; color: #888; font-weight: 700; letter-spacing: 1px; border-bottom: 2px solid #1a1a2e; }
      table.items th:last-child { text-align: right; }
      .totals { margin: 12px 20px; padding: 12px 14px; background: #f8f9fa; border-radius: 12px; }
      .totals .row { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 11px; }
      .totals .row .label { color: #888; }
      .totals .row .value { font-weight: 600; color: #555; }
      .totals .sep { height: 1px; background: #ddd; margin: 6px 0; }
      .totals .grand { display: flex; justify-content: space-between; align-items: center; }
      .totals .grand .label { font-size: 13px; font-weight: 800; color: #1a1a2e; }
      .totals .grand .value { font-size: 18px; font-weight: 900; color: #1a1a2e; }
      .payment { text-align: center; margin: 0 20px 16px; padding: 14px; border: 1px dashed #ddd; border-radius: 12px; background: #fafafa; }
      .payment .title { font-size: 10px; font-weight: 800; color: #1a1a2e; margin-bottom: 6px; letter-spacing: 1px; }
      .payment .upi { font-size: 10px; color: #888; }
      .payment .upi span { font-weight: 700; color: #333; }
      .payment .qr { display: inline-block; padding: 6px; background: #fff; border-radius: 10px; border: 1px solid #eee; margin-top: 8px; }
      .payment .qr img { width: 80px; height: 80px; display: block; }
      .footer { text-align: center; padding: 14px 20px 20px; border-top: 1px solid #eee; }
      .footer p { margin: 0; }
      .footer .thanks { font-weight: 700; font-size: 11px; color: #1a1a2e; }
      .footer .powered { font-size: 9px; color: #bbb; letter-spacing: 1px; margin-top: 2px; }
    </style></head><body>
    <div class="header">
      <div class="logo"><span>G</span></div>
      <h1>${restaurant.name}</h1>
      <p>${restaurant.category || ''}</p>
    </div>
    <div class="divider"></div>
    <div class="meta">
      <span style="font-weight:700;color:#555">#${order.id}</span>
      <span>${new Date(order.timestamp).toLocaleString()}</span>
      <span class="tag">${tableName}</span>
    </div>
    ${order.customerName ? `<div class="customer"><div class="info"><div class="avatar"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M4 21v-1a6 6 0 016-6h4a6 6 0 016 6v1"/></svg></div><div><p class="name">${order.customerName}</p>${order.customerPhone ? `<p class="phone">${order.customerPhone}</p>` : ''}</div></div><span style="font-size:9px;color:#aaa;font-weight:600">GUEST</span></div>` : ''}
    <div class="section-label"><hr/><span>ORDER ITEMS</span><hr/></div>
    <table class="items"><thead><tr><th style="width:30px">QTY</th><th>ITEM</th><th style="width:70px;text-align:right">AMOUNT</th></tr></thead><tbody>
    ${itemsHtml}
    </tbody></table>
    <div class="totals">
      <div class="row"><span class="label">Subtotal</span><span class="value">${cur}${order.subtotal.toFixed(2)}</span></div>
      <div class="row"><span class="label">Tax (${restaurant.taxRate}%)</span><span class="value">${cur}${order.tax.toFixed(2)}</span></div>
      <div class="row"><span class="label">Service Charge</span><span class="value">${cur}${order.serviceCharge.toFixed(2)}</span></div>
      ${discountHtml}
      <div class="sep"></div>
      <div class="grand"><span class="label">TOTAL</span><span class="value">${cur}${order.total.toFixed(2)}</span></div>
    </div>
    <div class="payment">
      <p class="title">PAYMENT</p>
      <p class="upi">UPI: <span>${restaurant?.upiId || `pay@${restaurant?.slug}.upi`}</span></p>
      ${restaurant?.upiId ? `<div class="qr"><img src="https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(`upi://pay?pa=${restaurant.upiId}&am=${order.total}&tn=Order%20${order.id}&cu=INR`)}" alt="QR"/></div>` : ''}
    </div>
    <div class="footer">
      <p class="thanks">Thank You For Dining With Us!</p>
      <p class="powered">POWERED BY GOORDER</p>
    </div>
    </body></html>`;
  };

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--admin-bg)' }}>
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Menu */}
        <div className="w-3/5 flex flex-col overflow-hidden" style={{ borderRight: '1px solid var(--admin-divider)' }}>
          <div className="p-5 space-y-4 shrink-0" style={{ background: 'var(--admin-header-bg)', borderBottom: '1px solid var(--admin-divider)' }}>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold" style={{...SERIF, color: 'var(--admin-text-primary)' }}>POS Terminal</h1>
              <div className="flex items-center gap-2 rounded-xl p-1" style={{ border: '1px solid var(--admin-divider)' }}>
                {['dine-in', 'delivery', 'pickup'].map(type => (
                  <button key={type} onClick={() => setOrderType(type)} className="px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                    style={{ background: orderType === type ? '#ff5e00' : 'transparent', color: orderType === type ? '#fff' : 'var(--admin-text-muted)' }}>
                    {type}
                  </button>
                ))}
              </div>
            </div>
            <div className="admin-input flex items-center gap-2 px-4 py-2.5">
              <Search className="w-4 h-4" style={{ color: 'var(--admin-text-muted)' }} />
              <input type="text" placeholder="Search menu items..." value={search} onChange={e => setSearch(e.target.value)}
                className="bg-transparent border-none outline-none text-xs flex-1" style={{ color: 'var(--admin-text-primary)' }} />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {categories.map(c => (
                <button key={c} onClick={() => setActiveCategory(c)} className="px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer"
                  style={{ background: activeCategory === c ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: activeCategory === c ? '#ff5e00' : 'var(--admin-text-muted)', border: activeCategory === c ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredMenu.map(item => (
                <button key={item.id} onClick={() => addToCart(item)} className="admin-card p-3 text-left transition-all cursor-pointer group hover:shadow-md active:scale-[0.98]">
                  <img src={item.image} alt={item.name} className="w-full h-24 object-cover rounded-xl mb-2" />
                  <p className="font-bold text-sm line-clamp-1" style={{...SERIF, color: 'var(--admin-text-primary)' }}>{item.name}</p>
                  <p className="text-xs font-bold" style={{...SANS, color: '#ff5e00' }}>{restaurant.currency}{item.price}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel - Cart */}
        <div className="w-2/5 flex flex-col overflow-hidden" style={{ background: 'var(--admin-bg-alt)' }}>
          <div className="p-5 shrink-0 space-y-2.5" style={{ borderBottom: '1px solid var(--admin-divider)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Current Order</h2>
              <span className="text-xs font-bold" style={{...SANS, color: 'var(--admin-text-muted)' }}>{orderId}</span>
            </div>
            <select value={selectedTable} onChange={e => setSelectedTable(e.target.value)} className="admin-input w-full rounded-xl px-3 py-2.5 text-xs">
              <option value="">Select Table</option>
              {tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              <option value="counter">Takeaway</option>
            </select>
            <div className="flex gap-2">
              <input type="text" placeholder="Customer name" value={customerName} onChange={e => setCustomerName(e.target.value)} className="admin-input flex-1 rounded-xl px-3 py-2.5 text-xs" />
              <input type="tel" placeholder="Phone" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} className="admin-input w-28 rounded-xl px-3 py-2.5 text-xs" />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--admin-text-muted)' }} />
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{...SANS, color: 'var(--admin-text-muted)' }}>Pax</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setPax(Math.max(1, pax - 1))} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>-</button>
                <span className="text-xs font-bold w-6 text-center" style={{...SANS, color: 'var(--admin-text-primary)' }}>{pax}</span>
                <button onClick={() => setPax(pax + 1)} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: '#ff5e00' }}>+</button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center" style={{ color: 'var(--admin-text-muted)' }}>
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4">
                  <svg className="w-8 h-8" style={{ color: '#ff5e00' }} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" /></svg>
                </div>
                <p style={SANS} className="text-sm font-semibold">No items added</p>
                <p style={SANS} className="text-xs mt-1">Select items from the menu</p>
              </div>
            ) : (
              <div className="space-y-2">
                {cart.map(item => (
                  <div key={item.id} className="admin-card p-3 flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold line-clamp-1" style={{...SANS, color: 'var(--admin-text-primary)' }}>{item.name}</p>
                      <p className="text-[10px] font-bold" style={{...SANS, color: '#ff5e00' }}>{restaurant.currency}{item.price}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => updateQty(item.id, -1)} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}><Minus className="w-3 h-3" /></button>
                      <span className="text-xs font-bold w-5 text-center" style={{...SANS, color: 'var(--admin-text-primary)' }}>{item.quantity}</span>
                      <button onClick={() => updateQty(item.id, 1)} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: '#ff5e00' }}><Plus className="w-3 h-3" /></button>
                      <button onClick={() => removeItem(item.id)} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" style={{ color: '#ef4444' }}><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 shrink-0 space-y-3" style={{ borderTop: '1px solid var(--admin-divider)', background: 'var(--admin-header-bg)' }}>
            <div className="space-y-1.5 text-xs" style={SANS}>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-secondary)' }}><span>Subtotal</span><span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant.currency}{subtotal}</span></div>
              <div className="flex justify-between" style={{ color: 'var(--admin-text-secondary)' }}><span>Tax ({restaurant.taxRate}%)</span><span className="font-bold" style={{ color: 'var(--admin-text-primary)' }}>{restaurant.currency}{taxAmount}</span></div>
              <div className="flex justify-between items-center" style={{ color: 'var(--admin-text-secondary)' }}>
                <span>Discount</span>
                <button onClick={() => setShowDiscount(!showDiscount)} className="flex items-center gap-1 cursor-pointer" style={{ color: '#ff5e00' }}>
                  <Tag className="w-3 h-3" /> {discountMode === 'pct' ? `${discountPct}%` : `${restaurant.currency}${discountAmt}`}
                </button>
              </div>
              {showDiscount && (
                <div className="space-y-2 pt-1">
                  <div className="flex gap-2">
                    <button onClick={() => setDiscountMode('pct')} className={`px-2 py-1 rounded-lg text-[9px] font-bold uppercase transition-all ${discountMode === 'pct' ? '' : ''}`}
                      style={{ background: discountMode === 'pct' ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: discountMode === 'pct' ? '#ff5e00' : 'var(--admin-text-muted)', border: `1px solid ${discountMode === 'pct' ? 'rgba(255,94,0,0.2)' : 'var(--admin-divider)'}` }}>
                      <Percent className="w-3 h-3 inline mr-1" />%
                    </button>
                    <button onClick={() => setDiscountMode('amt')} className={`px-2 py-1 rounded-lg text-[9px] font-bold uppercase transition-all ${discountMode === 'amt' ? '' : ''}`}
                      style={{ background: discountMode === 'amt' ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: discountMode === 'amt' ? '#ff5e00' : 'var(--admin-text-muted)', border: `1px solid ${discountMode === 'amt' ? 'rgba(255,94,0,0.2)' : 'var(--admin-divider)'}` }}>
                      <DollarSign className="w-3 h-3 inline mr-1" />Fixed
                    </button>
                  </div>
                  {discountMode === 'pct' ? (
                    <div className="flex items-center gap-2">
                      <input type="range" min={0} max={50} value={discountPct} onChange={e => setDiscountPct(Number(e.target.value))} className="flex-1" style={{ accentColor: '#ff5e00' }} />
                      <span className="text-xs font-bold w-8 text-right" style={{ color: '#ff5e00' }}>{discountPct}%</span>
                    </div>
                  ) : (
                    <input type="number" min={0} placeholder="Amt" value={discountAmt || ''} onChange={e => setDiscountAmt(Number(e.target.value))} className="admin-input w-full px-3 py-1.5 text-xs" />
                  )}
                  {finalDiscount > 0 && (
                    <div className="flex justify-between text-[10px]" style={{ color: '#22c55e' }}>
                      <span>Discount Applied</span>
                      <span className="font-bold">-{restaurant.currency}{finalDiscount.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input type="checkbox" id="splitBill" checked={shouldSplit} onChange={e => setShouldSplit(e.target.checked)} className="rounded" style={{ accentColor: '#ff5e00' }} />
                <label htmlFor="splitBill" className="text-[10px]" style={{ color: 'var(--admin-text-muted)' }}>Split bill ({pax} pax = {restaurant.currency}{perPerson}/person)</label>
              </div>
              <div style={{ borderTop: '1px dashed rgba(255,94,0,0.3)' }} className="my-1" />
              <div className="flex justify-between text-base">
                <span className="text-[10px] uppercase font-bold tracking-wider" style={{...SANS, color: 'var(--admin-text-primary)' }}>Total</span>
                <div className="text-right">
                  <span className="text-xl font-bold" style={{...SERIF, color: '#ff5e00' }}>{restaurant.currency}{grandTotal}</span>
                  {shouldSplit && pax > 1 && (
                    <div className="text-[9px] font-semibold" style={{ color: 'var(--admin-text-muted)' }}>{restaurant.currency}{perPerson} each</div>
                  )}
                </div>
              </div>
            </div>
            <button onClick={handlePlaceOrder} disabled={cart.length === 0}
              className="admin-btn-primary w-full py-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50">
              <CreditCard className="w-4 h-4" /> Generate Bill & Place Order
            </button>
          </div>
        </div>
      </div>

      {/* Bill Preview Modal */}
      <AnimatePresence>
        {billModal && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setBillModal(null)}
              className="fixed inset-0 z-50 print:hidden" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 print:p-0"
              style={{ pointerEvents: 'none' }}>
              <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 420, maxHeight: '92vh', display: 'flex', flexDirection: 'column', borderRadius: 24, overflow: 'hidden', boxShadow: '0 25px 80px rgba(0,0,0,0.35)' }}>
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 print:hidden shrink-0"
                  style={{ background: '#1a1a2e', color: '#fff' }}>
                  <div className="flex items-center gap-2.5">
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} />
                    <h2 className="text-sm font-bold tracking-wide" style={{ fontFamily: "'DM Sans', sans-serif" }}>BILL GENERATED</h2>
                  </div>
                  <button onClick={() => setBillModal(null)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all hover:bg-white/10"
                    style={{ background: 'rgba(255,255,255,0.08)' }}>
                    <X className="w-3.5 h-3.5" color="#fff" />
                  </button>
                </div>

                {/* Receipt Body */}
                <div className="flex-1 overflow-y-auto" style={{ background: '#fff' }}>
                  <div ref={receiptRef} className="p-6" style={{ color: '#111' }}>
                    {/* Restaurant Header */}
                    <div className="text-center mb-5">
                      <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#1a1a2e', margin: '0 auto 10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ color: '#fff', fontSize: 20, fontWeight: 800, fontFamily: "'DM Sans', sans-serif" }}>G</span>
                      </div>
                      <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, fontFamily: "'DM Sans', sans-serif" }}>{restaurant.name}</h1>
                      <p style={{ fontSize: 10, color: '#888', marginTop: 2, fontWeight: 600 }}>{restaurant.category}</p>
                    </div>

                    {/* Divider */}
                    <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, #ddd, transparent)', marginBottom: 14 }} />

                    {/* Order Meta */}
                    <div className="flex justify-between items-center text-[10px] mb-4" style={{ color: '#888' }}>
                      <span style={{ fontWeight: 700, color: '#555' }}>#{billModal.id}</span>
                      <span style={{ fontWeight: 600 }}>{new Date(billModal.timestamp).toLocaleString()}</span>
                      <span style={{ padding: '2px 8px', borderRadius: 99, background: '#f0f0f0', fontWeight: 700, color: '#555' }}>
                        {billModal.orderType === 'delivery'
                          ? '🚚 Delivery'
                          : billModal.orderType === 'pickup'
                            ? '📦 Pickup'
                            : tables.find(t => t.id === billModal.tableId)?.name || billModal.tableId || 'Counter'}
                      </span>
                    </div>

                    {/* Customer Info */}
                    {(billModal.customerName || billModal.customerPhone) && (
                      <div className="mb-4 p-3 rounded-xl" style={{ background: '#f8f9fa', border: '1px solid #eee' }}>
                        <div className="flex items-center gap-2">
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#1a1a2e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <User size={12} color="#fff" />
                          </div>
                          <div>
                            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: '#333' }}>{billModal.customerName || 'Guest'}</p>
                            {billModal.customerPhone && <p style={{ margin: 0, fontSize: 10, color: '#888' }}>{billModal.customerPhone}</p>}
                          </div>
                        </div>
                        {billModal.orderType === 'delivery' && billModal.deliveryAddress && (
                          <div className="mt-2 pt-2" style={{ borderTop: '1px solid #eee' }}>
                            <p style={{ margin: 0, fontSize: 9, color: '#ff8a65', fontWeight: 700, letterSpacing: 0.5 }}>
                              🚚 DELIVERY ADDRESS
                            </p>
                            <p style={{ margin: '2px 0 0', fontSize: 10, color: '#555' }}>{billModal.deliveryAddress}</p>
                            {billModal.deliveryInstructions && (
                              <p style={{ margin: '2px 0 0', fontSize: 9, color: '#888', fontStyle: 'italic' }}>
                                📝 {billModal.deliveryInstructions}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Items Section */}
                    <div className="mb-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div style={{ flex: 1, height: 1, background: '#eee' }} />
                        <span style={{ fontSize: 9, fontWeight: 800, color: '#aaa', letterSpacing: 2 }}>ORDER ITEMS</span>
                        <div style={{ flex: 1, height: 1, background: '#eee' }} />
                      </div>

                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ borderBottom: '2px solid #1a1a2e' }}>
                            <th style={{ textAlign: 'left', fontSize: 9, padding: '6px 4px', color: '#888', fontWeight: 700, letterSpacing: 1, width: 30 }}>QTY</th>
                            <th style={{ textAlign: 'left', fontSize: 9, padding: '6px 4px', color: '#888', fontWeight: 700, letterSpacing: 1 }}>ITEM</th>
                            <th style={{ textAlign: 'right', fontSize: 9, padding: '6px 4px', color: '#888', fontWeight: 700, letterSpacing: 1, width: 70 }}>AMOUNT</th>
                          </tr>
                        </thead>
                        <tbody>
                          {billModal.items.map((item, idx) => (
                            <tr key={idx} style={{ borderBottom: idx < billModal.items.length - 1 ? '1px solid #f0f0f0' : 'none' }}>
                              <td style={{ fontSize: 11, padding: '7px 4px', fontWeight: 700, color: '#1a1a2e' }}>{item.quantity}</td>
                              <td style={{ fontSize: 11, padding: '7px 4px', color: '#333' }}>{item.name}</td>
                              <td style={{ fontSize: 11, padding: '7px 4px', textAlign: 'right', fontWeight: 600, color: '#333' }}>{restaurant.currency}{(item.price * item.quantity).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals */}
                    <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '12px 14px', marginBottom: 4 }}>
                      {[
                        { label: 'Subtotal', value: billModal.subtotal },
                        { label: `Tax (${restaurant.taxRate}%)`, value: billModal.tax },
                        { label: 'Service Charge', value: billModal.serviceCharge },
                        billModal.orderType === 'delivery' && { label: 'Delivery Fee', value: billModal.deliveryFee || 0 },
                      ].filter(Boolean).map((row, i) => (
                        <div key={i} className="flex justify-between mb-1.5" style={{ fontSize: 11 }}>
                          <span style={{ color: '#888' }}>{row.label}</span>
                          <span style={{ fontWeight: 600, color: '#555' }}>{restaurant.currency}{row.value.toFixed(2)}</span>
                        </div>
                      ))}
                      {billModal.discount > 0 && (
                        <div className="flex justify-between mb-1.5" style={{ fontSize: 11 }}>
                          <span style={{ color: '#22c55e' }}>Discount</span>
                          <span style={{ fontWeight: 600, color: '#22c55e' }}>-{restaurant.currency}{billModal.discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div style={{ height: 1, background: '#ddd', margin: '8px 0' }} />
                      <div className="flex justify-between items-center">
                        <span style={{ fontSize: 13, fontWeight: 800, color: '#1a1a2e' }}>TOTAL</span>
                        <span style={{ fontSize: 18, fontWeight: 900, color: '#1a1a2e' }}>{restaurant.currency}{billModal.total.toFixed(2)}</span>
                      </div>
                      {shouldSplit && pax > 1 && (
                        <div className="flex justify-between mt-1" style={{ fontSize: 10 }}>
                          <span style={{ color: '#888' }}>Per Person ({pax} pax)</span>
                          <span style={{ fontWeight: 700, color: '#555' }}>{restaurant.currency}{perPerson}</span>
                        </div>
                      )}
                    </div>

                    {/* Payment Details */}
                    <div className="text-center mb-4 p-4 rounded-xl" style={{ border: '1px dashed #ddd', background: '#fafafa' }}>
                      <p style={{ fontSize: 10, fontWeight: 800, color: '#1a1a2e', margin: '0 0 6px', letterSpacing: 1 }}>PAYMENT</p>
                      <p style={{ fontSize: 10, color: '#888', margin: '0 0 8px' }}>
                        UPI: <span style={{ fontWeight: 700, color: '#333' }}>{restaurant?.upiId || `pay@${restaurant?.slug}.upi`}</span>
                      </p>
                      {restaurant?.upiId && (
                        <div style={{ display: 'inline-block', padding: 6, background: '#fff', borderRadius: 10, border: '1px solid #eee', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(`upi://pay?pa=${restaurant.upiId}&am=${billModal.total}&tn=Order%20${billModal.id}&cu=INR`)}`}
                            alt="UPI QR"
                            style={{ width: 90, height: 90, display: 'block' }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Footer */}
                    <div className="text-center pt-4" style={{ borderTop: '1px solid #eee' }}>
                      <p style={{ fontWeight: 700, fontSize: 11, margin: '0 0 2px', color: '#1a1a2e' }}>Thank You For Dining With Us!</p>
                      <p style={{ fontSize: 9, margin: 0, color: '#bbb', letterSpacing: 1 }}>POWERED BY GOORDER</p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-4 space-y-2.5 print:hidden shrink-0" style={{ background: '#f5f6f8', borderTop: '1px solid #e8e8e8' }}>
                  <div className="grid grid-cols-3 gap-2.5">
                    <button onClick={printReceipt}
                      className="py-3 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
                      style={{ background: '#fff', color: '#333', border: '1px solid #ddd', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                    <button onClick={shareWhatsApp}
                      className="py-3 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
                      style={{ background: '#fff', color: '#25D366', border: '1px solid #25D36633' }}>
                      <Share2 className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                    <button onClick={downloadBill}
                      className="py-3 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
                      style={{ background: '#fff', color: '#333', border: '1px solid #ddd', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                  <button onClick={() => setBillModal(null)}
                    className="w-full py-3 rounded-xl text-[10px] font-bold cursor-pointer transition-all active:scale-95"
                    style={{ background: '#1a1a2e', color: '#fff', boxShadow: '0 4px 12px rgba(26,26,46,0.25)' }}>
                    <CheckCircle className="w-3.5 h-3.5 inline mr-1.5" /> Done
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notification && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-2xl p-4 shadow-2xl flex items-center gap-3"
            style={{ background: '#22c55e', color: '#fff' }}>
            <CheckCircle className="w-5 h-5" />
            <span style={SANS} className="font-bold text-xs">{notification}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
