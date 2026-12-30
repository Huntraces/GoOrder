import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Camera } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { getAvatarUrl } from '../../lib/utils';

const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function PersonalInformationPage() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const { restaurantSlug, tableId } = useParams();
  const { activeRestaurantSlug, activeTableId } = useApp();
  const slug = restaurantSlug || activeRestaurantSlug || 'default';
  const tid = tableId || activeTableId || 'default';
  const storageKey = (k) => `${k}_${slug}_${tid}`;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [about, setAbout] = useState('');
  const [photo, setPhoto] = useState('');

  useEffect(() => {
    setName(localStorage.getItem(storageKey('mynu_customer_name')) || '');
    setPhone(localStorage.getItem(storageKey('mynu_customer_phone')) || '');
    setEmail(localStorage.getItem(storageKey('mynu_customer_email')) || '');
    setPhoto(localStorage.getItem(storageKey('mynu_customer_photo')) || '');
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setPhoto(dataUrl);
      localStorage.setItem(storageKey('mynu_customer_photo'), dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    localStorage.setItem(storageKey('mynu_customer_name'), name.trim());
    localStorage.setItem(storageKey('mynu_customer_phone'), phone.trim());
    localStorage.setItem(storageKey('mynu_customer_email'), email.trim());
    navigate('/profile');
  };

  const avatarUrl = getAvatarUrl(name || 'Guest');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'DM Sans', sans-serif", paddingBottom: 100 }}
    >
      {/* ── Top Navigation ── */}
      <div style={{ padding: '16px 20px 8px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <button
          onClick={() => navigate('/profile')}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#F5F5F5', border: 'none', cursor: 'pointer', flexShrink: 0,
          }}
        >
          <ArrowLeft size={18} color="#111111" strokeWidth={2} />
        </button>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111111', margin: 0 }}>
          Personal Information
        </h1>
      </div>

      {/* ── Profile Photo ── */}
      <div style={{ padding: '24px 20px 32px', textAlign: 'center' }}>
        <div
          onClick={() => fileRef.current?.click()}
          style={{ position: 'relative', display: 'inline-block', marginBottom: 12, cursor: 'pointer' }}
        >
        <div style={{
          width: 100, height: 100, borderRadius: '50%', overflow: 'hidden',
          border: '3px solid #FFFFFF', boxShadow: '0 8px 30px rgba(0,0,0,0.1)',
        }}>
          <img
            src={photo || avatarUrl}
            alt="Profile"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: 'none' }} />
          <div style={{
            position: 'absolute', bottom: 4, right: 4, width: 28, height: 28, borderRadius: '50%',
            background: '#FF8A65', border: '3px solid #FFFFFF',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(255,138,101,0.4)',
            pointerEvents: 'none',
          }}>
            <Camera size={13} color="#FFFFFF" strokeWidth={2.5} />
          </div>
        </div>
        <div onClick={() => fileRef.current?.click()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
          <Camera size={14} color="#FF8A65" strokeWidth={1.5} />
          <span style={{ fontSize: 13, color: '#FF8A65', fontWeight: 500 }}>Change your photo</span>
        </div>
      </div>

      {/* ── Form ── */}
      <form onSubmit={handleSave} style={{ padding: '0 20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Name */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#888888', marginBottom: 8, display: 'block', letterSpacing: 0.3 }}>
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              style={{
                width: '100%', padding: '14px 18px', fontSize: 15, fontWeight: 500,
                color: '#111111', background: '#F5F5F5', border: 'none',
                borderRadius: 14, outline: 'none', boxSizing: 'border-box',
                fontFamily: "'DM Sans', sans-serif",
              }}
            />
          </div>

          {/* Email */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#888888', marginBottom: 8, display: 'block', letterSpacing: 0.3 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={{
                width: '100%', padding: '14px 18px', fontSize: 15, fontWeight: 500,
                color: '#111111', background: '#F5F5F5', border: 'none',
                borderRadius: 14, outline: 'none', boxSizing: 'border-box',
                fontFamily: "'DM Sans', sans-serif",
              }}
            />
          </div>

          {/* Phone */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#888888', marginBottom: 8, display: 'block', letterSpacing: 0.3 }}>
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              style={{
                width: '100%', padding: '14px 18px', fontSize: 15, fontWeight: 500,
                color: '#111111', background: '#F5F5F5', border: 'none',
                borderRadius: 14, outline: 'none', boxSizing: 'border-box',
                fontFamily: "'DM Sans', sans-serif",
              }}
            />
          </div>

          {/* Delivery Address */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#888888', marginBottom: 8, display: 'block', letterSpacing: 0.3 }}>
              Delivery Address
            </label>
            <input
              type="text"
              placeholder="Type your address here"
              value={address}
              onChange={e => setAddress(e.target.value)}
              style={{
                width: '100%', padding: '14px 18px', fontSize: 15, fontWeight: 500,
                color: '#111111', background: '#F5F5F5', border: 'none',
                borderRadius: 14, outline: 'none', boxSizing: 'border-box',
                fontFamily: "'DM Sans', sans-serif",
              }}
            />
          </div>

          {/* About Me */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#888888', marginBottom: 8, display: 'block', letterSpacing: 0.3 }}>
              About Me
            </label>
            <textarea
              placeholder="Write something about yourself"
              value={about}
              onChange={e => setAbout(e.target.value)}
              rows={4}
              style={{
                width: '100%', padding: '14px 18px', fontSize: 15, fontWeight: 500,
                color: '#111111', background: '#F5F5F5', border: 'none',
                borderRadius: 14, outline: 'none', resize: 'none', boxSizing: 'border-box',
                fontFamily: "'DM Sans', sans-serif",
              }}
            />
          </div>
        </div>

        {/* ── Save Button ── */}
        <div style={{ padding: '32px 0 20px' }}>
          <button
            type="submit"
            disabled={!name.trim()}
            style={{
              width: '100%', padding: '16px', borderRadius: 30, border: 'none',
              background: name.trim() ? '#111111' : '#CCCCCC',
              color: '#FFFFFF', fontSize: 16, fontWeight: 600, letterSpacing: 0.3,
              cursor: name.trim() ? 'pointer' : 'not-allowed',
              fontFamily: "'DM Sans', sans-serif",
              boxShadow: name.trim() ? '0 6px 24px rgba(0,0,0,0.2)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            Save Changes
          </button>
        </div>
      </form>
    </motion.div>
  );
}
