import { Outlet, Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard, Utensils, QrCode, Settings, LogOut, Menu,
  LayoutTemplate, ChefHat, BarChart3, Bell, CalendarCheck,
  MonitorSmartphone, ConciergeBell, Users, UserCircle, Bike,
  Wallet, ChevronDown, ChevronRight, ChevronLeft, Sun, Moon, ShoppingBag,
  ClipboardList, Store, Truck, CreditCard, Shield, HelpCircle,
  AlertTriangle, X, ShoppingCart, ConciergeBell as WaiterIcon,
  CheckCheck, ExternalLink, Timer
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import goorderLogoLight from '../assets/goorderX.png';
import goorderLogoDark from '../assets/goorderY.png';
import settingsIconLight from '../assets/settings.png';
import settingsIconDark from '../assets/settings (1).png';
import signoutIcon from '../assets/close.png';
import { api } from '../lib/api';

const CloseSidebarIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" fillRule="evenodd" clipRule="evenodd">
    <path d="M7 4C4.24 4 2 6.24 2 9v6c0 2.76 2.24 5 5 5h1V4H7z"/>
    <path d="M10 4v16h7c2.76 0 5-2.24 5-5V9c0-2.76-2.24-5-5-5h-7zm6.7 10.7a1 1 0 0 1-1.4 0l-2.3-2.3a1 1 0 0 1 0-1.4l2.3-2.3a1 1 0 0 1 1.4 1.4L14.41 12l2.29 2.29a1 1 0 0 1 0 1.41z"/>
  </svg>
);

const OpenSidebarIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" fillRule="evenodd" clipRule="evenodd">
    <g transform="translate(24, 0) scale(-1, 1)">
      <path d="M7 4C4.24 4 2 6.24 2 9v6c0 2.76 2.24 5 5 5h1V4H7z"/>
      <path d="M10 4v16h7c2.76 0 5-2.24 5-5V9c0-2.76-2.24-5-5-5h-7zm6.7 10.7a1 1 0 0 1-1.4 0l-2.3-2.3a1 1 0 0 1 0-1.4l2.3-2.3a1 1 0 0 1 1.4 1.4L14.41 12l2.29 2.29a1 1 0 0 1 0 1.41z"/>
    </g>
  </svg>
);

const navSectionsStatic = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', path: '', icon: LayoutDashboard },
    ]
  },
  {
    label: 'Management',
    items: [
      {
        name: 'Menu', icon: Utensils,
        subItems: [{ name: 'Manage Menu', path: '/menu' }]
      },
      {
        name: 'Tables', icon: QrCode,
        subItems: [
          { name: 'Tables & QR', path: '/tables' },
          { name: 'Floor Plan', path: '/floor-plan' }
        ]
      },
      { name: 'Reservations', path: '/reservations', icon: CalendarCheck },
      { name: 'Waiter Requests', path: '/waiter-requests', icon: Bell },
    ]
  },
  {
    label: 'Sales',
    items: [
      { name: 'POS', path: '/pos', icon: MonitorSmartphone },
      {
        name: 'Orders', icon: ClipboardList,
        subItems: [
          { name: 'KOT', path: '/kitchen' },
          { name: 'Live Orders', path: '/live-orders' }
        ]
      },
    ]
  },
  {
    label: 'Delivery',
    items: [
      { name: 'Delivery Executive', path: '/delivery', icon: Bike },
    ]
  },
  {
    label: 'People',
    items: [
      { name: 'Customers', path: '/customers', icon: Users },
      { name: 'Staff', path: '/staff', icon: UserCircle },
    ]
  },
  {
    label: 'Finance',
    items: [
      {
        name: 'Payments', icon: CreditCard,
        subItems: [
          { name: 'Transactions', path: '/transactions' },
          { name: 'Subscription & Billing', path: '/subscription' }
        ]
      },
      {
        name: 'Reports', icon: BarChart3,
        subItems: [{ name: 'Sales Reports', path: '/reports' }]
      },
    ]
  },
  {
    label: 'System',
    items: [
      { name: 'Settings', path: '/settings', icon: Settings },
    ]
  },
];

/* ─────────────── Sidebar Item ─────────────── */
function SidebarItem({ item, location, setMobileMenuOpen, isDark, isCollapsed = false, toggleSidebar, openSubMenu, setOpenSubMenu }) {
  const [isHovered, setIsHovered] = useState(false);
  const Icon = item.icon;
  const hasSubItems = item.subItems && item.subItems.length > 0;
  const isAnySubItemActive = hasSubItems && item.subItems.some(sub => location.pathname === sub.path);
  const isDirectlyActive = location.pathname === item.path;
  const isActive = isDirectlyActive || isAnySubItemActive;
  const isOpen = openSubMenu === item.name;

  useEffect(() => {
    if (isAnySubItemActive && !isCollapsed) setOpenSubMenu(item.name);
  }, [isAnySubItemActive, isCollapsed]);

  const toggleOpen = (e) => {
    if (isCollapsed) {
      if (hasSubItems) {
        e.preventDefault();
        if (toggleSidebar) toggleSidebar();
        setOpenSubMenu(isOpen ? null : item.name);
        setIsHovered(false);
      }
      return;
    }
    if (hasSubItems) {
      e.preventDefault();
      setOpenSubMenu(isOpen ? null : item.name);
    } else if (setMobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  };

  // Color tokens from design reference
  const activeAccent   = isDark ? '#ffffff' : '#a0522d';
  const activeBg       = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(160,82,45,0.13)';
  const activePill     = isDark ? 'linear-gradient(135deg,#555555,#222222)' : 'linear-gradient(135deg,#c0705a,#8b3a20)';
  const hoverBg        = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(160,82,45,0.07)';
  const textColor      = isDark ? 'rgba(255,255,255,0.85)' : 'rgba(90,55,35,0.85)';
  const mutedColor     = isDark ? 'rgba(255,255,255,0.40)' : 'rgba(120,80,55,0.55)';

  return (
    <div
      className="flex flex-col relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <motion.div whileHover={{ x: isCollapsed ? 0 : 2 }} transition={{ type: 'spring', stiffness: 300, damping: 25 }}>
        <Link
          to={item.path || '#'}
          onClick={toggleOpen}
          className={cn(
            "flex items-center rounded-2xl text-sm font-semibold transition-all duration-200 relative group cursor-pointer",
            isCollapsed ? "justify-center w-10 h-10 mx-auto py-0 px-0" : "justify-between px-2.5 py-2"
          )}
          style={{
            color: isActive ? '#fff' : textColor,
            background: isActive ? activePill : 'transparent',
            boxShadow: isActive ? (isDark ? '0 4px 16px rgba(0,0,0,0.50)' : '0 4px 16px rgba(130,50,20,0.22)') : 'none',
          }}
          onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = hoverBg; }}
          onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
        >
          <div className={cn("flex items-center", isCollapsed ? "justify-center" : "gap-2.5")}>
            {Icon && (
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200"
              >
                <Icon
                  className="w-3.5 h-3.5"
                  style={{ color: isActive ? '#fff' : (isDark ? 'rgba(255,255,255,0.6)' : 'rgba(140,80,45,0.8)') }}
                />
              </div>
            )}
            {!isCollapsed && (
              <span style={{ fontSize: '0.75rem', letterSpacing: '0.01em', fontWeight: 600 }}>{item.name}</span>
            )}
          </div>
          {hasSubItems && !isCollapsed && (
            <motion.div
              animate={{ rotate: isOpen ? 0 : -90 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="w-4 h-4 flex items-center justify-center"
            >
              <ChevronDown className="w-3 h-3" style={{ color: isActive ? 'rgba(255,255,255,0.7)' : mutedColor }} />
            </motion.div>
          )}
        </Link>
      </motion.div>

      {/* Inline Submenu (expanded state) */}
      <AnimatePresence>
        {hasSubItems && isOpen && !isCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="ml-4 mt-0.5 mb-1 flex flex-col gap-0.5 pl-3 border-l"
              style={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.18)' }}>
              {item.subItems.map(subItem => {
                const isSubActive = location.pathname === subItem.path;
                return (
                  <Link
                    key={subItem.name}
                    to={subItem.path}
                    onClick={() => setMobileMenuOpen && setMobileMenuOpen(false)}
                    className="flex items-center gap-2 py-1.5 px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer rounded-xl"
                    style={{
                      color: isSubActive
                        ? (isDark ? '#ffffff' : '#8b3a20')
                        : (isDark ? 'rgba(255,255,255,0.40)' : 'rgba(120,75,50,0.6)'),
                      background: isSubActive
                        ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.10)')
                        : 'transparent',
                      fontWeight: isSubActive ? 700 : 500,
                    }}
                    onMouseEnter={e => { if (!isSubActive) e.currentTarget.style.color = isDark ? '#ffffff' : '#8b3a20'; }}
                    onMouseLeave={e => { if (!isSubActive) e.currentTarget.style.color = isDark ? 'rgba(255,255,255,0.40)' : 'rgba(120,75,50,0.6)'; }}
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full shrink-0 transition-all duration-200"
                      style={{
                        background: isSubActive
                          ? (isDark ? '#ffffff' : '#8b3a20')
                          : (isDark ? 'rgba(255,255,255,0.15)' : 'rgba(160,82,45,0.3)'),
                        boxShadow: isSubActive ? (isDark ? '0 0 6px rgba(255,255,255,0.2)' : '0 0 6px rgba(140,60,30,0.4)') : 'none',
                      }}
                    />
                    {subItem.name}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Submenu / Tooltip (collapsed state) */}
      <AnimatePresence>
        {isCollapsed && isHovered && (
          <motion.div
            initial={{ opacity: 0, x: -6, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -6, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute left-full top-0 pl-2 z-50 pointer-events-auto"
          >
            <div
              className="py-2 px-3 min-w-[150px] rounded-2xl shadow-xl"
              style={{
                background: isDark ? 'rgba(0,0,0,0.96)' : 'rgba(252,243,233,0.98)',
                border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(160,82,45,0.14)',
                backdropFilter: 'blur(20px) saturate(140%)',
                boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.6)' : '0 10px 30px rgba(100,50,20,0.12)',
              }}
            >
              {hasSubItems ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] opacity-40 px-1" style={{ color: isDark ? '#ffffff' : '#8b3a20' }}>
                    {item.name}
                  </span>
                  <div className="flex flex-col gap-1 border-l pl-2" style={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(160,82,45,0.18)' }}>
                    {item.subItems.map(subItem => {
                      const isSubActive = location.pathname === subItem.path;
                      return (
                        <Link
                          key={subItem.name}
                          to={subItem.path}
                          onClick={() => setMobileMenuOpen && setMobileMenuOpen(false)}
                          className="text-xs font-semibold py-1 px-1.5 rounded-lg transition-all"
                          style={{
                            color: isSubActive
                              ? (isDark ? '#ffffff' : '#8b3a20')
                              : (isDark ? 'rgba(255,255,255,0.45)' : 'rgba(120,75,50,0.7)'),
                            background: isSubActive
                              ? (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)')
                              : 'transparent'
                          }}
                        >
                          {subItem.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <span className="text-xs font-bold whitespace-nowrap block text-center" style={{ color: isDark ? 'rgba(255,255,255,0.9)' : 'rgba(60,25,8,0.95)' }}>
                  {item.name}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────── Sidebar Shell ─────────────── */
function SidebarShell({ children, isDark, isCollapsed = false }) {
  return (
    <motion.aside
      animate={{ width: isCollapsed ? 76 : 220 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="flex flex-col shrink-0 relative z-40 hidden md:flex h-full"
      style={{
        background: isDark
          ? 'rgba(10,10,10,0.82)'
          : 'rgba(248,235,220,0.82)',
        backdropFilter: 'blur(28px) saturate(160%)',
        WebkitBackdropFilter: 'blur(28px) saturate(160%)',
        borderRight: isDark
          ? '1px solid rgba(255,255,255,0.06)'
          : '1px solid rgba(160,82,45,0.12)',
        boxShadow: isDark
          ? '4px 0 32px rgba(0,0,0,0.45)'
          : '4px 0 32px rgba(120,60,20,0.08)',
      }}
    >

      {/* Subtle ambient noise texture overlay */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
        background: isDark
          ? 'radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.03) 0%, transparent 65%), radial-gradient(ellipse at 80% 100%, rgba(255,255,255,0.02) 0%, transparent 65%)'
          : 'radial-gradient(ellipse at 20% 0%, rgba(255,200,150,0.18) 0%, transparent 65%), radial-gradient(ellipse at 80% 100%, rgba(200,120,60,0.08) 0%, transparent 65%)',
        borderRadius: 'inherit',
      }} />
      <div style={{ position: 'relative', zIndex: 1, display: 'contents' }}>
        {children}
      </div>
    </motion.aside>
  );
}

/* ─────────────── Profile Menu Item ─────────────── */
function ProfileMenuItem({ icon: Icon, label, desc, onClick, isDark }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ x: 4 }}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer group"
      style={{ color: isDark ? 'rgba(255,255,255,0.55)' : 'rgba(100,55,25,0.8)' }}
    >
      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-110 group-hover:rotate-[-4deg]">
        <Icon className="w-3.5 h-3.5" style={{ color: isDark ? '#ffffff' : '#8b3a20' }} />
      </div>
      <div className="flex flex-col items-start">
        <span style={{ fontFamily: "'DM Sans',sans-serif" }}>{label}</span>
        <span className="text-[9px] font-medium opacity-60">{desc}</span>
      </div>
    </motion.button>
  );
}

/* ─────────────── Sidebar Nav (standalone — preserves scroll across re-renders) ─────────────── */
function SidebarNav({ mobile = false, isCollapsed = false, toggleSidebar, setMobileMenuOpen, setShowLogoutModal }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { restaurant } = useApp();
  const { theme } = useTheme();

  const isDark = theme === 'dark';
  const goorderLogo = isDark ? goorderLogoDark : goorderLogoLight;
  const [openSubMenu, setOpenSubMenu] = useState(null);

  const navSections = useMemo(() => {
    const p = (path) => `/admin/${slug}${path}`;
    return navSectionsStatic.map(section => ({
      ...section,
      items: section.items.map(item => ({
        ...item,
        path: item.path !== undefined ? p(item.path) : undefined,
        subItems: item.subItems?.map(sub => ({ ...sub, path: p(sub.path) })),
      })),
    }));
  }, [slug]);

  return (
    <>
      {/* Logo — GoOrder brand mark */}
      <div
        className={cn(
          "h-16 flex items-center shrink-0 relative",
          isCollapsed ? "justify-center" : "justify-center"
        )}
        style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(160,82,45,0.10)' }}
      >
        <Link
          to={`/admin/${slug}`}
          className="flex items-center justify-center"
          onClick={() => mobile && setMobileMenuOpen(false)}
        >
          <img src={goorderLogo} alt="GoOrder" style={{ width: isCollapsed ? 36 : 100, height: 'auto', objectFit: 'contain' }} />
        </Link>

        {/* Desktop Toggle Button inside Header */}
        {!mobile && (
          <motion.button
            onClick={toggleSidebar}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-7 h-7 flex items-center justify-center cursor-pointer transition-all shrink-0 absolute z-50"
            style={{
              color: isDark ? 'rgba(255,255,255,0.35)' : '#8b3a20',
              right: '-12px',
              top: '50%',
              transform: 'translateY(-50%)',
            }}
          >
            {isCollapsed ? <OpenSidebarIcon className="w-4 h-4" /> : <CloseSidebarIcon className="w-4 h-4" />}
          </motion.button>
        )}

        {/* Mobile drawer Close Button */}
        {mobile && (
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer border-0 shrink-0"
            style={{
              color: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(120,75,50,0.7)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto pb-2 sidebar-scroll" data-sidebar-nav>
        <nav className="py-3 px-2.5 space-y-3">
          {navSections.map((section, idx) => (
            <div key={section.label}>
              {!isCollapsed ? (
                <p
                  className="px-2.5 mb-1 text-[9px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: isDark ? 'rgba(255,255,255,0.20)' : 'rgba(140,80,45,0.4)' }}
                >
                  {section.label}
                </p>
              ) : idx > 0 ? (
                <div className="my-2 h-[1px]" style={{ background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(160,82,45,0.08)' }} />
              ) : null}
              <div className="space-y-1">
                {section.items.map((item) => (
                  <SidebarItem
                    key={item.name}
                    item={item}
                    location={location}
                    setMobileMenuOpen={mobile ? setMobileMenuOpen : undefined}
                    isDark={isDark}
                    isCollapsed={isCollapsed}
                    toggleSidebar={toggleSidebar}
                    openSubMenu={openSubMenu}
                    setOpenSubMenu={setOpenSubMenu}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer — logout */}
      <div className="shrink-0 px-3 pb-3" style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(160,82,45,0.10)' }}>
        <motion.button
          onClick={() => setShowLogoutModal(true)}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          className="w-full mt-2 py-2 rounded-xl flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
          style={{
            background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.06)',
            color: isDark ? '#ff5e00' : '#ff5e00',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = isDark ? 'rgba(255,94,0,0.10)' : 'rgba(255,94,0,0.08)'; e.currentTarget.style.color = '#ff5e00'; }}
          onMouseLeave={e => { e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.06)'; e.currentTarget.style.color = '#ff5e00'; }}
        >
          <img src={signoutIcon} alt="" className="w-4 h-4 shrink-0" style={{ objectFit: 'contain' }} />
          {!isCollapsed && <span>Signout</span>}
        </motion.button>
      </div>
    </>
  );
}

/* ─────────────── Main Layout ─────────────── */
export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { logoutOwner, restaurant, orders = [] } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [waiterRequests, setWaiterRequests] = useState([]);
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('seen_notif_ids') || '[]')); }
    catch { return new Set(); }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('admin_sidebar_collapsed') === 'true';
  });
  const [planName, setPlanName] = useState('');
  const [countdownTarget, setCountdownTarget] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchIdx, setSearchIdx] = useState(0);
  const searchInputRef = useRef(null);

  const searchIndex = useMemo(() => {
    const results = [];
    const walk = (items, label, parentIcon) => {
      items.forEach(item => {
        if (item.path !== undefined) {
          results.push({ name: item.name, path: item.path, icon: item.icon || parentIcon, label });
        }
        if (item.subItems) {
          walk(item.subItems, item.name, item.icon);
        }
      });
    };
    navSectionsStatic.forEach(section => walk(section.items, section.label));
    return results;
  }, []);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = searchIndex.filter(r => r.name.toLowerCase().includes(q) || r.label.toLowerCase().includes(q));
    return filtered.sort((a, b) => {
      const aExact = a.name.toLowerCase() === q ? 0 : 1;
      const bExact = b.name.toLowerCase() === q ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    });
  }, [searchQuery, searchIndex]);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearchResults(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!restaurant?.slug) return;
    const fetchSub = () => api.getMySubscription().then(res => {
      const sub = res?.subscription;
      if (sub?.planType) {
        const names = { FREE: 'LiteBite', SMARTSERVE: 'SmartServe', DINEPRO: 'DinePro' };
        setPlanName(names[sub.planType] || sub.planType);
      }
      const target = sub?.trialEndsAt || sub?.currentPeriodEnd || sub?.graceEndsAt;
      if (target && sub?.status !== 'EXPIRED' && sub?.status !== 'CANCELLED' && sub?.status !== 'DELETED') {
        setCountdownTarget(target);
      }
    }).catch(() => {});
    fetchSub();
    const handler = () => fetchSub();
    window.addEventListener('subscription-updated', handler);
    return () => window.removeEventListener('subscription-updated', handler);
  }, [restaurant?.slug]);

  useEffect(() => {
    if (!countdownTarget) { setCountdown(null); return; }
    const update = () => {
      const diff = new Date(countdownTarget) - Date.now();
      if (diff <= 0) { setCountdown({ d: 0, h: 0, m: 0, s: 0 }); return; }
      setCountdown({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [countdownTarget]);
  const profileMenuRef = useRef(null);
  const notificationRef = useRef(null);

  const closeProfileMenu = useCallback(() => setShowProfileMenu(false), []);
  const closeNotifications = useCallback(() => setShowNotifications(false), []);

  useEffect(() => {
    if (!showProfileMenu) return;
    const handler = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    const escHandler = (e) => { if (e.key === 'Escape') setShowProfileMenu(false); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', escHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', escHandler);
    };
  }, [showProfileMenu]);

  useEffect(() => {
    if (!showNotifications) return;
    const handler = (e) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    const escHandler = (e) => { if (e.key === 'Escape') setShowNotifications(false); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', escHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', escHandler);
    };
  }, [showNotifications]);

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('admin_sidebar_collapsed', String(next));
      return next;
    });
  };

  const isDark = theme === 'dark';

  // Fetch waiter requests periodically
  useEffect(() => {
    const fetchWR = async () => {
      if (!restaurant?.slug) return;
      try {
        const data = await api.getWaiterRequests(restaurant.slug).catch(() => []);
        setWaiterRequests(Array.isArray(data) ? data : []);
      } catch {}
    };
    fetchWR();
    const timer = setInterval(fetchWR, 15000);
    return () => clearInterval(timer);
  }, [restaurant?.slug]);

  // Build notification list from real data
  const notifications = useMemo(() => {
    const items = [];
    // New / pending orders
    orders
      .filter(o => ['new', 'pending', 'pending_payment', 'pending_cash'].includes(o.status))
      .slice(0, 5)
      .forEach(o => items.push({
        id: `order-${o.id}`,
        type: 'order',
        title: `New Order — ${o.id}`,
        body: `${o.customerName || 'Customer'} · ₹${o.total}`,
        path: `/admin/${slug}/live-orders`,
        time: o.timestamp ? new Date(o.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'just now',
      }));
    // Pending waiter requests
    waiterRequests
      .filter(r => r.status === 'pending')
      .slice(0, 5)
      .forEach(r => items.push({
        id: `waiter-${r.id || r.tableId}`,
        type: 'waiter',
        title: `Waiter Request — ${r.tableName || r.tableId}`,
        body: r.service || 'Assistance requested',
        path: `/admin/${slug}/waiter-requests`,
        time: r.time || 'just now',
      }));
    return items;
  }, [orders, waiterRequests, slug]);

  const unreadCount = notifications.filter(n => !seenNotifIds.has(n.id)).length;

  const markAllRead = () => {
    const newSeen = new Set([...seenNotifIds, ...notifications.map(n => n.id)]);
    setSeenNotifIds(newSeen);
    localStorage.setItem('seen_notif_ids', JSON.stringify([...newSeen]));
  };

  const handleNotifClick = (notif) => {
    const newSeen = new Set([...seenNotifIds, notif.id]);
    setSeenNotifIds(newSeen);
    localStorage.setItem('seen_notif_ids', JSON.stringify([...newSeen]));
    setShowNotifications(false);
    navigate(notif.path);
  };

  const handleLogout = () => setShowLogoutModal(true);
  const confirmLogout = () => { setShowLogoutModal(false); logoutOwner(); };
  const restaurantInitial = restaurant?.name ? restaurant.name.charAt(0).toUpperCase() : 'M';

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: isDark ? '#000000' : '#f0e6db', color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(60,30,10,0.9)' }}
    >
      {/* ── Desktop Sidebar ── */}
      <SidebarShell isDark={isDark} isCollapsed={sidebarCollapsed} toggleSidebar={toggleSidebar}>
        <SidebarNav isCollapsed={sidebarCollapsed} toggleSidebar={toggleSidebar} setShowLogoutModal={setShowLogoutModal} />
      </SidebarShell>

      {/* ── Mobile Drawer ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 md:hidden"
              style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)' }}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 220 }}
              className="fixed left-0 top-0 bottom-0 w-[220px] flex flex-col z-50 md:hidden"
              style={{
                background: isDark ? 'rgba(0,0,0,0.95)' : 'rgba(248,235,220,0.97)',
                backdropFilter: 'blur(28px)',
                borderRight: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.15)',
                boxShadow: '8px 0 48px rgba(0,0,0,0.35)',
              }}
            >
              <SidebarNav mobile toggleSidebar={toggleSidebar} setMobileMenuOpen={setMobileMenuOpen} setShowLogoutModal={setShowLogoutModal} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col min-w-0 relative">

        {/* Header */}
        <header
          className="h-16 flex items-center px-6 justify-between shrink-0 relative"
          style={{
            background: isDark
              ? 'rgba(0,0,0,0.85)'
              : 'rgba(248,235,220,0.80)',
            backdropFilter: 'blur(20px) saturate(150%)',
            borderBottom: isDark
              ? '1px solid rgba(255,255,255,0.05)'
              : '1px solid rgba(160,82,45,0.12)',
            zIndex: 20,
          }}
        >
          {/* Mobile hamburger */}
          <div className="flex items-center gap-3 md:hidden">
            <motion.button
              onClick={() => setMobileMenuOpen(true)}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.92 }}
              className="w-9 h-9 rounded-2xl flex items-center justify-center cursor-pointer"
              style={{
                color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(100,55,25,0.8)',
              }}
            >
              <Menu className="w-4 h-4" />
            </motion.button>
          </div>

          {/* ── Global Search ── */}
          <div className="hidden md:flex items-center flex-1 max-w-sm mx-4 relative">
            <div
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl cursor-text relative transition-all duration-200"
              style={{
                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.04)',
                boxShadow: searchQuery
                  ? (isDark ? '0 0 20px rgba(255,94,0,0.06)' : '0 0 20px rgba(255,94,0,0.08)')
                  : 'none',
                backdropFilter: 'blur(12px)',
                transition: 'all 0.25s ease',
              }}
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: searchQuery ? (isDark ? 'rgba(255,255,255,0.5)' : 'rgba(160,82,45,0.5)') : (isDark ? 'rgba(255,255,255,0.2)' : 'rgba(160,82,45,0.25)') }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                id="global-search-input"
                ref={searchInputRef}
                type="text"
                placeholder="Search anything..."
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowSearchResults(true); }}
                onFocus={() => setShowSearchResults(true)}
                onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
                onKeyDown={e => {
                  if (e.key === 'Escape') { setShowSearchResults(false); e.target.blur(); }
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSearchIdx(i => Math.min(i + 1, searchResults.length - 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setSearchIdx(i => Math.max(i - 1, 0)); }
                  if (e.key === 'Enter' && searchResults[searchIdx]) {
                    navigate(`/admin/${slug}${searchResults[searchIdx].path}`);
                    setShowSearchResults(false); setSearchQuery(''); setSearchIdx(0);
                  }
                }}
                className="flex-1 bg-transparent text-xs font-medium outline-none"
                style={{ color: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(80,40,15,0.8)', caretColor: isDark ? '#ffffff' : '#8b3a20' }}
              />
            </div>

            {/* Search Results Dropdown */}
            <AnimatePresence>
              {showSearchResults && searchQuery.trim() && searchResults.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50"
                  style={{
                    background: isDark ? 'rgba(0,0,0,0.95)' : 'rgba(252,243,233,0.98)',
                    border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.10)',
                    boxShadow: isDark ? '0 16px 48px rgba(0,0,0,0.60)' : '0 16px 48px rgba(100,50,20,0.14)',
                    backdropFilter: 'blur(28px)',
                  }}
                >
                  <div className="px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-wider" style={{ color: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(140,80,45,0.3)' }}>Pages</div>
                  {searchResults.map((result, i) => (
                    <motion.button
                      key={result.path + result.name}
                      onMouseDown={() => {
                        navigate(`/admin/${slug}${result.path}`);
                        setShowSearchResults(false); setSearchQuery(''); setSearchIdx(0);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left"
                      style={{
                        background: i === searchIdx ? (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.06)') : 'transparent',
                        color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(60,25,8,0.9)',
                        transition: 'background 0.1s',
                      }}
                    >
                      <result.icon className="w-3.5 h-3.5 shrink-0" style={{ color: isDark ? '#ffffff' : '#8b3a20' }} />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold">{result.name}</span>
                        <span className="text-[9px] ml-2" style={{ color: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(140,80,45,0.35)' }}>{result.label}</span>
                      </div>
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2.5 relative">

            {/* ── Countdown Timer ── */}
            {countdown && countdown.d <= 3 && (
              <motion.button
                onClick={() => navigate('/admin/' + slug + '/subscription')}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-mono cursor-pointer"
                title="Time remaining in current billing/trial period — click to manage"
                style={{
                  background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)',
                  fontSize: 12, fontWeight: 800,
                  color: isDark ? '#ffffff' : '#8b3a20',
                  fontVariantNumeric: 'tabular-nums',
                  border: 'none',
                  transition: 'all 0.2s ease',
                }}>
                <Timer className="w-3 h-3" style={{ color: isDark ? '#ffffff' : '#8b3a20' }} />
                <span>{String(countdown.d).padStart(2, '0')}</span>
                <span style={{ opacity: 0.4 }}>:</span>
                <span>{String(countdown.h).padStart(2, '0')}</span>
                <span style={{ opacity: 0.4 }}>:</span>
                <span>{String(countdown.m).padStart(2, '0')}</span>
                <span style={{ opacity: 0.4 }}>:</span>
                <span>{String(countdown.s).padStart(2, '0')}</span>
              </motion.button>
            )}

            {/* ── Settings Icon ── */}
            <motion.button
              onClick={() => navigate(`/admin/${slug}/settings`)}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.88 }}
              className="w-9 h-9 rounded-2xl flex items-center justify-center cursor-pointer"
              style={{
                transition: 'all 0.2s ease',
              }}
            >
              <img src={isDark ? settingsIconDark : settingsIconLight} alt="Settings" className="w-4 h-4" style={{ objectFit: 'contain' }} />
            </motion.button>

            {/* ── Notification Bell ── */}
            <div>
              <motion.button
                onClick={() => { setShowNotifications(v => !v); setShowProfileMenu(false); }}
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.91 }}
                className="relative w-9 h-9 rounded-2xl flex items-center justify-center cursor-pointer"
                style={{
                  color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(110,55,20,0.85)',
                  transition: 'all 0.2s ease',
                }}
              >
                {/* Bell icon with shake when unread */}
                <motion.div
                  animate={unreadCount > 0 && !showNotifications ? { rotate: [0, -12, 12, -8, 8, 0] } : {}}
                  transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 4 }}
                >
                  <Bell className="w-4 h-4" />
                </motion.div>

                {/* Badge */}
                <AnimatePresence>
                  {unreadCount > 0 && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center"
                      style={{
                        background: 'linear-gradient(135deg,#ef4444,#dc2626)',
                        fontSize: '9px', fontWeight: 800, color: '#fff',
                        boxShadow: '0 2px 8px rgba(239,68,68,0.5)',
                      }}
                    >
                      {/* Pulse ring */}
                      <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(239,68,68,0.4)' }} />
                      <span className="relative">{unreadCount > 9 ? '9+' : unreadCount}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>

              {/* Notifications Dropdown */}
              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    ref={notificationRef}
                    className="absolute right-0 top-11 z-50"
                      style={{
                        width: 300,
                        borderRadius: 20,
                        background: isDark ? 'rgba(0,0,0,0.97)' : 'rgba(252,243,233,0.98)',
                        border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.14)',
                        boxShadow: isDark ? '0 24px 64px rgba(0,0,0,0.70)' : '0 24px 64px rgba(100,50,20,0.18)',
                        backdropFilter: 'blur(28px) saturate(180%)',
                        overflow: 'hidden',
                      }}
                    >
                      {/* Top gradient bar */}
                    <div style={{
                      position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                      background: isDark
                        ? 'linear-gradient(90deg,#555555,#888888,#555555)'
                        : 'linear-gradient(90deg,#c0705a,#e8a070,#c0705a)',
                      backgroundSize: '200% 100%',
                      animation: 'shimmer 2.5s linear infinite',
                    }} />

                      {/* Header */}
                      <div className="px-4 pt-5 pb-3 flex items-center justify-between"
                        style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(160,82,45,0.08)' }}
                      >
                        <div>
                          <p className="text-sm font-bold" style={{ color: isDark ? 'rgba(255,255,255,0.9)' : 'rgba(55,25,8,0.95)', fontFamily: "'DM Sans',sans-serif" }}>
                            Notifications
                          </p>
                          <p className="text-[10px]" style={{ color: isDark ? 'rgba(255,255,255,0.30)' : 'rgba(120,70,40,0.55)' }}>
                            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
                          </p>
                        </div>
                        {unreadCount > 0 && (
                          <motion.button
                            onClick={markAllRead}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer border-0"
                            style={{
                              background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)',
                              color: isDark ? '#ffffff' : '#8b3a20',
                            }}
                          >
                            <CheckCheck className="w-3 h-3" />
                            Mark all read
                          </motion.button>
                        )}
                      </div>

                      {/* Notification list */}
                      <div className="max-h-72 overflow-y-auto sidebar-scroll">
                        {notifications.length === 0 ? (
                          <div className="flex flex-col items-center justify-center py-10 gap-2">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                              style={{ background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(160,82,45,0.08)' }}
                            >
                              <Bell className="w-5 h-5" style={{ color: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(140,80,45,0.45)' }} />
                            </div>
                            <p className="text-[11px] font-semibold" style={{ color: isDark ? 'rgba(255,255,255,0.20)' : 'rgba(120,70,40,0.5)' }}>
                              No new notifications
                            </p>
                          </div>
                        ) : (
                          <div className="p-2 flex flex-col gap-1">
                            {notifications.map(notif => {
                              const isUnread = !seenNotifIds.has(notif.id);
                              const isOrder = notif.type === 'order';
                              return (
                                <motion.button
                                  key={notif.id}
                                  onClick={() => handleNotifClick(notif)}
                                  whileHover={{ x: 2, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(160,82,45,0.08)' }}
                                  className="w-full flex items-start gap-3 p-3 rounded-xl cursor-pointer text-left border-0 transition-all"
                                  style={{
                                    background: isUnread
                                      ? (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(160,82,45,0.06)')
                                      : 'transparent',
                                  }}
                                >
                                  {/* Icon */}
                                  <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                    style={{
                                      background: isOrder
                                        ? (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(180,100,50,0.14)')
                                        : (isDark ? 'rgba(80,120,180,0.25)' : 'rgba(60,100,200,0.10)'),
                                    }}
                                  >
                                    {isOrder
                                      ? <ShoppingCart className="w-3.5 h-3.5" style={{ color: isDark ? '#ffffff' : '#8b3a20' }} />
                                      : <Bell className="w-3.5 h-3.5" style={{ color: isDark ? '#93b4f8' : '#3b5fc0' }} />
                                    }
                                  </div>
                                  {/* Text */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 mb-0.5">
                                      <p className="text-[11px] font-bold truncate" style={{ color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(55,25,8,0.92)' }}>
                                        {notif.title}
                                      </p>
                                      {isUnread && (
                                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#ef4444', boxShadow: '0 0 4px rgba(239,68,68,0.6)' }} />
                                      )}
                                    </div>
                                    <p className="text-[10px] truncate" style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(120,70,40,0.60)' }}>
                                      {notif.body}
                                    </p>
                                  </div>
                                  {/* Time */}
                                  <p className="text-[9px] shrink-0 mt-1" style={{ color: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(140,80,45,0.45)' }}>
                                    {notif.time}
                                  </p>
                                </motion.button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <div className="p-3" style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.03)' : '1px solid rgba(160,82,45,0.07)' }}>
                        <motion.button
                          onClick={() => { setShowNotifications(false); navigate(`/admin/${slug}/live-orders`); }}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          className="w-full py-2 rounded-xl text-[10px] font-bold cursor-pointer border-0"
                          style={{
                            background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(160,82,45,0.08)',
                            color: isDark ? '#ffffff' : '#8b3a20',
                          }}
                        >
                          View all orders →
                        </motion.button>
                      </div>
                    </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Theme Toggle */}
            <motion.button
              onClick={toggleTheme}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.88 }}
              className="relative cursor-pointer flex items-center justify-center"
              style={{
                width: 36, height: 36, borderRadius: 10,
              }}
            >
              <motion.div
                key={isDark ? 'moon' : 'sun'}
                initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              >
                {isDark ? (
                  <Sun size={16} color="#ffffff" />
                ) : (
                  <Moon size={16} color="#8b3a20" fill="#8b3a20" />
                )}
              </motion.div>
            </motion.button>

            {/* Profile Avatar */}
            <div className="relative" ref={profileMenuRef} style={{ zIndex: showProfileMenu ? 60 : 'auto' }}>
              <motion.button
                onClick={() => setShowProfileMenu(p => !p)}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                className="w-9 h-9 rounded-full overflow-hidden cursor-pointer focus:outline-none relative"
                style={{
                  transition: 'all 0.2s ease',
                }}
              >
                {restaurant?.logo ? (
                  <img src={restaurant.logo} alt={restaurant.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-white text-sm" style={{
                    background: isDark
                      ? 'linear-gradient(135deg,#555555,#222222)'
                      : 'linear-gradient(135deg,#c0705a,#8b3a20)',
                  }}>
                    {restaurantInitial}
                  </div>
                )}
                <div style={{
                  position: 'absolute', bottom: -1, right: -1,
                  width: 10, height: 10, borderRadius: '50%',
                  background: '#22c55e',
                  border: isDark ? '2px solid rgba(0,0,0,0.95)' : '2px solid rgba(248,235,220,0.95)',
                }} />
              </motion.button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    className="absolute right-0 top-11 z-50"
                    style={{
                      width: 260,
                      borderRadius: 20,
                      background: isDark ? 'rgba(0,0,0,0.96)' : 'rgba(252,242,232,0.98)',
                      border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.14)',
                      boxShadow: isDark
                        ? '0 25px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.03)'
                        : '0 25px 80px rgba(100,50,20,0.2), 0 0 0 1px rgba(160,82,45,0.04)',
                      backdropFilter: 'blur(24px) saturate(180%)',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Brand gradient top bar */}
                    <div style={{
                      position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                      background: isDark
                        ? 'linear-gradient(90deg,#555555,#888888,#555555)'
                        : 'linear-gradient(90deg,#c0705a,#e8a070,#c0705a)',
                      backgroundSize: '200% 100%',
                      animation: 'shimmer 2.5s linear infinite',
                    }} />

                    {/* Header */}
                    <div className="p-4 pb-3" style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(160,82,45,0.10)' }}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden shrink-0" style={{
                          border: isDark ? '2px solid rgba(255,255,255,0.12)' : '2px solid rgba(160,82,45,0.25)',
                        }}>
                          {restaurant?.logo ? (
                            <img src={restaurant.logo} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white" style={{
                              background: isDark ? 'linear-gradient(135deg,#555555,#222222)' : 'linear-gradient(135deg,#c0705a,#8b3a20)',
                            }}>
                              {restaurantInitial}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold truncate" style={{ color: isDark ? 'rgba(255,255,255,0.9)' : 'rgba(60,25,8,0.95)', fontFamily: "'DM Sans',sans-serif", letterSpacing: '-0.01em' }}>
                            {restaurant?.name || 'My Restaurant'}
                          </p>
                          <p className="text-[8px] font-bold uppercase tracking-[0.15em]" style={{ color: isDark ? 'rgba(255,255,255,0.30)' : 'rgba(140,80,45,0.55)' }}>
                            {restaurant?.category || 'Restaurant'}
                          </p>
                          {planName && (
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="text-xs font-black px-2.5 py-1 rounded-md"
                                style={{
                                  background: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(160,82,45,0.12)',
                                  color: isDark ? '#ffffff' : '#8b3a20',
                                  letterSpacing: '0.02em',
                                }}>
                                {planName}
                              </span>
                            </div>
                          )}
                          <motion.button
                            onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/subscription`); }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            className="w-full mt-2 py-2 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0"
                            style={{
                              background: isDark
                                ? 'linear-gradient(135deg,#555555,#222222)'
                                : 'linear-gradient(135deg,#c0705a,#8b3a20)',
                              color: '#fff',
                            }}>
                            <ExternalLink className="w-3 h-3" />
                            Upgrade Plan
                          </motion.button>
                        </div>
                      </div>
                    </div>

                    {/* Menu Items */}
                    <div className="p-2 space-y-0.5">
                      <ProfileMenuItem icon={Store} label="Restaurant Profile" desc="Manage your restaurant info" onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/settings`); }} isDark={isDark} />
                      <ProfileMenuItem icon={CreditCard} label="Subscription & Billing" desc="Plans, invoices & payments" onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/subscription`); }} isDark={isDark} />
                      <ProfileMenuItem icon={Users} label="Staff Management" desc="Add & manage your team" onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/staff`); }} isDark={isDark} />
                      <ProfileMenuItem icon={Settings} label="Settings" desc="Restaurant preferences" onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/settings`); }} isDark={isDark} />
                      <ProfileMenuItem icon={Bell} label="Notifications" desc="Alerts & updates" onClick={() => { closeProfileMenu(); navigate(`/admin/${slug}/settings`); }} isDark={isDark} />
                      <ProfileMenuItem icon={HelpCircle} label="Help Center" desc="Support & guides" onClick={() => { closeProfileMenu(); navigate('/contact'); }} isDark={isDark} />

                      <div className="my-1 mx-3" style={{ height: 1, background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(160,82,45,0.08)' }} />

                      <motion.button
                        onClick={() => { closeProfileMenu(); handleLogout(); }}
                        whileHover={{ x: 4 }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer group"
                        style={{ color: '#ef4444' }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.07)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-110" style={{ background: 'rgba(239,68,68,0.08)' }}>
                          <LogOut className="w-3.5 h-3.5" style={{ color: '#ef4444' }} />
                        </div>
                        <div className="flex flex-col items-start">
                          <span style={{ fontFamily: "'DM Sans',sans-serif" }}>Sign Out</span>
                          <span className="text-[9px] font-medium opacity-60" style={{ color: '#ef4444' }}>End current session</span>
                        </div>
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Content */}
        {location.pathname.endsWith('/pos') ? (
          <div className="flex-1 overflow-hidden relative" style={{ background: isDark ? '#000000' : '#f0e6db' }}>
            <Outlet />
          </div>
        ) : (
          <div className="flex-1 overflow-auto p-6 relative" style={{ background: isDark ? '#000000' : '#f0e6db' }}>
            <div className="max-w-7xl mx-auto relative z-10">
              <Outlet />
            </div>
          </div>
        )}
      </main>

      {/* ── Logout Modal ── */}
      <AnimatePresence>
        {showLogoutModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowLogoutModal(false)}
              className="fixed inset-0 z-50"
              style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)' }}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
            >
              <div
                className="w-full max-w-sm rounded-[2rem] p-8 pointer-events-auto text-center relative"
                style={{
                  background: isDark ? 'rgba(0,0,0,0.97)' : 'rgba(252,242,232,0.98)',
                  border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.14)',
                  boxShadow: isDark ? '0 30px 80px rgba(0,0,0,0.7)' : '0 30px 80px rgba(100,50,20,0.18)',
                  backdropFilter: 'blur(24px)',
                }}
              >
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-5" style={{ background: 'rgba(239,68,68,0.10)' }}>
                  <LogOut className="w-6 h-6" style={{ color: '#ef4444' }} />
                </div>
                <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: isDark ? 'rgba(255,255,255,0.9)' : 'rgba(60,25,8,0.95)' }}>
                  Sign Out
                </h2>
                <p className="text-xs font-semibold mb-7" style={{ color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(120,70,40,0.7)', fontFamily: "'DM Sans', sans-serif" }}>
                  Are you sure you want to sign out?
                </p>
                <div className="flex gap-3">
                    <button
                      onClick={() => setShowLogoutModal(false)}
                      className="flex-1 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      style={{
                        border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(160,82,45,0.14)',
                        color: isDark ? 'rgba(255,255,255,0.55)' : 'rgba(100,55,25,0.8)',
                        background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(160,82,45,0.06)',
                      }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmLogout}
                    className="flex-1 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer text-white"
                    style={{ background: '#ef4444', boxShadow: '0 4px 14px rgba(239,68,68,0.35)' }}
                  >
                    Sign Out
                  </button>
                </div>
                <button
                  onClick={() => setShowLogoutModal(false)}
                  className="absolute top-5 right-5 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{
                    color: isDark ? 'rgba(255,255,255,0.30)' : 'rgba(120,70,40,0.6)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
