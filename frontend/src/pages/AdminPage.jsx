import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  FiBarChart2,
  FiMail,
  FiUsers,
  FiKey,
  FiGlobe,
  FiLogOut,
  FiX,
  FiMenu,
  FiBell,
  FiShield,
  FiGrid,
  FiPackage,
  FiCpu,
  FiCode,
  FiBookOpen,
  FiHome,
  FiSend,
  FiMessageSquare,
  FiSearch,
  FiEye,
  FiEyeOff,
  FiTrash2,
  FiEdit2,
  FiPlusCircle,
  FiInbox,
  FiLoader,
  FiFileText,
  FiCalendar,
  FiSun,
  FiMoon,
  FiFilter,
  FiRefreshCw,
  FiExternalLink,
} from 'react-icons/fi';
import logoImg from '../assets/logo.png';
import { SiGmail } from 'react-icons/si';
import { getApiBaseUrl } from '../config/api.js';
import AdminBlogManagement from '../components/admin/AdminBlogManagement.jsx';
import LoginModal from '../components/LoginModal.jsx';

// Helper to determine status: 'new' for the first 7 days, then automatically 'old'
export const getEnquiryEffectiveStatus = (enq) => {
  if (!enq) return 'new';
  const rawStatus = (enq.status || 'new').toLowerCase().trim();
  if (rawStatus === 'in-review' || rawStatus === 'resolved') {
    return rawStatus;
  }
  const dateVal = enq.submittedAt || enq.createdAt;
  if (!dateVal) return 'new';
  const submittedTime = new Date(dateVal).getTime();
  if (isNaN(submittedTime)) return 'new';
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - submittedTime <= SEVEN_DAYS_MS ? 'new' : 'old';
};

export default function AdminPage({ onNavigate, onOpenLogin }) {
  const API_BASE = getApiBaseUrl();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'enquiries' | 'blogs' | 'users' | 'credentials'
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Data states
  const [enquiries, setEnquiries] = useState([]);
  const [users, setUsers] = useState([]);
  const [blogsCount, setBlogsCount] = useState(0);
  const [adminProfile, setAdminProfile] = useState(null);

  // Generate direct Gmail Compose URL for client enquiries
  const getGmailComposeUrl = (enquiry) => {
    if (!enquiry || !enquiry.email) return '#';
    const to = enquiry.email.trim();
    const domainStr = enquiry.domain ? ` (${enquiry.domain})` : '';
    const subject = `Regarding your Robogenesis Enquiry${domainStr}`;
    const body = `Dear ${enquiry.fullName || 'Client'},

Thank you for contacting Robogenesis regarding your enquiry${domainStr}.

Enquiry Details:
• Type: ${enquiry.enquiryType || 'General Consultation'}
• Domain: ${enquiry.domain || 'Robotics & Autonomous Systems'}
• Source: ${enquiry.sourceTab || 'Website'}
• Your Message: "${enquiry.message || ''}"

We are reviewing your requirements and would be delighted to assist you further.

Best regards,
Robogenesis Team
Autonomous Robotics & Smart Systems
`;

    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  // Filter states
  const [enquirySearch, setEnquirySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');

  // Global Navbar States (Search, Theme Mode, Calendar Date Filter across all tabs)
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(''); // 'YYYY-MM-DD'
  const dateInputRef = useRef(null);
  const [themeMode, setThemeMode] = useState(() => {
    return localStorage.getItem('admin_theme_mode') || 'light';
  });

  const toggleThemeMode = () => {
    setThemeMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('admin_theme_mode', next);
      return next;
    });
  };

  // Helper: Match record date against selectedDate (YYYY-MM-DD in local time)
  const matchesSelectedDate = (dateVal, filterDateStr) => {
    if (!filterDateStr) return true;
    if (!dateVal) return false;
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return false;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}` === filterDateStr;
  };

  // Selected enquiry for detail modal
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);

  // Admin credentials state
  const [adminList, setAdminList] = useState([]);
  const [editingAdminId, setEditingAdminId] = useState(null);
  const [adminForm, setAdminForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Administrator',
  });
  const [credMsg, setCredMsg] = useState(null);
  const [isSavingCred, setIsSavingCred] = useState(false);
  const [hiddenPasswords, setHiddenPasswords] = useState({});

  const togglePasswordVisibility = (id) => {
    setHiddenPasswords((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Authenticated state tracking
  const [token, setToken] = useState(() => localStorage.getItem('robogenesis_token') || '');
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('robogenesis_user') || 'null');
    } catch {
      return null;
    }
  });
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const isAdmin = currentUser && currentUser.role === 'admin' && Boolean(token);

  // Handle successful login
  const handleLoginSuccess = (user) => {
    const freshToken = localStorage.getItem('robogenesis_token') || '';
    setToken(freshToken);
    setCurrentUser(user);
    setSessionExpired(false);
    setError(null);
    setIsLoginModalOpen(false);
  };

  // Logout Handler - Clears session and returns to landing page
  const handleLogout = () => {
    try {
      localStorage.removeItem('robogenesis_token');
      localStorage.removeItem('robogenesis_user');
      localStorage.setItem('robogenesis_current_page', 'home');
    } catch {
      // Ignored
    }

    if (onNavigate) {
      onNavigate('home');
    }

    // Redirect to landing page
    window.location.href = '/home';
  };

  const fetchAdminData = useCallback(async () => {
    if (!isAdmin || !token) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    try {
      const [enqRes, usersRes, credRes, blogsRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/enquiries`, { headers }),
        fetch(`${API_BASE}/api/admin/users`, { headers }),
        fetch(`${API_BASE}/api/admin/credentials`, { headers }),
        fetch(`${API_BASE}/api/admin/blogs`, { headers }),
      ]);

      // Check for 401 Unauthorized across responses
      if (
        enqRes.status === 401 ||
        usersRes.status === 401 ||
        credRes.status === 401 ||
        blogsRes.status === 401
      ) {
        setSessionExpired(true);
        setError('Your administrator session has expired or requires authentication. Please sign in again.');
        setIsLoading(false);
        return;
      }

      if (enqRes.ok) {
        const enqData = await enqRes.json();
        setEnquiries(enqData.enquiries || []);
      }
      if (usersRes.ok) {
        const uData = await usersRes.json();
        setUsers(uData.users || []);
      }
      if (blogsRes.ok) {
        const bData = await blogsRes.json();
        setBlogsCount(bData.blogs?.length || 0);
      }
      if (credRes.ok) {
        const cData = await credRes.json();
        const admins = cData.admins || [];
        setAdminList(admins);
        if (admins.length > 0) {
          setAdminProfile(admins[0]);
        }
      }
    } catch (err) {
      setError('Could not connect to backend server. Please verify backend is running on port 5000.');
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, token, API_BASE]);

  // Close mobile sidebar on Escape key
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Handle Enquiry Status Update
  const handleUpdateStatus = async (id, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/enquiries/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        setEnquiries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, status: nextStatus } : e))
        );
        if (selectedEnquiry && selectedEnquiry.id === id) {
          setSelectedEnquiry((prev) => ({ ...prev, status: nextStatus }));
        }
      }
    } catch {
      alert('Failed to update status.');
    }
  };

  // Handle Delete Enquiry
  const handleDeleteEnquiry = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this client enquiry?')) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/admin/enquiries/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setEnquiries((prev) => prev.filter((e) => e.id !== id));
        if (selectedEnquiry && selectedEnquiry.id === id) {
          setSelectedEnquiry(null);
        }
      }
    } catch {
      alert('Failed to delete enquiry.');
    }
  };

  // Handle Delete Registered User
  const handleDeleteUser = async (id, name, email) => {
    if (
      currentUser &&
      (currentUser.id === id ||
        (email && currentUser.email && currentUser.email.toLowerCase() === email.toLowerCase()))
    ) {
      alert('You cannot delete your own active administrator session account.');
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete registered user "${name || email}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete registered user.');
      }

      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      alert(err.message || 'Failed to delete user.');
    }
  };

  // Handle Save (Create or Update) Admin Credential
  const handleSaveAdminCredential = async (e) => {
    e.preventDefault();
    setCredMsg(null);

    if (!adminForm.name.trim() || !adminForm.email.trim()) {
      setCredMsg({ type: 'error', text: 'Name and email are required.' });
      return;
    }

    if (!editingAdminId && (!adminForm.password || adminForm.password.length < 6)) {
      setCredMsg({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }

    if (editingAdminId && adminForm.password && adminForm.password.length < 6) {
      setCredMsg({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }

    setIsSavingCred(true);
    try {
      const url = editingAdminId
        ? `${API_BASE}/api/admin/credentials/${editingAdminId}`
        : `${API_BASE}/api/admin/credentials`;
      const method = editingAdminId ? 'PUT' : 'POST';

      const payload = {
        name: adminForm.name.trim(),
        email: adminForm.email.trim(),
        role: adminForm.role,
      };
      if (adminForm.password) {
        payload.password = adminForm.password;
      }

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save admin credential.');
      }

      if (editingAdminId) {
        setAdminList((prev) =>
          prev.map((adm) => (adm.id === editingAdminId ? { ...adm, ...data.admin } : adm))
        );
        setCredMsg({ type: 'success', text: 'Admin credential updated successfully!' });
      } else {
        setAdminList((prev) => [...prev, data.admin]);
        setCredMsg({ type: 'success', text: 'New admin credential created successfully!' });
      }

      // Reset form
      setEditingAdminId(null);
      setAdminForm({
        name: '',
        email: '',
        password: '',
        role: 'Administrator',
      });
    } catch (err) {
      setCredMsg({ type: 'error', text: err.message });
    } finally {
      setIsSavingCred(false);
    }
  };

  const handleStartEditAdmin = (admin) => {
    setEditingAdminId(admin.id);
    setAdminForm({
      name: admin.name || '',
      email: admin.email || '',
      password: '',
      role: admin.role || 'Administrator',
    });
    setCredMsg(null);
  };

  const handleCancelEditAdmin = () => {
    setEditingAdminId(null);
    setAdminForm({
      name: '',
      email: '',
      password: '',
      role: 'Administrator',
    });
    setCredMsg(null);
  };

  const handleDeleteAdmin = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete the admin credential for "${name}"?`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/admin/credentials/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete admin credential.');
      }

      setAdminList((prev) => prev.filter((adm) => adm.id !== id));
      if (editingAdminId === id) {
        handleCancelEditAdmin();
      }
      setCredMsg({ type: 'success', text: `Admin credential for "${name}" deleted.` });
    } catch (err) {
      alert(err.message || 'Failed to delete admin credential.');
    }
  };

  const getSourceBadgeColor = (source) => {
    const s = (source || 'Contact Us').toLowerCase();
    const isDark = themeMode === 'dark';
    if (s.includes('product')) return { color: isDark ? '#38bdf8' : '#0284c7', bg: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)', border: isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.28)', Icon: FiPackage };
    if (s.includes('domain')) return { color: isDark ? '#c084fc' : '#7c3aed', bg: isDark ? 'rgba(192, 132, 252, 0.15)' : 'rgba(124, 58, 237, 0.1)', border: isDark ? 'rgba(192, 132, 252, 0.3)' : 'rgba(124, 58, 237, 0.28)', Icon: FiCpu };
    if (s.includes('web')) return { color: isDark ? '#818cf8' : '#4f46e5', bg: isDark ? 'rgba(129, 140, 248, 0.15)' : 'rgba(79, 70, 229, 0.1)', border: isDark ? 'rgba(129, 140, 248, 0.3)' : 'rgba(79, 70, 229, 0.28)', Icon: FiCode };
    if (s.includes('about') || s.includes('course')) return { color: isDark ? '#34d399' : '#059669', bg: isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(5, 150, 105, 0.1)', border: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(5, 150, 105, 0.28)', Icon: FiBookOpen };
    if (s.includes('home')) return { color: isDark ? '#fb7185' : '#e11d48', bg: isDark ? 'rgba(251, 113, 133, 0.15)' : 'rgba(225, 29, 72, 0.1)', border: isDark ? 'rgba(251, 113, 133, 0.3)' : 'rgba(225, 29, 72, 0.28)', Icon: FiHome };
    if (s.includes('newsletter')) return { color: isDark ? '#fbbf24' : '#d97706', bg: isDark ? 'rgba(251, 191, 36, 0.15)' : 'rgba(217, 119, 6, 0.1)', border: isDark ? 'rgba(251, 191, 36, 0.3)' : 'rgba(217, 119, 6, 0.28)', Icon: FiSend };
    return { color: isDark ? '#2dd4bf' : '#0d9488', bg: isDark ? 'rgba(45, 212, 191, 0.15)' : 'rgba(13, 148, 136, 0.1)', border: isDark ? 'rgba(45, 212, 191, 0.3)' : 'rgba(13, 148, 136, 0.28)', Icon: FiMessageSquare };
  };

  // Filtered enquiries (supports global search + calendar date filter)
  const filteredEnquiries = enquiries.filter((e) => {
    // 1. Calendar Date Filter
    if (selectedDate && !matchesSelectedDate(e.submittedAt || e.createdAt, selectedDate)) {
      return false;
    }

    // 2. Search match (combines navbar globalSearch and tab enquirySearch)
    const activeSearch = (globalSearch || enquirySearch).trim().toLowerCase();
    const matchesSearch =
      !activeSearch ||
      (e.fullName || '').toLowerCase().includes(activeSearch) ||
      (e.email || '').toLowerCase().includes(activeSearch) ||
      (e.domain || '').toLowerCase().includes(activeSearch) ||
      (e.sourceTab || '').toLowerCase().includes(activeSearch) ||
      (e.enquiryType || '').toLowerCase().includes(activeSearch) ||
      (e.phone || '').toLowerCase().includes(activeSearch) ||
      (e.message || '').toLowerCase().includes(activeSearch);

    const effectiveStatus = getEnquiryEffectiveStatus(e);
    const matchesStatus =
      statusFilter === 'all' ||
      effectiveStatus === statusFilter ||
      (e.status || '').toLowerCase() === statusFilter;

    const matchesSource =
      sourceFilter === 'all' ||
      (e.sourceTab || 'Contact Us').toLowerCase().includes(sourceFilter.toLowerCase());

    return matchesSearch && matchesStatus && matchesSource;
  });

  // Filtered users (supports global search + calendar date filter)
  const filteredUsers = users.filter((u) => {
    if (selectedDate && !matchesSelectedDate(u.createdAt || u.registeredDate || u.lastLogin, selectedDate)) {
      return false;
    }
    const activeSearch = (globalSearch || userSearch).trim().toLowerCase();
    return (
      !activeSearch ||
      (u.name || '').toLowerCase().includes(activeSearch) ||
      (u.email || '').toLowerCase().includes(activeSearch) ||
      (u.role || '').toLowerCase().includes(activeSearch)
    );
  });

  // Filtered credentials (supports global search + calendar date filter)
  const filteredCredentials = adminList.filter((a) => {
    if (selectedDate && !matchesSelectedDate(a.createdAt || a.lastLogin, selectedDate)) {
      return false;
    }
    const activeSearch = globalSearch.trim().toLowerCase();
    return (
      !activeSearch ||
      (a.name || '').toLowerCase().includes(activeSearch) ||
      (a.email || '').toLowerCase().includes(activeSearch) ||
      (a.role || '').toLowerCase().includes(activeSearch)
    );
  });

  // Overview recent enquiries (supports global search + calendar date filter)
  const filteredOverviewEnquiries = enquiries.filter((e) => {
    if (selectedDate && !matchesSelectedDate(e.submittedAt || e.createdAt, selectedDate)) {
      return false;
    }
    const activeSearch = globalSearch.trim().toLowerCase();
    if (!activeSearch) return true;
    return (
      (e.fullName || '').toLowerCase().includes(activeSearch) ||
      (e.email || '').toLowerCase().includes(activeSearch) ||
      (e.domain || '').toLowerCase().includes(activeSearch) ||
      (e.message || '').toLowerCase().includes(activeSearch)
    );
  });

  const newEnquiriesCount = enquiries.filter((e) => getEnquiryEffectiveStatus(e) === 'new').length;
  const oldEnquiriesCount = enquiries.filter((e) => getEnquiryEffectiveStatus(e) === 'old').length;
  const inReviewCount = enquiries.filter((e) => (e.status || '').toLowerCase() === 'in-review').length;
  const resolvedCount = enquiries.filter((e) => (e.status || '').toLowerCase() === 'resolved').length;

  const sourceCounts = {
    all: enquiries.length,
    contact: enquiries.filter((e) => (e.sourceTab || 'Contact Us').toLowerCase().includes('contact')).length,
    products: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('product')).length,
    domains: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('domain')).length,
    webDev: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('web')).length,
    about: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('about') || (e.sourceTab || '').toLowerCase().includes('course')).length,
    home: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('home')).length,
    newsletter: enquiries.filter((e) => (e.sourceTab || '').toLowerCase().includes('newsletter')).length,
  };

  // If not authenticated as admin or session expired, render Admin Auth Gate
  if (!currentUser || currentUser.role !== 'admin' || !token || sessionExpired) {
    return (
      <div className="admin-auth-gate-wrapper">
        <div className="admin-auth-gate-card">
          <div className="admin-auth-gate-icon">
            <FiShield size={34} color="#0284c7" />
          </div>
          <h2 className="admin-auth-gate-title">Robogenesis Command Center</h2>
          <p className="admin-auth-gate-desc">
            {sessionExpired
              ? 'Your administrator session has expired or is unauthorized. Please sign in again with your admin credentials to continue.'
              : 'Administrative credentials are required to manage blogs, enquiries, and system settings.'}
          </p>

          <div className="admin-auth-gate-actions">
            <button
              type="button"
              className="btn-admin-modal-action primary"
              style={{ width: '100%', padding: '12px 20px', fontSize: '14px', justifyContent: 'center' }}
              onClick={() => setIsLoginModalOpen(true)}
            >
              Sign In as Administrator
            </button>

            <button
              type="button"
              className="btn-admin-modal-action cancel"
              style={{ width: '100%', padding: '10px 20px', fontSize: '13px', marginTop: '6px', justifyContent: 'center' }}
              onClick={() => {
                if (onNavigate) onNavigate('home');
                else window.location.href = '/home';
              }}
            >
              Return to Website
            </button>
          </div>
        </div>

        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onLoginSuccess={handleLoginSuccess}
          initialMode="login"
        />
      </div>
    );
  }

  return (
    <div
      className={`admin-dashboard-layout ${themeMode === 'dark' ? 'theme-dark' : 'theme-light'}`}
      data-admin-theme={themeMode}
    >
      {/* Mobile Backdrop Overlay */}
      {mobileSidebarOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 1. LEFT SIDEBAR */}
      <aside className={`admin-sidebar${mobileSidebarOpen ? ' mobile-open' : ''}`}>
        {/* Brand Header */}
        <div className="admin-sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <img src={logoImg} alt="Robogenesis" className="admin-sidebar-logo" />
            <div className="admin-sidebar-brand">
              <span>Robogenesis</span>
              <span className="admin-sidebar-badge">Command Center</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-sidebar-close-btn"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="admin-sidebar-nav">
          <div className="admin-nav-section-title">Core Management</div>

          <button
            className={`admin-nav-item${activeTab === 'overview' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('overview');
              setMobileSidebarOpen(false);
            }}
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiBarChart2 size={18} /></span>
              <span>Overview</span>
            </div>
          </button>

          <button
            className={`admin-nav-item${activeTab === 'enquiries' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('enquiries');
              setMobileSidebarOpen(false);
            }}
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiMail size={18} /></span>
              <span>Client Enquiries</span>
            </div>
            {newEnquiriesCount > 0 ? (
              <span className="admin-nav-badge danger">{newEnquiriesCount} new</span>
            ) : (
              <span className="admin-nav-badge">{enquiries.length}</span>
            )}
          </button>

          <button
            className={`admin-nav-item${activeTab === 'blogs' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('blogs');
              setMobileSidebarOpen(false);
            }}
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiFileText size={18} /></span>
              <span>Blog Management</span>
            </div>
            <span className="admin-nav-badge">{blogsCount}</span>
          </button>

          <button
            className={`admin-nav-item${activeTab === 'users' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('users');
              setMobileSidebarOpen(false);
            }}
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiUsers size={18} /></span>
              <span>Registered Users</span>
            </div>
            <span className="admin-nav-badge">{users.length}</span>
          </button>

          <div className="admin-nav-section-title" style={{ marginTop: '16px' }}>
            Security &amp; System
          </div>

          <button
            className={`admin-nav-item${activeTab === 'credentials' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('credentials');
              setMobileSidebarOpen(false);
            }}
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiKey size={18} /></span>
              <span>Admin Credentials</span>
            </div>
          </button>

          <button
            type="button"
            className="admin-nav-item"
            style={{
              textDecoration: 'none',
              background: 'none',
              border: 'none',
              width: '100%',
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 'inherit',
            }}
            onClick={() => {
              setMobileSidebarOpen(false);
              if (onNavigate) {
                onNavigate('home');
              } else {
                window.location.href = '/home';
              }
            }}
            title="Return to Robo Web Landing Page"
          >
            <div className="admin-nav-item-left">
              <span className="admin-nav-icon"><FiGlobe size={18} /></span>
              <span>Robo Web Landing Page</span>
            </div>
          </button>
        </nav>

        {/* Sidebar Footer: Admin Profile & Logout */}
        <div className="admin-sidebar-footer">
          <div className="admin-user-card">
            <div className="admin-avatar">AD</div>
            <div className="admin-user-details">
              <p className="admin-user-name">{adminProfile?.name || 'Administrator'}</p>
              <p className="admin-user-email">{adminProfile?.email || 'admin@robogenesis.com'}</p>
            </div>
          </div>

          <button
            type="button"
            className="btn-admin-logout"
            onClick={handleLogout}
            title="Sign out of Admin Session"
          >
            <FiLogOut size={16} />
            <span>Sign Out / Logout</span>
          </button>
        </div>
      </aside>

      {/* 2. MAIN VIEWPORT (With Full-Featured Navbar) */}
      <div className="admin-main-viewport">
        {/* ========================================================= */}
        {/* ADMIN TOP NAVBAR (Global Search, Calendar Filter, Theme Toggle) */}
        {/* ========================================================= */}
        <header className="admin-navbar">
          {/* Left: Mobile Sidebar Toggle + Breadcrumb + Global Search with Dedicated Search Button */}
          <div className="admin-nav-left">
            <button
              type="button"
              className="admin-nav-mobile-menu-btn"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open sidebar navigation"
            >
              <FiMenu size={20} />
            </button>

            <div className="admin-nav-breadcrumb">
              <span className="admin-nav-breadcrumb-icon">
                {activeTab === 'overview' && <FiBarChart2 size={15} />}
                {activeTab === 'enquiries' && <FiMail size={15} />}
                {activeTab === 'blogs' && <FiFileText size={15} />}
                {activeTab === 'users' && <FiUsers size={15} />}
                {activeTab === 'credentials' && <FiKey size={15} />}
              </span>
              <div className="admin-nav-breadcrumb-text">
                <span className="admin-nav-breadcrumb-sub">Dashboard</span>
                <span className="admin-nav-breadcrumb-sep">/</span>
                <span className="admin-nav-breadcrumb-title">
                  {activeTab === 'overview' && 'Overview'}
                  {activeTab === 'enquiries' && 'Client Enquiries'}
                  {activeTab === 'blogs' && 'Blog Management'}
                  {activeTab === 'users' && 'Registered Users'}
                  {activeTab === 'credentials' && 'Credentials'}
                </span>
              </div>
            </div>

            {/* Global Search Input with Dedicated Search Button */}
            <form
              className="admin-nav-search-form"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <div className="admin-nav-search-wrap">
                <FiSearch size={14} className="admin-nav-search-icon" />
                <input
                  type="text"
                  className="admin-nav-search-input"
                  placeholder={
                    activeTab === 'overview'
                      ? 'Search inquiries...'
                      : activeTab === 'enquiries'
                      ? 'Search name, email, domain...'
                      : activeTab === 'blogs'
                      ? 'Search blogs, tags...'
                      : activeTab === 'users'
                      ? 'Search user or email...'
                      : 'Search credentials...'
                  }
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  aria-label="Search records"
                />
                {globalSearch && (
                  <button
                    type="button"
                    className="admin-nav-clear-search-btn"
                    onClick={() => setGlobalSearch('')}
                    title="Clear search"
                    aria-label="Clear search"
                  >
                    <FiX size={13} />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="admin-nav-search-btn"
                title="Search records across this tab"
              >
                <FiSearch size={13} />
                <span className="admin-nav-search-btn-text">Search</span>
              </button>
            </form>
          </div>

          {/* Right: Calendar Date Filter + Theme Mode Toggle + Website Shortcut */}
          <div className="admin-nav-right">
            {/* Calendar Date Picker Filter */}
            <div
              className={`admin-nav-calendar-wrap${selectedDate ? ' active' : ''}`}
              onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.focus?.()}
              title="Filter all admin tabs by calendar date"
            >
              <FiCalendar size={15} className="admin-nav-calendar-icon" />
              <span className="admin-nav-calendar-label">
                {selectedDate
                  ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Filter Date'}
              </span>
              <input
                ref={dateInputRef}
                type="date"
                className="admin-nav-date-input"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Select date to filter records across all tabs"
              />
              {selectedDate ? (
                <button
                  type="button"
                  className="admin-nav-clear-date-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDate('');
                  }}
                  title="Clear date filter (show all records)"
                  aria-label="Clear date filter"
                >
                  <FiX size={13} />
                </button>
              ) : (
                <span className="admin-nav-calendar-arrow">▾</span>
              )}
            </div>

            {/* Theme Mode Toggle (Light / Dark) */}
            <button
              type="button"
              className="admin-nav-action-btn theme-toggle"
              onClick={toggleThemeMode}
              title={themeMode === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label="Toggle theme mode"
            >
              {themeMode === 'dark' ? (
                <>
                  <FiSun size={15} style={{ color: '#f59e0b' }} />
                  <span className="admin-nav-btn-label">Light Mode</span>
                </>
              ) : (
                <>
                  <FiMoon size={15} style={{ color: '#0284c7' }} />
                  <span className="admin-nav-btn-label">Dark Mode</span>
                </>
              )}
            </button>

            {/* Website Home Shortcut */}
            <button
              type="button"
              className="admin-nav-action-btn home-link"
              onClick={() => (onNavigate ? onNavigate('home') : (window.location.href = '/home'))}
              title="Return to Public Website"
            >
              <FiGlobe size={15} />
              <span className="admin-nav-btn-label">Website</span>
              <FiExternalLink size={12} style={{ opacity: 0.7 }} />
            </button>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="admin-page-body">
          {/* Active Calendar Date Filter Banner */}
          {selectedDate && (
            <div className="admin-active-date-banner">
              <div className="admin-active-date-banner-content">
                <FiCalendar size={15} style={{ color: '#0284c7' }} />
                <span>
                  Showing records for <strong>{new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</strong> across all tabs
                </span>
              </div>
              <button
                type="button"
                className="admin-active-date-clear-btn"
                onClick={() => setSelectedDate('')}
                title="Clear date filter"
              >
                <FiX size={13} />
                <span>Clear Date Filter</span>
              </button>
            </div>
          )}
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div>
              <div className="admin-content-header">
                <div>
                  <h2 className="admin-content-title">Dashboard Overview</h2>
                  <p className="admin-content-subtitle">
                    Real-time monitoring of client inquiries, user registrations, and backend services.
                  </p>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="admin-stats-grid">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon cyan"><FiMail size={22} /></div>
                  <div>
                    <div className="admin-stat-label">Total Enquiries</div>
                    <div className="admin-stat-number">{enquiries.length}</div>
                  </div>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-icon amber"><FiBell size={22} /></div>
                  <div>
                    <div className="admin-stat-label">Pending / New</div>
                    <div className="admin-stat-number" style={{ color: '#d97706' }}>
                      {newEnquiriesCount}
                    </div>
                  </div>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-icon green"><FiUsers size={22} /></div>
                  <div>
                    <div className="admin-stat-label">Registered Engineers</div>
                    <div className="admin-stat-number">{users.length}</div>
                  </div>
                </div>

                <div className="admin-stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('blogs')}>
                  <div className="admin-stat-icon cyan"><FiFileText size={22} /></div>
                  <div>
                    <div className="admin-stat-label">Published Blogs</div>
                    <div className="admin-stat-number">{blogsCount}</div>
                  </div>
                </div>
              </div>

              {/* Recent Enquiries Preview */}
              <div className="admin-panel-card">
                <div className="admin-panel-header">
                  <h3>Recent Client Inquiries</h3>
                  <button
                    className="btn-admin-topbar-action primary"
                    onClick={() => setActiveTab('enquiries')}
                  >
                    View All Enquiries →
                  </button>
                </div>

                <div className="admin-table-wrap">
                  {filteredOverviewEnquiries.length === 0 ? (
                    <div className="admin-empty-state-card">
                      <div className="admin-empty-icon-lg"><FiInbox size={38} /></div>
                      <p>
                        {selectedDate
                          ? `No client enquiries found on ${selectedDate}.`
                          : globalSearch
                          ? `No enquiries matching "${globalSearch}".`
                          : 'No client enquiries received yet.'}
                      </p>
                      {selectedDate && (
                        <button
                          type="button"
                          className="btn-table-action view"
                          onClick={() => setSelectedDate('')}
                          style={{ marginTop: '10px' }}
                        >
                          Clear Date Filter
                        </button>
                      )}
                    </div>
                  ) : (
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: '120px' }}>Client</th>
                          <th style={{ minWidth: '140px' }}>Email</th>
                          <th style={{ minWidth: '85px' }}>Origin Tab</th>
                          <th style={{ minWidth: '100px' }}>Domain</th>
                          <th style={{ minWidth: '110px' }}>Enquiry Type</th>
                          <th style={{ minWidth: '90px' }}>Date</th>
                          <th style={{ textAlign: 'center', minWidth: '75px' }}>Status</th>
                          <th style={{ textAlign: 'right', minWidth: '135px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOverviewEnquiries.slice(0, 5).map((enq) => {
                          const badge = getSourceBadgeColor(enq.sourceTab);
                          const BadgeIcon = badge.Icon;
                          const effectiveStatus = getEnquiryEffectiveStatus(enq);
                          const cycle = {
                            new: 'in-review',
                            old: 'in-review',
                            'in-review': 'resolved',
                            resolved: 'new',
                          };
                          return (
                            <tr key={enq.id}>
                              <td data-label="Client">
                                <div className="admin-client-cell">
                                  <div className="admin-client-avatar">
                                    {(enq.fullName || 'CL').slice(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="admin-client-name">{enq.fullName}</div>
                                    <div className="admin-client-phone">{enq.phone || 'N/A'}</div>
                                  </div>
                                </div>
                              </td>
                              <td data-label="Email">
                                <a
                                  href={getGmailComposeUrl(enq)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`${enq.email} (Click to compose reply in Gmail)`}
                                  className="admin-table-email-link"
                                >
                                  <SiGmail size={13} style={{ color: '#ea4335', flexShrink: 0 }} />
                                  <span>{enq.email}</span>
                                </a>
                              </td>
                              <td data-label="Origin Tab">
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    color: badge.color,
                                    background: badge.bg,
                                    border: `1px solid ${badge.border}`,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  <BadgeIcon size={12} /> {enq.sourceTab || 'Contact Us'}
                                </span>
                              </td>
                              <td data-label="Domain">
                                <span className="domain-pill">{enq.domain || 'Robotics'}</span>
                              </td>
                              <td data-label="Enquiry Type" style={{ color: 'var(--admin-text-sub)' }}>{enq.enquiryType}</td>
                              <td data-label="Date" style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)', whiteSpace: 'nowrap' }}>
                                {new Date(enq.submittedAt || enq.createdAt || Date.now()).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </td>
                              <td data-label="Status" style={{ textAlign: 'center' }}>
                                <span
                                  className={`status-pill-badge ${effectiveStatus}`}
                                  onClick={() => handleUpdateStatus(enq.id, cycle[effectiveStatus] || 'in-review')}
                                  title={`Click to cycle status: ${effectiveStatus} → ${cycle[effectiveStatus]}`}
                                >
                                  ● {effectiveStatus}
                                </span>
                              </td>
                              <td data-label="Actions" style={{ textAlign: 'right' }}>
                                <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    className="btn-table-action view"
                                    onClick={() => setSelectedEnquiry(enq)}
                                    title="View enquiry details"
                                    aria-label="View enquiry"
                                  >
                                    <FiEye size={13} />
                                    <span>View</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-table-action danger"
                                    onClick={() => handleDeleteEnquiry(enq.id)}
                                    title="Delete enquiry"
                                    aria-label="Delete enquiry"
                                  >
                                    <FiTrash2 size={13} />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CLIENT ENQUIRIES */}
          {activeTab === 'enquiries' && (
            <div>
              <div className="admin-content-header">
                <div>
                  <h2 className="admin-content-title">Client Consultations &amp; Inquiries</h2>
                  <p className="admin-content-subtitle">
                    Manage and respond to inbound enquiries submitted via the Contact page.
                  </p>
                </div>
              </div>

              <div className="admin-panel-card">

                <div className="admin-table-wrap">
                  {isLoading ? (
                    <div className="admin-empty-state-card">
                      <div className="admin-empty-icon-lg"><FiLoader size={38} className="admin-spin" /></div>
                      <p>Loading enquiries from backend...</p>
                    </div>
                  ) : filteredEnquiries.length === 0 ? (
                    <div className="admin-empty-state-card">
                      <div className="admin-empty-icon-lg"><FiInbox size={38} /></div>
                      <p>
                        {selectedDate
                          ? `No enquiries found for ${selectedDate}.`
                          : 'No enquiries found matching your search or filters.'}
                      </p>
                      {selectedDate && (
                        <button
                          type="button"
                          className="btn-table-action view"
                          onClick={() => setSelectedDate('')}
                          style={{ marginTop: '10px' }}
                        >
                          Clear Date Filter
                        </button>
                      )}
                    </div>
                  ) : (
                    <table className="admin-table admin-enquiries-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: '125px' }}>Client Name</th>
                          <th style={{ minWidth: '145px' }}>Contact Email</th>
                          <th style={{ minWidth: '85px' }}>Origin Tab</th>
                          <th style={{ minWidth: '120px' }}>Domain &amp; Enquiry</th>
                          <th style={{ minWidth: '125px' }}>Message Preview</th>
                          <th style={{ minWidth: '90px' }}>Date</th>
                          <th style={{ textAlign: 'center', minWidth: '75px' }}>Status</th>
                          <th style={{ textAlign: 'right', minWidth: '135px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEnquiries.map((enq) => {
                          const badge = getSourceBadgeColor(enq.sourceTab);
                          const BadgeIcon = badge.Icon;
                          const effectiveStatus = getEnquiryEffectiveStatus(enq);
                          const cycle = {
                            new: 'in-review',
                            old: 'in-review',
                            'in-review': 'resolved',
                            resolved: 'new',
                          };
                          return (
                            <tr key={enq.id}>
                              <td data-label="Client Name">
                                <div className="admin-client-cell">
                                  <div className="admin-client-avatar">
                                    {(enq.fullName || 'CL').slice(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="admin-client-name">{enq.fullName}</div>
                                    <div className="admin-client-phone">{enq.phone || 'No phone'}</div>
                                  </div>
                                </div>
                              </td>
                              <td data-label="Contact Email">
                                <a
                                  href={getGmailComposeUrl(enq)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`${enq.email} (Click to compose reply in Gmail)`}
                                  className="admin-table-email-link"
                                >
                                  <SiGmail size={13} style={{ color: '#ea4335', flexShrink: 0 }} />
                                  <span>{enq.email}</span>
                                </a>
                              </td>
                              <td data-label="Origin Tab">
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '2.5px 8px',
                                    borderRadius: '999px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    color: badge.color,
                                    background: badge.bg,
                                    border: `1px solid ${badge.border}`,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  <BadgeIcon size={12} /> {enq.sourceTab || 'Contact Us'}
                                </span>
                              </td>
                              <td data-label="Domain & Enquiry">
                                <div className="admin-td-stack">
                                  <span className="domain-pill">{enq.domain}</span>
                                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginTop: '3px', fontWeight: 500 }}>
                                    {enq.enquiryType}
                                  </div>
                                </div>
                              </td>
                              <td data-label="Message Preview">
                                <div
                                  className="admin-table-message-preview"
                                  title={enq.message}
                                >
                                  {enq.message}
                                </div>
                              </td>
                              <td data-label="Date">
                                <div className="admin-table-date-cell">
                                  <div className="admin-date-primary">
                                    {new Date(enq.submittedAt || enq.createdAt || Date.now()).toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}
                                  </div>
                                  <div className="admin-date-secondary">
                                    {new Date(enq.submittedAt || enq.createdAt || Date.now()).toLocaleTimeString('en-US', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </div>
                                </div>
                              </td>
                              <td data-label="Status" style={{ textAlign: 'center' }}>
                                <span
                                  className={`status-pill-badge ${effectiveStatus}`}
                                  onClick={() => handleUpdateStatus(enq.id, cycle[effectiveStatus] || 'in-review')}
                                  title={`Click to cycle status: ${effectiveStatus} → ${cycle[effectiveStatus]}`}
                                >
                                  ● {effectiveStatus}
                                </span>
                              </td>
                              <td data-label="Actions" style={{ textAlign: 'right' }}>
                                <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    className="btn-table-action view"
                                    onClick={() => setSelectedEnquiry(enq)}
                                    title="View full enquiry details"
                                    aria-label="View enquiry"
                                  >
                                    <FiEye size={13} />
                                    <span>View</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-table-action danger"
                                    onClick={() => handleDeleteEnquiry(enq.id)}
                                    title="Delete enquiry"
                                    aria-label="Delete enquiry"
                                  >
                                    <FiTrash2 size={13} />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: REGISTERED USERS */}
          {activeTab === 'users' && (
            <div>
              <div className="admin-content-header">
                <div>
                  <h2 className="admin-content-title">Registered Engineers &amp; Developers</h2>
                  <p className="admin-content-subtitle">
                    All accounts created through the registration system.
                  </p>
                </div>
              </div>

              <div className="admin-panel-card">
                <div className="admin-panel-header">
                  <h3>Active Engineer Accounts ({filteredUsers.length})</h3>
                  <div className="admin-search-box">
                    <span className="admin-search-icon"><FiSearch size={15} /></span>
                    <input
                      type="text"
                      placeholder="Search user name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="admin-search-input"
                    />
                  </div>
                </div>

                <div className="admin-table-wrap">
                  {isLoading ? (
                    <div className="admin-empty-state-card">
                      <div className="admin-empty-icon-lg"><FiLoader size={38} className="admin-spin" /></div>
                      <p>Loading users...</p>
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="admin-empty-state-card">
                      <div className="admin-empty-icon-lg"><FiUsers size={38} /></div>
                      <p>
                        {selectedDate
                          ? `No registered users found for ${selectedDate}.`
                          : 'No registered users found.'}
                      </p>
                      {selectedDate && (
                        <button
                          type="button"
                          className="btn-table-action view"
                          onClick={() => setSelectedDate('')}
                          style={{ marginTop: '10px' }}
                        >
                          Clear Date Filter
                        </button>
                      )}
                    </div>
                  ) : (
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: '120px' }}>Engineer</th>
                          <th style={{ minWidth: '145px' }}>Email Address</th>
                          <th style={{ minWidth: '85px' }}>Role</th>
                          <th style={{ minWidth: '85px' }}>Access Level</th>
                          <th style={{ minWidth: '95px' }}>Registered Date</th>
                          <th style={{ minWidth: '95px' }}>Last Session</th>
                          <th style={{ textAlign: 'right', minWidth: '110px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u) => {
                          const isCurrentAdmin =
                            currentUser &&
                            (currentUser.id === u.id ||
                              (u.email &&
                                currentUser.email &&
                                currentUser.email.toLowerCase() === u.email.toLowerCase()));
                          return (
                            <tr key={u.id}>
                              <td data-label="Engineer">
                                <div className="admin-client-cell">
                                  <div className="admin-client-avatar">
                                    {(u.name || 'US').slice(0, 2).toUpperCase()}
                                  </div>
                                  <div className="admin-client-name">{u.name}</div>
                                </div>
                              </td>
                              <td data-label="Email Address">
                                <span className="admin-table-email-text">{u.email}</span>
                              </td>
                              <td data-label="Role">
                                <span className="domain-pill" style={{ textTransform: 'capitalize' }}>
                                  {u.role}
                                </span>
                              </td>
                              <td data-label="Access Level">
                                <span className="status-pill-badge resolved">
                                  {u.labAccess || 'Level 3 Pro'}
                                </span>
                              </td>
                              <td data-label="Registered Date" style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)' }}>
                                {new Date(u.createdAt).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                              <td data-label="Last Session" style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)' }}>
                                {u.lastLogin
                                  ? new Date(u.lastLogin).toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'First Session'}
                              </td>
                              <td data-label="Actions" style={{ textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className={`btn-table-action danger${isCurrentAdmin ? ' disabled' : ''}`}
                                  onClick={() => handleDeleteUser(u.id, u.name, u.email)}
                                  disabled={isCurrentAdmin}
                                  title={
                                    isCurrentAdmin
                                      ? 'Cannot delete your active session'
                                      : `Delete registered user ${u.name || u.email}`
                                  }
                                  aria-label={`Delete registered user ${u.name || u.email}`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: isCurrentAdmin ? 'not-allowed' : 'pointer',
                                    opacity: isCurrentAdmin ? 0.45 : 1,
                                  }}
                                >
                                  <FiTrash2 size={13} />
                                  <span>Delete</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ADMIN CREDENTIALS & DIRECTORY */}
          {activeTab === 'credentials' && (
            <div>
              <div className="admin-content-header">
                <div>
                  <h2 className="admin-content-title">Admin Credentials &amp; Access Authority</h2>
                  <p className="admin-content-subtitle">
                    Create, manage, update, and remove administrator credentials across the platform.
                  </p>
                </div>
              </div>

              <div className="admin-panel-card">
                <div className="admin-cred-grid">
                  {/* Left Side: Create / Edit Admin Credential Form */}
                  <div className="admin-cred-box">
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {editingAdminId ? (
                        <>
                          <FiEdit2 size={16} /> Edit Admin Credential
                        </>
                      ) : (
                        <>
                          <FiPlusCircle size={16} /> Create Admin Credential
                        </>
                      )}
                    </h4>
                    <p style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)', marginBottom: '16px', marginTop: '-6px' }}>
                      {editingAdminId
                        ? 'Update administrator account information or assign a new password.'
                        : 'Register a new administrative account with dashboard privileges.'}
                    </p>

                    {credMsg && (
                      <div
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          marginBottom: '16px',
                          fontSize: '13px',
                          background: credMsg.type === 'success'
                            ? themeMode === 'dark' ? 'rgba(34, 197, 94, 0.15)' : '#f0fdf4'
                            : themeMode === 'dark' ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2',
                          color: credMsg.type === 'success'
                            ? themeMode === 'dark' ? '#4ade80' : '#15803d'
                            : themeMode === 'dark' ? '#f87171' : '#b91c1c',
                          border: `1px solid ${
                            credMsg.type === 'success'
                              ? themeMode === 'dark' ? 'rgba(34, 197, 94, 0.3)' : '#bbf7d0'
                              : themeMode === 'dark' ? 'rgba(239, 68, 68, 0.3)' : '#fecaca'
                          }`,
                        }}
                      >
                        {credMsg.text}
                      </div>
                    )}

                    <form onSubmit={handleSaveAdminCredential}>
                      <div className="admin-input-group">
                        <label>Admin Display Name</label>
                        <input
                          type="text"
                          className="admin-text-input"
                          placeholder="e.g. Alex Rivera"
                          value={adminForm.name}
                          onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                          required
                        />
                      </div>

                      <div className="admin-input-group">
                        <label>Admin Email Address</label>
                        <input
                          type="email"
                          className="admin-text-input"
                          placeholder="admin@robogenesis.com"
                          value={adminForm.email}
                          onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                          required
                        />
                      </div>

                      <div className="admin-input-group">
                        <label>
                          {editingAdminId
                            ? 'New Password (leave blank to keep current)'
                            : 'Access Password'}
                        </label>
                        <input
                          type="password"
                          className="admin-text-input"
                          placeholder={
                            editingAdminId ? 'Enter new password if changing' : 'Min 6 characters'
                          }
                          value={adminForm.password}
                          onChange={(e) =>
                            setAdminForm({ ...adminForm, password: e.target.value })
                          }
                          minLength={6}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                        <button
                          type="submit"
                          className="btn-admin-submit-action"
                          disabled={isSavingCred}
                        >
                          {isSavingCred
                            ? 'Saving...'
                            : editingAdminId
                            ? 'Update Credential'
                            : 'Create Admin Credential'}
                        </button>

                        {editingAdminId && (
                          <button
                            type="button"
                            onClick={handleCancelEditAdmin}
                            className="btn-table-action"
                            style={{ padding: '10px 16px', fontSize: '13px' }}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  {/* Right Side: Admin Credentials Table */}
                  <div
                    className="admin-cred-box admin-cred-directory-box"
                    style={{ background: 'var(--admin-card-bg)', padding: '0', overflow: 'hidden' }}
                  >
                    <div
                      style={{
                        padding: '16px 20px',
                        borderBottom: '1px solid var(--admin-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <h4 style={{ margin: 0, fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FiKey size={16} /> Admin Credentials Directory
                        </h4>
                        <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                          Total registered admin credentials: <strong>{adminList.length}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Admin</th>
                            <th>Email Address</th>
                            <th>Password</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCredentials.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="admin-table-empty-cell"
                                style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}
                              >
                                {selectedDate
                                  ? `No admin credentials found for ${selectedDate}.`
                                  : 'No admin credentials found.'}
                              </td>
                            </tr>
                          ) : (
                            filteredCredentials.map((adm) => (
                              <tr key={adm.id}>
                                <td data-label="Admin">
                                  <div className="admin-client-cell">
                                    <div className="admin-client-avatar">
                                      {(adm.name || 'AD').slice(0, 2).toUpperCase()}
                                    </div>
                                    <div className="admin-client-name">{adm.name}</div>
                                  </div>
                                </td>
                                <td data-label="Email Address" style={{ color: 'var(--admin-text-main)' }}>
                                  <span className="admin-table-email-text">{adm.email}</span>
                                </td>
                                <td data-label="Password">
                                  <div className="admin-password-cell">
                                    <span className="admin-password-code">
                                      {hiddenPasswords[adm.id]
                                        ? '••••••••••••'
                                        : (adm.password || 'Admin@Robo2026!')}
                                    </span>
                                    <button
                                      type="button"
                                      className="btn-pw-toggle"
                                      onClick={() => togglePasswordVisibility(adm.id)}
                                      title={
                                        hiddenPasswords[adm.id]
                                          ? 'Show password'
                                          : 'Hide password'
                                      }
                                      aria-label="Toggle password visibility"
                                    >
                                      {hiddenPasswords[adm.id] ? <FiEye size={14} /> : <FiEyeOff size={14} />}
                                    </button>
                                  </div>
                                </td>
                                <td data-label="Actions" style={{ textAlign: 'right' }}>
                                  <div
                                    className="admin-row-actions"
                                    style={{ justifyContent: 'flex-end', gap: '6px' }}
                                  >
                                    <button
                                      type="button"
                                      className="btn-small-icon edit"
                                      onClick={() => handleStartEditAdmin(adm)}
                                      title="Edit admin credential"
                                      aria-label="Edit"
                                    >
                                      <FiEdit2 size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-small-icon danger"
                                      onClick={() => handleDeleteAdmin(adm.id, adm.name)}
                                      title="Delete admin credential"
                                      aria-label="Delete"
                                    >
                                      <FiTrash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: BLOG & MEDIA MANAGEMENT */}
          {activeTab === 'blogs' && (
            <AdminBlogManagement
              API_BASE={API_BASE}
              token={token}
              onNavigate={onNavigate}
              onBlogsUpdated={(count) => setBlogsCount(count)}
              onSessionExpired={() => setIsLoginModalOpen(true)}
              selectedDate={selectedDate}
              globalSearch={globalSearch}
            />
          )}

        </main>
      </div>

      {/* 3. DETAIL MODAL FOR ENQUIRY */}
      {selectedEnquiry && (
        <div className="admin-modal-overlay" onClick={() => setSelectedEnquiry(null)}>
          <div className="admin-modal-card-white" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--admin-text-main)', fontWeight: 800 }}>
                  {selectedEnquiry.fullName}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                  Enquiry ID: <code>{selectedEnquiry.id}</code>
                </p>
              </div>
              <button
                className="admin-modal-close-btn"
                onClick={() => setSelectedEnquiry(null)}
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="admin-cred-list" style={{ gap: '10px' }}>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Origin Tab:</span>
                {(() => {
                  const b = getSourceBadgeColor(selectedEnquiry.sourceTab);
                  const BadgeIcon = b.Icon;
                  return (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: b.color,
                        background: b.bg,
                        border: `1px solid ${b.border}`,
                      }}
                    >
                      <BadgeIcon size={12} /> {selectedEnquiry.sourceTab || 'Contact Us'}
                    </span>
                  );
                })()}
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Email:</span>
                <a
                  href={getGmailComposeUrl(selectedEnquiry)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open in Gmail"
                  style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <SiGmail size={13} style={{ color: '#ea4335' }} /> {selectedEnquiry.email}
                </a>
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Phone:</span>
                <span className="admin-cred-val">{selectedEnquiry.phone || 'N/A'}</span>
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Domain:</span>
                <span className="domain-pill">{selectedEnquiry.domain}</span>
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Enquiry Type:</span>
                <span className="admin-cred-val">{selectedEnquiry.enquiryType}</span>
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Date Submitted:</span>
                <span className="admin-cred-val" style={{ fontSize: '12.5px' }}>
                  {new Date(selectedEnquiry.submittedAt || selectedEnquiry.createdAt || Date.now()).toLocaleString()}
                </span>
              </div>
              <div className="admin-cred-item">
                <span className="admin-cred-label">Status:</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {(() => {
                    const effectiveStatus = getEnquiryEffectiveStatus(selectedEnquiry);
                    return (
                      <span className={`status-pill-badge ${effectiveStatus}`}>
                        ● {effectiveStatus}
                      </span>
                    );
                  })()}
                  <div style={{ display: 'inline-flex', gap: '4px', flexWrap: 'wrap' }}>
                    {[
                      { key: 'new', label: 'New (< 7d)' },
                      { key: 'old', label: 'Old (> 7d)' },
                      { key: 'in-review', label: 'In Review' },
                      { key: 'resolved', label: 'Resolved' },
                    ].map((st) => {
                      const effectiveStatus = getEnquiryEffectiveStatus(selectedEnquiry);
                      const isCurrent = effectiveStatus === st.key;
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => handleUpdateStatus(selectedEnquiry.id, st.key)}
                          style={{
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            borderRadius: '4px',
                            border: isCurrent
                              ? (themeMode === 'dark' ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid #0284c7')
                              : (themeMode === 'dark' ? '1px solid #1f293d' : '1px solid #cbd5e1'),
                            background: isCurrent
                              ? (themeMode === 'dark' ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe')
                              : (themeMode === 'dark' ? '#162032' : '#ffffff'),
                            color: isCurrent
                              ? (themeMode === 'dark' ? '#38bdf8' : '#0369a1')
                              : (themeMode === 'dark' ? '#94a3b8' : '#64748b'),
                            cursor: 'pointer',
                          }}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <strong style={{ fontSize: '13px', color: 'var(--admin-text-sub)' }}>Client Message:</strong>
              <div className="admin-message-quote">
                {selectedEnquiry.message}
              </div>
            </div>

            <div className="admin-modal-actions">
              <button
                type="button"
                className="btn-table-action danger"
                onClick={() => handleDeleteEnquiry(selectedEnquiry.id)}
                title="Delete this enquiry"
              >
                <FiTrash2 size={14} /> Delete Enquiry
              </button>

              <div className="admin-modal-actions-right">
                <a
                  href={getGmailComposeUrl(selectedEnquiry)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-admin-submit-action"
                  title="Compose and send reply using Gmail in a new tab"
                >
                  <SiGmail size={15} /> Reply via Email
                </a>
                <button
                  type="button"
                  className="btn-table-action"
                  onClick={() => setSelectedEnquiry(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Administrator Authentication Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        initialMode="login"
      />
    </div>
  );
}
