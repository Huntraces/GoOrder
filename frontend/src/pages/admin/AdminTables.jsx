import { useState, useEffect, useCallback } from 'react';
import { PlusCircle, QrCode, ExternalLink, Printer, Plus, X, Share2, Clipboard, Check, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import { validators } from '../../lib/validation';
import { motion, AnimatePresence } from 'framer-motion';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminTables() {
  const { tables, addTable, restaurant } = useApp();
  const [newTableName, setNewTableName] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedFlyerTable, setSelectedFlyerTable] = useState(null);
  const [copiedTableId, setCopiedTableId] = useState(null);
  const [qrTokens, setQrTokens] = useState({});
  const [regeneratingId, setRegeneratingId] = useState(null);

  const origin = window.location.origin;

  useEffect(() => {
    if (!restaurant?.slug) return;
    api.getTableQrTokens(restaurant.slug).then(tokens => {
      const map = {};
      tokens.forEach(t => { map[t.id] = t; });
      setQrTokens(map);
    }).catch(() => {});
  }, [restaurant?.slug, tables.length]);

  const handleAddTable = async (e) => {
    e.preventDefault();
    const tableName = validators.sanitize(newTableName);
    const nameErr = validators.tableName(tableName);
    if (nameErr) { alert(nameErr); return; }
    const success = await addTable(tableName);
    if (success) { setNewTableName(''); setIsAddOpen(false); }
    else alert("A table with this name already exists.");
  };

  const getTableUrl = useCallback((tableId) => {
    const entry = qrTokens[tableId];
    if (!entry) return `${origin}/${restaurant.slug}/${tableId}`;
    return `${origin}/${restaurant.slug}/${tableId}?token=${entry.token}`;
  }, [qrTokens, origin, restaurant?.slug]);

  const getQrCodeApiUrl = useCallback((tableId) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(getTableUrl(tableId))}&color=0-0-0&bgcolor=255-255-255`,
  [getTableUrl]);

  const handleCopyLink = (tableId) => {
    navigator.clipboard.writeText(getTableUrl(tableId)).then(() => {
      setCopiedTableId(tableId);
      setTimeout(() => setCopiedTableId(null), 2000);
    });
  };

  const handleRegenerateToken = async (tableId) => {
    if (!restaurant?.slug) return;
    setRegeneratingId(tableId);
    try {
      const res = await api.regenerateTableToken(restaurant.slug, tableId);
      setQrTokens(prev => ({
        ...prev,
        [tableId]: { ...prev[tableId], token: res.token, tokenVersion: res.tokenVersion }
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setRegeneratingId(null);
    }
  };

  const handlePrint = () => {
    const printContents = document.getElementById('qr-print-area')?.innerHTML;
    if (!printContents) return;
    const win = window.open('', '_blank');
    win.document.write(`<html><head><title>QR Codes</title><style>body{font-family:sans-serif;padding:20px}h2{text-align:center;margin-bottom:30px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.card{text-align:center;border:1px solid #ddd;border-radius:12px;padding:20px;page-break-inside:avoid}img{width:200px;height:200px;object-fit:contain}p{margin:8px 0}.link{font-size:10px;color:#666;word-break:break-all}</style></head><body>${printContents}</body></html>`);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Tables & QR</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>{tables.length} tables configured</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handlePrint} className="px-5 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
            style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-secondary)', background: 'var(--admin-bg-alt)' }}>
            <Printer className="w-4 h-4 inline mr-1.5" /> Print QR
          </button>
          <button onClick={() => setIsAddOpen(true)} className="admin-btn-primary rounded-2xl flex items-center gap-2 px-5 py-3 text-xs font-bold">
            <PlusCircle className="w-4 h-4" /> Add Table
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {tables.map((table, idx) => {
          const tokenEntry = qrTokens[table.id];
          return (
            <motion.div key={table.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
              className="admin-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>{table.name}</h3>
                  <p className="text-[10px] font-semibold uppercase tracking-wider mt-0.5" style={{...SANS,  color: 'var(--admin-text-muted)' }}>{table.id}</p>
                </div>
                <QrCode className="w-8 h-8" style={{ color: '#ff5e00' }} />
              </div>
              <div className="flex justify-center py-3" style={{ background: 'var(--admin-bg)', borderRadius: '1rem', border: '1px solid var(--admin-divider)' }}>
                <img src={getQrCodeApiUrl(table.id)} alt={`QR for ${table.name}`} className="w-32 h-32" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setSelectedFlyerTable(table)} className="flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-secondary)' }}>
                  <ExternalLink className="w-3.5 h-3.5" /> Flyer
                </button>
                <button onClick={() => handleCopyLink(table.id)} className="flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-secondary)' }}>
                  {copiedTableId === table.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Clipboard className="w-3.5 h-3.5" />}
                  {copiedTableId === table.id ? 'Copied' : 'Copy Link'}
                </button>
                <button onClick={() => handleRegenerateToken(table.id)} disabled={regeneratingId === table.id}
                  className="flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                  style={{ border: '1px solid var(--admin-divider)', color: '#ef4444' }}>
                  <RotateCcw className={`w-3.5 h-3.5 ${regeneratingId === table.id ? 'animate-spin' : ''}`} />
                  {regeneratingId === table.id ? '...' : 'Re-gen'}
                </button>
              </div>
              {tokenEntry && (
                <p className="text-[8px] text-center" style={{...SANS,  color: 'var(--admin-text-muted)' }}>
                  Token v{tokenEntry.tokenVersion}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>

      <div id="qr-print-area" className="hidden">
        <h2 style={{ ...SERIF, textAlign: 'center', marginBottom: '30px' }}>{restaurant?.name} - Table QR Codes</h2>
        <div className="grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          {tables.map(table => (
            <div key={table.id} className="card" style={{ textAlign: 'center', border: '1px solid #ddd', borderRadius: '12px', padding: '20px', pageBreakInside: 'avoid' }}>
              <img src={getQrCodeApiUrl(table.id)} alt={`QR ${table.name}`} style={{ width: '200px', height: '200px', objectFit: 'contain' }} />
              <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '18px', fontWeight: 700, margin: '8px 0' }}>{table.name}</p>
              <p className="link" style={{ fontSize: '10px', color: '#666', wordBreak: 'break-all' }}>{getTableUrl(table.id)}</p>
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {isAddOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAddOpen(false)}
              className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-md rounded-[2rem] p-8 pointer-events-auto" style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)', boxShadow: '0 20px 60px rgba(0,0,0,0.15)' }}>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Add Table</h2>
                  <button onClick={() => setIsAddOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}><X className="w-4 h-4" /></button>
                </div>
                <form onSubmit={handleAddTable} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Table Name</label>
                    <input type="text" value={newTableName} onChange={e => setNewTableName(e.target.value)} placeholder="e.g. Table 5" className="admin-input w-full px-4 py-3 text-sm" required />
                  </div>
                  <button type="submit" className="admin-btn-primary w-full py-3.5 rounded-xl text-xs font-bold">Create Table</button>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* QR Flyer Modal */}
      <AnimatePresence>
        {selectedFlyerTable && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedFlyerTable(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-sm rounded-[2rem] p-8 pointer-events-auto text-center" style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)' }}>
                <h3 className="text-xl font-bold mb-1" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>{selectedFlyerTable.name}</h3>
                <p className="text-xs mb-6" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Scan to open digital menu</p>
                <div className="flex justify-center mb-4">
                  <img src={getQrCodeApiUrl(selectedFlyerTable.id)} alt="QR" className="w-48 h-48" />
                </div>
                <p className="text-[10px] mb-6" style={{...SANS,  color: 'var(--admin-text-muted)', wordBreak: 'break-all' }}>{getTableUrl(selectedFlyerTable.id)}</p>
                <div className="flex gap-3">
                  <button onClick={() => { handleCopyLink(selectedFlyerTable.id); }} className="flex-1 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-secondary)' }}>
                    <Clipboard className="w-4 h-4 inline mr-1.5" /> Copy Link
                  </button>
                  <button onClick={() => setSelectedFlyerTable(null)} className="admin-btn-primary flex-1 py-3 rounded-xl text-xs font-bold">Done</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
