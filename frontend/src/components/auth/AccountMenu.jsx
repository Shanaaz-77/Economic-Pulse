import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  LogOut,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AccountMenu({ onNavigateAdmin }) {
  const { user, isAuthenticated, isAdmin, loading, openAuthModal, logout } = useAuth();
  const { language, changeLanguage, openLanguageSelector, supportedLanguages, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  if (loading) {
    return (
      <div
        className="w-24 h-8 rounded-lg skeleton border border-soft-olive"
        aria-label="Checking authentication state"
      />
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const initials = (user.full_name || user.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      setMenuOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="flex items-center space-x-2 px-2 py-1 rounded-xl border border-soft-olive bg-card hover:bg-pale-olive transition shadow-2xs active:scale-95"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label="User account menu"
      >
        <div className="w-6 h-6 rounded-lg bg-sidebar-olive text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="hidden lg:flex flex-col items-start leading-none max-w-[120px]">
          <span className="text-[11px] font-semibold text-charcoal truncate w-full text-left">
            {user.full_name}
          </span>
          <span className="text-[9px] font-mono uppercase tracking-wider text-olive-700 mt-0.5">
            {isAdmin ? t('auth.roleAdmin') : t('auth.roleRegistered')}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-muted-grey shrink-0" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl bg-card border border-soft-olive shadow-xl overflow-hidden z-50 animate-fadeIn"
        >
          <div className="p-3.5 border-b border-soft-olive bg-pale-olive/50 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold font-serif text-deep-olive truncate">
                {user.full_name}
              </span>
              <span
                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border ${
                  isAdmin
                    ? 'bg-olive-700 text-white border-olive-800'
                    : 'bg-card text-olive-800 border-soft-olive'
                }`}
              >
                {isAdmin ? <Shield className="w-2.5 h-2.5" /> : <UserCheck className="w-2.5 h-2.5" />}
                <span>{isAdmin ? t('auth.roleAdmin') : t('auth.roleUser')}</span>
              </span>
            </div>
            <div className="text-[11px] font-mono text-muted-grey truncate">{user.email}</div>
            {user.email_verified && (
              <div className="inline-flex items-center space-x-1 text-[10px] font-mono text-olive-700">
                <ShieldCheck className="w-3 h-3" />
                <span>{t('auth.verifiedAccount')}</span>
              </div>
            )}
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                openAuthModal('account');
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-medium text-charcoal hover:bg-pale-olive transition text-left"
            >
              <User className="w-4 h-4 text-olive-700" />
              <span>{t('auth.accountSecurity')}</span>
            </button>

            <div className="px-3 py-2 rounded-xl bg-warm-white/80 border border-soft-olive/70 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center space-x-2 text-xs font-medium text-charcoal">
                  <Globe className="w-3.5 h-3.5 text-olive-700" />
                  <span>{t('language.changeLanguage')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openLanguageSelector();
                  }}
                  className="text-[10px] font-mono text-olive-700 hover:underline"
                >
                  {supportedLanguages.find((l) => l.code === language)?.nativeLabel}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {supportedLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => changeLanguage(lang.code)}
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-semibold border transition ${
                      language === lang.code
                        ? 'bg-sidebar-olive text-white border-olive-800'
                        : 'bg-card text-charcoal border-soft-olive hover:bg-pale-olive'
                    }`}
                  >
                    {lang.nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            {isAdmin && onNavigateAdmin && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigateAdmin();
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-deep-olive hover:bg-pale-olive transition text-left"
              >
                <Shield className="w-4 h-4 text-olive-700" />
                <span>{t('auth.adminConsole')}</span>
              </button>
            )}

            <div className="my-1 border-t border-soft-olive" />

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              disabled={signingOut}
              className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition text-left disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{signingOut ? t('auth.signingOut') : t('auth.signOut')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
