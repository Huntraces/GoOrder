import { useState, useRef } from 'react';
import { Save, Store, Percent, Coins, Tag, CheckCircle, Smartphone, Image, Upload, ImageOff, LogOut, ChevronRight, Building2, Receipt, Wallet, Clock, Bell, Printer, Shield, Palette, Timer, Volume2, RotateCcw, Eye, Lock, Sun, Moon, Globe, Soup, UtensilsCrossed, AlarmClock, Hotel, ScanLine, Settings2, Mail, MessageSquare, Wifi } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { validators, validateForm } from '../../lib/validation';
import { motion, AnimatePresence } from 'framer-motion';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

const tabs = [
  { id: 'info', label: 'Restaurant', icon: Building2 },
  { id: 'branding', label: 'Branding', icon: Image },
  { id: 'hours', label: 'Hours', icon: Clock },
  { id: 'orders', label: 'Orders', icon: Soup },
  { id: 'billing', label: 'Billing', icon: Receipt },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'notifications', label: 'Alerts', icon: Bell },
  { id: 'printing', label: 'Printing', icon: Printer },
  { id: 'display', label: 'Display', icon: Palette },
  { id: 'security', label: 'Security', icon: Shield },
];

function SectionHeader({ icon: Icon, label, desc }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,94,0,0.08)' }}>
        <Icon className="w-5 h-5" style={{ color: '#ff5e00' }} />
      </div>
      <div>
        <h3 className="text-base font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>{label}</h3>
        <p className="text-[10px]" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>{desc}</p>
      </div>
    </div>
  );
}

function FieldGroup({ children, className = '' }) {
  return <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${className}`}>{children}</div>;
}

function InputField({ label, icon: Icon, children, hint, fullWidth }) {
  return (
    <div className={`space-y-1.5 ${fullWidth ? 'md:col-span-2' : ''}`}>
      <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>
        {Icon && <Icon className="w-3 h-3" />}{label}
      </label>
      {children}
      {hint && <p className="text-[9px] pl-1" style={{ color: 'var(--admin-text-muted)' }}>{hint}</p>}
    </div>
  );
}

function Toggle({ value, onChange, label }) {
  return (
    <label className="flex items-center justify-between cursor-pointer gap-3 py-2">
      <span className="text-xs font-medium" style={{ color: 'var(--admin-text-primary)' }}>{label}</span>
      <div
        onClick={() => onChange(!value)}
        className="w-10 h-5 rounded-full relative transition-all duration-200 shrink-0"
        style={{ background: value ? '#ff5e00' : 'var(--admin-divider)' }}>
        <div className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-all duration-200 shadow-sm"
          style={{ transform: value ? 'translateX(20px)' : 'translateX(0)' }} />
      </div>
    </label>
  );
}

export default function AdminSettings() {
  const { restaurant, setRestaurant, currentUser, logoutOwner } = useApp();
  const { theme, toggleTheme } = useTheme();
  const logoInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState('info');

  const [name, setName] = useState(restaurant?.name || '');
  const [category, setCategory] = useState(restaurant?.category || '');
  const [mobile, setMobile] = useState('');
  const [taxRate, setTaxRate] = useState(restaurant?.taxRate?.toString() || '');
  const [serviceCharge, setServiceCharge] = useState(restaurant?.serviceCharge?.toString() || '');
  const [currency, setCurrency] = useState(restaurant?.currency || '');
  const [upiId, setUpiId] = useState(restaurant?.upiId || '');
  const [logo, setLogo] = useState(restaurant?.logo || '');
  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [openTime, setOpenTime] = useState('');
  const [closeTime, setCloseTime] = useState('');
  const [openDays, setOpenDays] = useState(['Mon','Tue','Wed','Thu','Fri','Sat']);
  const [autoAccept, setAutoAccept] = useState(false);
  const [autoAcceptTimeout, setAutoAcceptTimeout] = useState('');
  const [defaultPrepTime, setDefaultPrepTime] = useState('');
  const [allowPreOrder, setAllowPreOrder] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [emailNotif, setEmailNotif] = useState(false);
  const [smsNotif, setSmsNotif] = useState(false);
  const [whatsappNotif, setWhatsappNotif] = useState(true);
  const [autoPrintKot, setAutoPrintKot] = useState(true);
  const [autoPrintBill, setAutoPrintBill] = useState(false);
  const [printerName, setPrinterName] = useState('');
  const [language, setLanguage] = useState('en');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [timeFormat, setTimeFormat] = useState('12h');
  const [compactView, setCompactView] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('30');
  const [requirePin, setRequirePin] = useState(false);
  const [pinCode, setPinCode] = useState('');

  const [focusedField, setFocusedField] = useState(null);
  const isDark = theme === 'dark';

  if (!restaurant) {
    return (
      <div className="pb-16 flex flex-col items-center justify-center py-24 gap-3" style={{ ...SANS }}>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(255,94,0,0.08)' }}>
          <Settings2 className="w-5 h-5" style={{ color: '#ff5e00' }} />
        </div>
        <p className="text-sm font-bold" style={{ color: 'var(--admin-text-primary)' }}>Settings unavailable</p>
        <p className="text-[10px] text-center" style={{ color: 'var(--admin-text-muted)' }}>
          Restaurant data is still loading. If this persists, please refresh the page.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-2 px-4 py-2 rounded-xl text-[10px] font-bold cursor-pointer"
          style={{ background: 'rgba(255,94,0,0.1)', color: '#ff5e00' }}
        >
          Refresh
        </button>
      </div>
    );
  }

  const handleLogoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { setLogo(ev.target.result); setLogoPreviewError(false); };
    reader.onerror = () => setLogoPreviewError(true);
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const { errors } = validateForm(
      { name: validators.sanitize(name), upiId: validators.sanitize(upiId), mobile: validators.sanitize(mobile), logo: validators.sanitize(logo) },
      { name: validators.restaurantName, upiId: validators.upiId, mobile: validators.phone, logo: (v) => v && v.startsWith('data:') ? null : validators.url(v) }
    );
    if (Object.keys(errors).length > 0) { alert(Object.values(errors)[0]); return; }
    if (!name || !taxRate || !serviceCharge) return;
    setRestaurant({ ...restaurant, name: name.trim(), category, taxRate: Number(taxRate), serviceCharge: Number(serviceCharge), currency, upiId: upiId || '', mobile, logo });
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3500);
  };

  const inputStyle = (focused) => ({
    ...SANS, fontSize: '0.78rem', fontWeight: 500,
    padding: '0.4rem 0.7rem',
    background: 'var(--admin-input-bg)',
    border: focused ? '1px solid #ff5e00' : '1px solid var(--admin-input-border)',
    color: 'var(--admin-text-primary)',
    borderRadius: '0.4rem',
    outline: 'none', width: '100%', maxWidth: '300px',
    boxShadow: focused ? '0 0 0 3px rgba(255,94,0,0.08)' : 'none',
    transition: 'all 0.2s ease',
  });

  const selectStyle = (focused) => ({
    ...inputStyle(focused),
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%23999' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 10px center',
    paddingRight: '1.5rem',
  });

  const focusHandler = (field) => ({
    onFocus: () => setFocusedField(field),
    onBlur: () => setFocusedField(null),
  });

  const TabButton = ({ tab }) => {
    const isActive = activeTab === tab.id;
    return (
      <motion.button
        type="button"
        onClick={() => setActiveTab(tab.id)}
        whileHover={{ x: 3 }}
        whileTap={{ scale: 0.97 }}
        className="flex items-center gap-2 md:gap-3.5 px-3 md:px-5 py-2 md:py-3 rounded-lg md:rounded-xl text-left transition-all cursor-pointer shrink-0"
        style={{
          background: isActive ? 'rgba(255,94,0,0.06)' : 'transparent',
          color: isActive ? '#ff5e00' : 'var(--admin-text-secondary)',
          fontWeight: isActive ? 700 : 500,
        }}
      >
        <tab.icon className="w-4 h-4 md:w-4.5 md:h-4.5 shrink-0" />
        <span className="hidden md:inline text-sm">{tab.label}</span>
        <span className="md:hidden text-[10px] whitespace-nowrap font-semibold">{tab.label}</span>
        {isActive && <ChevronRight className="hidden md:block w-3 h-3 ml-auto" />}
      </motion.button>
    );
  };

  const DayBadge = ({ day, selected, onClick }) => (
    <button type="button" onClick={() => onClick(day)}
      className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
      style={{
        background: selected ? '#ff5e00' : 'var(--admin-divider)',
        color: selected ? '#fff' : 'var(--admin-text-muted)',
      }}>{day}</button>
  );

  const CardWrap = ({ children }) => (
    <div className="admin-card p-5 md:p-8 space-y-6 md:space-y-8 relative overflow-hidden" style={{ background: 'var(--admin-card-bg)' }}>
      <div style={{ position: 'absolute', top: '-20%', right: '-5%', width: 200, height: 200, background: 'radial-gradient(circle, rgba(255,94,0,0.04) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div className="relative">{children}</div>
    </div>
  );

  const Section = ({ children }) => <div className="space-y-6">{children}</div>;
  const Divider = () => <div style={{ height: 1, background: 'var(--admin-divider)' }} />;

  return (
    <div className="pb-16">
      <div className="mb-6 md:mb-10">
        <h1 className="text-2xl md:text-4xl font-bold tracking-wide" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Settings</h1>
        <p className="text-[10px] md:text-xs font-semibold uppercase tracking-wider mt-0.5 md:mt-1" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>Restaurant Configuration</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="flex gap-4 md:gap-8 flex-col md:flex-row">
          <div className="w-full md:w-52 shrink-0">
            <div className="flex md:flex-col gap-0.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0 -mx-1 px-1 md:mx-0 md:px-0 scrollbar-none md:sticky md:top-24" style={{ background: 'transparent' }}>
              {tabs.map(t => <TabButton key={t.id} tab={t} />)}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <AnimatePresence mode="wait">
              <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>

                {/* ──────── Restaurant Info ──────── */}
                {activeTab === 'info' && (
                  <CardWrap>
                    <SectionHeader icon={Building2} label="Restaurant Info" desc="Basic details about your establishment" />
                    <Section>
                      <FieldGroup>
                        <InputField label="Restaurant Name" icon={Store}>
                          <input type="text" value={name} onChange={e => setName(e.target.value)} {...focusHandler('name')} style={inputStyle(focusedField === 'name')} placeholder="The Grand Kitchen" required />
                        </InputField>
                        <InputField label="Category" icon={Tag}>
                          <select value={category} onChange={e => setCategory(e.target.value)} {...focusHandler('category')} style={selectStyle(focusedField === 'category')}>
                            {['Fine Dining', 'Casual Dining', 'Cafe', 'Fast Food', 'Bar', 'Pub', 'Food Truck'].map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </InputField>
                      </FieldGroup>
                      <InputField label="Mobile Number" icon={Smartphone} fullWidth>
                        <input type="tel" value={mobile} onChange={e => setMobile(e.target.value)} {...focusHandler('mobile')} style={inputStyle(focusedField === 'mobile')} placeholder="Enter contact number" />
                      </InputField>
                      {currentUser?.email && (
                        <InputField label="Email Address" icon={Mail} fullWidth>
                          <div style={{ ...inputStyle(), cursor: 'default', opacity: 0.7, display: 'flex', alignItems: 'center' }}>{currentUser.email}</div>
                        </InputField>
                      )}
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Branding ──────── */}
                {activeTab === 'branding' && (
                  <CardWrap>
                    <SectionHeader icon={Image} label="Branding" desc="Your logo appears on bills, receipts & profile" />
                    <Section>
                      <div className="flex items-start gap-6 flex-wrap">
                        <div className="flex-1 min-w-[220px]">
                          <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
                          <button type="button" onClick={() => logoInputRef.current?.click()}
                            className="w-full py-12 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-3 hover:scale-[1.01] active:scale-[0.99] group"
                            style={{ border: '2px dashed var(--admin-divider)', color: 'var(--admin-text-muted)', background: 'var(--admin-bg-alt)' }}>
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 group-hover:scale-110" style={{ background: 'rgba(255,94,0,0.06)' }}>
                              <Upload className="w-5 h-5" style={{ color: '#ff5e00' }} />
                            </div>
                            <span className="font-semibold">Click to upload logo</span>
                          </button>
                        </div>
                        {logo && (
                          <div className="relative">
                            <div className="w-36 h-36 rounded-xl overflow-hidden flex items-center justify-center" style={{ border: '1px solid var(--admin-divider)', background: 'var(--admin-bg-alt)' }}>
                              {logoPreviewError ? (
                                <ImageOff className="w-8 h-8" style={{ color: 'var(--admin-text-muted)' }} />
                              ) : (
                                <img src={logo} alt="logo preview" className="w-full h-full object-contain p-3" onError={() => setLogoPreviewError(true)} />
                              )}
                            </div>
                            <p className="text-[9px] text-center mt-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>Preview</p>
                          </div>
                        )}
                      </div>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Operating Hours ──────── */}
                {activeTab === 'hours' && (
                  <CardWrap>
                    <SectionHeader icon={Clock} label="Operating Hours" desc="Set your restaurant's business hours" />
                    <Section>
                      <FieldGroup>
                        <InputField label="Opening Time" icon={AlarmClock}>
                          <input type="time" value={openTime} onChange={e => setOpenTime(e.target.value)} {...focusHandler('openTime')} style={inputStyle(focusedField === 'openTime')} placeholder="e.g. 09:00" />
                        </InputField>
                        <InputField label="Closing Time" icon={Hotel}>
                          <input type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} {...focusHandler('closeTime')} style={inputStyle(focusedField === 'closeTime')} placeholder="e.g. 23:00" />
                        </InputField>
                      </FieldGroup>
                      <InputField label="Operating Days">
                        <div className="flex gap-1.5 flex-wrap">
                          {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => (
                            <DayBadge key={day} day={day} selected={openDays.includes(day)} onClick={() => setOpenDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day])} />
                          ))}
                        </div>
                      </InputField>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Order Preferences ──────── */}
                {activeTab === 'orders' && (
                  <CardWrap>
                    <SectionHeader icon={Soup} label="Order Preferences" desc="Configure how orders are handled" />
                    <Section>
                      <div className="space-y-3">
                        <Toggle value={autoAccept} onChange={setAutoAccept} label="Auto-accept new orders" />
                        {autoAccept && (
                          <InputField label="Auto-accept timeout (min)" icon={Timer}>
                            <input type="number" value={autoAcceptTimeout} onChange={e => setAutoAcceptTimeout(e.target.value)} style={inputStyle()} placeholder="Minutes" min="1" />
                          </InputField>
                        )}
                      </div>
                      <Divider />
                      <FieldGroup>
                        <InputField label="Default Prep Time (min)" icon={Timer}>
                          <input type="number" value={defaultPrepTime} onChange={e => setDefaultPrepTime(e.target.value)} {...focusHandler('prepTime')} style={inputStyle(focusedField === 'prepTime')} placeholder="Minutes" min="1" />
                        </InputField>
                      </FieldGroup>
                      <Toggle value={allowPreOrder} onChange={setAllowPreOrder} label="Allow pre-orders / scheduled orders" />
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Billing & Tax ──────── */}
                {activeTab === 'billing' && (
                  <CardWrap>
                    <SectionHeader icon={Receipt} label="Billing & Tax" desc="Configure tax rates and service charges" />
                    <Section>
                      <FieldGroup>
                        <InputField label="Tax Rate (%)" icon={Percent}>
                          <input type="number" value={taxRate} onChange={e => setTaxRate(e.target.value)} {...focusHandler('taxRate')} style={inputStyle(focusedField === 'taxRate')} required step="0.1" />
                        </InputField>
                        <InputField label="Service Charge" icon={Tag}>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold" style={{ color: 'var(--admin-text-muted)' }}>{currency}</span>
                            <input type="number" value={serviceCharge} onChange={e => setServiceCharge(e.target.value)} {...focusHandler('serviceCharge')} style={{ ...inputStyle(focusedField === 'serviceCharge'), paddingLeft: '1.75rem' }} required />
                          </div>
                        </InputField>
                        <InputField label="Currency" icon={Coins}>
                          <select value={currency} onChange={e => setCurrency(e.target.value)} {...focusHandler('currency')} style={selectStyle(focusedField === 'currency')}>
                            <option value="₹">₹ INR</option>
                            <option value="$">$ USD</option>
                            <option value="€">€ EUR</option>
                            <option value="£">£ GBP</option>
                          </select>
                        </InputField>
                      </FieldGroup>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Payment Settings ──────── */}
                {activeTab === 'payments' && (
                  <CardWrap>
                    <SectionHeader icon={Wallet} label="Payment Settings" desc="UPI ID and payment configuration" />
                    <Section>
                      <FieldGroup>
                        <InputField label="UPI ID" icon={Smartphone} hint="Customers scan QR to pay. Example: spice@pay">
                          <input type="text" value={upiId} onChange={e => setUpiId(e.target.value)} {...focusHandler('upiId')} style={inputStyle(focusedField === 'upiId')} placeholder="restaurant@pay" />
                        </InputField>
                        {upiId && (
                          <div className="flex flex-col items-center justify-center">
                            <p className="text-[8px] font-bold mb-2.5 uppercase tracking-[0.15em]" style={{ color: 'var(--admin-text-muted)' }}>UPI QR Preview</p>
                            <div className="relative">
                              <div style={{ position: 'absolute', inset: -4, background: 'radial-gradient(circle, rgba(255,94,0,0.04) 0%, transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />
                              <div style={{ width: 110, height: 110, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--admin-divider)', background: '#fff', position: 'relative' }}>
                                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(`upi://pay?pa=${upiId}&cu=INR`)}`} alt="UPI QR" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                              </div>
                            </div>
                          </div>
                        )}
                      </FieldGroup>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Notifications / Alerts ──────── */}
                {activeTab === 'notifications' && (
                  <CardWrap>
                    <SectionHeader icon={Bell} label="Notification Alerts" desc="Manage how you receive alerts" />
                    <Section>
                      <div className="space-y-1">
                        <Toggle value={soundEnabled} onChange={setSoundEnabled} label="Sound alerts for new orders" />
                        <Toggle value={whatsappNotif} onChange={setWhatsappNotif} label="WhatsApp notifications" />
                        <Toggle value={emailNotif} onChange={setEmailNotif} label="Email notifications" />
                        <Toggle value={smsNotif} onChange={setSmsNotif} label="SMS notifications" />
                      </div>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Printing ──────── */}
                {activeTab === 'printing' && (
                  <CardWrap>
                    <SectionHeader icon={Printer} label="Printing" desc="Configure auto-print settings for KOT and bills" />
                    <Section>
                      <div className="space-y-1">
                        <Toggle value={autoPrintKot} onChange={setAutoPrintKot} label="Auto-print KOT when order is placed" />
                        <Toggle value={autoPrintBill} onChange={setAutoPrintBill} label="Auto-print bill when payment is completed" />
                      </div>
                      <InputField label="Printer Name" hint="Leave empty to use system default printer">
                        <input type="text" value={printerName} onChange={e => setPrinterName(e.target.value)} {...focusHandler('printer')} style={inputStyle(focusedField === 'printer')} placeholder="e.g. Epson TM-T88VI" />
                      </InputField>
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Display ──────── */}
                {activeTab === 'display' && (
                  <CardWrap>
                    <SectionHeader icon={Palette} label="Display Preferences" desc="Customize your interface" />
                    <Section>
                      <div className="space-y-3">
                        <label className="flex items-center justify-between cursor-pointer gap-3 py-2">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,94,0,0.06)' }}>
                              {isDark ? <Moon className="w-4 h-4" style={{ color: '#ff5e00' }} /> : <Sun className="w-4 h-4" style={{ color: '#ff5e00' }} />}
                            </div>
                            <div>
                              <span className="text-xs font-medium" style={{ color: 'var(--admin-text-primary)' }}>Dark Mode</span>
                              <p className="text-[9px]" style={{ color: 'var(--admin-text-muted)' }}>{isDark ? 'Dark theme active' : 'Light theme active'}</p>
                            </div>
                          </div>
                          <button type="button" onClick={toggleTheme}
                            className="text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                            style={{ background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,94,0,0.08)', color: isDark ? '#fff' : '#ff5e00' }}>
                            {isDark ? 'Switch to Light' : 'Switch to Dark'}
                          </button>
                        </label>
                      </div>
                      <Divider />
                      <FieldGroup>
                        <InputField label="Language" icon={Globe}>
                          <select value={language} onChange={e => setLanguage(e.target.value)} style={selectStyle()}>
                            <option value="en">English</option>
                            <option value="hi">हिन्दी</option>
                            <option value="bn">বাংলা</option>
                            <option value="ta">தமிழ்</option>
                          </select>
                        </InputField>
                        <InputField label="Date Format" icon={CalendarDays}>
                          <select value={dateFormat} onChange={e => setDateFormat(e.target.value)} style={selectStyle()}>
                            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                          </select>
                        </InputField>
                        <InputField label="Time Format">
                          <select value={timeFormat} onChange={e => setTimeFormat(e.target.value)} style={selectStyle()}>
                            <option value="12h">12-hour (AM/PM)</option>
                            <option value="24h">24-hour</option>
                          </select>
                        </InputField>
                      </FieldGroup>
                      <Toggle value={compactView} onChange={setCompactView} label="Compact view (show more items per page)" />
                    </Section>
                  </CardWrap>
                )}

                {/* ──────── Security ──────── */}
                {activeTab === 'security' && (
                  <CardWrap>
                    <SectionHeader icon={Shield} label="Security" desc="Manage session and access preferences" />
                    <Section>
                      <InputField label="Session Timeout (minutes)" icon={Timer} hint="Auto-logout after inactivity">
                        <select value={sessionTimeout} onChange={e => setSessionTimeout(e.target.value)} style={selectStyle()}>
                          <option value="5">5 minutes</option>
                          <option value="15">15 minutes</option>
                          <option value="30">30 minutes</option>
                          <option value="60">1 hour</option>
                          <option value="never">Never</option>
                        </select>
                      </InputField>
                      <Divider />
                      <div className="space-y-1">
                        <Toggle value={requirePin} onChange={setRequirePin} label="Require PIN for sensitive actions (void orders, discounts)" />
                        {requirePin && (
                          <InputField label="Security PIN" icon={Lock}>
                            <input type="password" value={pinCode} onChange={e => setPinCode(e.target.value)} {...focusHandler('pin')} style={inputStyle(focusedField === 'pin')} placeholder="Enter 4-digit PIN" maxLength="4" pattern="[0-9]*" />
                          </InputField>
                        )}
                      </div>
                    </Section>
                  </CardWrap>
                )}

              </motion.div>
            </AnimatePresence>

            <motion.div className="flex items-center justify-between gap-3 mt-6 flex-wrap flex-col md:flex-row" layout>
              <button type="submit"
                className="flex items-center justify-center gap-2.5 w-full md:w-auto px-6 md:px-10 py-3 md:py-4 rounded-xl md:rounded-2xl text-xs md:text-sm font-bold transition-all duration-300 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                style={{ color: '#fff', background: 'linear-gradient(135deg, #ff5e00, #e04e00)', border: 'none', boxShadow: '0 4px 20px rgba(255,94,0,0.25)' }}>
                <Save className="w-3.5 md:w-4 h-3.5 md:h-4" /> Save Changes
              </button>
              <button type="button"
                className="flex items-center justify-center gap-2 w-full md:w-auto px-5 md:px-6 py-3 md:py-4 rounded-xl md:rounded-2xl text-[10px] md:text-xs font-bold transition-all cursor-pointer"
                style={{ color: 'var(--admin-text-muted)', background: 'var(--admin-input-bg)', border: '1px solid var(--admin-divider)' }}>
                <RotateCcw className="w-3 md:w-3.5 h-3 md:h-3.5" /> Reset to Defaults
              </button>
            </motion.div>
          </div>
        </div>
      </form>

      {/* Sign Out Card */}
      <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
        className="admin-card mt-8"
        style={{
          background: 'var(--admin-card-bg)',
          border: '1px solid rgba(239,68,68,0.08)',
          borderRadius: '1rem',
          padding: '1.25rem 1.5rem',
        }}>
        <div className="flex items-center justify-between gap-3 flex-col sm:flex-row">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(239,68,68,0.08)' }}>
              <LogOut className="w-4 h-4" style={{ color: '#ef4444' }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ ...SERIF, color: 'var(--admin-text-primary)' }}>Sign Out</p>
              <p className="text-[10px]" style={{ ...SANS, color: 'var(--admin-text-muted)' }}>End your current session</p>
            </div>
          </div>
          <button onClick={() => { logoutOwner(); }}
            className="flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2.5 rounded-lg text-[11px] font-bold transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-[0.97]"
            style={{ color: '#fff', background: '#ef4444', border: 'none', boxShadow: '0 3px 10px rgba(239,68,68,0.2)' }}>
            <LogOut className="w-3 h-3" /> Sign Out
          </button>
        </div>
      </motion.div>

      {/* Success Toast */}
      <AnimatePresence>
        {showSuccess && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="fixed bottom-8 right-8 rounded-2xl p-4 shadow-2xl flex items-center gap-3 z-50"
            style={{ background: '#22c55e', color: '#fff' }}>
            <CheckCircle className="w-5 h-5" />
            <span style={SANS} className="font-bold text-xs">Settings saved successfully!</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="text-center mt-8 md:mt-12 pb-4 md:pb-8">
        <p className="text-[10px] font-semibold tracking-wider" style={{ color: 'var(--admin-text-muted)' }}>© 2026 GoOrder. All rights reserved.</p>
      </div>
    </div>
  );
}

function CalendarDays(props) { // lucide CalendarDays not imported, inline
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>
    </svg>
  );
}
