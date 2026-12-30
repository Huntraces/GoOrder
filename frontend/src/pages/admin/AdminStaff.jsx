import { useState, useEffect } from 'react';
import { UserCircle, Star, Clock, Phone, Mail, Plus, ChevronRight, X, Pencil, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminStaff() {
  const { restaurant, activeRestaurantSlug } = useApp();
  const [staff, setStaff] = useState([]);
  const [shiftFilter, setShiftFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editMember, setEditMember] = useState(null);
  const [form, setForm] = useState({ name: '', role: '', shift: 'Morning', phone: '', experience: '' });

  useEffect(() => {
    if (activeRestaurantSlug) {
      api.getStaff(activeRestaurantSlug).then(setStaff).catch(() => {});
    }
  }, [activeRestaurantSlug]);

  const filtered = shiftFilter === 'all' ? staff : staff.filter(s => s.shift?.toLowerCase() === shiftFilter);

  const handleSave = async () => {
    if (!form.name || !form.role) return;
    try {
      if (editMember) {
        await api.updateStaff(activeRestaurantSlug, editMember.id, form);
        setStaff(prev => prev.map(s => s.id === editMember.id ? { ...s, ...form } : s));
      } else {
        const newMember = await api.addStaff(activeRestaurantSlug, form);
        setStaff(prev => [...prev, newMember]);
      }
      setShowModal(false); setEditMember(null); setForm({ name: '', role: '', shift: 'Morning', phone: '', experience: '' });
    } catch (err) {
      alert('Failed to save staff member. Please try again.');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this staff member?')) return;
    await api.deleteStaff(activeRestaurantSlug, id);
    setStaff(prev => prev.filter(s => s.id !== id));
  };

  const openEdit = (member) => {
    setEditMember(member);
    setForm({ name: member.name, role: member.role, shift: member.shift, phone: member.phone || '', experience: member.experience || '' });
    setShowModal(true);
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Staff</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{staff.length} team members</p>
        </div>
        <button onClick={() => { setEditMember(null); setForm({ name: '', role: '', shift: 'Morning', phone: '', experience: '' }); setShowModal(true); }}
          className="admin-btn-primary rounded-2xl flex items-center gap-2 px-5 py-3 text-xs font-bold">
          <Plus className="w-4 h-4" /> Add Member
        </button>
      </div>

      <div className="flex gap-2">
        {['all', 'morning', 'evening'].map(f => (
          <button key={f} onClick={() => setShiftFilter(f)} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            style={{ background: shiftFilter === f ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: shiftFilter === f ? '#ff5e00' : 'var(--admin-text-muted)', border: shiftFilter === f ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
            {f}
          </button>
        ))}
      </div>

      <div className="grid gap-4">
        {filtered.map((member, idx) => (
          <motion.div key={member.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
            className="admin-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm"
                  style={{ color: '#ff5e00' }}>
                  {member.name ? member.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'SM'}
                </div>
                <div>
                  <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>{member.name}</p>
                  <p className="text-xs" style={{...SANS, color: 'var(--admin-text-secondary)' }}>{member.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                  style={{ background: member.shift === 'Morning' ? 'rgba(245,158,11,0.1)' : 'rgba(59,130,246,0.1)', color: member.shift === 'Morning' ? '#f59e0b' : '#3b82f6' }}>
                  {member.shift}
                </span>
                <button onClick={() => openEdit(member)} className="p-2 rounded-lg cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                  <Pencil className="w-3 h-3" />
                </button>
                <button onClick={() => handleDelete(member.id)} className="p-2 rounded-lg cursor-pointer" style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444' }}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-5 text-xs" style={SANS}>
              {member.phone && <span style={{ color: 'var(--admin-text-secondary)' }} className="flex items-center gap-1"><Phone className="w-3 h-3" /> {member.phone}</span>}
              {member.experience && <span style={{ color: 'var(--admin-text-secondary)' }} className="flex items-center gap-1"><Clock className="w-3 h-3" /> {member.experience}</span>}
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {showModal && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModal(false)}
              className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="fixed inset-4 md:inset-auto md:top-1/4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-md z-50 rounded-3xl p-6 shadow-2xl"
              style={{ background: 'var(--admin-card-bg)', border: '1px solid var(--admin-card-border)' }}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold" style={{...SERIF, color: 'var(--admin-text-primary)' }}>{editMember ? 'Edit Member' : 'Add Member'}</h2>
                <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer" style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-muted)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-4">
                <input placeholder="Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="admin-input w-full px-4 py-3 text-sm" />
                <input placeholder="Role (e.g. Waiter, Chef)" value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="admin-input w-full px-4 py-3 text-sm" />
                <select value={form.shift} onChange={e => setForm({...form, shift: e.target.value})} className="admin-input w-full px-4 py-3 text-sm">
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input placeholder="Phone" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="admin-input w-full px-4 py-3 text-sm" />
                  <input placeholder="Experience (e.g. 3 yrs)" value={form.experience} onChange={e => setForm({...form, experience: e.target.value})} className="admin-input w-full px-4 py-3 text-sm" />
                </div>
                <button onClick={handleSave} className="admin-btn-primary w-full py-3.5 rounded-xl text-sm font-bold">
                  {editMember ? 'Update Member' : 'Add Member'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
