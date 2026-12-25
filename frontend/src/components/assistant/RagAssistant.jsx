import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import QaService from '../../services/qaService';

const FALLBACK_SUGGESTIONS = [
  'What is GDP and how fast is India growing?',
  'Explain CPI vs WPI inflation in simple words',
  "How are India's exports, imports, and trade doing?",
  'Compare Maharashtra and Tamil Nadu economy',
  'What happens in Scenario Lab if crude oil prices surge?',
  'How do I use Economic Pulse dashboards?',
];

function renderInlineBold(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-deep-olive">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAnswerText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-charcoal">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        const subBullet = line.match(/^\s{2,}[-•]\s+(.*)$/);
        if (subBullet) {
          return (
            <div key={idx} className="pl-5 flex items-start space-x-1.5">
              <span className="text-olive-600 mt-1 text-[10px]">◦</span>
              <span className="flex-1">{renderInlineBold(subBullet[1])}</span>
            </div>
          );
        }
        const bullet = line.match(/^[-•]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="pl-1.5 flex items-start space-x-2">
              <span className="text-olive-700 mt-1 text-[10px] font-bold">•</span>
              <span className="flex-1">{renderInlineBold(bullet[1])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

function CitationDrawer({ citations, onNavigateTab }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  if (!Array.isArray(citations) || citations.length === 0) return null;

  return (
    <div className="mt-2.5 pt-2 border-t border-soft-olive/80">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between text-[11px] font-mono font-semibold text-olive-700 hover:text-deep-olive transition"
      >
        <span className="inline-flex items-center space-x-1.5">
          <BookOpen className="w-3.5 h-3.5" />
          <span>{t('assistant.sourcesCount', { count: citations.length })}</span>
        </span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {citations.map((cite, idx) => (
            <div
              key={cite.citation_id || idx}
              className="p-2.5 rounded-xl bg-warm-white border border-soft-olive text-[11px] space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-deep-olive leading-snug">
                  [{idx + 1}] {cite.title}
                </div>
                {cite.page_tab && onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(cite.page_tab)}
                    className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded bg-pale-olive border border-soft-olive text-[10px] font-mono text-olive-800 hover:bg-light-olive shrink-0"
                    title={`Open ${cite.page_label}`}
                  >
                    <span>{cite.page_label}</span>
                    <ArrowUpRight className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <div className="text-[10px] font-mono text-muted-grey">
                {cite.publisher} • {cite.period}
              </div>
              {cite.excerpt && (
                <p className="text-[11px] text-charcoal/90 leading-snug line-clamp-3">
                  {cite.excerpt}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RagAssistant({ onNavigateTab }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { language, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [suggestions, setSuggestions] = useState(FALLBACK_SUGGESTIONS);
  const [messages, setMessages] = useState([]);

  const localizedStarterSuggestions = [
    t('assistant.sugg1'),
    t('assistant.sugg2'),
    t('assistant.sugg3'),
    t('assistant.sugg4'),
    t('assistant.sugg5'),
    t('assistant.sugg6'),
  ];

  const endOfMessagesRef = useRef(null);
  const inputRef = useRef(null);

  // Load curated suggestions once authenticated or when language changes
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    QaService.getSuggestions(language)
      .then((res) => {
        if (!cancelled && Array.isArray(res?.suggestions) && res.suggestions.length > 0) {
          setSuggestions(res.suggestions);
        }
      })
      .catch(() => {
        // Keep built-in fallback starter prompts silently
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, language]);

  // Seed or refresh welcome message when language changes
  useEffect(() => {
    if (!isOpen) return;
    const firstName = (user?.full_name || 'there').split(' ')[0];
    const starterPrompts =
      language === 'en' ? suggestions.slice(0, 4) : localizedStarterSuggestions.slice(0, 4);
    setMessages((prev) => {
      if (prev.length === 0) {
        return [
          {
            id: 'welcome',
            role: 'assistant',
            text: t('assistant.welcomeText', { name: firstName }),
            abstained: false,
            citations: [],
            limitations: [],
            followups: starterPrompts,
          },
        ];
      }
      return prev.map((m) =>
        m.id === 'welcome'
          ? { ...m, text: t('assistant.welcomeText', { name: firstName }), followups: starterPrompts }
          : m
      );
    });
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen, user?.full_name, suggestions, language]);

  // Scroll to newest message smoothly
  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Escape closes assistant panel without blocking page navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Guard: strictly available only to signed-in Registered Users & Admins inside main app
  if (!isAuthenticated || !user) {
    return null;
  }

  const submitQuestion = async (rawText) => {
    const q = (rawText ?? inputValue).trim();
    if (q.length < 2 || loading) {
      if (q.length > 0 && q.length < 2) {
        setErrorMsg(t('assistant.typeCompleteQuestion'));
      }
      return;
    }

    setErrorMsg('');
    setInputValue('');
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await QaService.ask(q, language);
      const assistantMsg = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        abstained: Boolean(res.abstained),
        answerType: res.answer_type,
        citations: Array.isArray(res.citations) ? res.citations : [],
        limitations: Array.isArray(res.limitations) ? res.limitations : [],
        followups: Array.isArray(res.suggested_followups) ? res.suggested_followups : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err.message || t('assistant.errorResponse'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(inputValue);
  };

  return (
    <>
      {/* ── FLOATING ROBOT LAUNCHER (Bottom-Right Corner) ── */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('assistant.openAssistantLabel')}
          title={t('assistant.askQuestionTitle')}
          className="fixed bottom-5 right-5 z-40 p-3.5 rounded-2xl bg-sidebar-olive hover:bg-olive-800 text-white border border-soft-olive shadow-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-95 flex items-center justify-center"
        >
          <Bot className="w-6 h-6 text-[#E1E5D8]" />
        </button>
      )}

      {/* ── NON-BLOCKING RIGHT-SIDE ASSISTANT PANEL ── */}
      {isOpen && (
        <aside
          role="complementary"
          aria-label="Economic Pulse Assistant"
          className="fixed top-[58px] right-0 bottom-0 z-40 w-full sm:w-[400px] md:w-[420px] flex flex-col bg-card border-l border-soft-olive shadow-2xl animate-fadeIn"
        >
          {/* Panel Header */}
          <div className="px-4 py-3 bg-sidebar-olive text-white border-b border-[#343D27] flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#51603F] flex items-center justify-center shrink-0 border border-[#CBD3BD]/25">
                <Bot className="w-5 h-5 text-[#E1E5D8]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#E1E5D8] truncate">
                  {t('assistant.headerAsk')}
                </p>
                <p className="text-[10px] font-mono text-[#BAC4AB] truncate">
                  {t('assistant.accessLabel', { role: isAdmin ? t('auth.roleAdmin') : t('auth.roleRegistered') })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t('assistant.closeButtonLabel')}
              title={t('common.close')}
              className="p-1.5 rounded-lg text-[#BAC4AB] hover:text-white hover:bg-[#51603F] transition shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Grounded Context Notice */}
          <div className="px-4 py-2 bg-pale-olive/70 border-b border-soft-olive flex items-center justify-between text-[10px] font-mono text-muted-grey shrink-0">
            <span className="inline-flex items-center space-x-1.5">
              <Sparkles className="w-3 h-3 text-olive-700" />
              <span>{t('assistant.groundedNotice')}</span>
            </span>
          </div>

          {/* Scrollable Messages Area */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 bg-warm-white">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                      isUser
                        ? 'bg-olive-700 text-white border-olive-800'
                        : 'bg-pale-olive text-olive-800 border-soft-olive'
                    }`}
                  >
                    {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                      isUser
                        ? 'bg-sidebar-olive text-white text-xs sm:text-[13px] rounded-tr-xs'
                        : 'bg-card border border-soft-olive rounded-tl-xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <>
                        {msg.abstained && (
                          <div className="mb-2 inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-callout-amber-bg border border-callout-amber-border text-callout-amber-text text-[10px] font-mono font-bold uppercase">
                            <Info className="w-3 h-3" />
                            <span>{t('assistant.insufficientEvidence')}</span>
                          </div>
                        )}

                        <FormattedAnswerText text={msg.text} />

                        <CitationDrawer citations={msg.citations} onNavigateTab={onNavigateTab} />

                        {Array.isArray(msg.limitations) && msg.limitations.length > 0 && (
                          <div className="mt-2 p-2 rounded-lg bg-callout-amber-bg/70 border border-callout-amber-border/70 text-[10px] font-mono text-callout-amber-text leading-snug">
                            {msg.limitations[0]}
                          </div>
                        )}

                        {Array.isArray(msg.followups) && msg.followups.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-soft-olive/60 flex flex-wrap gap-1.5">
                            {msg.followups.map((q) => (
                              <button
                                key={q}
                                type="button"
                                disabled={loading}
                                onClick={() => submitQuestion(q)}
                                className="text-left px-2.5 py-1 rounded-xl bg-pale-olive hover:bg-light-olive border border-soft-olive text-[11px] font-medium text-deep-olive transition disabled:opacity-50"
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-pale-olive text-olive-800 border border-soft-olive flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-xs bg-card border border-soft-olive text-xs text-muted-grey inline-flex items-center space-x-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-olive-700" />
                  <span>{t('assistant.searchingSources')}</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-[11px] text-red-800 dark:text-red-300 flex items-start space-x-2"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={endOfMessagesRef} />
          </div>

          {/* Composer Input Footer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-card border-t border-soft-olive shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={t('assistant.inputPlaceholder')}
                aria-label={t('assistant.inputPlaceholder')}
                maxLength={1000}
                disabled={loading}
                className="flex-1 px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-xs sm:text-sm text-charcoal placeholder:text-muted-grey focus:border-olive-600 outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || inputValue.trim().length < 2}
                aria-label={t('assistant.sendLabel')}
                className="p-2.5 rounded-xl bg-sidebar-olive hover:bg-olive-800 text-white transition shadow-xs disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  );
}
