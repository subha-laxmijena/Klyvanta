import React, { useState } from 'react';
import { MessageSquareText, Send, ShieldAlert, AlertCircle, BookOpen } from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser, Language } from '../shared/types';

interface CopilotViewProps {
  user: AuthUser;
  language: Language;
}

interface ChatTurn {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
  scopeNote?: string;
}

export function CopilotView({ user, language }: CopilotViewProps) {
  const t = TRANSLATIONS[language];
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const samplePrompts =
    user.role === 'farmer' ? t.copilot.samplePromptsFarmer : t.copilot.samplePromptsOperator;

  const submitQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setError(null);
    setTurns((prev) => [...prev, { id: Date.now(), role: 'user', text: clean }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await api.queryCopilot(clean, language);
      setTurns((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: res.answer,
          citations: res.citations,
          scopeNote: res.scope_note,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Gemini AI Copilot. Verify GEMINI_API_KEY in Settings > Secrets.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs text-slate-500">
          Role-Filtered Record Retrieval · {t.roles[user.role]} · Powered by Server-Side Gemini
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2A3D] mt-0.5">
          {t.copilot.heading}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{t.copilot.subtitle}</p>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
        <ShieldAlert className="w-4 h-4 text-cyan-800 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{t.copilot.guardrailNote}</p>
      </div>

      {/* Suggested prompts */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-500">
          {language === 'or' ? 'ନମୁନା ପ୍ରଶ୍ନ (କ୍ଲିକ୍ କରନ୍ତୁ):' : 'Sample grounded questions:'}
        </p>
        <div className="flex flex-wrap gap-2">
          {samplePrompts.map((p) => (
            <button
              key={p}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(p)}
              className="text-left text-xs px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation feed */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 min-h-[280px] flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          {turns.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <MessageSquareText className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="text-sm text-slate-500">
                {language === 'or'
                  ? 'ସ୍ଲଟ୍ ଅଗ୍ରାଧିକାର, FAO-56 ଜଳ ଗଣନା କିମ୍ବା ଅଡିଟ୍ ରିପୋର୍ଟ ବିଷୟରେ ପଚାରନ୍ତୁ।'
                  : 'Ask a question above or select a sample prompt to inspect permitted scheme records.'}
              </p>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`p-4 rounded-lg text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-[#0F2A3D] text-white ml-8 sm:ml-16'
                    : 'bg-[#F8FAFB] border border-slate-200 text-slate-800 mr-4 sm:mr-12'
                }`}
              >
                <p className="whitespace-pre-wrap">{turn.text}</p>
                {turn.citations && turn.citations.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
                    <p className="flex items-center gap-1.5 font-medium text-slate-600">
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cited Records: {turn.citations.join(' · ')}</span>
                    </p>
                    {turn.scopeNote && <p>{turn.scopeNote}</p>}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="p-4 rounded-lg bg-[#F8FAFB] border border-slate-200 text-xs text-slate-500">
              Retrieving role-permitted SQLite records and generating explanation...
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="pt-4 border-t border-slate-200 flex items-center gap-2.5">
          <label htmlFor="copilot-input" className="sr-only">
            Ask Klyvanta Copilot
          </label>
          <input
            id="copilot-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t.copilot.placeholder}
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-700/30 focus:border-cyan-700"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2.5 text-xs font-medium text-white bg-cyan-800 hover:bg-cyan-900 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.copilot.send}</span>
          </button>
        </form>
      </section>
    </div>
  );
}
