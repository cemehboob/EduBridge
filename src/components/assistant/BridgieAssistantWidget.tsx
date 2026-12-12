import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Sparkles,
  Trash2,
  Compass,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Star,
  MessageSquareHeart,
  ExternalLink,
  History,
  BookOpen,
  Loader2,
  Minimize2
} from 'lucide-react';
import { apiService } from '../../services/apiService';

export interface AssistantNavTarget {
  routeKey: string;
  label: string;
  description?: string;
  portal?: string;
  studentTab?: string;
  adminTab?: string;
  modal?: string;
}

export interface AssistantPageContext {
  portal: string;
  tab?: string;
  pageTitle: string;
  moduleName: string;
  isPublic: boolean;
}

const UNANSWERED_FALLBACK_MESSAGE =
  'Sorry, I could not answer this question at this time. Please share your feedback through the Feedback section so we can improve EduBridge.';

interface ChatTurn {
  id: string;
  senderType: 'user' | 'assistant';
  content: string;
  citations?: Array<{ docName: string; sectionTitle: string; moduleName: string; score: number }>;
  navLinks?: AssistantNavTarget[];
  modelUsed?: string;
  providerUsed?: string;
  unansweredLogged?: boolean;
  helpfulRated?: 'yes' | 'partially' | 'no' | null;
  createdAt: string;
}

interface Props {
  isAuthenticated: boolean;
  userRole: string;
  pageContext: AssistantPageContext;
  onNavigate: (target: AssistantNavTarget) => void;
  onOpenFeedbackModal: () => void;
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = String(text || '').split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) =>
          part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
            <strong key={pIdx} className="font-bold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={pIdx}>{part}</React.Fragment>
          )
        )}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const BridgieAssistantWidget: React.FC<Props> = ({
  isAuthenticated,
  userRole,
  pageContext,
  onNavigate,
  onOpenFeedbackModal
}) => {
  const [configLoading, setConfigLoading] = useState(true);
  const [visible, setVisible] = useState(true);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ pointerId: null, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });
  const [launcherPos, setLauncherPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_bridgie_pos') : null;
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return { x: parsed.x, y: parsed.y };
      }
    } catch {}
    return null;
  });

  const clampLauncherPos = (x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y };
    const rect = launcherRef.current?.getBoundingClientRect();
    const w = rect?.width || 64;
    const h = rect?.height || 64;
    const bottomReserve = window.innerWidth < 1024 ? 84 : 16;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - bottomReserve);
    return {
      x: Math.min(Math.max(8, x), maxX),
      y: Math.min(Math.max(8, y), maxY)
    };
  };

  useEffect(() => {
    const handleResize = () => {
      setLauncherPos((prev) => (prev ? clampLauncherPos(prev.x, prev.y) : null));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLauncherPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleLauncherPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 6) {
      st.moved = true;
      setIsDragging(true);
    }
    if (st.moved) {
      const next = clampLauncherPos(st.origX + dx, st.origY + dy);
      setLauncherPos(next);
    }
  };

  const handleLauncherPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    st.pointerId = null;
    if (st.moved) {
      setIsDragging(false);
      setLauncherPos((curr) => {
        if (curr) {
          try {
            localStorage.setItem('edubridge_bridgie_pos', JSON.stringify(curr));
          } catch {}
        }
        return curr;
      });
    } else {
      setIsOpen(true);
    }
  };
  const [config, setConfig] = useState<{
    displayName: string;
    shortName: string;
    description: string;
    welcomeMessage: string;
    avatarUrl: string;
    historyEnabled: boolean;
    feedbackPromptEnabled: boolean;
    ratingStyle: 'numeric_10' | 'stars_5' | 'both';
    supportContact: string;
  }>({
    displayName: 'Bridgie',
    shortName: 'Bridgie',
    description: 'Your EduBridge Learning Assistant',
    welcomeMessage:
      "Hello! I'm Bridgie, your EduBridge Learning Assistant. I can help you understand how to use EduBridge, guide you through its features, answer your questions, and help you resolve common problems.\n\nHow can I help you today?",
    avatarUrl: '/assets/bridgie-mascot.jpg',
    historyEnabled: true,
    feedbackPromptEnabled: true,
    ratingStyle: 'both',
    supportContact: ''
  });
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [conversations, setConversations] = useState<any[]>([]);

  // Feedback & Application Effectiveness panel
  const [showFeedbackPanel, setShowFeedbackPanel] = useState(false);
  const [effScore, setEffScore] = useState<number | null>(8);
  const [effStars, setEffStars] = useState<number>(5);
  const [botHelpfulness, setBotHelpfulness] = useState<'yes' | 'partially' | 'no' | null>('yes');
  const [botStars, setBotStars] = useState<number>(5);
  const [fbComments, setFbComments] = useState('');
  const [fbSaving, setFbSaving] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadConfig = async () => {
    try {
      const res = await apiService.virtualAssistant.getConfig();
      if (res?.success && res.config) {
        setVisible(Boolean(res.visible));
        setConfig({
          displayName: res.config.displayName || 'Bridgie',
          shortName: res.config.shortName || res.config.displayName || 'Bridgie',
          description: res.config.description || 'Your EduBridge Learning Assistant',
          welcomeMessage: res.config.welcomeMessage || config.welcomeMessage,
          avatarUrl: res.config.avatarUrl || '/assets/bridgie-mascot.jpg',
          historyEnabled: res.config.historyEnabled !== false,
          feedbackPromptEnabled: res.config.feedbackPromptEnabled !== false,
          ratingStyle: res.config.ratingStyle || 'both',
          supportContact: res.config.supportContact || ''
        });
        setSuggestedQuestions(Array.isArray(res.suggestedQuestions) ? res.suggestedQuestions : []);
      }
    } catch {
      // Keep graceful default if offline
    } finally {
      setConfigLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
    const onUpdated = () => {
      loadConfig();
    };
    window.addEventListener('edubridge-va-config-updated', onUpdated);
    return () => window.removeEventListener('edubridge-va-config-updated', onUpdated);
  }, [isAuthenticated, userRole]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, showFeedbackPanel]);

  const sendMessage = async (text: string, explainPage = false) => {
    const trimmed = text.trim();
    if ((!trimmed && !explainPage) || sending) return;
    const displayUserText = explainPage ? `Explain this page (${pageContext.pageTitle})` : trimmed;
    const tempUserId = `u_${Date.now()}`;
    setMessages(prev => [
      ...prev,
      { id: tempUserId, senderType: 'user', content: displayUserText, createdAt: new Date().toISOString() }
    ]);
    setInput('');
    setSending(true);
    setShowHistory(false);
    try {
      const res = await apiService.virtualAssistant.chat({
        message: displayUserText,
        conversationId,
        pageContext,
        explainPage
      });
      if (res?.success) {
        if (res.conversationId) setConversationId(res.conversationId);
        const isUnanswered = Boolean(
          res.unansweredLogged || String(res.reply || '').trim() === UNANSWERED_FALLBACK_MESSAGE
        );
        setMessages(prev => [
          ...prev,
          {
            id: res.messageId || `b_${Date.now()}`,
            senderType: 'assistant',
            content: isUnanswered ? UNANSWERED_FALLBACK_MESSAGE : res.reply || UNANSWERED_FALLBACK_MESSAGE,
            citations: isUnanswered ? [] : res.citations || [],
            navLinks: isUnanswered
              ? [{ routeKey: 'modal:feedback', label: 'Open Feedback Section', modal: 'feedback' }]
              : res.navLinks || [],
            modelUsed: isUnanswered ? undefined : res.modelUsed,
            providerUsed: isUnanswered ? undefined : res.providerUsed,
            unansweredLogged: isUnanswered,
            createdAt: new Date().toISOString()
          }
        ]);
      } else {
        setMessages(prev => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            senderType: 'assistant',
            content: UNANSWERED_FALLBACK_MESSAGE,
            citations: [],
            navLinks: [{ routeKey: 'modal:feedback', label: 'Open Feedback Section', modal: 'feedback' }],
            unansweredLogged: true,
            createdAt: new Date().toISOString()
          }
        ]);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          senderType: 'assistant',
          content: UNANSWERED_FALLBACK_MESSAGE,
          citations: [],
          navLinks: [{ routeKey: 'modal:feedback', label: 'Open Feedback Section', modal: 'feedback' }],
          unansweredLogged: true,
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleQuickHelpful = async (msg: ChatTurn, rating: 'yes' | 'partially' | 'no') => {
    setMessages(prev => prev.map(m => (m.id === msg.id ? { ...m, helpfulRated: rating } : m)));
    try {
      await apiService.virtualAssistant.submitFeedback({
        feedbackCategory: 'chatbot_helpfulness',
        chatbotHelpfulness: rating,
        relatedModule: pageContext.moduleName,
        conversationId,
        messageId: msg.id,
        alsoCreateTicket: false
      });
    } catch {}
    if (rating === 'no' || rating === 'partially') {
      setBotHelpfulness(rating);
      setShowFeedbackPanel(true);
    }
  };

  const handleSubmitFullFeedback = async () => {
    setFbSaving(true);
    setFbNotice(null);
    try {
      await apiService.virtualAssistant.submitFeedback({
        feedbackCategory: 'both',
        appEffectivenessScore: config.ratingStyle === 'stars_5' ? null : effScore,
        appEffectivenessStars: config.ratingStyle === 'numeric_10' ? null : effStars,
        ratingType: config.ratingStyle,
        chatbotHelpfulness: botHelpfulness,
        chatbotStarRating: botStars,
        comments: fbComments.trim(),
        relatedModule: pageContext.moduleName,
        conversationId,
        alsoCreateTicket: Boolean(fbComments.trim())
      });
      setFbNotice('Thank you! Your EduBridge effectiveness & assistant feedback has been saved.');
      setFbComments('');
      setTimeout(() => {
        setShowFeedbackPanel(false);
        setFbNotice(null);
      }, 1800);
    } catch (err: any) {
      setFbNotice(err?.message || 'Failed to save feedback.');
    } finally {
      setFbSaving(false);
    }
  };

  const loadHistory = async () => {
    if (!isAuthenticated) return;
    setShowHistory(prev => !prev);
    try {
      const res = await apiService.virtualAssistant.getConversations();
      if (res?.success) setConversations(res.conversations || []);
    } catch {}
  };

  const openPastConversation = async (convId: string) => {
    try {
      const res = await apiService.virtualAssistant.getConversationMessages(convId);
      if (res?.success) {
        setConversationId(convId);
        setMessages(res.messages || []);
        setShowHistory(false);
      }
    } catch {}
  };

  if (configLoading || !visible) return null;

  return (
    <>
      {/* Floating Draggable Owl Mascot Launcher */}
      {!isOpen && (
        <button
          ref={launcherRef}
          type="button"
          onPointerDown={handleLauncherPointerDown}
          onPointerMove={handleLauncherPointerMove}
          onPointerUp={handleLauncherPointerUp}
          onPointerCancel={handleLauncherPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
          style={
            launcherPos
              ? { left: `${launcherPos.x}px`, top: `${launcherPos.y}px`, right: 'auto', bottom: 'auto' }
              : undefined
          }
          aria-label={`Open ${config.displayName} Virtual Assistant (drag to move)`}
          title={`Tap to ask ${config.shortName} • Drag anywhere to move`}
          className={`fixed ${
            launcherPos ? '' : 'bottom-[calc(env(safe-area-inset-bottom,0px)+5.25rem)] right-4 lg:bottom-5 lg:right-5'
          } z-40 touch-none select-none group flex items-center gap-2 sm:gap-2.5 p-1.5 sm:pl-2 sm:pr-4 sm:py-2 rounded-full bg-white border-2 ${
            isDragging ? 'border-indigo-500 scale-105 shadow-2xl cursor-grabbing' : 'border-indigo-200 shadow-xl hover:shadow-2xl hover:border-indigo-400 cursor-grab'
          } transition-shadow`}
        >
          <div className="relative w-12 h-12 rounded-full overflow-hidden ring-2 ring-indigo-500/30 bg-indigo-50 shrink-0 pointer-events-none">
            <img
              src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
              alt={config.displayName}
              draggable={false}
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
          </div>
          <div className="text-left hidden sm:block pointer-events-none">
            <div className="text-sm font-extrabold text-slate-900 leading-tight flex items-center gap-1">
              <span>{config.shortName}</span>
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="text-[11px] font-semibold text-indigo-600 leading-tight">
              Ask {config.shortName}
            </div>
          </div>
        </button>
      )}

      {/* Responsive Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={`${config.displayName} Virtual Assistant`}
          className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] right-4 lg:bottom-4 lg:right-4 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[75vh] lg:max-h-[84vh] h-[640px] bg-white rounded-3xl shadow-2xl border border-indigo-200/80 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full overflow-hidden bg-white ring-2 ring-white/60 shrink-0">
                <img
                  src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
                  alt={config.displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm truncate flex items-center gap-1.5">
                  <span>{config.displayName}</span>
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-white/20 font-bold uppercase">
                    {userRole || 'visitor'}
                  </span>
                </div>
                <div className="text-[11px] text-indigo-100 truncate">{config.description}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && config.historyEnabled && (
                <button
                  type="button"
                  onClick={loadHistory}
                  title="Conversation History"
                  className="p-1.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
                >
                  <History className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFeedbackPanel(prev => !prev)}
                title="Rate EduBridge & Submit Feedback"
                className="p-1.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
              >
                <MessageSquareHeart className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setConversationId(null);
                  setShowFeedbackPanel(false);
                }}
                title="Clear Conversation"
                className="p-1.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize"
                className="p-1.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close"
                className="p-1.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Contextual Action Bar */}
          <div className="px-3 py-2 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-1.5 text-slate-600 truncate">
              <Compass className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate font-semibold">{pageContext.pageTitle}</span>
            </div>
            <button
              type="button"
              disabled={sending}
              onClick={() => sendMessage('', true)}
              className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-600 hover:text-white transition shrink-0 cursor-pointer text-[11px]"
            >
              Explain This Page
            </button>
          </div>

          {/* Optional History Drawer */}
          {showHistory && (
            <div className="p-3 bg-slate-50 border-b border-slate-200 max-h-44 overflow-y-auto space-y-1.5 shrink-0">
              <div className="text-[11px] font-bold uppercase text-slate-500">Your Recent Conversations</div>
              {conversations.length === 0 ? (
                <div className="text-xs text-slate-500">No saved conversations yet.</div>
              ) : (
                conversations.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openPastConversation(c.id)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-xs flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold text-slate-800 truncate">{c.title || 'Conversation'}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">{String(c.lastActivityAt || '').slice(0, 10)}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Conversation Body */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/60">
            {/* Welcome Card */}
            {messages.length === 0 && (
              <div className="bg-white rounded-2xl p-4 border border-indigo-100 shadow-xs space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
                    alt={config.displayName}
                    className="w-12 h-12 rounded-2xl object-cover ring-2 ring-indigo-100 shrink-0"
                  />
                  <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {config.welcomeMessage}
                  </div>
                </div>
                {suggestedQuestions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">
                      Suggested for {userRole || 'visitor'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedQuestions.slice(0, 5).map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendMessage(q)}
                          className="text-left text-xs px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-medium border border-indigo-100 transition cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Chat Turns */}
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.senderType === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.senderType === 'assistant' && (
                  <img
                    src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
                    alt={config.displayName}
                    className="w-8 h-8 rounded-full object-cover ring-1 ring-indigo-200 shrink-0 mt-0.5"
                  />
                )}
                <div
                  className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    msg.senderType === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm space-y-2'
                  }`}
                >
                  <div className="leading-relaxed">
                    {msg.senderType === 'assistant' ? renderFormattedText(msg.content) : msg.content}
                  </div>

                  {/* Optional Feedback Section link for unanswered questions */}
                  {msg.senderType === 'assistant' && msg.unansweredLogged && (
                    <div className="pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onOpenFeedbackModal()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white font-bold text-[11px] border border-indigo-200 transition cursor-pointer"
                      >
                        <MessageSquareHeart className="w-3 h-3" />
                        <span>Feedback Section</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Verified Navigation Links (shown only for verified answers) */}
                  {msg.senderType === 'assistant' && !msg.unansweredLogged && msg.navLinks && msg.navLinks.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-100 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-indigo-600">Go to This Page</div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.navLinks.map(link => (
                          <button
                            key={link.routeKey}
                            type="button"
                            onClick={() => onNavigate(link)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white font-bold text-[11px] border border-indigo-200 transition cursor-pointer"
                          >
                            <span>{link.label}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* RAG Citations & Model Used (suppressed for unanswered fallback responses) */}
                  {msg.senderType === 'assistant' && !msg.unansweredLogged && (msg.citations?.length || msg.modelUsed) && (
                    <div className="pt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400">
                      {msg.citations && msg.citations.length > 0 && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <BookOpen className="w-3 h-3 text-indigo-400 shrink-0" />
                          <span className="truncate">{msg.citations[0].docName}</span>
                        </span>
                      )}
                      {msg.modelUsed && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">
                          {msg.modelUsed}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Inline Helpfulness Rating (suppressed for unanswered fallback responses) */}
                  {msg.senderType === 'assistant' && !msg.unansweredLogged && config.feedbackPromptEnabled && (
                    <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-500 font-medium">Was this answer helpful?</span>
                      <div className="flex items-center gap-1">
                        {(['yes', 'partially', 'no'] as const).map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => handleQuickHelpful(msg, val)}
                            className={`px-1.5 py-0.5 rounded-md font-bold capitalize flex items-center gap-0.5 cursor-pointer border transition ${
                              msg.helpfulRated === val
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50'
                            }`}
                          >
                            {val === 'yes' && <ThumbsUp className="w-2.5 h-2.5" />}
                            {val === 'partially' && <Minus className="w-2.5 h-2.5" />}
                            {val === 'no' && <ThumbsDown className="w-2.5 h-2.5" />}
                            <span>{val}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <img
                  src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
                  alt={config.displayName}
                  className="w-7 h-7 rounded-full object-cover"
                />
                <div className="bg-white border border-slate-200 rounded-2xl px-3 py-2 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                  <span>{config.shortName} is checking EduBridge documentation...</span>
                </div>
              </div>
            )}

            {/* Separate Application Effectiveness + Chatbot Feedback Panel */}
            {showFeedbackPanel && (
              <div className="bg-white rounded-2xl p-3.5 border-2 border-indigo-200 shadow-sm space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-slate-900">Rate EduBridge & {config.shortName}</div>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackPanel(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 1. Overall EduBridge Application Effectiveness */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">
                    How would you rate the overall effectiveness of EduBridge?
                  </div>
                  {(config.ratingStyle === 'numeric_10' || config.ratingStyle === 'both') && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>0 = Extremely Poor</span>
                        <span>5 = Average</span>
                        <span>10 = Excellent</span>
                      </div>
                      <div className="grid grid-cols-11 gap-1">
                        {Array.from({ length: 11 }, (_, n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setEffScore(n)}
                            className={`py-1 rounded-md text-[11px] font-bold cursor-pointer border transition ${
                              effScore === n
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(config.ratingStyle === 'stars_5' || config.ratingStyle === 'both') && (
                    <div className="flex items-center gap-1 pt-0.5">
                      <span className="text-[11px] text-slate-500 mr-1">App Stars:</span>
                      {[1, 2, 3, 4, 5].map(s => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setEffStars(s)}
                          className="cursor-pointer"
                          aria-label={`${s} stars`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              s <= effStars ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Separate Chatbot Helpfulness Rating */}
                <div className="space-y-1 pt-1 border-t border-slate-100">
                  <div className="font-bold text-slate-700">
                    {config.shortName} Response Helpfulness:
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1">
                      {(['yes', 'partially', 'no'] as const).map(v => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setBotHelpfulness(v)}
                          className={`px-2 py-1 rounded-lg capitalize font-bold text-[11px] cursor-pointer border ${
                            botHelpfulness === v
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map(s => (
                        <button key={s} type="button" onClick={() => setBotStars(s)} className="cursor-pointer">
                          <Star
                            className={`w-3.5 h-3.5 ${
                              s <= botStars ? 'text-indigo-500 fill-indigo-500' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={fbComments}
                  onChange={e => setFbComments(e.target.value)}
                  placeholder="Optional comments or improvement suggestions..."
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />

                {fbNotice && (
                  <div className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
                    {fbNotice}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onOpenFeedbackModal();
                    }}
                    className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Open EduBridge Feedback Form
                  </button>
                  <button
                    type="button"
                    disabled={fbSaving}
                    onClick={handleSubmitFullFeedback}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {fbSaving ? 'Saving...' : 'Submit Feedback'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <form
            onSubmit={e => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={`Ask ${config.shortName} anything about EduBridge...`}
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
