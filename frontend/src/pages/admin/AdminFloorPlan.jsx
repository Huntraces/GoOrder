import { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { motion } from 'framer-motion';
import { Save, Plus, Circle, Square, RefreshCcw } from 'lucide-react';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminFloorPlan() {
  const { tables, restaurant } = useApp();
  const [layout, setLayout] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (tables.length > 0) {
      setLayout(tables.map(t => ({
        id: t.id, name: t.name, x: t.x || 0, y: t.y || 0,
        width: t.width || 80, height: t.height || 80, shape: t.shape || 'rectangle'
      })));
    }
  }, [tables]);

  const handleDragEnd = (e, info, tableId) => {
    setLayout(prev => prev.map(t => t.id === tableId ? { ...t, x: t.x + info.offset.x, y: t.y + info.offset.y } : t));
  };

  const changeShape = (tableId, newShape) => {
    setLayout(prev => prev.map(t => t.id === tableId ? { ...t, shape: newShape, width: newShape === 'circle' ? 80 : 80, height: newShape === 'circle' ? 80 : 80 } : t));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.updateRestaurant(restaurant.slug, { floorPlan: layout });
      await new Promise(r => setTimeout(r, 600));
    } catch (err) { console.error('Save floor plan failed:', err); }
    setIsSaving(false);
  };

  const resetLayout = () => {
    setLayout(tables.map((t, i) => ({
      id: t.id, name: t.name, x: 40 + (i % 4) * 120, y: 40 + Math.floor(i / 4) * 120,
      width: 80, height: 80, shape: 'rectangle'
    })));
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Floor Plan</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Drag tables to arrange</p>
        </div>
        <div className="flex gap-3">
          <button onClick={resetLayout} className="px-5 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
            style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-secondary)', background: 'var(--admin-bg-alt)' }}>
            <RefreshCcw className="w-4 h-4 inline mr-1.5" /> Reset
          </button>
          <button onClick={handleSave} className="admin-btn-primary rounded-2xl flex items-center gap-2 px-5 py-3 text-xs font-bold">
            <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save Layout'}
          </button>
        </div>
      </div>

      <div className="admin-card p-8" style={{ background: 'var(--admin-bg)' }}>
        <div className="flex gap-3 mb-6">
          {['rectangle', 'circle'].map(shape => (
            <button key={shape} onClick={() => changeShape(layout[0]?.id, shape)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
              style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
              {shape === 'rectangle' ? <Square className="w-4 h-4 inline mr-1.5" /> : <Circle className="w-4 h-4 inline mr-1.5" />}
              {shape}
            </button>
          ))}
        </div>
        <div ref={canvasRef} className="relative w-full overflow-hidden rounded-2xl" style={{ minHeight: '500px', background: 'var(--admin-bg-alt)', border: '2px dashed var(--admin-divider)' }}>
          {layout.map(table => (
            <motion.div key={table.id} drag dragMomentum={false} onDragEnd={(e, info) => handleDragEnd(e, info, table.id)}
              className="absolute flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
              style={{
                left: table.x, top: table.y, width: table.width, height: table.height,
                borderRadius: table.shape === 'circle' ? '50%' : '1rem',
                background: 'var(--admin-card-bg)', border: '2px solid var(--admin-card-border)',
                boxShadow: 'var(--admin-card-shadow)',
              }}>
              <span className="text-[10px] font-bold text-center px-1" style={{...SANS,  color: 'var(--admin-text-primary)' }}>{table.name}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
