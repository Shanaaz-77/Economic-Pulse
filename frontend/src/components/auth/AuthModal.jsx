import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import AuthService from '../../services/authService';

function getPasswordChecks(password = '', email = '', t = null) {
  const localPart = (email || '').trim().toLowerCase().split('@')[0] || '';
  const tr = (k, fb) => (t ? t(k) : fb);
  return [
    { id: 'len', label: tr('auth.pwMinLen', 'At least 10 characters'), ok: password.length >= 10 },
    { id: 'upper', label: tr('auth.pwUpper', 'One uppercase letter (A-Z)'), ok: /[A-Z]/.test(password) },
    { id: 'lower', label: tr('auth.pwLower', 'One lowercase letter (a-z)'), ok: /[a-z]/.test(password) },
    { id: 'digit', label: tr('auth.pwDigit', 'One number (0-9)'), ok: /[0-9]/.test(password) },
    { id: 'special', label: tr('auth.pwSpecial', 'One special character (!@#$...)'), ok: /[^A-Za-z0-9\s]/.test(password) },
    ...(localPart.length >= 4
      ? [{ id: 'noemail', label: tr('auth.pwNoEmail', 'Does not contain your email name'), ok: !password.toLowerCase().includes(localPart) }]
      : []),
  ];
}

function PasswordStrengthChecklist({ password, email }) {
  const { t } = useLanguage();
  const checks = useMemo(() => getPasswordChecks(password, email, t), [password, email, t]);
  return (
    <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive space-y-1.5">
      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
        {t('auth.passwordPolicyTitle')}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {checks.map((c) => (
          <div key={c.id} className="flex items-center space-x-1.5 text-[11px] font-sans">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${c.ok ? 'text-olive-700' : 'text-muted-grey/40'}`}
            />
            <span className={c.ok ? 'text-charcoal font-medium' : 'text-muted-grey'}>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AuthModal() {
  const {
    user,
    isAuthenticated,
    authModalOpen,
    authModalView,
    authModalToken,
    authBannerMessage,
    setAuthModalView,
    closeAuthModal,
    login,
    logoutAll,
  } = useAuth();
  const { language, changeLanguage, supportedLanguages, t } = useLanguage();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');

  // Account & sessions state
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Sync incoming token & reset alerts when modal view changes
  useEffect(() => {
    if (!authModalOpen) return;
    setErrorMsg('');
    setSuccessMsg(authBannerMessage || '');
    setPassword('');
    setConfirmPassword('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowPassword(false);
    if (authModalToken) {
      setTokenInput(authModalToken);
    } else if (authModalView !== 'verify-email' && authModalView !== 'reset-password') {
      setTokenInput('');
    }
  }, [authModalOpen, authModalView, authModalToken, authBannerMessage]);

  // Escape key closes modal
  useEffect(() => {
    if (!authModalOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) closeAuthModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [authModalOpen, submitting, closeAuthModal]);

  // Auto-verify email when opened from verification URL with token
  useEffect(() => {
    if (!authModalOpen || authModalView !== 'verify-email' || !authModalToken) return;
    let cancelled = false;
    async function runAutoVerify() {
      setSubmitting(true);
      setErrorMsg('');
      try {
        await AuthService.verifyEmail(authModalToken);
        if (!cancelled) {
          setSuccessMsg('OTP verified! Your email address is now confirmed and you may sign in.');
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err.message || 'This OTP is invalid or has expired.');
        }
      } finally {
        if (!cancelled) setSubmitting(false);
      }
    }
    runAutoVerify();
    return () => {
      cancelled = true;
    };
  }, [authModalOpen, authModalView, authModalToken]);

  // Load active sessions when opening Account view
  useEffect(() => {
    if (!authModalOpen || authModalView !== 'account' || !isAuthenticated) return;
    let cancelled = false;
    setSessionsLoading(true);
    AuthService.listSessions()
      .then((list) => {
        if (!cancelled) setSessions(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      })
      .finally(() => {
        if (!cancelled) setSessionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authModalOpen, authModalView, isAuthenticated]);

  if (!authModalOpen) return null;

  const passwordChecks = getPasswordChecks(password, email);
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
      closeAuthModal();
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
      setErrorMsg('Please satisfy all password security requirements.');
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
      setAuthModalView('verify-email');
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
      setSuccessMsg('OTP verified successfully! You may now sign in.');
      setTokenInput('');
    } catch (err) {
      setErrorMsg(err.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (targetEmail) => {
    const mail = (targetEmail || email).trim();
    if (!mail) {
      setErrorMsg('Enter your email address to resend the OTP.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await AuthService.resendVerification(mail);
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to resend OTP.');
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
      setErrorMsg(err.message || 'Unable to process password reset request.');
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
      setErrorMsg('Your new password does not meet the security policy.');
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
    } catch (err) {
      setErrorMsg(err.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }
    const checks = getPasswordChecks(newPassword, user?.email || '');
    if (!checks.every((c) => c.ok)) {
      setErrorMsg('Your new password does not meet the security policy.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await AuthService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setSuccessMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      const updated = await AuthService.listSessions().catch(() => []);
      setSessions(Array.isArray(updated) ? updated : []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutAll = async () => {
    setSubmitting(true);
    try {
      await logoutAll();
      closeAuthModal();
    } finally {
      setSubmitting(false);
    }
  };

  const titleMap = {
    login: t('auth.loginTitle'),
    register: t('auth.registerTitle'),
    'verify-email': t('auth.verifyTitle'),
    'forgot-password': t('auth.forgotTitle'),
    'reset-password': t('auth.resetTitle'),
    account: t('auth.accountTitle'),
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => !submitting && closeAuthModal()}
    >
      <div
        className="bg-card border border-soft-olive rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-sidebar-olive text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#51603F] flex items-center justify-center">
              <Shield className="w-4 h-4 text-[#E1E5D8]" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#BAC4AB]">
                ECONOMIC PULSE IDENTITY
              </div>
              <h2 id="auth-modal-title" className="text-base sm:text-lg font-bold font-serif text-white">
                {titleMap[authModalView] || 'Account Access'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            disabled={submitting}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-[#BAC4AB] hover:text-white hover:bg-[#51603F] transition disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300 flex items-start space-x-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <p>{errorMsg}</p>
                {needsVerificationEmail && authModalView === 'login' && (
                  <button
                    type="button"
                    onClick={() => handleResendVerification(needsVerificationEmail)}
                    className="font-mono font-bold underline hover:opacity-80"
                  >
                    Resend OTP to {needsVerificationEmail}
                  </button>
                )}
              </div>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 rounded-xl bg-pale-olive border border-olive-400 text-xs text-deep-olive flex items-start space-x-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-olive-700" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* ── LOGIN VIEW ── */}
          {authModalView === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-semibold text-charcoal">
                  {t('auth.emailLabel')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-charcoal">
                    {t('auth.passwordLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => setAuthModalView('forgot-password')}
                    className="text-[11px] font-medium text-olive-700 hover:text-deep-olive hover:underline"
                  >
                    {t('auth.forgotPasswordLink')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-grey hover:text-charcoal"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-sidebar-olive hover:bg-olive-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
              >
                {submitting ? t('auth.sending') : t('auth.signInButton')}
              </button>

              <div className="pt-3 border-t border-soft-olive flex flex-wrap items-center justify-between gap-2 text-xs text-muted-grey">
                <span>
                  {t('auth.noAccountPrompt')}{' '}
                  <button
                    type="button"
                    onClick={() => setAuthModalView('register')}
                    className="font-semibold text-olive-700 hover:text-deep-olive underline"
                  >
                    {t('auth.registerButton')}
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => setAuthModalView('verify-email')}
                  className="font-mono text-[11px] text-olive-700 hover:underline"
                >
                  {t('auth.verifyEmailLink')}
                </button>
              </div>
            </form>
          )}

          {/* ── REGISTER VIEW ── */}
          {authModalView === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="register-name" className="block text-xs font-semibold text-charcoal">
                  {t('auth.fullNameLabel')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('auth.fullNamePlaceholder')}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="register-email" className="block text-xs font-semibold text-charcoal">
                  {t('auth.emailLabel')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="register-password" className="block text-xs font-semibold text-charcoal">
                    {t('auth.passwordLabel')}
                  </label>
                  <div className="relative">
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('auth.passwordPlaceholder')}
                      className="w-full px-3 pr-9 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-grey hover:text-charcoal"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="register-confirm" className="block text-xs font-semibold text-charcoal">
                    {t('auth.confirmPasswordLabel')}
                  </label>
                  <input
                    id="register-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
              </div>

              <PasswordStrengthChecklist password={password} email={email} />

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
              >
                {submitting ? t('auth.sending') : t('auth.registerButton')}
              </button>

              <div className="pt-3 border-t border-soft-olive text-xs text-muted-grey text-center">
                {t('auth.hasAccountPrompt')}{' '}
                <button
                  type="button"
                  onClick={() => setAuthModalView('login')}
                  className="font-semibold text-olive-700 hover:text-deep-olive underline"
                >
                  {t('auth.signInButton')}
                </button>
              </div>
            </form>
          )}

          {/* ── VERIFY EMAIL (OTP) VIEW ── */}
          {authModalView === 'verify-email' && (
            <div className="space-y-4">
              <form onSubmit={handleVerifyEmailSubmit} className="space-y-3" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="verify-token" className="block text-xs font-semibold text-charcoal">
                    {t('auth.otpLabel')}
                  </label>
                  <input
                    id="verify-token"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={5}
                    pattern="[0-9]{5}"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    placeholder={t('auth.otpPlaceholder')}
                    className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-sm font-mono tracking-[0.25em] text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
                >
                  {submitting ? t('auth.sending') : t('auth.verifyButton')}
                </button>
              </form>

              <div className="p-3.5 rounded-xl bg-pale-olive/50 border border-soft-olive space-y-2">
                <div className="text-[11px] font-semibold text-deep-olive">
                  {t('auth.resendOtp')}
                </div>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={needsVerificationEmail || email}
                    onChange={(e) => {
                      setNeedsVerificationEmail(e.target.value);
                      setEmail(e.target.value);
                    }}
                    placeholder={t('auth.emailPlaceholder')}
                    aria-label={t('auth.emailLabel')}
                    className="flex-1 px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleResendVerification(needsVerificationEmail || email)}
                    className="px-3 py-2 rounded-xl border border-soft-olive bg-card hover:bg-pale-olive text-xs font-semibold text-deep-olive transition shrink-0"
                  >
                    {t('auth.resendOtp')}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-soft-olive flex justify-between text-xs text-muted-grey">
                <button
                  type="button"
                  onClick={() => setAuthModalView('login')}
                  className="font-semibold text-olive-700 hover:underline"
                >
                  {t('auth.signInButton')}
                </button>
              </div>
            </div>
          )}

          {/* ── FORGOT PASSWORD VIEW ── */}
          {authModalView === 'forgot-password' && (
            <form onSubmit={handleForgotPasswordSubmit} className="space-y-4" noValidate>
              <p className="text-xs text-muted-grey leading-relaxed">
                Enter your account email address. If an active account exists, we will send a single-use
                time-limited password reset link.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="block text-xs font-semibold text-charcoal">
                  Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@institution.org"
                  className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal focus:border-olive-600 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-sidebar-olive hover:bg-olive-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
              >
                {submitting ? 'Sending instructions...' : 'Send Reset Link'}
              </button>

              <div className="pt-3 border-t border-soft-olive flex items-center justify-between text-xs text-muted-grey">
                <button
                  type="button"
                  onClick={() => setAuthModalView('login')}
                  className="font-semibold text-olive-700 hover:underline"
                >
                  Back to Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalView('reset-password')}
                  className="font-mono text-[11px] text-olive-700 hover:underline"
                >
                  Already have a reset token?
                </button>
              </div>
            </form>
          )}

          {/* ── RESET PASSWORD VIEW ── */}
          {authModalView === 'reset-password' && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="reset-token" className="block text-xs font-semibold text-charcoal">
                  Reset Token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste reset token from your email..."
                  className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs font-mono text-charcoal focus:border-olive-600 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="reset-new-password" className="block text-xs font-semibold text-charcoal">
                    New Password
                  </label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="reset-confirm-password" className="block text-xs font-semibold text-charcoal">
                    Confirm Password
                  </label>
                  <input
                    id="reset-confirm-password"
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal focus:border-olive-600 outline-none"
                  />
                </div>
              </div>

              <PasswordStrengthChecklist password={newPassword} email="" />

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs disabled:opacity-50"
              >
                {submitting ? 'Resetting password...' : 'Reset Password'}
              </button>

              <div className="pt-3 border-t border-soft-olive text-xs text-muted-grey text-center">
                <button
                  type="button"
                  onClick={() => setAuthModalView('login')}
                  className="font-semibold text-olive-700 hover:underline"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* ── ACCOUNT & SECURITY VIEW ── */}
          {authModalView === 'account' && isAuthenticated && user && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-pale-olive/60 border border-soft-olive space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold font-serif text-deep-olive">{user.full_name}</div>
                    <div className="text-xs font-mono text-muted-grey">{user.email}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {user.roles.map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-card border border-soft-olive text-olive-800"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-muted-grey pt-1">
                  <span className="inline-flex items-center space-x-1 text-olive-700">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{user.email_verified ? 'Email Verified' : 'Unverified'}</span>
                  </span>
                  <span>Status: {user.status}</span>
                </div>
              </div>

              {/* Preferred Language */}
              <div className="space-y-2.5 pt-2 border-t border-soft-olive">
                <div className="flex items-center space-x-2 text-xs font-bold font-serif text-deep-olive">
                  <Globe className="w-4 h-4 text-olive-700" />
                  <span>{t('language.currentLanguage')}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {supportedLanguages.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => changeLanguage(lang.code)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition ${
                        language === lang.code
                          ? 'bg-sidebar-olive text-white border-olive-800 shadow-2xs'
                          : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive'
                      }`}
                    >
                      {lang.nativeLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Change Password */}
              <form onSubmit={handleChangePasswordSubmit} className="space-y-3 pt-2 border-t border-soft-olive">
                <div className="flex items-center space-x-2 text-xs font-bold font-serif text-deep-olive">
                  <KeyRound className="w-4 h-4 text-olive-700" />
                  <span>{t('auth.changePasswordButton')}</span>
                </div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t('auth.currentPasswordLabel')}
                  aria-label={t('auth.currentPasswordLabel')}
                  className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('auth.newPasswordLabel')}
                    aria-label={t('auth.newPasswordLabel')}
                    className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal outline-none"
                  />
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder={t('auth.confirmNewPasswordLabel')}
                    aria-label={t('auth.confirmNewPasswordLabel')}
                    className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal outline-none"
                  />
                </div>
                {newPassword && <PasswordStrengthChecklist password={newPassword} email={user.email} />}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-olive-700 hover:bg-olive-800 text-white text-xs font-semibold transition disabled:opacity-50"
                >
                  {submitting ? t('auth.sending') : t('auth.resetPasswordButton')}
                </button>
              </form>

              {/* Active Sessions */}
              <div className="space-y-2.5 pt-3 border-t border-soft-olive">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold font-serif text-deep-olive">
                    {t('auth.activeSessionsTitle')} ({sessions.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleLogoutAll}
                    disabled={submitting}
                    className="inline-flex items-center space-x-1 text-[11px] font-mono font-semibold text-red-700 dark:text-red-400 hover:underline disabled:opacity-50"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>{t('auth.logoutAllButton')}</span>
                  </button>
                </div>

                {sessionsLoading ? (
                  <div className="h-12 rounded-xl skeleton" />
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="p-2.5 rounded-xl bg-warm-white border border-soft-olive flex items-center justify-between text-[11px] font-mono"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-charcoal truncate">
                            IP: {s.ip_address || 'unknown'} {s.is_current && '• Current session'}
                          </div>
                          <div className="text-[10px] text-muted-grey truncate">
                            Last seen: {new Date(s.last_seen_at).toLocaleString()}
                          </div>
                        </div>
                        {s.is_current && (
                          <span className="px-2 py-0.5 rounded bg-pale-olive text-olive-800 border border-soft-olive text-[9px] font-bold uppercase shrink-0">
                            Active
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
