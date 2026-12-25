import React, { useState } from 'react';
import {
  BookOpen, HelpCircle, CheckCircle2, XCircle, ArrowRight,
  Sparkles, History, GraduationCap, Lightbulb, ChevronRight
} from 'lucide-react';
import { LEARN_DATA } from '../../data/learnData';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { useLanguage } from '../../i18n/LanguageContext';

const TABS = ['Core Concepts', 'Historic Case Studies', 'Knowledge Check Quiz'];

export default function LearnPage({ evidenceMode = false }) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('Core Concepts');
  const [selectedConceptId, setSelectedConceptId] = useState('repo-rate');

  // Quiz state
  const [userAnswers, setUserAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);

  const activeConcept = LEARN_DATA.concepts.find(c => c.id === selectedConceptId) || LEARN_DATA.concepts[0];

  const handleSelectAnswer = (questionId, optionIdx) => {
    setUserAnswers(prev => ({
      ...prev,
      [questionId]: optionIdx
    }));
  };

  const calculateScore = () => {
    let score = 0;
    LEARN_DATA.quizQuestions.forEach(q => {
      if (userAnswers[q.id] === q.correctAnswer) score++;
    });
    return score;
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BookOpen className="w-3.5 h-3.5" />
            <span>MODULE 9: ECONOMIC LITERACY & INSIGHTS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            {t('learn.title')}
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            {t('learn.subtitle')}
          </p>
        </div>

        <DemoDataBadge inline note="Educational literacy curriculum." />
      </div>

      {/* ── Tab Switcher ── */}
      <div className="flex items-center space-x-2">
        {[
          { id: 'Core Concepts', label: t('learn.startModule') },
          { id: 'Historic Case Studies', label: t('relationships.eventsTab') },
          { id: 'Knowledge Check Quiz', label: t('learn.keyTakeaways') },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition ${
              activeTab === tab.id
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── 1. CORE CONCEPTS TAB ── */}
      {activeTab === 'Core Concepts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Concept Directory (5 cols) */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="text-[11px] font-mono text-muted-grey px-1 flex items-center justify-between">
              <span>EXPLORE CONCEPTS</span>
              <span>SELECT TOPIC</span>
            </div>

            <div className="space-y-2">
              {LEARN_DATA.concepts.map(con => {
                const isSelected = selectedConceptId === con.id;
                return (
                  <div
                    key={con.id}
                    onClick={() => setSelectedConceptId(con.id)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-pale-olive border-olive-600 shadow-xs'
                        : 'bg-white border-soft-olive hover:border-olive-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey mb-1">
                      <span className="text-olive-800 font-bold uppercase bg-white px-1.5 py-0.5 rounded border border-soft-olive">
                        {con.tag}
                      </span>
                      <span>{con.difficulty}</span>
                    </div>
                    <h4 className="text-sm font-bold font-serif text-charcoal">
                      {con.title}
                    </h4>
                    <p className="text-xs text-muted-grey mt-0.5 font-sans line-clamp-2">
                      {con.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: In-Depth Concept Dossier (7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            <div className="pb-3 border-b border-soft-olive">
              <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                {activeConcept.tag} • {activeConcept.difficulty} Level
              </span>
              <h2 className="text-2xl font-bold font-serif text-deep-olive mt-1">
                {activeConcept.title}
              </h2>
            </div>

            {/* Core Summary Pill */}
            <div className="p-4 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs font-mono text-charcoal font-semibold flex items-center space-x-2">
              <Lightbulb className="w-4 h-4 text-olive-700 shrink-0" />
              <span>{activeConcept.keyTakeaway}</span>
            </div>

            {/* Detailed Explanation */}
            <div className="space-y-3 font-sans text-xs sm:text-sm text-charcoal leading-relaxed">
              <h4 className="text-sm font-bold font-serif text-deep-olive">
                Detailed Economic Explanation
              </h4>
              <p>{activeConcept.fullExplanation}</p>
            </div>

            {/* Real World Concrete Example */}
            <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-1.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                REAL-WORLD EMPIRICAL EXAMPLE
              </div>
              <p className="text-xs text-muted-grey font-sans leading-relaxed">
                {activeConcept.realWorldExample}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. HISTORIC CASE STUDIES TAB ── */}
      {activeTab === 'Historic Case Studies' && (
        <div className="space-y-4">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-olive-800">
            CHRONICLES OF INDIAN MACROECONOMIC STABILIZATION
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {LEARN_DATA.caseStudies.map((cs, idx) => (
              <div key={idx} className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-muted-grey mb-1">
                    <span className="text-2xl font-bold font-display text-olive-800">{cs.year}</span>
                    <span className="bg-pale-olive text-olive-700 px-2 py-0.5 rounded border border-soft-olive text-[10px]">
                      {cs.category}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold font-serif text-deep-olive mt-1">
                    {cs.title}
                  </h3>

                  <div className="space-y-2.5 mt-3 text-xs font-sans text-charcoal leading-relaxed">
                    <div>
                      <strong className="text-deep-olive font-serif">Historical Shock: </strong>
                      <span className="text-muted-grey">{cs.context}</span>
                    </div>
                    <div>
                      <strong className="text-deep-olive font-serif">Policy Interventions: </strong>
                      <span className="text-muted-grey">{cs.policyResponse}</span>
                    </div>
                    <div>
                      <strong className="text-deep-olive font-serif">Eventual Outcome: </strong>
                      <span className="text-muted-grey">{cs.outcome}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-soft-olive text-[11px] font-mono text-olive-800 bg-pale-olive/50 p-2.5 rounded-xl">
                  <strong>Key Lesson:</strong> {cs.lesson}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 3. KNOWLEDGE CHECK QUIZ TAB ── */}
      {activeTab === 'Knowledge Check Quiz' && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-6">
          <div className="pb-3 border-b border-soft-olive flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                INTERACTIVE ASSESSMENT
              </span>
              <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">
                Macroeconomic Literacy Knowledge Check
              </h3>
            </div>
            <GraduationCap className="w-6 h-6 text-olive-700" />
          </div>

          <div className="space-y-6">
            {LEARN_DATA.quizQuestions.map((q, idx) => {
              const selectedOpt = userAnswers[q.id];
              const isAnswered = selectedOpt !== undefined;
              const isCorrect = selectedOpt === q.correctAnswer;

              return (
                <div key={q.id} className="p-4 rounded-2xl bg-pale-olive/30 border border-soft-olive space-y-3">
                  <div className="flex items-start space-x-2 text-sm font-bold font-serif text-charcoal">
                    <span className="text-olive-700 font-mono">Q{idx + 1}.</span>
                    <span>{q.question}</span>
                  </div>

                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isOptionSelected = selectedOpt === optIdx;
                      let btnStyle = 'bg-white border-soft-olive text-charcoal hover:bg-pale-olive';
                      if (showResults) {
                        if (optIdx === q.correctAnswer) {
                          btnStyle = 'bg-pale-olive border-olive-500 text-deep-olive font-bold';
                        } else if (isOptionSelected) {
                          btnStyle = 'bg-callout-amber-bg border-callout-amber-border text-callout-amber-text';
                        }
                      } else if (isOptionSelected) {
                        btnStyle = 'bg-sidebar-olive text-white border-sidebar-olive font-bold';
                      }

                      return (
                        <button
                          key={optIdx}
                          disabled={showResults}
                          onClick={() => handleSelectAnswer(q.id, optIdx)}
                          className={`w-full text-left p-3 rounded-xl border text-xs transition ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {/* Feedback Explanation */}
                  {showResults && (
                    <div className="pt-2 text-xs font-sans text-muted-grey border-t border-soft-olive">
                      <strong>Explanation:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quiz Actions */}
          <div className="pt-4 border-t border-soft-olive flex items-center justify-between">
            {showResults ? (
              <div className="flex items-center space-x-3 text-sm font-mono font-bold text-olive-800">
                <span>Score: {calculateScore()} / {LEARN_DATA.quizQuestions.length}</span>
                <button
                  onClick={() => { setUserAnswers({}); setShowResults(false); }}
                  className="px-4 py-2 rounded-xl bg-pale-olive border border-soft-olive text-charcoal text-xs hover:bg-light-olive transition"
                >
                  Retake Quiz
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowResults(true)}
                disabled={Object.keys(userAnswers).length === 0}
                className="px-6 py-2.5 rounded-xl bg-sidebar-olive text-white text-xs font-semibold hover:bg-olive-800 disabled:opacity-50 transition shadow-2xs"
              >
                Submit Answers & Review
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
