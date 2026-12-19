import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChatTeardropText,
  PaperPlaneTilt,
  PhoneCall,
  ArrowsOutSimple,
  ArrowsInSimple,
  ArrowClockwise,
  X,
  Bell,
  CheckCircle,
  Spinner,
} from '@phosphor-icons/react';
import { fetchChatbotConfig, sendChatMessage, submitLead } from '../services/api';
import { ENQUIRY_SERVICES } from './EnquiryFormShared';

const INITIAL_GREETING = {
  id: 'welcome-msg',
  role: 'assistant',
  content:
    "Hi! I'm Advait AI — your Advait Digital assistant.\nAsk me in English, Hindi, or Marathi about WhatsApp Business API, Bulk SMS, Election SMS, RCS Messaging, Voice Calls, Websites, or Pricing.",
  time: formatTime(new Date()),
};

const QUICK_PROMPTS = [
  'WhatsApp API & pricing',
  'Bulk SMS & Election SMS',
  'RCS rich messaging',
  'Book a free demo',
];

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();
}

function cleanDisplayMessage(raw = '') {
  return String(raw || '')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/gs, '$1')
    .replace(/__(.*?)__/gs, '$1')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '');
}

export default function ChatbotWidget() {
  const [enabled, setEnabled] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastDismissed, setToastDismissed] = useState(false);
  const [messages, setMessages] = useState([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showQuickChips, setShowQuickChips] = useState(true);

  // Inline lead capture state inside chat
  const [showLeadCard, setShowLeadCard] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [leadForm, setLeadForm] = useState({
    name: '',
    phone: '',
    service: 'whatsapp_marketing',
  });
  const [leadError, setLeadError] = useState('');
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);

  const messagesEndRef = useRef(null);
  const hasAutoOpenedRef = useRef(false);

  useEffect(() => {
    fetchChatbotConfig().then((cfg) => {
      if (cfg && cfg.enabled === false) {
        setEnabled(false);
      }
    });
  }, []);

  // On load: auto-open smoothly on desktop (>= 768px); on mobile (< 768px), show only the small greeting popup
  useEffect(() => {
    if (!enabled || hasAutoOpenedRef.current) return;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const delay = isMobile ? 350 : 800;
    const timer = setTimeout(() => {
      hasAutoOpenedRef.current = true;
      if (isMobile) {
        if (!toastDismissed) {
          setShowToast(true);
        }
      } else {
        setIsOpen(true);
        setShowToast(false);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [enabled, toastDismissed]);

  // Lock background scroll only when full-screen mobile chat is open
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || window.innerWidth >= 768) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, showLeadCard, isOpen]);

  if (!enabled) return null;

  const handleOpen = () => {
    setIsOpen(true);
    setShowToast(false);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (!toastDismissed) {
      setTimeout(() => {
        setShowToast(true);
      }, 350);
    }
  };

  const handleDismissToast = (e) => {
    e.stopPropagation();
    setShowToast(false);
    setToastDismissed(true);
  };

  const handleReset = () => {
    setMessages([{ ...INITIAL_GREETING, time: formatTime(new Date()) }]);
    setShowQuickChips(true);
    setShowLeadCard(false);
    setLeadSubmitted(false);
    setLeadError('');
    setInput('');
  };

  const sendMessage = async (textToSend) => {
    const clean = String(textToSend || '').trim();
    if (!clean || isSending) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: clean,
      time: formatTime(new Date()),
    };

    const nextHistory = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setShowQuickChips(false);

    if (/^book a free demo$/i.test(clean)) {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          content: 'Sure! Share your name, mobile number, and service below — our specialist will call you shortly.',
          time: formatTime(new Date()),
        },
      ]);
      setLeadSubmitted(false);
      setShowLeadCard(true);
      return;
    }

    setIsSending(true);
    try {
      const data = await sendChatMessage({
        message: clean,
        history: nextHistory.slice(1, -1),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          time: formatTime(new Date()),
          canBookDemo: Boolean(data.suggestLeadCapture),
        },
      ]);
    } catch (err) {
      const friendlyError =
        !err?.message || /failed to fetch|networkerror/i.test(err.message)
          ? 'Sorry, I had trouble connecting right now. Please try again, call +91 82829 82829, or request a callback below.'
          : err.message;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: friendlyError,
          time: formatTime(new Date()),
          canBookDemo: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    const name = leadForm.name.trim();
    const phone = leadForm.phone.replace(/\D/g, '');
    if (!name) {
      setLeadError('Please enter your name');
      return;
    }
    if (phone.length < 10) {
      setLeadError('Enter a valid 10-digit mobile number');
      return;
    }

    const serviceLabel =
      ENQUIRY_SERVICES.find((s) => s.value === leadForm.service)?.label || 'WhatsApp Marketing Services';

    setLeadError('');
    setIsSubmittingLead(true);
    try {
      await submitLead({
        name,
        phone: phone.slice(-10),
        email: 'Not provided',
        service: serviceLabel,
        message: 'Callback requested inside Advait AI Chatbot',
        sourceForm: 'Advait AI Chatbot',
      });
      setLeadSubmitted(true);
      setShowLeadCard(false);
      setLeadForm({ name: '', phone: '', service: 'whatsapp_marketing' });
      setMessages((prev) => [
        ...prev,
        {
          id: `lead-ok-${Date.now()}`,
          role: 'assistant',
          content: `Thank you, ${name}! Your callback request for ${serviceLabel} is confirmed. Our team will contact you on ${phone.slice(-10)} shortly.`,
          time: formatTime(new Date()),
        },
      ]);
    } catch (err) {
      setLeadError(err.message || 'Could not submit right now. Please try again.');
    } finally {
      setIsSubmittingLead(false);
    }
  };

  return (
    <div className="fixed bottom-[4.5rem] right-3.5 md:bottom-6 md:right-6 z-[1100] flex flex-col items-end">
      {/* Open Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24, mass: 0.9 }}
            style={{ transformOrigin: 'bottom right' }}
            className={`fixed inset-0 z-[1200] flex flex-col bg-white overflow-hidden md:static md:mb-3 md:rounded-2xl md:border md:border-neutral-200/90 md:shadow-[0_24px_65px_-12px_rgba(24,22,20,0.34)] ${
              isExpanded
                ? 'md:w-[450px] md:h-[76vh] md:max-h-[600px]'
                : 'md:w-[375px] md:h-[68vh] md:max-h-[520px]'
            }`}
          >
            {/* Black Header Bar (Advait Digital Theme) */}
            <div className="bg-[#1c191a] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src="/favicon.png"
                    alt="Advait AI"
                    className="w-9 h-9 rounded-xl object-cover bg-white border border-white/15"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#1c191a]" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold leading-tight tracking-tight truncate">
                    Advait <span className="text-[#f36308]">AI</span>
                  </h4>
                  <p className="text-[11px] text-white/65 font-medium truncate">
                    Messaging &amp; Digital Assistant
                  </p>
                </div>
              </div>

              {/* Header Controls matching shop.advaitteleservices */}
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href="tel:+918282982829"
                  className="p-1.5 rounded-lg text-white/75 hover:text-[#f36308] hover:bg-white/10 transition-colors"
                  title="Call Sales (+91 82829 82829)"
                  aria-label="Call Sales"
                >
                  <PhoneCall size={17} />
                </a>
                <button
                  type="button"
                  onClick={() => setIsExpanded((v) => !v)}
                  className="hidden md:inline-flex p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title={isExpanded ? 'Compact size' : 'Expand chat'}
                  aria-label={isExpanded ? 'Compact chat window' : 'Expand chat window'}
                >
                  {isExpanded ? <ArrowsInSimple size={17} /> : <ArrowsOutSimple size={17} />}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Start new conversation"
                  aria-label="Reset conversation"
                >
                  <ArrowClockwise size={17} />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-[#f36308] transition-colors cursor-pointer"
                  title="Close chat"
                  aria-label="Close chat"
                >
                  <X size={17} weight="bold" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 min-h-0 overflow-y-auto bg-[#fbfbf7] px-3.5 py-4 space-y-3.5">
              {/* Today Pill */}
              <div className="flex justify-center">
                <span className="px-3 py-0.5 rounded-full bg-white border border-neutral-200/80 text-[11px] font-medium text-neutral-500 shadow-2xs">
                  Today
                </span>
              </div>

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div className={`flex items-end gap-2 max-w-[88%] ${isUser ? 'flex-row-reverse' : ''}`}>
                      {!isUser && (
                        <img
                          src="/favicon.png"
                          alt="Advait AI"
                          className="w-6 h-6 rounded-lg object-cover border border-neutral-200 shrink-0 mb-0.5"
                        />
                      )}
                      <div
                        className={`px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                          isUser
                            ? 'bg-[#f36308] text-white rounded-2xl rounded-br-xs shadow-sm font-medium'
                            : 'bg-white text-[#2c2927] border border-neutral-200/80 rounded-2xl rounded-bl-xs shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)]'
                        }`}
                      >
                        {isUser ? msg.content : cleanDisplayMessage(msg.content)}
                      </div>
                    </div>

                    <span className={`text-[10px] text-neutral-400 mt-1 ${isUser ? 'pr-1' : 'pl-8'}`}>
                      {msg.time}
                    </span>

                    {msg.canBookDemo && !showLeadCard && !leadSubmitted && (
                      <button
                        type="button"
                        onClick={() => setShowLeadCard(true)}
                        className="ml-8 mt-1.5 px-3 py-1.5 rounded-lg bg-[#1c191a] hover:bg-[#f36308] text-white text-[11px] font-semibold transition-colors cursor-pointer shadow-xs"
                      >
                        Book Free Demo / Callback &rarr;
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Quick Prompts below initial greeting */}
              {showQuickChips && (
                <div className="pl-8 flex flex-wrap gap-2 pt-0.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs font-medium text-[#2c2927] hover:border-[#f36308] hover:text-[#f36308] hover:bg-orange-50/40 transition-colors cursor-pointer shadow-2xs text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Inline Callback / Demo Capture Card */}
              {showLeadCard && (
                <div className="ml-8 bg-white rounded-xl border border-neutral-200/90 p-3.5 shadow-sm space-y-2.5 max-w-[90%]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1c191a]">Request Free Callback</span>
                    <button
                      type="button"
                      onClick={() => setShowLeadCard(false)}
                      className="text-neutral-400 hover:text-[#1c191a] cursor-pointer"
                      aria-label="Close callback form"
                    >
                      <X size={14} weight="bold" />
                    </button>
                  </div>
                  <form onSubmit={handleLeadSubmit} className="space-y-2">
                    <input
                      type="text"
                      placeholder="Your full name *"
                      value={leadForm.name}
                      onChange={(e) => setLeadForm((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-xs text-[#2c2927] focus:outline-none focus:border-[#f36308]"
                    />
                    <input
                      type="tel"
                      placeholder="10-digit mobile number *"
                      maxLength={10}
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-xs text-[#2c2927] focus:outline-none focus:border-[#f36308]"
                    />
                    <select
                      value={leadForm.service}
                      onChange={(e) => setLeadForm((p) => ({ ...p, service: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 text-xs text-[#2c2927] bg-white focus:outline-none focus:border-[#f36308]"
                    >
                      {ENQUIRY_SERVICES.map((srv) => (
                        <option key={srv.value} value={srv.value}>
                          {srv.label}
                        </option>
                      ))}
                    </select>
                    {leadError && <p className="text-[11px] text-[#f36308] font-medium">{leadError}</p>}
                    <button
                      type="submit"
                      disabled={isSubmittingLead}
                      className="w-full py-2 rounded-lg bg-[#f36308] hover:bg-[#1c191a] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      {isSubmittingLead ? (
                        <>
                          <Spinner size={14} className="animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle size={14} weight="bold" />
                          <span>Confirm Callback</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* Typing Indicator */}
              {isSending && (
                <div className="flex items-end gap-2">
                  <img
                    src="/favicon.png"
                    alt="Advait AI"
                    className="w-6 h-6 rounded-lg object-cover border border-neutral-200 shrink-0"
                  />
                  <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-xs bg-white border border-neutral-200/80 shadow-2xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f36308] animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f36308] animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f36308] animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Input Bar */}
            <form
              onSubmit={handleSubmit}
              className="bg-white border-t border-neutral-200/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about WhatsApp API, SMS, pricing..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs sm:text-sm text-[#2c2927] placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-[#f36308] transition-colors"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="w-10 h-10 rounded-xl bg-[#f36308] hover:bg-[#1c191a] disabled:bg-neutral-300 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-xs"
                aria-label="Send message"
              >
                <PaperPlaneTilt size={17} weight="bold" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Greeting Toast Bubble (when closed) */}
      <AnimatePresence>
        {!isOpen && showToast && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            onClick={handleOpen}
            className="relative mb-3 bg-white border border-neutral-200/80 rounded-xl px-4 py-3 shadow-[0_14px_34px_-8px_rgba(24,22,20,0.18)] cursor-pointer min-w-[185px] max-w-[230px] group hover:border-[#f36308]/40 transition-colors"
          >
            <button
              type="button"
              onClick={handleDismissToast}
              className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-white border border-neutral-200 text-neutral-500 hover:bg-[#1c191a] hover:text-white flex items-center justify-center shadow-sm cursor-pointer transition-colors"
              aria-label="Dismiss greeting"
            >
              <X size={12} weight="bold" />
            </button>
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#1c191a] leading-snug">
              <Bell size={15} weight="regular" className="text-[#f36308] shrink-0" />
              <span>Advait AI</span>
            </div>
            <p className="text-[12px] text-neutral-500 font-medium mt-1 leading-snug">
              Hi, I am Advait AI
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Advait AI Launcher Pill (Black + White + Orange) */}
      {!isOpen && (
        <motion.button
          type="button"
          onClick={handleOpen}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="bg-[#1c191a] hover:bg-[#2c2927] text-white px-4 py-2.5 rounded-xl shadow-[0_12px_28px_-6px_rgba(24,22,20,0.4)] border border-white/10 flex items-center gap-2.5 cursor-pointer group transition-colors duration-200"
          aria-label="Open Advait AI Chatbot"
        >
          <span className="relative flex items-center justify-center">
            <ChatTeardropText size={20} weight="fill" className="text-[#f36308]" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-[#1c191a]" />
          </span>
          <span className="text-xs sm:text-sm font-bold tracking-tight">Advait AI</span>
        </motion.button>
      )}
    </div>
  );
}
