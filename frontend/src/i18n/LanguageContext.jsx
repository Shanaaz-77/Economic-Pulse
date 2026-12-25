import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import en from './translations/en';
import hi from './translations/hi';
import te from './translations/te';
import { translateDynamicText } from './dynamicTranslator';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortCode: 'EN' },
  { code: 'hi', label: 'हिन्दी (Hindi)', nativeLabel: 'हिन्दी', shortCode: 'हि' },
  { code: 'te', label: 'తెలుగు (Telugu)', nativeLabel: 'తెలుగు', shortCode: 'తె' },
];

const TRANSLATIONS = { en, hi, te };
const STORAGE_PREFIX = 'economic_pulse_lang_user_';

function isValidLanguage(code) {
  return code === 'en' || code === 'hi' || code === 'te';
}

function getNestedValue(obj, path) {
  if (!obj || !path) return undefined;
  const parts = String(path).split('.');
  let current = obj;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined;
    current = current[part];
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(str, vars) {
  if (!vars || typeof str !== 'string') return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const userKey = user?.id || user?.email || null;

  const [language, setLanguageState] = useState('en');
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // Sync user's saved language preference when authentication state changes
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !userKey) {
      setLanguageState('en');
      setHasSelectedLanguage(false);
      setManualModalOpen(false);
      return;
    }

    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}${userKey}`);
      if (isValidLanguage(saved)) {
        setLanguageState(saved);
        setHasSelectedLanguage(true);
      } else {
        // First time for this user: keep dashboard in English and prompt once
        setLanguageState('en');
        setHasSelectedLanguage(false);
      }
    } catch {
      setLanguageState('en');
      setHasSelectedLanguage(false);
    }
  }, [isAuthenticated, authLoading, userKey]);

  // Keep <html lang="..."> updated
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const confirmLanguage = useCallback(
    (nextLang) => {
      const valid = isValidLanguage(nextLang) ? nextLang : 'en';
      setLanguageState(valid);
      setHasSelectedLanguage(true);
      setManualModalOpen(false);
      if (userKey) {
        try {
          localStorage.setItem(`${STORAGE_PREFIX}${userKey}`, valid);
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    [userKey]
  );

  const changeLanguage = useCallback(
    (nextLang) => {
      confirmLanguage(nextLang);
    },
    [confirmLanguage]
  );

  const openLanguageSelector = useCallback(() => {
    setManualModalOpen(true);
  }, []);

  const closeLanguageSelector = useCallback(() => {
    setManualModalOpen(false);
  }, []);

  const t = useCallback(
    (key, varsOrFallback) => {
      const vars =
        varsOrFallback && typeof varsOrFallback === 'object' ? varsOrFallback : undefined;
      const fallback =
        typeof varsOrFallback === 'string' ? varsOrFallback : undefined;

      const dict = TRANSLATIONS[language] || en;
      const raw =
        getNestedValue(dict, key) ??
        getNestedValue(en, key) ??
        fallback ??
        key;
      return interpolate(raw, vars);
    },
    [language]
  );

  const td = useCallback(
    (text) => translateDynamicText(text, language),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      hasSelectedLanguage,
      manualModalOpen,
      confirmLanguage,
      changeLanguage,
      openLanguageSelector,
      closeLanguageSelector,
      t,
      td,
      supportedLanguages: SUPPORTED_LANGUAGES,
    }),
    [
      language,
      hasSelectedLanguage,
      manualModalOpen,
      confirmLanguage,
      changeLanguage,
      openLanguageSelector,
      closeLanguageSelector,
      t,
      td,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
