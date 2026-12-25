import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart2,
  BookOpen,
  Brain,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  GitBranch,
  Home,
  Info,
  Landmark,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Moon,
  PieChart,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import introIndiaGateSunset from '../assets/intro_india_gate_sunset.jpg';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import AuthService from '../services/authService';
import EconomyService from '../services/economyService';
import { ABOUT_DATA } from '../data/aboutData';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', showIcon: true },
  { id: 'insights', label: 'Insights' },
  { id: 'about', label: 'About' },
  { id: 'features', label: 'Features' },
  { id: 'support', label: 'Support' },
];

const HERO_HIGHLIGHTS = [
  { label: 'Real-Time\nInsights', icon: BarChart2, targetSection: 'insights' },
  { label: 'AI-Powered\nAnalysis', icon: Brain, targetSection: 'features' },
  { label: 'Regional\nComparison', icon: MapPin, targetSection: 'features' },
  { label: 'Future\nScenarios', icon: PieChart, targetSection: 'features' },
];

const IMPLEMENTED_FEATURES = [
  {
    title: 'Macroeconomic Indicators',
    desc: 'Explore 16 core Indian indicators including Real GDP, CPI/WPI inflation, repo rate, forex reserves, and fiscal balance with 3-layer dossiers.',
    icon: Activity,
  },
  {
    title: 'Financial Markets & AI Dossier',
    desc: 'Track NIFTY 50, SENSEX, Bank NIFTY, USD/INR, 10Y G-Sec, Gold, and Crude with FastAPI-backed AI investment investigations and simulations.',
    icon: Landmark,
  },
  {
    title: 'Economic X-Ray & Transmission',
    desc: 'Inspect structural transmission channels, empirical lags, and statistical associations with explicit correlation-is-not-causation guardrails.',
    icon: Share2,
  },
  {
    title: 'Forecasting Observatory',
    desc: 'View multi-model macroeconomic forecasts with 80% and 95% predictive uncertainty fan charts and backtesting metrics.',
    icon: GitBranch,
  },
  {
    title: 'Scenario Laboratory',
    desc: 'Run counterfactual policy stress tests by adjusting oil prices, policy repo rates, exchange rates, and capex assumptions.',
    icon: Sliders,
  },
  {
    title: 'Regional Economic Atlas',
    desc: 'Compare state-level GSDP growth, per-capita income, unemployment, and infrastructure scores across an interactive India choropleth.',
    icon: MapPin,
  },
  {
    title: 'Explainable AI (SHAP & LIME)',
    desc: 'Examine SHAP feature attributions and LIME local surrogate perturbations to understand how model inputs shape estimates.',
    icon: Cpu,
  },
  {
    title: 'Evidence Room & Storylines',
    desc: 'Verify public economic claims against longitudinal data, inspect data provenance, and build literacy with interactive case studies.',
    icon: BookOpen,
  },
];

function getPasswordChecks(password = '', email = '') {
  const localPart = (email || '').trim().toLowerCase().split('@')[0] || '';
  return [
    { id: 'len', label: '10+ chars', ok: password.length >= 10 },
    { id: 'upper', label: 'Uppercase', ok: /[A-Z]/.test(password) },
    { id: 'lower', label: 'Lowercase', ok: /[a-z]/.test(password) },
    { id: 'digit', label: 'Number', ok: /[0-9]/.test(password) },
    { id: 'special', label: 'Special char', ok: /[^A-Za-z0-9\s]/.test(password) },
    ...(localPart.length >= 4
      ? [{ id: 'noemail', label: 'No email name', ok: !password.toLowerCase().includes(localPart) }]
      : []),
  ];
}

export default function CinematicIntro({ onComplete, theme = 'light', toggleTheme }) {
  const { t, td } = useLanguage();
  const {
    user,
    isAuthenticated,
    isAdmin,
    login,
    logout,
    logoutCounter,
    authModalOpen,
    authModalView,
    authModalToken,
    closeAuthModal,
  } = useAuth();

  const [activeSection, setActiveSection] = useState('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  // Auth panel state: 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password'
  const [authTab, setAuthTab] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isDark = theme === 'dark';

  const handleEnterApp = () => {
    if (isExiting) return;
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 450);
  };

  // Reset intro form state when user signs out
  useEffect(() => {
    if (logoutCounter === 0) return;
    setIsExiting(false);
    setActiveSection('home');
    setAuthTab('login');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('You have been signed out safely.');
  }, [logoutCounter]);

  // Sync deep-link verification / password-reset tokens detected by AuthContext on initial load
  useEffect(() => {
    if (
      authModalOpen &&
      (authModalView === 'verify-email' || authModalView === 'reset-password')
    ) {
      setActiveSection('home');
      setAuthTab(authModalView);
      if (authModalToken) {
        setTokenInput(authModalToken);
      }
      closeAuthModal();
    }
  }, [authModalOpen, authModalView, authModalToken, closeAuthModal]);

  // Auto-verify email when arriving from verification link with token
  useEffect(() => {
    if (authTab !== 'verify-email' || !authModalToken || tokenInput !== authModalToken) return;
    let cancelled = false;
    async function autoVerify() {
      setSubmitting(true);
      setErrorMsg('');
      try {
        await AuthService.verifyEmail(authModalToken);
        if (!cancelled) {
          setSuccessMsg('Email verified with OTP successfully. Please sign in to continue.');
          setTokenInput('');
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err.message || 'This OTP is invalid or has expired.');
        }
      } finally {
        if (!cancelled) setSubmitting(false);
      }
    }
    autoVerify();
    return () => {
      cancelled = true;
    };
  }, [authTab, authModalToken, tokenInput]);

  const switchAuthTab = (nextTab) => {
    setAuthTab(nextTab);
    setErrorMsg('');
    setSuccessMsg('');
    setPassword('');
    setConfirmPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setTokenInput('');
    setShowPassword(false);
  };

  const passwordChecks = useMemo(() => getPasswordChecks(password, email), [password, email]);
  const passwordValid = passwordChecks.every((c) => c.ok);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsVerificationEmail('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      handleEnterApp();
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerificationEmail(email.trim());
      }
      setErrorMsg(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!passwordValid) {
      setErrorMsg('Password must be 10+ chars with uppercase, lowercase, number, and symbol.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await AuthService.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setNeedsVerificationEmail(res.email || email.trim());
      setSuccessMsg(res.message);
      setAuthTab('verify-email');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmailSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const cleanedOtp = tokenInput.trim();
    if (!/^\d{5}$/.test(cleanedOtp)) {
      setErrorMsg('Please enter the 5-digit numeric OTP sent to your email.');
      return;
    }
    setSubmitting(true);
    try {
      await AuthService.verifyEmail(cleanedOtp, (needsVerificationEmail || email).trim());
      setSuccessMsg('OTP verified! Your email is confirmed and you can now sign in.');
      setTokenInput('');
      setAuthTab('login');
    } catch (err) {
      setErrorMsg(err.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = (needsVerificationEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Enter your registered email address first.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await AuthService.resendVerification(targetEmail);
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err.message || 'Could not resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await AuthService.forgotPassword(email.trim());
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to send reset instructions.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!tokenInput.trim()) {
      setErrorMsg('Please enter your password reset token.');
      return;
    }
    const resetChecks = getPasswordChecks(newPassword, '');
    if (!resetChecks.every((c) => c.ok)) {
      setErrorMsg('New password must be 10+ chars with upper/lower/number/symbol.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await AuthService.resetPassword({
        token: tokenInput.trim(),
        new_password: newPassword,
      });
      setSuccessMsg(res.message);
      setTokenInput('');
      setNewPassword('');
      setConfirmNewPassword('');
      setAuthTab('login');
    } catch (err) {
      setErrorMsg(err.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const [livePreviewIndicators, setLivePreviewIndicators] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(true);

  useEffect(() => {
    let active = true;
    EconomyService.listIndicators({ region_code: 'IND', page_size: 12 })
      .then((res) => {
        if (!active) return;
        const available = (res.items || []).filter((i) => i.data_available).slice(0, 6);
        setLivePreviewIndicators(available);
      })
      .catch(() => {
        if (active) setLivePreviewIndicators([]);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[99999] overflow-y-auto overflow-x-hidden flex flex-col justify-between select-none"
      style={{
        opacity: isExiting ? 0 : 1,
        transition: 'opacity 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
      aria-label="Economic Pulse introduction and sign-in screen"
      role="dialog"
      aria-modal="true"
    >
      {/* ── FULL-BLEED SUNSET & INDIAN NATIONAL FLAG BACKGROUND ── */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
        <img
          src={introIndiaGateSunset}
          alt="Indian National Flag flying at sunset with India Gate on the horizon"
          className="w-full h-full object-cover object-center"
        />
        {/* Subtle readability gradient (bright warm atmospheric tint in light, moody dusk in dark) */}
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{
            background: isDark
              ? 'linear-gradient(105deg, rgba(14, 19, 13, 0.80) 0%, rgba(18, 24, 16, 0.45) 50%, rgba(14, 19, 13, 0.65) 100%)'
              : 'linear-gradient(105deg, rgba(255, 250, 240, 0.58) 0%, rgba(255, 248, 232, 0.14) 48%, rgba(255, 248, 236, 0.20) 100%)',
          }}
        />
      </div>

      {/* ── TOP FROSTED GLASS NAVIGATION BAR ── */}
      <header className="relative z-30 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5">
        <div
          className={`flex items-center justify-between px-4 sm:px-6 py-2.5 rounded-2xl backdrop-blur-xl border shadow-sm transition-colors ${
            isDark
              ? 'bg-[#192015]/80 border-[#34442C] text-[#EBF0E6]'
              : 'bg-white/75 border-white/80 text-[#1F2E1E]'
          }`}
        >
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              setActiveSection('home');
              setMobileNavOpen(false);
            }}
            className="flex items-center space-x-2.5 text-left focus:outline-none group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F2F5EC] to-[#DCE4CE] dark:from-[#263220] dark:to-[#1B2417] border border-[#C6D2B2] dark:border-[#3E5034] flex items-center justify-center shadow-2xs shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="13" width="3.2" height="7" rx="1" fill="#687747" />
                <rect x="8.5" y="10" width="3.2" height="10" rx="1" fill="#4E6636" />
                <rect x="14" y="7" width="3.2" height="13" rx="1" fill="#1F4A2B" />
                <path
                  d="M3 10.5L9.5 6.5L13.5 8.5L20 3.5M20 3.5H16M20 3.5V7.5"
                  stroke="#C87D32"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="leading-tight font-serif font-bold text-sm sm:text-[15px] text-[#183820] dark:text-[#E2EAD8]">
              <div>Economic</div>
              <div className="-mt-0.5">Pulse</div>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center space-x-7 lg:space-x-9" aria-label="Introduction navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`relative py-1.5 text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                    isActive
                      ? 'text-[#143B20] dark:text-[#E2EAD8] font-semibold'
                      : 'text-[#374239] dark:text-[#BAC4AB] hover:text-[#143B20] dark:hover:text-white'
                  }`}
                >
                  {item.showIcon && (
                    <Home className="w-3.5 h-3.5 text-[#143B20] dark:text-[#8EA764]" />
                  )}
                  <span>{td(item.label)}</span>
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#194A28] dark:bg-[#8EA764]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Theme Switch + Mobile Menu */}
          <div className="flex items-center space-x-2.5">
            {toggleTheme && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
                className="flex items-center space-x-2 p-1 rounded-full focus:outline-none"
              >
                {isDark ? (
                  <Moon className="w-4 h-4 text-[#8EA764]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#D9952C]" />
                )}
                <div
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center border ${
                    isDark
                      ? 'bg-[#2C3A24] border-[#4B5F3E] justify-end'
                      : 'bg-[#1B2B1E] border-[#1B2B1E] justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-xs transition-transform" />
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-1.5 rounded-xl border border-soft-olive/60 bg-white/60 dark:bg-[#222B1D]/80 text-[#183820] dark:text-[#E2EAD8]"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileNavOpen && (
          <div
            className={`md:hidden mt-2 p-3 rounded-2xl backdrop-blur-xl border shadow-lg space-y-1 ${
              isDark
                ? 'bg-[#192015]/95 border-[#34442C] text-[#EBF0E6]'
                : 'bg-white/90 border-white/80 text-[#1F2E1E]'
            }`}
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#163F22] text-white'
                      : 'hover:bg-[#E9EDDF] dark:hover:bg-[#263220]'
                  }`}
                >
                  {item.showIcon && <Home className="w-4 h-4" />}
                  <span>{td(item.label)}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* ── MAIN CONTENT AREA BY ACTIVE NAV SECTION ── */}
      <main className="relative z-20 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-20 sm:pb-24 flex items-center">
        {/* ══ SECTION 1: HOME (MAIN SPLIT HERO + AUTH CARD) ══ */}
        {activeSection === 'home' && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* LEFT HERO COLUMN */}
            <div className="lg:col-span-6 space-y-5 max-w-xl">
              {/* Top Pill Badge */}
              <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-[#E6EDD9]/90 dark:bg-[#222B1D]/90 border border-[#C6D2B2] dark:border-[#3A4A2E] text-[#223C20] dark:text-[#CBE0B5] text-xs font-medium shadow-2xs backdrop-blur-xs">
                <TrendingUp className="w-3.5 h-3.5 text-[#3F5E2A] dark:text-[#8EA764]" />
                <span>{t('intro.indiaPlatformBadge', "India's Economic Intelligence Platform")}</span>
              </div>

              {/* Large Serif Title + ECG Waveform Line */}
              <div className="space-y-1">
                <h1
                  className="font-serif font-bold text-[#143820] dark:text-[#EEF4E8] tracking-tight leading-[0.98]"
                  style={{
                    fontSize: 'clamp(44px, 5.2vw, 68px)',
                    fontFamily: 'Newsreader, Georgia, "Times New Roman", serif',
                  }}
                >
                  <span className="block">Economic</span>
                  <span className="inline-flex items-center flex-wrap gap-3">
                    <span>Pulse</span>
                    <svg
                      width="155"
                      height="44"
                      viewBox="0 0 155 44"
                      fill="none"
                      className="inline-block translate-y-1"
                      aria-hidden="true"
                    >
                      <path
                        d="M2 24H46L54 18L61 30L69 5L77 39L84 19L91 24H153"
                        stroke={isDark ? '#8EA764' : '#244A2D'}
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </h1>

                <p
                  className="text-lg sm:text-xl font-serif italic text-[#233E24] dark:text-[#D5E2C8] pt-1"
                  style={{ fontFamily: 'Newsreader, Georgia, serif' }}
                >
                  {t('intro.exploreAnalyzePredict', 'Explore • Analyze • Predict')}
                </p>
              </div>

              {/* Intro Paragraph */}
              <p className="text-sm sm:text-[15px] text-[#283329] dark:text-[#D5DDD0] font-sans leading-relaxed max-w-md font-medium">
                {t('intro.heroDescription', "A smart platform to explore India's economic trends, understand key indicators and discover insights with the power of AI & Data.")}
              </p>

              {/* 4 Feature Highlight Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 max-w-lg">
                {HERO_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setActiveSection(item.targetSection)}
                      className="flex flex-col items-center text-center group focus:outline-none"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-[#F8F6ED]/90 dark:bg-[#1E261A]/90 border border-[#E3E2D4] dark:border-[#34442C] shadow-xs flex items-center justify-center text-[#193F24] dark:text-[#9BB370] group-hover:-translate-y-0.5 group-hover:shadow-md transition-all backdrop-blur-xs">
                        <Icon className="w-6 h-6 stroke-[1.9]" />
                      </div>
                      <span className="mt-2 text-[11px] sm:text-xs font-medium text-[#1F2C20] dark:text-[#E1E8DA] whitespace-pre-line leading-tight">
                        {td(item.label)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Stylized Handwritten/Italic Tagline */}
              <div className="pt-2 inline-block">
                <p
                  className="text-base sm:text-lg italic font-serif text-[#203322] dark:text-[#E2EAD8] leading-snug"
                  style={{ fontFamily: 'Newsreader, Georgia, serif' }}
                >
                  {t('intro.buildingSmarterIndiaLine1', 'Building a Smarter')}
                  <br />
                  {t('intro.buildingSmarterIndiaLine2', 'and Stronger India')}
                </p>
                <svg
                  width="150"
                  height="10"
                  viewBox="0 0 150 10"
                  fill="none"
                  className="mt-0.5"
                  aria-hidden="true"
                >
                  <path
                    d="M2 7C38 2 105 1 148 5"
                    stroke="#D9822B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M14 9C52 5 95 5 134 7"
                    stroke="#4E7338"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* RIGHT AUTHENTICATION GLASS PANEL */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div
                className={`w-full max-w-[390px] rounded-[26px] p-6 sm:p-7 backdrop-blur-xl border shadow-2xl select-text ${
                  isDark
                    ? 'bg-[#182015]/88 border-[#34442C] text-[#EBF0E6]'
                    : 'bg-[#FAF9F3]/88 border-white/80 text-[#1F2C20]'
                }`}
              >
                {/* Top Circular Emblem with Flanking Hairlines */}
                <div className="flex items-center justify-center space-x-3 mb-3">
                  <div className="h-[1px] flex-1 bg-[#CBD3BD] dark:bg-[#34442C]" />
                  <div className="w-11 h-11 rounded-full bg-[#EDF1E4] dark:bg-[#232D1F] border border-[#D4DEC2] dark:border-[#3D4E34] flex items-center justify-center shadow-2xs">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <rect x="4" y="13" width="3" height="6.5" rx="0.8" fill="#687747" />
                      <rect x="9" y="10" width="3" height="9.5" rx="0.8" fill="#4E6636" />
                      <rect x="14" y="7" width="3" height="12.5" rx="0.8" fill="#194A28" />
                      <path
                        d="M4 10L9.5 6.5L13 8L19.5 3.5M19.5 3.5H16M19.5 3.5V7"
                        stroke="#C87D32"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <div className="h-[1px] flex-1 bg-[#CBD3BD] dark:bg-[#34442C]" />
                </div>

                {/* IF ALREADY SIGNED IN */}
                {isAuthenticated && user ? (
                  <div className="text-center space-y-4 py-2">
                    <div>
                      <h2 className="text-2xl font-bold font-serif text-[#182B1B] dark:text-[#EEF4E8]">
                        Welcome Back!
                      </h2>
                      <p className="text-xs text-[#5B645A] dark:text-[#9FA996] mt-1">
                        Signed in as <strong>{user.full_name}</strong> ({isAdmin ? 'Admin' : 'Registered User'})
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#EFF3E6]/90 dark:bg-[#222B1D] border border-[#D4DEC2] dark:border-[#34442C] text-xs font-mono text-[#2A3B28] dark:text-[#CBD3BD]">
                      {user.email}
                    </div>

                    <button
                      type="button"
                      onClick={handleEnterApp}
                      className="w-full py-3 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md flex items-center justify-center space-x-2"
                    >
                      <span>Enter Economic Pulse</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#5B645A] dark:text-[#9FA996] hover:text-red-700 dark:hover:text-red-400 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>

                    <div className="pt-3 border-t border-[#DDE3D1] dark:border-[#2E3A27] flex items-center justify-center space-x-1.5 text-xs font-medium text-[#2A3B28] dark:text-[#BAC4AB]">
                      <ShieldCheck className="w-4 h-4 text-[#163F22] dark:text-[#8EA764]" />
                      <span>Secure &amp; Trusted</span>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Heading & Subtitle */}
                    <div className="text-center mb-4">
                      <h2 className="text-2xl font-bold font-serif text-[#182B1B] dark:text-[#EEF4E8]">
                        {authTab === 'login' && 'Welcome Back!'}
                        {authTab === 'register' && 'Create Account'}
                        {authTab === 'verify-email' && 'Verify Email with OTP'}
                        {authTab === 'forgot-password' && 'Recover Password'}
                        {authTab === 'reset-password' && 'Set New Password'}
                      </h2>
                      <p className="text-xs text-[#5B645A] dark:text-[#9FA996] mt-1">
                        {authTab === 'login' && 'Sign in to continue exploring insights'}
                        {authTab === 'register' && 'Register to unlock full analytical access'}
                        {authTab === 'verify-email' && 'Enter the 5-digit OTP sent to your email address'}
                        {authTab === 'forgot-password' && 'We will send a one-time recovery link'}
                        {authTab === 'reset-password' && 'Choose a strong new password'}
                      </p>
                    </div>

                    {/* Segmented Sign In / Register Switcher */}
                    {(authTab === 'login' || authTab === 'register') && (
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EAE8E1] dark:bg-[#222B1D] border border-[#DEDCD3] dark:border-[#32402A] mb-4">
                        <button
                          type="button"
                          onClick={() => switchAuthTab('login')}
                          className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition ${
                            authTab === 'login'
                              ? 'bg-[#163F22] text-white shadow-xs'
                              : 'text-[#4B544B] dark:text-[#BAC4AB] hover:text-[#163F22]'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>Sign In</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => switchAuthTab('register')}
                          className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition ${
                            authTab === 'register'
                              ? 'bg-[#163F22] text-white shadow-xs'
                              : 'text-[#4B544B] dark:text-[#BAC4AB] hover:text-[#163F22]'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Register</span>
                        </button>
                      </div>
                    )}

                    {/* Error & Success Feedback */}
                    {errorMsg && (
                      <div
                        role="alert"
                        className="mb-3 p-2.5 rounded-xl bg-red-50/95 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-[11px] text-red-800 dark:text-red-300 flex items-start space-x-2"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <div className="space-y-1 flex-1">
                          <p>{errorMsg}</p>
                          {needsVerificationEmail && authTab === 'login' && (
                            <button
                              type="button"
                              onClick={() => switchAuthTab('verify-email')}
                              className="font-mono font-bold underline"
                            >
                              Verify OTP / Resend OTP
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {successMsg && (
                      <div
                        role="status"
                        className="mb-3 p-2.5 rounded-xl bg-[#EDF3E3] dark:bg-[#222B1D] border border-[#9EAE82] dark:border-[#4B5F3E] text-[11px] text-[#1D3B20] dark:text-[#D5E2C8] flex items-start space-x-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2E5E31] dark:text-[#8EA764]" />
                        <span>{successMsg}</span>
                      </div>
                    )}

                    {/* ── SIGN IN FORM ── */}
                    {authTab === 'login' && (
                      <form onSubmit={handleLoginSubmit} className="space-y-3" noValidate>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email Address"
                            aria-label="Email Address"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                        </div>

                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            aria-label="Password"
                            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#747C72] hover:text-[#1F2C20] dark:hover:text-white"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={() => switchAuthTab('verify-email')}
                            className="text-[#5B645A] dark:text-[#9FA996] hover:underline"
                          >
                            Have an OTP?
                          </button>
                          <button
                            type="button"
                            onClick={() => switchAuthTab('forgot-password')}
                            className="font-medium text-[#163F22] dark:text-[#8EA764] hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50"
                        >
                          <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        <div className="flex items-center space-x-3 py-1">
                          <div className="h-[1px] flex-1 bg-[#D8D8CE] dark:bg-[#2E3A27]" />
                          <span className="text-[11px] font-medium text-[#6C736A] dark:text-[#9FA996]">OR</span>
                          <div className="h-[1px] flex-1 bg-[#D8D8CE] dark:bg-[#2E3A27]" />
                        </div>

                        <div className="text-center text-xs text-[#4B544B] dark:text-[#BAC4AB]">
                          New user?{' '}
                          <button
                            type="button"
                            onClick={() => switchAuthTab('register')}
                            className="font-semibold text-[#163F22] dark:text-[#8EA764] underline hover:opacity-80"
                          >
                            {t('auth.createAccount', 'Create an account')}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleEnterApp}
                          className="w-full py-2 rounded-xl border border-[#D4DEC2] dark:border-[#34442C] bg-[#F2F4EC]/80 dark:bg-[#222B1D]/80 hover:bg-[#E7ECE0] dark:hover:bg-[#2A3524] text-xs font-semibold text-[#233E24] dark:text-[#D5E2C8] transition flex items-center justify-center space-x-1.5"
                        >
                          <span>{t('intro.exploreAsGuest', 'Explore Dashboard as Guest')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}

                    {/* ── REGISTER FORM ── */}
                    {authTab === 'register' && (
                      <form onSubmit={handleRegisterSubmit} className="space-y-2.5" noValidate>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Name"
                            aria-label="Full Name"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                        </div>

                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email Address"
                            aria-label="Email Address"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                        </div>

                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            aria-label="Password"
                            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#747C72] hover:text-[#1F2C20] dark:hover:text-white"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>

                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm Password"
                            aria-label="Confirm Password"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] placeholder-[#7A8278] focus:border-[#163F22] outline-none"
                          />
                        </div>

                        {password && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {passwordChecks.map((c) => (
                              <span
                                key={c.id}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                  c.ok
                                    ? 'bg-[#E8F0DC] text-[#1D4A26] border-[#9EAE82]'
                                    : 'bg-white/60 dark:bg-[#1E261A] text-[#747C72] border-[#DEDCD3] dark:border-[#34442C]'
                                }`}
                              >
                                {c.ok ? '✓ ' : ''}
                                {c.label}
                              </span>
                            ))}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50"
                        >
                          <span>{submitting ? 'Creating Account...' : 'Register'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        <div className="text-center text-xs text-[#4B544B] dark:text-[#BAC4AB] pt-1">
                          Already registered?{' '}
                          <button
                            type="button"
                            onClick={() => switchAuthTab('login')}
                            className="font-semibold text-[#163F22] dark:text-[#8EA764] underline"
                          >
                            Sign In
                          </button>
                        </div>
                      </form>
                    )}

                    {/* ── VERIFY EMAIL (OTP) FORM ── */}
                    {authTab === 'verify-email' && (
                      <div className="space-y-3">
                        <form onSubmit={handleVerifyEmailSubmit} className="space-y-2.5" noValidate>
                          <div className="space-y-1">
                            <label
                              htmlFor="intro-verify-otp"
                              className="block text-[11px] font-semibold text-[#2A3B28] dark:text-[#D5E2C8]"
                            >
                              5-Digit One-Time Password (OTP)
                            </label>
                            <input
                              id="intro-verify-otp"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={5}
                              pattern="[0-9]{5}"
                              value={tokenInput}
                              onChange={(e) => setTokenInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
                              placeholder="Enter 5-digit OTP"
                              aria-label="5-digit OTP"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-sm font-mono tracking-[0.25em] text-[#1F2C20] dark:text-[#EBF0E6] outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md disabled:opacity-50"
                          >
                            {submitting ? 'Verifying OTP...' : 'Verify OTP'}
                          </button>
                        </form>
                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <button
                            type="button"
                            onClick={handleResendVerification}
                            disabled={submitting}
                            className="text-[#163F22] dark:text-[#8EA764] font-semibold hover:underline"
                          >
                            Resend OTP
                          </button>
                          <button
                            type="button"
                            onClick={() => switchAuthTab('login')}
                            className="text-[#5B645A] dark:text-[#9FA996] hover:underline"
                          >
                            Back to Sign In
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── FORGOT PASSWORD FORM ── */}
                    {authTab === 'forgot-password' && (
                      <form onSubmit={handleForgotPasswordSubmit} className="space-y-3" noValidate>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#747C72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Registered Email Address"
                            aria-label="Registered Email Address"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs sm:text-sm text-[#1F2C20] dark:text-[#EBF0E6] outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md disabled:opacity-50"
                        >
                          {submitting ? 'Sending...' : 'Send Reset Link'}
                        </button>
                        <div className="flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={() => switchAuthTab('login')}
                            className="text-[#5B645A] dark:text-[#9FA996] hover:underline"
                          >
                            Back to Sign In
                          </button>
                          <button
                            type="button"
                            onClick={() => switchAuthTab('reset-password')}
                            className="text-[#163F22] dark:text-[#8EA764] font-semibold hover:underline"
                          >
                            Have a reset token?
                          </button>
                        </div>
                      </form>
                    )}

                    {/* ── RESET PASSWORD FORM ── */}
                    {authTab === 'reset-password' && (
                      <form onSubmit={handleResetPasswordSubmit} className="space-y-2.5" noValidate>
                        <input
                          type="text"
                          value={tokenInput}
                          onChange={(e) => setTokenInput(e.target.value)}
                          placeholder="Password reset token"
                          aria-label="Password reset token"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs font-mono text-[#1F2C20] dark:text-[#EBF0E6] outline-none"
                        />
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password (10+ chars, Aa1!)"
                          aria-label="New password"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs text-[#1F2C20] dark:text-[#EBF0E6] outline-none"
                        />
                        <input
                          type="password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Confirm new password"
                          aria-label="Confirm new password"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#DEDCD3] dark:border-[#34442C] bg-white/85 dark:bg-[#141A11]/90 text-xs text-[#1F2C20] dark:text-[#EBF0E6] outline-none"
                        />
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-sm font-semibold transition shadow-md disabled:opacity-50"
                        >
                          {submitting ? 'Resetting...' : 'Reset Password'}
                        </button>
                        <div className="text-center text-[11px]">
                          <button
                            type="button"
                            onClick={() => switchAuthTab('login')}
                            className="text-[#5B645A] dark:text-[#9FA996] hover:underline"
                          >
                            Back to Sign In
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Bottom Trust Footer */}
                    <div className="mt-4 pt-3 border-t border-[#DDE3D1] dark:border-[#2E3A27] flex items-center justify-center space-x-1.5 text-xs font-medium text-[#2A3B28] dark:text-[#BAC4AB]">
                      <ShieldCheck className="w-4 h-4 text-[#163F22] dark:text-[#8EA764]" />
                      <span>Secure &amp; Trusted</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ══ SECTION 2: INSIGHTS OVERVIEW ══ */}
        {activeSection === 'insights' && (
          <div
            className={`w-full rounded-[28px] p-6 sm:p-8 backdrop-blur-xl border shadow-2xl space-y-6 select-text ${
              isDark
                ? 'bg-[#182015]/88 border-[#34442C] text-[#EBF0E6]'
                : 'bg-[#FAF9F3]/90 border-white/85 text-[#1F2C20]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
              <div>
                <div className="inline-flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-[#163F22] dark:text-[#8EA764] font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ECONOMIC INSIGHTS &amp; ANALYTICAL CAPABILITIES</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#183820] dark:text-[#EEF4E8] mt-1">
                  Macroeconomic Indicators &amp; Market Benchmarks
                </h2>
                <p className="text-xs sm:text-sm text-[#4D574C] dark:text-[#BAC4AB] mt-1 max-w-2xl">
                  Track core Indian macroeconomic series alongside capital market telemetry, empirical causal channels, and uncertainty-aware forecasts.
                </p>
              </div>
              <button
                type="button"
                onClick={handleEnterApp}
                className="px-4 py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-xs font-semibold transition flex items-center space-x-1.5 shrink-0"
              >
                <span>Open Full Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {previewLoading ? (
                <div className="col-span-full text-xs font-mono text-muted-grey py-4">
                  Loading verified official PostgreSQL indicators...
                </div>
              ) : livePreviewIndicators.length === 0 ? (
                <div className="col-span-full text-xs font-mono text-muted-grey py-4">
                  Open the full dashboard to inspect official macroeconomic series.
                </div>
              ) : (
                livePreviewIndicators.map((ind) => (
                  <div
                    key={ind.indicator_code}
                    className="p-4 rounded-2xl bg-white/80 dark:bg-[#1F271B]/90 border border-[#DCE2D0] dark:border-[#34442C] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey">
                      <span className="uppercase font-bold text-[#163F22] dark:text-[#8EA764]">{ind.domain_category}</span>
                      <span>{ind.latest_period_label || 'Verified'}</span>
                    </div>
                    <div className="text-sm font-bold font-serif text-[#183820] dark:text-[#EEF4E8]">
                      {ind.title}
                    </div>
                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-xl font-bold font-mono text-[#163F22] dark:text-[#E2EAD8]">
                        {ind.latest_normalized_value !== null
                          ? Number(ind.latest_normalized_value).toLocaleString(undefined, { maximumFractionDigits: 2 })
                          : 'N/A'}
                        <span className="text-xs font-normal text-muted-grey ml-1">{ind.canonical_unit_symbol}</span>
                      </span>
                      <span className="text-[11px] font-mono text-muted-grey">{ind.institution_code}</span>
                    </div>
                    <p className="text-[11px] text-[#4D574C] dark:text-[#BAC4AB] line-clamp-2 pt-0.5">
                      {ind.description}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="text-[11px] font-mono text-muted-grey flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-soft-olive">
              <span>Live verified official series sourced directly from PostgreSQL ({livePreviewIndicators.length} previewed).</span>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="font-semibold text-[#163F22] dark:text-[#8EA764] hover:underline"
              >
                ← Back to Home &amp; Sign In
              </button>
            </div>
          </div>
        )}

        {/* ══ SECTION 3: ABOUT ECONOMIC PULSE ══ */}
        {activeSection === 'about' && (
          <div
            className={`w-full rounded-[28px] p-6 sm:p-8 backdrop-blur-xl border shadow-2xl space-y-6 select-text ${
              isDark
                ? 'bg-[#182015]/88 border-[#34442C] text-[#EBF0E6]'
                : 'bg-[#FAF9F3]/90 border-white/85 text-[#1F2C20]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
              <div>
                <div className="inline-flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-[#163F22] dark:text-[#8EA764] font-bold">
                  <Info className="w-3.5 h-3.5" />
                  <span>PURPOSE &amp; ANALYTICAL CHARTER</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#183820] dark:text-[#EEF4E8] mt-1">
                  About Economic Pulse
                </h2>
                <p className="text-xs sm:text-sm font-serif italic text-[#374836] dark:text-[#CBD3BD] mt-1">
                  &ldquo;{ABOUT_DATA.identity.tagline}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="px-4 py-2 rounded-xl border border-soft-olive bg-white/80 dark:bg-[#222B1D] text-xs font-semibold text-[#183820] dark:text-[#E2EAD8] hover:bg-pale-olive transition shrink-0"
              >
                Back to Sign In
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-base font-bold font-serif text-[#183820] dark:text-[#EEF4E8]">
                  Mission &amp; Problem Statement
                </h3>
                <p className="text-xs sm:text-sm text-[#2E392E] dark:text-[#D5DDD0] leading-relaxed">
                  {ABOUT_DATA.mission.visionStatement}
                </p>
                <p className="text-xs text-[#4D574C] dark:text-[#BAC4AB] leading-relaxed">
                  {ABOUT_DATA.mission.problemStatement}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ABOUT_DATA.principles.map((pr) => (
                  <div
                    key={pr.title}
                    className="p-3.5 rounded-2xl bg-white/80 dark:bg-[#1F271B]/90 border border-[#DCE2D0] dark:border-[#34442C] space-y-1"
                  >
                    <div className="text-xs font-bold font-serif text-[#183820] dark:text-[#EEF4E8] flex items-center space-x-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#163F22] dark:text-[#8EA764] shrink-0" />
                      <span>{pr.title}</span>
                    </div>
                    <p className="text-[11px] text-[#4D574C] dark:text-[#BAC4AB] leading-relaxed">
                      {pr.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ══ SECTION 4: PLATFORM FEATURES ══ */}
        {activeSection === 'features' && (
          <div
            className={`w-full rounded-[28px] p-6 sm:p-8 backdrop-blur-xl border shadow-2xl space-y-6 select-text ${
              isDark
                ? 'bg-[#182015]/88 border-[#34442C] text-[#EBF0E6]'
                : 'bg-[#FAF9F3]/90 border-white/85 text-[#1F2C20]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
              <div>
                <div className="inline-flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-[#163F22] dark:text-[#8EA764] font-bold">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>IMPLEMENTED PLATFORM MODULES</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#183820] dark:text-[#EEF4E8] mt-1">
                  Core Economic Pulse Features
                </h2>
              </div>
              <button
                type="button"
                onClick={handleEnterApp}
                className="px-4 py-2.5 rounded-xl bg-[#163F22] hover:bg-[#103019] text-white text-xs font-semibold transition flex items-center space-x-1.5 shrink-0"
              >
                <span>Launch Platform</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {IMPLEMENTED_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="p-4 rounded-2xl bg-white/80 dark:bg-[#1F271B]/90 border border-[#DCE2D0] dark:border-[#34442C] space-y-2"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#EDF1E4] dark:bg-[#263220] border border-[#D4DEC2] dark:border-[#3D4E34] flex items-center justify-center text-[#163F22] dark:text-[#8EA764]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold font-serif text-[#183820] dark:text-[#EEF4E8]">
                      {feat.title}
                    </h3>
                    <p className="text-[11px] text-[#4D574C] dark:text-[#BAC4AB] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══ SECTION 5: SUPPORT (Intentionally empty for now per requirements) ══ */}
        {activeSection === 'support' && <div className="w-full" aria-label="Support section" />}
      </main>

      {/* ── BOTTOM DECORATIVE GREEN WAVES ── */}
      <div className="fixed bottom-0 left-0 right-0 z-10 pointer-events-none leading-none">
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="w-full h-[64px] sm:h-[88px] lg:h-[104px] block"
          aria-hidden="true"
        >
          {/* Warm gold/cream upper rim */}
          <path
            d="M0,74 C260,115 480,18 760,42 C1040,66 1250,104 1440,58 L1440,120 L0,120 Z"
            fill={isDark ? '#8E8458' : '#DFCFA2'}
            fillOpacity="0.88"
          />
          {/* Mid forest green wave */}
          <path
            d="M0,84 C270,120 490,26 770,50 C1050,74 1260,110 1440,68 L1440,120 L0,120 Z"
            fill={isDark ? '#1F3A26' : '#1E4B2B'}
          />
          {/* Deep foreground wave */}
          <path
            d="M0,98 C320,118 570,48 860,72 C1120,94 1290,112 1440,84 L1440,120 L0,120 Z"
            fill={isDark ? '#122618' : '#13371E'}
          />
        </svg>
      </div>
    </div>
  );
}
