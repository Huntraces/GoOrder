import { useState, useRef } from 'react';
import { PlusCircle, Search, Trash2, Edit2, X, AlertCircle, Plus, Leaf, Beef, ImageOff, Upload, Link } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validators, validateForm } from '../../lib/validation';
import { motion, AnimatePresence } from 'framer-motion';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminMenu() {
  const { menu, addMenuItem, updateMenuItem, deleteMenuItem } = useApp();
  const fileInputRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Starters');
  const [description, setDescription] = useState('');
  const [isVeg, setIsVeg] = useState(true);
  const [image, setImage] = useState('');
  const [imageUploadMode, setImageUploadMode] = useState('url');
  const [imgErrors, setImgErrors] = useState({});
  const [previewError, setPreviewError] = useState(false);

  const handleImgError = (id) => setImgErrors(prev => ({ ...prev, [id]: true }));

  const categories = ['All', 'Starters', 'Mains', 'Desserts', 'Beverages'];

  const handleOpenAdd = () => {
    setEditingItem(null); setName(''); setPrice(''); setCategory('Starters');
    setDescription(''); setIsVeg(true); setImage(''); setImageUploadMode('url');
    setPreviewError(false); setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item); setName(item.name); setPrice(item.price.toString());
    setCategory(item.category); setDescription(item.description); setIsVeg(item.isVeg);
    setImage(item.image || '');
    setImageUploadMode(item.image?.startsWith('data:') ? 'upload' : 'url');
    setPreviewError(false); setIsFormOpen(true);
  };

  const handleDelete = (id) => { if (confirm('Delete this menu item?')) deleteMenuItem(id); };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImage(ev.target.result);
      setPreviewError(false);
    };
    reader.onerror = () => setPreviewError(true);
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const { errors } = validateForm({
      name: validators.sanitize(name),
      price,
      category,
      description: validators.sanitize(description),
      image: validators.sanitize(image),
    }, {
      name: validators.menuItemName,
      price: validators.price,
      category: validators.category,
      description: validators.description,
      image: (v) => v ? validators.url(v) : null,
    });
    if (Object.keys(errors).length > 0) {
      alert(Object.values(errors)[0]);
      return;
    }
    const itemData = { id: editingItem?.id || Date.now().toString(), name: validators.sanitize(name), price: Number(price), category: validators.sanitize(category), description: validators.sanitize(description), isVeg, image: image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200&q=80' };
    editingItem ? updateMenuItem(itemData) : addMenuItem(itemData);
    setIsFormOpen(false);
  };

  const filtered = menu.filter(item => {
    const catOk = activeCategory === 'All' || item.category === activeCategory;
    const searchOk = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return catOk && searchOk;
  });

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Manage Menu</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>{menu.length} items</p>
        </div>
        <button onClick={handleOpenAdd} className="admin-btn-primary rounded-2xl flex items-center gap-2 px-5 py-3.5 text-xs font-bold">
          <PlusCircle className="w-4 h-4" /> Add Item
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="admin-input flex items-center gap-2 px-4 py-2.5 flex-1">
          <Search className="w-4 h-4" style={{ color: 'var(--admin-text-muted)' }} />
          <input type="text" placeholder="Search menu..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-xs flex-1" style={{ color: 'var(--admin-text-primary)' }} />
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map(c => (
            <button key={c} onClick={() => setActiveCategory(c)} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
              style={{ background: activeCategory === c ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: activeCategory === c ? '#ff5e00' : 'var(--admin-text-muted)', border: activeCategory === c ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((item, idx) => (
          <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
            className="admin-card overflow-hidden group">
            <div className="relative h-40 overflow-hidden">
              {imgErrors[item.id] ? (
                <div className="w-full h-full flex items-center justify-center" style={{ background: 'var(--admin-bg-alt)' }}>
                  <ImageOff className="w-8 h-8" style={{ color: 'var(--admin-text-muted)' }} />
                </div>
              ) : (
                <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  onError={() => handleImgError(item.id)} />
              )}
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider"
                style={{ background: item.isVeg ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.9)', color: '#fff' }}>
                {item.isVeg ? 'veg' : 'non-veg'}
              </div>
              <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleOpenEdit(item)} className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: 'rgba(255,255,255,0.9)', color: '#333' }}>
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => handleDelete(item.id)} className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: 'rgba(239,68,68,0.9)', color: '#fff' }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-2">
              <h3 className="font-bold text-lg leading-tight" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>{item.name}</h3>
              <p className="text-xs line-clamp-2" style={{...SANS,  color: 'var(--admin-text-secondary)' }}>{item.description || 'No description'}</p>
              <div className="flex items-center justify-between pt-2" style={{ borderTop: '1px solid var(--admin-divider)' }}>
                <span className="text-xs" style={{...SANS,  color: 'var(--admin-text-muted)' }}>{item.category}</span>
                <span className="font-bold text-lg" style={{...SERIF,  color: '#ff5e00' }}>₹{item.price}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {isFormOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsFormOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div className="w-full max-w-lg rounded-[2rem] p-8 pointer-events-auto" style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-divider)', boxShadow: '0 20px 60px rgba(0,0,0,0.15)' }}>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>{editingItem ? 'Edit Item' : 'Add Menu Item'}</h2>
                  <button onClick={() => setIsFormOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}><X className="w-4 h-4" /></button>
                </div>
                <form onSubmit={handleSave} className="space-y-4">
                  <div><label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Name</label>
                    <input type="text" value={name} onChange={e => setName(e.target.value)} className="admin-input w-full px-4 py-3 text-sm" required /></div>
                  <div><label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Price (₹)</label>
                    <input type="number" value={price} onChange={e => setPrice(e.target.value)} className="admin-input w-full px-4 py-3 text-sm" required /></div>
                  <div><label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Category</label>
                    <select value={category} onChange={e => setCategory(e.target.value)} className="admin-input w-full px-4 py-3 text-sm">
                      {categories.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                    </select></div>
                  <div><label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Description</label>
                    <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} className="admin-input w-full px-4 py-3 text-sm" /></div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{...SANS,  color: 'var(--admin-text-muted)' }}>Image</label>
                    <div className="flex gap-1.5 mb-3 p-1 rounded-xl" style={{ background: 'var(--admin-bg-alt)' }}>
                      <button type="button" onClick={() => setImageUploadMode('url')}
                        className="flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        style={{ background: imageUploadMode === 'url' ? 'var(--admin-bg)' : 'transparent', color: imageUploadMode === 'url' ? 'var(--admin-text-primary)' : 'var(--admin-text-muted)', border: imageUploadMode === 'url' ? '1px solid var(--admin-divider)' : 'none' }}>
                        <Link className="w-3 h-3" /> URL
                      </button>
                      <button type="button" onClick={() => { setImageUploadMode('upload'); setPreviewError(false); }}
                        className="flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        style={{ background: imageUploadMode === 'upload' ? 'var(--admin-bg)' : 'transparent', color: imageUploadMode === 'upload' ? 'var(--admin-text-primary)' : 'var(--admin-text-muted)', border: imageUploadMode === 'upload' ? '1px solid var(--admin-divider)' : 'none' }}>
                        <Upload className="w-3 h-3" /> Upload
                      </button>
                    </div>
                    {imageUploadMode === 'url' ? (
                      <input type="url" value={image} onChange={e => { setImage(e.target.value); setPreviewError(false); }} className="admin-input w-full px-4 py-3 text-sm" placeholder="https://example.com/image.jpg" />
                    ) : (
                      <div>
                        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
                        <button type="button" onClick={() => fileInputRef.current?.click()}
                          className="w-full py-8 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-2"
                          style={{ border: '2px dashed var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                          <Upload className="w-6 h-6" />
                          Click to upload image
                        </button>
                      </div>
                    )}
                    {image && (
                      <div className="mt-2 rounded-xl overflow-hidden" style={{ border: '1px solid var(--admin-divider)' }}>
                        {previewError ? (
                          <div className="h-24 flex items-center justify-center" style={{ background: 'var(--admin-bg-alt)' }}>
                            <ImageOff className="w-6 h-6" style={{ color: 'var(--admin-text-muted)' }} />
                          </div>
                        ) : (
                          <img src={image} alt="preview" className="w-full h-24 object-cover"
                            onError={() => setPreviewError(true)} />
                        )}
                      </div>
                    )}</div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <div onClick={() => setIsVeg(true)} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer" style={{ background: isVeg ? '#22c55e' : 'var(--admin-divider)' }}>
                        {isVeg && <Leaf className="w-3 h-3 text-white" />}</div>
                      <span className="text-xs font-bold" style={{...SANS,  color: 'var(--admin-text-secondary)' }}>Veg</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <div onClick={() => setIsVeg(false)} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer" style={{ background: !isVeg ? '#ef4444' : 'var(--admin-divider)' }}>
                        {!isVeg && <Beef className="w-3 h-3 text-white" />}</div>
                      <span className="text-xs font-bold" style={{...SANS,  color: 'var(--admin-text-secondary)' }}>Non-Veg</span>
                    </label>
                  </div>
                  <button type="submit" className="admin-btn-primary w-full py-3.5 rounded-xl text-xs font-bold mt-6">
                    {editingItem ? 'Update Item' : 'Add to Menu'}
                  </button>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
