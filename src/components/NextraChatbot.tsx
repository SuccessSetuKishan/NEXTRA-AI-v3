import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Send,
  MessageCircle,
  Phone,
  Headphones,
  AlertCircle,
  Mic,
  MicOff,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  Square,
  CheckCircle2,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { AppUser } from '../lib/firebase';
import { BRAND, buildWhatsAppUrl } from '../data/brand';
import { ChatBookingWidget, type ChatBookingDraft } from './ChatBookingWidget';
import type { CreateBookingResult } from '../services/bookingService';
import type { AppView, ThemeMode } from '../types';

export type ChatbotAction =
  | { type: 'navigate'; view: AppView }
  | { type: 'filter_category'; categoryId: string }
  | { type: 'search_demos'; query: string }
  | {
      type: 'open_customizer';
      categoryId?: string;
      websiteName?: string;
      themePref?: ThemeMode;
      primaryColor?: string;
    }
  | {
      type: 'bookSlot';
      preferredDate?: string;
      preferredTime?: string;
      phone?: string;
      websiteName?: string;
      categoryId?: string;
      city?: string;
      state?: string;
    }
  | { type: 'set_theme'; theme: ThemeMode }
  | { type: 'scroll_to'; target: 'gallery' | 'top' | 'bottom' }
  | { type: 'open_search' }
  | { type: 'open_human_chat' };

interface Message {
  role: 'assistant' | 'user';
  text: string;
  isError?: boolean;
  streaming?: boolean;
  actionSummary?: string;
  bookingDraft?: ChatBookingDraft;
}

interface NextraChatbotProps {
  user?: AppUser | null;
  onNavigate: (view: AppView) => void;
  onOpenHumanChat: () => void;
  onExecuteAction?: (action: ChatbotAction) => string | null;
  onBookingConfirmed?: (result: CreateBookingResult) => void;
}

const EXACT_WELCOME_MESSAGE =
  "Hello! I'm Ananya, your NEXTRA AI assistant. Ask me for website ideas, step-by-step guidance, or tell me what to control—like opening demos, switching themes, customizing, or booking your slot!";

const QUICK_PROMPTS = [
  { label: 'All features', text: 'Explain all features of this website.' },
  { label: 'Build a website', text: 'Mujhe ek new website banwani hai, kaunsi category options hain?' },
  { label: 'Ecommerce site', text: 'Hme ecommerce website build krvani hai.' },
  { label: 'Website deploy guide', text: 'Website deploy kaise hoti hai aur free SSL milta hai kya?' },
  { label: 'Delivered website', text: 'Meri completed website mujhe kahan aur kaise milegi?' },
  { label: 'Login help', text: 'Login popup ya booking me problem aa rahi hai.' },
];

const ACTION_TAG_REGEX = /\[\[ACTION:(\{[\s\S]*?\})\]\]/;
const PARTIAL_TAG_REGEX = /\[\[ACTION:[\s\S]*$/;

function stripActionTags(raw: string): string {
  return raw
    .replace(/\[\[ACTION:[\s\S]*?\]\]/g, '')
    .replace(PARTIAL_TAG_REGEX, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseActionTag(raw: string): ChatbotAction | null {
  const match = ACTION_TAG_REGEX.exec(raw);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as ChatbotAction;
    if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export const NextraChatbot: React.FC<NextraChatbotProps> = ({
  user = null,
  onNavigate,
  onOpenHumanChat,
  onExecuteAction,
  onBookingConfirmed,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [lastFailedText, setLastFailedText] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [loadingVoiceIdx, setLoadingVoiceIdx] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', text: EXACT_WELCOME_MESSAGE },
  ]);

  const endRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const stopSpeaking = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIdx(null);
    setLoadingVoiceIdx(null);
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const speakWithBrowserFallback = (cleanText: string, msgIndex: number, note?: string): boolean => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceError(note || 'Voice playback unavailable right now.');
      setLoadingVoiceIdx(null);
      setSpeakingIdx(null);
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const isDevanagari = /[\u0900-\u097F]/.test(cleanText);
      const looksHinglish = /\b(hai|hain|hoon|aap|aapki|aapke|kar|sakti|deti|mein|ke|ki|ka|aur|nahi|ji|namaste|bataiye|shukriya|dikhana|dikha|khol|chahiye|banane|website)\b/i.test(cleanText);
      utterance.lang = isDevanagari || looksHinglish ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.98;
      utterance.pitch = 1.08;

      const voices = window.speechSynthesis.getVoices();
      const preferredFemale = voices.find((v) =>
        (v.lang === 'en-IN' || v.lang === 'hi-IN') && /female|heera|swara|neerja|priya|aditi|lekha|veena|google हिन्दी|google uk english female/i.test(v.name),
      ) || voices.find((v) => v.lang === utterance.lang)
        || voices.find((v) => v.lang.endsWith('-IN'))
        || voices.find((v) => /female|samantha|zira|aria|victoria/i.test(v.name));

      if (preferredFemale) {
        utterance.voice = preferredFemale;
      }

      utterance.onend = () => {
        setSpeakingIdx(null);
        setLoadingVoiceIdx(null);
      };
      utterance.onerror = () => {
        setSpeakingIdx(null);
        setLoadingVoiceIdx(null);
      };

      setLoadingVoiceIdx(null);
      setSpeakingIdx(msgIndex);
      if (note) setVoiceError(note);
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      setLoadingVoiceIdx(null);
      setSpeakingIdx(null);
      setVoiceError(note || 'Voice playback unavailable right now.');
      return false;
    }
  };

  const speakWithIndianFemaleVoice = async (text: string, msgIndex: number) => {
    const cleanText = stripActionTags(text).slice(0, 420);
    if (!cleanText) return;

    // Toggle off if already speaking this exact message
    if (speakingIdx === msgIndex || loadingVoiceIdx === msgIndex) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    setVoiceError('');
    setLoadingVoiceIdx(msgIndex);

    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        audioBase64?: string;
        mimeType?: string;
        fallback?: string;
        code?: string;
        error?: string;
      };

      if (!res.ok || !data.audioBase64) {
        if (data.fallback === 'browser_speech' || res.status === 429 || res.status === 502 || res.status === 503) {
          const note = data.code === 'TTS_QUOTA'
            ? 'Using browser voice (Gemini TTS free-tier daily quota reached).'
            : 'Using browser voice while AI voice recovers.';
          speakWithBrowserFallback(cleanText, msgIndex, note);
          return;
        }
        setVoiceError(data.error || 'Voice playback unavailable right now.');
        setLoadingVoiceIdx(null);
        return;
      }

      const mime = data.mimeType || 'audio/wav';
      const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
      audioRef.current = audio;

      audio.onended = () => {
        setSpeakingIdx(null);
        setLoadingVoiceIdx(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingIdx(null);
        setLoadingVoiceIdx(null);
        speakWithBrowserFallback(cleanText, msgIndex);
        audioRef.current = null;
      };

      setLoadingVoiceIdx(null);
      setSpeakingIdx(msgIndex);
      try {
        await audio.play();
      } catch {
        setSpeakingIdx(null);
        setVoiceError('Tap "Listen" to hear Ananya speak.');
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        speakWithBrowserFallback(cleanText, msgIndex, 'Using browser voice right now.');
        return;
      }
      setLoadingVoiceIdx(null);
      setSpeakingIdx(null);
    }
  };

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeaking();
      } else {
        setMessages((cur) => (cur.length === 0 ? [{ role: 'assistant', text: EXACT_WELCOME_MESSAGE }] : cur));
      }
      return next;
    });
  };

  const runActionSafely = (action: ChatbotAction | null): string | null => {
    if (!action) return null;
    if (onExecuteAction) {
      return onExecuteAction(action);
    }
    if (action.type === 'navigate') {
      onNavigate(action.view);
      return `Opened ${action.view}`;
    }
    if (action.type === 'open_human_chat') {
      onOpenHumanChat();
      return 'Opened live chat with Kishan Kumar';
    }
    return null;
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    stopSpeaking();
    setLastFailedText('');
    setVoiceError('');
    setInput('');
    setLoading(true);

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-5)
      .map((m) => ({ role: m.role, text: m.text }));

    const targetAssistantIdx = messages.length + 1;

    setMessages((prev) => [
      ...prev,
      { role: 'user', text },
      { role: 'assistant', text: '', streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort('timeout'), 45000);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          stream: true,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let encounteredError = '';

        const processChunk = (rawChunk: string) => {
          const lines = rawChunk.split('\n');
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const payload = JSON.parse(jsonStr) as { delta?: string; reply?: string; done?: boolean; error?: string };
              if (payload.error) {
                encounteredError = payload.error;
              } else if (typeof payload.delta === 'string') {
                accumulated += payload.delta;
                const display = stripActionTags(accumulated);
                setMessages((prev) => {
                  const copy = [...prev];
                  copy[copy.length - 1] = { role: 'assistant', text: display, streaming: true };
                  return copy;
                });
              } else if (payload.done && payload.reply && !accumulated) {
                accumulated = payload.reply;
              }
            } catch {
              // Ignore malformed chunk
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';
          for (const chunk of chunks) {
            processChunk(chunk);
          }
        }
        if (buffer.trim()) {
          processChunk(buffer);
        }

        if (encounteredError && !accumulated) {
          setLastFailedText(text);
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = { role: 'assistant', text: encounteredError, isError: true };
            return copy;
          });
        } else {
          const action = parseActionTag(accumulated);
          const bookingDraft: ChatBookingDraft | undefined =
            action?.type === 'bookSlot'
              ? {
                  preferredDate: action.preferredDate,
                  preferredTime: action.preferredTime,
                  phone: action.phone,
                  websiteName: action.websiteName,
                  categoryId: action.categoryId,
                  city: action.city,
                  state: action.state,
                }
              : undefined;
          const actionSummary = action?.type === 'bookSlot' ? 'Slot booking card opened' : runActionSafely(action);
          const cleanFinal = stripActionTags(accumulated);

          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              role: 'assistant',
              text:
                cleanFinal ||
                'Could not generate a response. Please try again or contact Kishan Kumar on WhatsApp (+91 7408091597).',
              isError: !cleanFinal,
              actionSummary: actionSummary || undefined,
              bookingDraft,
            };
            return copy;
          });

          if (voiceEnabled && cleanFinal) {
            void speakWithIndianFemaleVoice(cleanFinal, targetAssistantIdx);
          }
        }
      } else {
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
        if (res.ok && data.reply) {
          const action = parseActionTag(data.reply);
          const bookingDraft: ChatBookingDraft | undefined =
            action?.type === 'bookSlot'
              ? {
                  preferredDate: action.preferredDate,
                  preferredTime: action.preferredTime,
                  phone: action.phone,
                  websiteName: action.websiteName,
                  categoryId: action.categoryId,
                  city: action.city,
                  state: action.state,
                }
              : undefined;
          const actionSummary = action?.type === 'bookSlot' ? 'Slot booking card opened' : runActionSafely(action);
          const cleanFinal = stripActionTags(data.reply);
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              role: 'assistant',
              text: cleanFinal,
              actionSummary: actionSummary || undefined,
              bookingDraft,
            };
            return copy;
          });
          if (voiceEnabled && cleanFinal) {
            void speakWithIndianFemaleVoice(cleanFinal, targetAssistantIdx);
          }
        } else {
          setLastFailedText(text);
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              role: 'assistant',
              isError: true,
              text:
                data.error ||
                'AI Assistant is temporarily unavailable. Please retry or contact Kishan Kumar directly on WhatsApp (+91 7408091597).',
            };
            return copy;
          });
        }
      }
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === 'AbortError';
      setLastFailedText(text);
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: 'assistant',
          isError: true,
          text: timedOut
            ? 'Connection timed out. Please retry or contact Kishan Kumar directly on WhatsApp (+91 7408091597).'
            : 'Unable to connect right now. Please retry or contact Kishan Kumar directly on WhatsApp (+91 7408091597).',
        };
        return copy;
      });
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    abortRef.current?.abort();
    stopSpeaking();
    setLoading(false);
    setLastFailedText('');
    setVoiceError('');
    setMessages([{ role: 'assistant', text: EXACT_WELCOME_MESSAGE }]);
  };

  const handleVoiceInput = () => {
    setVoiceNote('');
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote('Voice input is not supported in this browser.');
      return;
    }

    stopSpeaking();

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onstart: () => void;
        onend: () => void;
        onerror: () => void;
        onresult: (event: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        start: () => void;
      };
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        setVoiceNote('Microphone access declined or unavailable.');
      };
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          void sendMessage(transcript);
        }
      };
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Unable to start voice recognition.');
    }
  };

  return (
    <>
      {/* Animated Nextra AI Tech Emblem Launcher Orb */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleToggleOpen}
        aria-label="Open NEXTRA AI Assistant chatbot"
        className="fixed bottom-4 right-4 z-40 group flex items-center justify-center w-14 h-14 rounded-full bg-[#050816] text-white shadow-xl shadow-[#168BFF]/40 ring-2 ring-[#D6B36A]/75 cursor-pointer overflow-hidden"
      >
        <span className="absolute inset-0 rounded-full bg-gradient-to-br from-[#168BFF] to-[#793CFF] opacity-40 animate-ping motion-reduce:hidden pointer-events-none" />
        {open ? (
          <span className="relative z-10 flex items-center justify-center w-full h-full bg-gradient-to-br from-[#168BFF] to-[#793CFF]">
            <X className="w-5 h-5" />
          </span>
        ) : (
          <span className="relative z-10 flex items-center justify-center w-full h-full bg-gradient-to-br from-[#168BFF] via-[#5B45FF] to-[#793CFF]">
            <Sparkles className="w-6 h-6 text-[#FFE29A]" />
          </span>
        )}
      </motion.button>

      {/* Streaming Voice-Enabled AI Control Assistant Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.24 }}
            role="dialog"
            aria-label="NEXTRA AI Assistant"
            className="fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-[400px] rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/45 shadow-2xl shadow-[#168BFF]/25 overflow-hidden flex flex-col max-h-[min(515px,calc(100vh-7.25rem))]"
          >
            {/* Header with New Tech Emblem & Indian Female Voice Control */}
            <div className="px-4 py-3 bg-gradient-to-r from-[#050A1F] via-[#10204A] to-[#231454] text-white border-b border-[#D6B36A]/35 flex items-center justify-between relative overflow-hidden">
              <div className="pointer-events-none absolute inset-0 nx-shimmer-line opacity-20" />
              <div className="flex items-center gap-2.5 relative z-10 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#168BFF] via-[#793CFF] to-[#D6B36A] flex items-center justify-center shrink-0 shadow-md shadow-[#168BFF]/40">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold tracking-wide flex items-center gap-1.5">
                    <span>ANANYA · NEXTRA AI</span>
                    <Sparkles className="w-3 h-3 text-[#D6B36A]" />
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    Indian Female Voice · Full Site Control
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 relative z-10 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (voiceEnabled) stopSpeaking();
                    setVoiceEnabled((v) => !v);
                  }}
                  aria-label={voiceEnabled ? 'Mute AI female voice' : 'Enable AI female voice'}
                  title={voiceEnabled ? 'Auto-speak ON (Indian female voice)' : 'Auto-speak OFF'}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    voiceEnabled
                      ? 'text-[#E7C983] bg-white/10 hover:bg-white/20'
                      : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleClearChat}
                  aria-label="Clear chat history"
                  title="Clear chat"
                  className="p-1.5 rounded-lg cursor-pointer text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setOpen(false);
                  }}
                  aria-label="Close AI Assistant"
                  className="p-1.5 rounded-lg cursor-pointer text-slate-300 hover:text-[#D6B36A] hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F3F6FC] dark:bg-[#050816] min-h-[185px]">
              {messages.map((m, idx) => {
                const isSpeaking = speakingIdx === idx;
                const isVoiceLoading = loadingVoiceIdx === idx;
                return (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22 }}
                    className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap max-w-[90%] ${
                      m.role === 'user'
                        ? 'ml-auto bg-gradient-to-r from-[#1769D2] to-[#2D62E8] dark:from-[#168BFF] dark:to-[#5C58FF] text-white rounded-br-sm shadow-sm shadow-[#168BFF]/25'
                        : m.isError
                          ? 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-bl-sm flex items-start gap-2'
                          : 'bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-bl-sm space-y-2'
                    }`}
                  >
                    {m.isError && <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    {m.streaming && !m.text ? (
                      <span className="inline-flex items-center gap-1.5 py-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#168BFF] animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#793CFF] animate-bounce [animation-delay:120ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D6B36A] animate-bounce [animation-delay:240ms]" />
                      </span>
                    ) : (
                      <>
                        <div>
                          {m.text}
                          {m.streaming && (
                            <span className="inline-block w-1.5 h-3 bg-[#168BFF] ml-0.5 align-middle animate-pulse" />
                          )}
                        </div>
                        {m.actionSummary && (
                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{m.actionSummary}</span>
                          </div>
                        )}
                        {m.bookingDraft && (
                          <ChatBookingWidget
                            user={user}
                            draft={m.bookingDraft}
                            onRequireSignIn={() => {
                              setOpen(false);
                              onNavigate('auth');
                            }}
                            onConfirmed={(bookingRes) => {
                              onBookingConfirmed?.(bookingRes);
                              setMessages((prev) => [
                                ...prev,
                                {
                                  role: 'assistant',
                                  text: `Your slot is confirmed! Booking ID: ${bookingRes.bookingId} · Reference: ${bookingRes.bookingRef} · Slot Key: ${bookingRes.slotKey} (${bookingRes.preferredDate} at ${bookingRes.preferredTime}).`,
                                },
                              ]);
                            }}
                          />
                        )}
                        {m.role === 'assistant' && !m.isError && !m.streaming && m.text && (
                          <div className="pt-1 flex items-center gap-2 border-t border-slate-100 dark:border-white/5">
                            <button
                              type="button"
                              onClick={() => void speakWithIndianFemaleVoice(m.text, idx)}
                              aria-label={isSpeaking ? 'Stop speaking' : 'Listen in Indian female voice'}
                              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                                isSpeaking
                                  ? 'text-[#D6B36A]'
                                  : 'text-[#1769D2] dark:text-[#4DA6FF] hover:underline'
                              }`}
                            >
                              {isVoiceLoading ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Loading voice...</span>
                                </>
                              ) : isSpeaking ? (
                                <>
                                  <Square className="w-2.5 h-2.5 fill-current" />
                                  <span>Stop Voice</span>
                                  <span className="inline-flex items-end gap-[2px] h-2.5 ml-0.5">
                                    <span className="w-[2px] h-1.5 bg-[#D6B36A] animate-pulse" />
                                    <span className="w-[2px] h-2.5 bg-[#168BFF] animate-pulse [animation-delay:120ms]" />
                                    <span className="w-[2px] h-1 bg-[#793CFF] animate-pulse [animation-delay:240ms]" />
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3" />
                                  <span>Listen</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                );
              })}
              {lastFailedText && !loading && (
                <button
                  type="button"
                  onClick={() => void sendMessage(lastFailedText)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[#1769D2] dark:text-[#4DA6FF] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Retry last message
                </button>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Voice & Website Control Chips */}
            <div className="px-3 py-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#081026] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendMessage(q.text)}
                  className="px-2.5 py-1 rounded-full text-[10px] font-medium whitespace-nowrap shrink-0 border border-slate-200 dark:border-white/15 hover:border-[#168BFF] hover:text-[#168BFF] text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {(voiceNote || voiceError) && (
              <div className="px-3 py-1 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300">
                {voiceError || voiceNote}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-2.5 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] flex gap-2"
            >
              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label={listening ? 'Listening...' : 'Speak to Ananya'}
                title="Speak in English, Hindi, or Hinglish"
                className={`px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                  listening
                    ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                    : 'bg-slate-50 dark:bg-[#050816] border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#168BFF]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask features, deploy, or say category..."
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message to AI assistant"
                className="px-3 py-2 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#793CFF] text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Human Support Handoff Footer */}
            <div className="px-3 py-2 bg-[#F3F6FC] dark:bg-[#050816] border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-2">
                <a
                  href={buildWhatsAppUrl('Hello! I need personal help with NEXTRA AI website booking.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                >
                  <MessageCircle className="w-3 h-3" /> WhatsApp
                </a>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <a
                  href={`tel:+${BRAND.whatsappIntl}`}
                  className="inline-flex items-center gap-1 text-[#1769D2] dark:text-[#4DA6FF] font-semibold hover:underline"
                >
                  <Phone className="w-3 h-3" /> Call
                </a>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setOpen(false);
                    onOpenHumanChat();
                  }}
                  className="inline-flex items-center gap-1 text-[#B58B40] dark:text-[#D6B36A] font-semibold hover:underline cursor-pointer"
                >
                  <Headphones className="w-3 h-3" /> Live Owner
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigate('demos');
                }}
                className="text-slate-500 hover:underline cursor-pointer"
              >
                Demos
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
