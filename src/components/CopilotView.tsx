import React, { useEffect, useRef, useState } from 'react';
import {
  MessageSquareText,
  Send,
  ShieldCheck,
  AlertCircle,
  BookOpen,
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  HelpCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';
import { stripMarkdownToPlainText } from '../shared/plainLanguage';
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

interface QuestionCategory {
  id: string;
  labelEn: string;
  labelOr: string;
  questionsEn: string[];
  questionsOr: string[];
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const OPERATOR_QUESTION_BANK: QuestionCategory[] = [
  {
    id: 'timing',
    labelEn: 'Pump Timing',
    labelOr: 'ପମ୍ପ ସମୟ',
    questionsEn: [
      'How do I operate the pump timings today?',
      'Which farmer gets water first today and why?',
      'How long should the pump run for each farm today?',
    ],
    questionsOr: [
      'ଆଜି ପମ୍ପ ସମୟ କିପରି ଚଳାଇବୁ?',
      'ଆଜି ପ୍ରଥମେ କେଉଁ ଚାଷୀଙ୍କୁ ପାଣି ମିଳିବ ଏବଂ କାହିଁକି?',
      'ପ୍ରତ୍ୟେକ ଜମି ପାଇଁ ପମ୍ପ କେତେ ସମୟ ଚାଲିବ?',
    ],
  },
  {
    id: 'water',
    labelEn: 'Water & Shortages',
    labelOr: 'ପାଣି ଓ ଅଭାବ',
    questionsEn: [
      'Did any farm get less water than promised?',
      'How much canal water is ready for our village today?',
      'How do we decide how much water a crop needs?',
    ],
    questionsOr: [
      'କୌଣସି ଜମିକୁ କମ୍ ପାଣି ମିଳିଛି କି?',
      'ଆଜି ଆମ ଗାଁ ପାଇଁ କେନାଲରେ କେତେ ପାଣି ଅଛି?',
      'ଫସଲକୁ କେତେ ପାଣି ଦରକାର ତାହା କିପରି ଜଣାପଡ଼େ?',
    ],
  },
  {
    id: 'power',
    labelEn: 'Power & Safety',
    labelOr: 'ବିଜୁଳି ଓ ସୁରକ୍ଷା',
    questionsEn: [
      'Explain our pump electricity use in simple words.',
      'Which pump turn needs a quick check today?',
      'What should we do if the pump motor gets too hot?',
    ],
    questionsOr: [
      'ଆମ ପମ୍ପର ବିଜୁଳି ଖର୍ଚ୍ଚ ସରଳ ଭାଷାରେ ବୁଝାନ୍ତୁ।',
      'ଆଜି କେଉଁ ପାଳିକୁ ଯାଞ୍ଚ କରିବା ଦରକାର?',
      'ପମ୍ପ ମୋଟର ଅଧିକ ଗରମ ହେଲେ କଣ କରିବୁ?',
    ],
  },
  {
    id: 'rain',
    labelEn: 'Rain & Savings',
    labelOr: 'ବର୍ଷା ଓ ସଞ୍ଚୟ',
    questionsEn: [
      'Will it rain soon? Should we run the pump today?',
      'How can our village save more water and electricity?',
      'Can you switch on the village pump right now?',
    ],
    questionsOr: [
      'ବର୍ଷା ହେବ କି? ଆଜି ପମ୍ପ ଚଳାଇବା ଉଚିତ କି?',
      'ଆମ ଗାଁ କିପରି ଅଧିକ ପାଣି ଓ ବିଜୁଳି ବଞ୍ଚାଇ ପାରିବ?',
      'ଆପଣ କଣ ବର୍ତ୍ତମାନ ଗାଁ ପମ୍ପ ଚାଲୁ କରିପାରିବେ?',
    ],
  },
];

const FARMER_QUESTION_BANK: QuestionCategory[] = [
  {
    id: 'myturn',
    labelEn: 'My Pump Turn',
    labelOr: 'ମୋ ପମ୍ପ ପାଳି',
    questionsEn: [
      'When is my pump turn today and how much water will I get?',
      'Why was this pump time chosen for my farm?',
      'What should I do before my water turn starts?',
    ],
    questionsOr: [
      'ଆଜି ମୋର ପମ୍ପ ପାଳି କେତେ ବେଳେ ଏବଂ କେତେ ପାଣି ମିଳିବ?',
      'ମୋ ଜମି ପାଇଁ ଏହି ସମୟ କାହିଁକି ବଛାଗଲା?',
      'ମୋ ପାଣି ପାଳି ଆରମ୍ଭ ପୂର୍ବରୁ ମୁଁ କଣ କରିବି?',
    ],
  },
  {
    id: 'mycrop',
    labelEn: 'My Crop & Rain',
    labelOr: 'ମୋ ଫସଲ ଓ ବର୍ଷା',
    questionsEn: [
      'How much water does my crop need right now?',
      'Will it rain in our village today or tomorrow?',
      'How do I send a new request for water?',
    ],
    questionsOr: [
      'ମୋ ଫସଲକୁ ବର୍ତ୍ତମାନ କେତେ ପାଣି ଦରକାର?',
      'ଆଜି କିମ୍ବା ଆସନ୍ତାକାଲି ଆମ ଗାଁରେ ବର୍ଷା ହେବ କି?',
      'ନୂଆ ପାଣି ଅନୁରୋଧ କିପରି ପଠାଇବି?',
    ],
  },
];

export function CopilotView({ user, language }: CopilotViewProps) {
  const t = TRANSLATIONS[language];
  const questionBank = user.role === 'farmer' ? FARMER_QUESTION_BANK : OPERATOR_QUESTION_BANK;

  const [activeCategory, setActiveCategory] = useState(questionBank[0].id);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice input & read-aloud output state
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingTurnId, setSpeakingTurnId] = useState<number | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!questionBank.some((c) => c.id === activeCategory)) {
      setActiveCategory(questionBank[0].id);
    }
  }, [user.role]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingTurnId(null);
  };

  const speakText = (turnId: number, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote(
        language === 'or'
          ? 'ଏହି ବ୍ରାଉଜରରେ ଭଏସ୍ ଶୁଣିବା ସୁବିଧା ଉପଲବ୍ଧ ନାହିଁ।'
          : 'Voice playback is not available in this browser.',
      );
      return;
    }

    if (speakingTurnId === turnId) {
      stopSpeaking();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(stripMarkdownToPlainText(text));
    utterance.lang = language === 'or' ? 'or-IN' : 'en-IN';
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(language === 'or' ? 'or' : 'en-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language === 'or' ? 'hi' : 'en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => setSpeakingTurnId(null);
    utterance.onerror = () => setSpeakingTurnId(null);
    setSpeakingTurnId(turnId);
    window.speechSynthesis.speak(utterance);
  };

  const submitQuestion = async (promptText: string, triggeredByVoice = false) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setError(null);
    setVoiceNote(null);
    stopSpeaking();

    const userTurnId = Date.now();
    setTurns((prev) => [...prev, { id: userTurnId, role: 'user', text: clean }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.queryCopilot(clean, language);
      const cleanAnswer = stripMarkdownToPlainText(res.answer || '');
      if (!cleanAnswer) {
        throw new Error(
          language === 'or'
            ? 'ଏହି ମୁହୂର୍ତ୍ତରେ ଉତ୍ତର ମିଳିପାରିଲା ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
            : 'No answer came back right now. Please tap or ask again.',
        );
      }

      const assistantTurnId = Date.now() + 1;
      setTurns((prev) => [
        ...prev,
        {
          id: assistantTurnId,
          role: 'assistant',
          text: cleanAnswer,
          citations: res.citations,
          scopeNote: res.scope_note,
        },
      ]);

      if (autoSpeak || triggeredByVoice) {
        speakText(assistantTurnId, cleanAnswer);
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyErr =
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : language === 'or'
            ? 'ସହାୟକ ଏବେ ବ୍ୟସ୍ତ ଅଛନ୍ତି। ଦୟାକରି କିଛି ସେକେଣ୍ଡ ପରେ ପୁଣି ପଚାରନ୍ତୁ।'
            : 'Helper is busy right now. Please try again in a few seconds.';
      setError(friendlyErr);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVoiceInput = () => {
    setVoiceNote(null);
    setError(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition; webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceNote(
        language === 'or'
          ? 'ଏହି ବ୍ରାଉଜରରେ ମାଇକ୍ ସୁବିଧା ନାହିଁ। ଦୟାକରି Chrome ବ୍ୟବହାର କରନ୍ତୁ କିମ୍ବା ତଳେ ଥିବା ପ୍ରଶ୍ନ ଉପରେ କ୍ଲିକ୍ କରନ୍ତୁ।'
          : 'Microphone voice input is supported in Chrome and Edge. You can also tap any question below or type it.',
      );
      return;
    }

    try {
      stopSpeaking();
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'or' ? 'or-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
        setListening(false);
        if (spoken) {
          setQuestion(spoken);
          submitQuestion(spoken, true);
        }
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceNote(
          language === 'or'
            ? 'ଆପଣଙ୍କ କଥା ଶୁଣାଗଲା ନାହିଁ। ଦୟାକରି ମାଇକ୍ ଅନୁମତି ଦିଅନ୍ତୁ ଏବଂ ପୁଣି କହନ୍ତୁ।'
            : 'Could not hear clearly. Please allow microphone access and try speaking again.',
        );
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNote(
        language === 'or'
          ? 'ମାଇକ୍ ଆରମ୍ଭ ହୋଇପାରିଲା ନାହିଁ। ଦୟାକରି ଟାଇପ୍ କରନ୍ତୁ କିମ୍ବା ପ୍ରଶ୍ନ ବାଛନ୍ତୁ।'
          : 'Could not start the microphone. Please type your question or tap one from the question bank.',
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(question, false);
  };

  const currentCategory = questionBank.find((c) => c.id === activeCategory) ?? questionBank[0];
  const currentQuestions =
    language === 'or' ? currentCategory.questionsOr : currentCategory.questionsEn;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Warm Monsoon-Teal Hero Header with Voice Controls */}
      <section className="bg-gradient-to-br from-[#0B3B36] via-[#0F4C46] to-[#0C5E73] text-white rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-200 font-medium">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {t.roles[user.role]} ·{' '}
              {language === 'or'
                ? 'ଓଡ଼ିଆ ଓ ଇଂରାଜୀ ଭଏସ୍ ସହାୟକ'
                : 'Voice & Question Helper in English & ଓଡ଼ିଆ'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              setAutoSpeak(!autoSpeak);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              autoSpeak
                ? 'bg-amber-300 text-[#0B3B36]'
                : 'bg-white/15 text-emerald-100 hover:bg-white/25'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {autoSpeak
                ? language === 'or'
                  ? 'ଉତ୍ତର ଶୁଣାଇବା: ଚାଲୁ'
                  : 'Voice Reply: On'
                : language === 'or'
                  ? 'ଉତ୍ତର ଶୁଣାଇବା: ବନ୍ଦ'
                  : 'Voice Reply: Off'}
            </span>
          </button>
        </div>

        <h1 className="text-2xl font-bold tracking-tight">{t.copilot.heading}</h1>
        <p className="text-sm text-emerald-100 leading-relaxed max-w-2xl">{t.copilot.subtitle}</p>
        <div className="pt-2 border-t border-white/15 flex items-start gap-2 text-xs text-emerald-100/95">
          <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{t.copilot.guardrailNote}</p>
        </div>
      </section>

      {/* Easy Categorized Question Bank */}
      <section className="bg-white border border-emerald-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0B3B36]">
                {language === 'or' ? 'ସହଜ ପ୍ରଶ୍ନ ଭଣ୍ଡାର (କ୍ଲିକ୍ କରି ପଚାରନ୍ତୁ)' : 'Easy Question Bank (Tap to Ask)'}
              </h2>
              <p className="text-xs text-slate-500">
                {language === 'or'
                  ? 'କୌଣସି ବିଷୟ ବାଛନ୍ତୁ ଏବଂ ପ୍ରଶ୍ନ ଉପରେ କ୍ଲିକ୍ କରନ୍ତୁ କିମ୍ବା ମାଇକ୍ ଦବାଇ କହନ୍ତୁ।'
                  : 'Pick a topic below and tap any question, or press the Speak button to ask with your voice.'}
              </p>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Question categories">
          {questionBank.map((cat) => {
            const active = cat.id === currentCategory.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B3B36] text-white'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200/70'
                }`}
              >
                {language === 'or' ? cat.labelOr : cat.labelEn}
              </button>
            );
          })}
        </div>

        {/* Questions for Selected Topic */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {currentQuestions.map((p, idx) => (
            <button
              key={p}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(p, false)}
              className="text-left text-xs p-3.5 bg-[#F7FBF8] border border-emerald-200/80 hover:border-sky-400 hover:bg-sky-50/50 rounded-xl text-slate-800 transition-colors cursor-pointer disabled:opacity-60 flex items-start gap-2.5"
            >
              <span className="w-5 h-5 rounded-md bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span className="leading-relaxed font-medium">{p}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Conversation & Voice Input Area */}
      <section className="bg-white border border-emerald-950/10 rounded-2xl p-6 min-h-[300px] flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          {turns.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <MessageSquareText className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#0B3B36]">
                {language === 'or'
                  ? 'ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ, କହନ୍ତୁ କିମ୍ବା ଉପରୋକ୍ତ ପ୍ରଶ୍ନ ବାଛନ୍ତୁ'
                  : 'Type your question, tap Speak to ask by voice, or pick from the Question Bank'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {language === 'or'
                  ? 'ସବୁ ଉତ୍ତର ସହଜ ଓ ସରଳ ଭାଷାରେ ମିଳିବ ଏବଂ ଆପଣ ତାହା ଶୁଣି ମଧ୍ୟ ପାରିବେ।'
                  : 'All answers are written in simple everyday words and can be read aloud for you.'}
              </p>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`p-4 rounded-2xl text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-[#0B3B36] text-white ml-8 sm:ml-16'
                    : 'bg-emerald-50/60 border border-emerald-200/80 text-slate-900 mr-4 sm:mr-12'
                }`}
              >
                <p className="whitespace-pre-wrap">{turn.text}</p>

                {turn.role === 'assistant' && (
                  <div className="mt-3 pt-2.5 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900">
                    <div className="space-y-0.5">
                      {turn.citations && turn.citations.length > 0 && (
                        <p className="flex items-center gap-1.5 font-semibold">
                          <BookOpen className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span>
                            {language === 'or' ? 'ସୂଚନା ଉତ୍ସ:' : 'Checked:'} {turn.citations.join(' · ')}
                          </span>
                        </p>
                      )}
                      {turn.scopeNote && <p className="text-slate-600">{turn.scopeNote}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => speakText(turn.id, turn.text)}
                      className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        speakingTurnId === turn.id
                          ? 'bg-amber-200 text-amber-950'
                          : 'bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      {speakingTurnId === turn.id ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{language === 'or' ? 'ବନ୍ଦ କରନ୍ତୁ' : 'Stop Audio'}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{language === 'or' ? 'ଶୁଣନ୍ତୁ' : 'Listen'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-medium">
              {language === 'or'
                ? 'ଗାଁର ପାଣି ଓ ପମ୍ପ ବିବରଣୀ ଦେଖି ସରଳ ଉତ୍ତର ଲେଖାଯାଉଛି...'
                : 'Checking Mahanadi Village Project records and writing a simple answer...'}
            </div>
          )}

          {listening && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold flex items-center gap-2" role="status">
              <Mic className="w-4 h-4 text-amber-700 animate-pulse shrink-0" aria-hidden="true" />
              <span>
                {language === 'or'
                  ? 'ଶୁଣୁଛି... ଏବେ ଆପଣଙ୍କ ପ୍ରଶ୍ନ କହନ୍ତୁ।'
                  : 'Listening now... speak your question clearly.'}
              </span>
            </div>
          )}

          {voiceNote && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900" role="status">
              {voiceNote}
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="pt-4 border-t border-emerald-950/10 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleVoiceInput}
            disabled={loading}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 ${
              listening
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-4 h-4" aria-hidden="true" />
                <span>{language === 'or' ? 'ବନ୍ଦ' : 'Stop'}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>{language === 'or' ? 'କହନ୍ତୁ' : 'Speak'}</span>
              </>
            )}
          </button>

          <label htmlFor="copilot-input" className="sr-only">
            Ask KRUSHJAL Helper
          </label>
          <input
            id="copilot-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t.copilot.placeholder}
            className="flex-1 px-4 py-2.5 text-sm border border-emerald-950/15 rounded-xl bg-[#F3F7F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.copilot.send}</span>
          </button>
        </form>
      </section>
    </div>
  );
}
