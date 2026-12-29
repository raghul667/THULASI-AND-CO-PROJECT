import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Flag,
  IndianRupee,
  Layers,
  MessageSquarePlus,
  Send,
  ShoppingCart,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock, Spinner } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

export function CustomerAiAssistantPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();
  const chatEndRef = useRef(null);

  const [activeMode, setActiveMode] = useState('chat'); // 'chat' | 'recommend' | 'budget'
  const [config, setConfig] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);

  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);

  // Feedback modal / inline comment state per messageId
  const [feedbackOpenId, setFeedbackOpenId] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Recommender state
  const [recForm, setRecForm] = useState({
    constructionType: 'Residential',
    builtUpAreaSqFt: '1500',
    floors: '2',
    quality: 'Standard',
    category: 'All',
    budget: '',
  });
  const [recData, setRecData] = useState(null);
  const [recLoading, setRecLoading] = useState(false);

  // Budget Planner state
  const [budgetForm, setBudgetForm] = useState({
    projectType: 'Residential',
    builtUpAreaSqFt: '1500',
    floors: '2',
    quality: 'Standard',
    minBudget: '500000',
    maxBudget: '1200000',
  });
  const [budgetData, setBudgetData] = useState(null);
  const [budgetLoading, setBudgetLoading] = useState(false);

  const loadInitial = useCallback(async () => {
    setLoadingInit(true);
    try {
      const [cfgRes, convRes] = await Promise.all([
        customerAPI.getAiConfig(),
        customerAPI.getAiConversations(),
      ]);
      const cfg = cfgRes.data;
      const convList = convRes.data?.conversations || [];
      setConfig(cfg);
      setConversations(convList);
      if (convList[0]) {
        setActiveConv(convList[0]);
      }
    } catch (err) {
      toast.error(err.message, 'AI Assistant Unavailable');
    } finally {
      setLoadingInit(false);
    }
  }, [toast]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (chatEndRef.current && activeMode === 'chat') {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConv?.messages?.length, activeMode]);

  const handleStartNewConversation = async () => {
    try {
      const res = await customerAPI.createAiConversation('New Construction Consultation');
      const created = res.data?.conversation;
      if (created) {
        setConversations((prev) => [created, ...prev]);
        setActiveConv(created);
        setActiveMode('chat');
      }
    } catch (err) {
      toast.error(err.message, 'Could Not Start Chat');
    }
  };

  const handleSelectConversation = async (conv) => {
    setActiveMode('chat');
    try {
      const res = await customerAPI.getAiConversationById(conv._id);
      if (res.data?.conversation) {
        setActiveConv(res.data.conversation);
      }
    } catch {
      setActiveConv(conv);
    }
  };

  const handleSendMessage = async (textOverride = null) => {
    const text = String(textOverride ?? messageInput).trim();
    if (!text || sending) return;
    if (!textOverride) setMessageInput('');
    setSending(true);

    try {
      const res = await customerAPI.sendAiChat({
        conversationId: activeConv?._id || undefined,
        message: text,
      });
      const updatedConv = res.data?.conversation;
      if (updatedConv) {
        setActiveConv(updatedConv);
        setConversations((prev) => {
          const exists = prev.some((c) => c._id === updatedConv._id);
          return exists
            ? [updatedConv, ...prev.filter((c) => c._id !== updatedConv._id)]
            : [updatedConv, ...prev];
        });
      }
    } catch (err) {
      toast.error(err.message, 'Assistant Error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitFeedback = async (msg, rating, reportedIncorrect = false, comment = '') => {
    if (!activeConv?._id || !msg?.messageId) return;
    setSubmittingFeedback(true);
    try {
      const res = await customerAPI.submitAiFeedback({
        conversationId: activeConv._id,
        messageId: msg.messageId,
        rating,
        reportedIncorrect,
        comment,
      });
      toast.success(res.message, 'Feedback Recorded');
      setFeedbackOpenId('');
      setFeedbackComment('');
      setActiveConv((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.messageId === msg.messageId ? { ...m, feedback: res.data.feedback } : m
          ),
        };
      });
    } catch (err) {
      toast.error(err.message, 'Feedback Failed');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleRunRecommendations = async (e) => {
    e.preventDefault();
    setRecLoading(true);
    try {
      const res = await customerAPI.getAiRecommendations({
        constructionType: recForm.constructionType,
        builtUpAreaSqFt: Number(recForm.builtUpAreaSqFt),
        floors: Number(recForm.floors),
        quality: recForm.quality,
        category: recForm.category,
        budget: recForm.budget ? Number(recForm.budget) : null,
      });
      setRecData(res.data);
    } catch (err) {
      toast.error(err.message, 'Recommendation Failed');
    } finally {
      setRecLoading(false);
    }
  };

  const handleRunBudgetEstimate = async (e) => {
    e.preventDefault();
    setBudgetLoading(true);
    try {
      const res = await customerAPI.estimateAiBudget({
        projectType: budgetForm.projectType,
        builtUpAreaSqFt: Number(budgetForm.builtUpAreaSqFt),
        floors: Number(budgetForm.floors),
        quality: budgetForm.quality,
        minBudget: Number(budgetForm.minBudget) || 0,
        maxBudget: Number(budgetForm.maxBudget) || 0,
      });
      setBudgetData(res.data);
    } catch (err) {
      toast.error(err.message, 'Budget Estimation Failed');
    } finally {
      setBudgetLoading(false);
    }
  };

  const messagesToShow = activeConv?.messages?.length
    ? activeConv.messages
    : config?.welcomeMessage
      ? [
          {
            messageId: 'welcome',
            sender: 'bot',
            text: config.welcomeMessage,
            modeUsed: config.fallbackMode
              ? 'Catalog & FAQ Assistant (Fallback Mode)'
              : 'AI Model Connected',
          },
        ]
      : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      {/* Header & Status */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
              AI Construction Assistant
            </h1>
            {config && (
              <Badge tone={config.fallbackMode ? 'navy' : 'success'}>
                {config.fallbackMode
                  ? 'Catalog & FAQ Mode'
                  : 'AI Live Mode'}
              </Badge>
            )}
          </div>
        </div>

        {/* Workspace Mode Tabs */}
        <div className="inline-flex flex-wrap rounded-xl bg-white border border-concrete-200 p-1 gap-1 self-start">
          {[
            { key: 'chat', label: 'AI Chat', icon: Bot },
            { key: 'recommend', label: 'Smart Recommender', icon: Sparkles },
            { key: 'budget', label: 'Budget Planner', icon: IndianRupee },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveMode(tab.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  activeMode === tab.key
                    ? 'bg-navy-900 text-white'
                    : 'text-concrete-600 hover:bg-concrete-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Disclaimer */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Important Advisory:</strong>{' '}
          {config?.disclaimer ||
            'AI responses and recommendations use verified live MongoDB product pricing and stock where listed, and empirical estimates for material quantities. Never treat outputs as engineering-certified structural guarantees.'}
        </p>
      </div>

      {loadingInit ? (
        <SkeletonBlock className="h-96" />
      ) : config && !config.isEnabled ? (
        <Card className="py-16 text-center space-y-3">
          <Bot className="w-12 h-12 text-concrete-400 mx-auto" />
          <h2 className="text-xl font-extrabold text-navy-900">
            AI Assistant Temporarily Paused
          </h2>
          <p className="text-sm text-concrete-500 max-w-md mx-auto">
            Administrators have temporarily disabled the AI Construction Assistant. You can still browse live products and calculate BOQs in the Cost Estimator.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/customer/products">
              <Button variant="primary" size="sm">Browse Catalog</Button>
            </Link>
            <Link to="/customer/cost-estimator">
              <Button variant="gold" size="sm">Open Cost Estimator</Button>
            </Link>
          </div>
        </Card>
      ) : activeMode === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Conversation History Sidebar */}
          <Card className="lg:col-span-4 space-y-4 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-navy-900">
                Your Chat History ({conversations.length})
              </h2>
              <Button size="sm" variant="gold" leftIcon={MessageSquarePlus} onClick={handleStartNewConversation}>
                New Chat
              </Button>
            </div>

            <div className="space-y-2 max-h-64 lg:max-h-[460px] overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-concrete-500 py-6 text-center">
                  Start your first question or click &quot;New Chat&quot;.
                </p>
              ) : (
                conversations.map((c) => {
                  const isActive = activeConv?._id === c._id;
                  return (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => handleSelectConversation(c)}
                      className={`w-full text-left p-3 rounded-xl border transition-all text-xs ${
                        isActive
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-concrete-50 text-navy-900 border-concrete-200 hover:bg-concrete-100'
                      }`}
                    >
                      <p className="font-bold truncate">{c.title || 'Construction Consultation'}</p>
                      <div className="flex items-center justify-between mt-1 opacity-75 font-mono text-[10px]">
                        <span>{c.messages?.length || 0} msgs</span>
                        <span>{formatDateShort(c.updatedAt || c.createdAt)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-concrete-200 space-y-2 text-xs">
              <p className="font-bold text-navy-900">Quick Actions</p>
              <div className="grid grid-cols-2 gap-2">
                <Link to="/customer/cost-estimator">
                  <Button variant="outline" size="sm" className="w-full" leftIcon={Calculator}>
                    Cost Estimator
                  </Button>
                </Link>
                <Link to="/customer/products">
                  <Button variant="outline" size="sm" className="w-full" leftIcon={Layers}>
                    Products
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {/* Right: Active Conversational Thread */}
          <Card padding="p-0" className="lg:col-span-8 flex flex-col h-[720px] overflow-hidden">
            {/* Chat Window Header */}
            <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between border-b-2 border-gold-500">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#B58A4A] text-white flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-extrabold">
                    {activeConv?.title || "Srii Thulasi Trader's Construction Advisor"}
                  </p>
                  <p className="text-[11px] text-concrete-300">
                    Signed in as {user?.name} ({user?.customerId}) · Private Session
                  </p>
                </div>
              </div>
              <Badge tone="gold">{activeConv?.sessionId || 'Ready'}</Badge>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-concrete-50/70">
              {messagesToShow.map((msg, idx) => {
                const isCustomer = msg.sender === 'customer';
                return (
                  <div
                    key={msg.messageId || idx}
                    className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                        isCustomer
                          ? 'bg-navy-900 text-white rounded-br-sm'
                          : 'bg-white border border-concrete-200 text-navy-900 rounded-bl-sm'
                      }`}
                    >
                      {!isCustomer && msg.modeUsed && (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gold-700 mb-1">
                          {msg.modeUsed}
                        </p>
                      )}
                      <div className="whitespace-pre-line">{msg.text}</div>

                      {/* Embedded Live MongoDB Matched Catalog Product Cards */}
                      {!isCustomer && (msg.matchedProducts || []).length > 0 && (
                        <div className="mt-3 pt-3 border-t border-concrete-200 space-y-2">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-navy-900">
                            Live Verified Catalog Matches
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {msg.matchedProducts.map((p) => (
                              <div
                                key={p._id}
                                className="p-2.5 rounded-xl border border-concrete-200 bg-concrete-50 flex flex-col justify-between gap-2 text-xs"
                              >
                                <div className="flex items-start gap-2.5">
                                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-concrete-200 shrink-0">
                                    <SafeImage src={p.image} alt={p.name} iconClassName="w-5 h-5 text-gold-400" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="font-bold text-navy-900 line-clamp-2">{p.name}</p>
                                    <p className="font-mono text-[11px] text-concrete-500">
                                      {p.productId} · {formatCurrencyINR(p.effectivePrice)}/{p.unit}
                                      {p.effectiveDiscount > 0 ? ` (${p.effectiveDiscount}% off)` : ''}
                                    </p>
                                    <div className="mt-1">
                                      <Badge tone={STOCK_TONE[p.stockStatus] || 'neutral'}>
                                        {p.stockStatus} ({p.availableQuantity})
                                      </Badge>
                                    </div>
                                  </div>
                                </div>

                                {/* Out of stock same-category alternatives */}
                                {(p.alternatives || []).length > 0 && (
                                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                                    <strong>Available Alternative:</strong>{' '}
                                    {p.alternatives[0].name} ({formatCurrencyINR(p.alternatives[0].effectivePrice)}/{p.alternatives[0].unit})
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5 pt-1">
                                  <Link to={`/customer/products/${p._id}`} className="flex-1">
                                    <Button variant="outline" size="sm" className="w-full" leftIcon={ExternalLink}>
                                      Details
                                    </Button>
                                  </Link>
                                  {p.availableQuantity > 0 && (
                                    <Button
                                      variant="gold"
                                      size="sm"
                                      leftIcon={ShoppingCart}
                                      onClick={() => addToCart(p._id, 1)}
                                    >
                                      Add
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Embedded Saved BOQ Context Card */}
                      {!isCustomer && msg.boqSummary && (
                        <div className="mt-3 p-3 rounded-xl bg-navy-900/5 border border-navy-900/15 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-gold-700">
                              {msg.boqSummary.boqId} • {msg.boqSummary.status}
                            </span>
                            <span className="font-mono font-extrabold text-navy-900">
                              {formatCurrencyINR(msg.boqSummary.grandTotal)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Link to="/customer/cost-estimator">
                              <Button variant="primary" size="sm" leftIcon={Calculator}>
                                Open My BOQs &amp; Cost Estimator
                              </Button>
                            </Link>
                            {msg.boqSummary.convertedQuotationId && (
                              <Link to="/customer/quotations">
                                <Button variant="outline" size="sm">
                                  View Quote {msg.boqSummary.convertedQuotationId}
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Feedback controls for real saved bot replies */}
                      {!isCustomer && msg.messageId && msg.messageId !== 'welcome' && (
                        <div className="mt-3 pt-2 border-t border-concrete-100 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-concrete-500">
                            <span>Was this helpful?</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={submittingFeedback}
                                onClick={() => handleSubmitFeedback(msg, 'Helpful', false)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${
                                  msg.feedback?.rating === 'Helpful'
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                                    : 'border-concrete-200 hover:bg-concrete-100'
                                }`}
                              >
                                <ThumbsUp className="w-3 h-3" /> Helpful
                              </button>
                              <button
                                type="button"
                                disabled={submittingFeedback}
                                onClick={() => handleSubmitFeedback(msg, 'Not Helpful', false)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${
                                  msg.feedback?.rating === 'Not Helpful' && !msg.feedback?.reportedIncorrect
                                    ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                                    : 'border-concrete-200 hover:bg-concrete-100'
                                }`}
                              >
                                <ThumbsDown className="w-3 h-3" /> Not Helpful
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFeedbackOpenId(
                                    feedbackOpenId === msg.messageId ? '' : msg.messageId
                                  );
                                  setFeedbackComment('');
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${
                                  msg.feedback?.reportedIncorrect
                                    ? 'bg-red-50 border-red-300 text-red-700 font-bold'
                                    : 'border-concrete-200 hover:bg-red-50 hover:text-red-700'
                                }`}
                              >
                                <Flag className="w-3 h-3" /> Report Incorrect
                              </button>
                            </div>
                          </div>

                          {feedbackOpenId === msg.messageId && (
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={feedbackComment}
                                onChange={(e) => setFeedbackComment(e.target.value)}
                                placeholder="Tell us what looked wrong or unclear..."
                                className="flex-1 rounded-lg border border-concrete-300 px-2.5 py-1.5 text-xs"
                              />
                              <Button
                                size="sm"
                                variant="danger"
                                loading={submittingFeedback}
                                onClick={() =>
                                  handleSubmitFeedback(msg, 'Not Helpful', true, feedbackComment)
                                }
                              >
                                Submit Report
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="bg-white border border-concrete-200 rounded-2xl px-4 py-3 flex items-center gap-2 text-xs text-concrete-600 shadow-sm">
                    <Spinner size="sm" /> Checking live MongoDB catalog &amp; generating reply...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested Prompts */}
            {(config?.suggestedQuestions || []).length > 0 && (
              <div className="px-4 py-2.5 bg-white border-t border-concrete-200 flex gap-2 overflow-x-auto">
                {config.suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSendMessage(q)}
                    className="shrink-0 px-3 py-1 rounded-full bg-concrete-100 hover:bg-gold-100 text-navy-900 border border-concrete-200 text-[11px] font-semibold transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Message Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3.5 bg-white border-t border-concrete-200 flex gap-2.5"
            >
              <input
                type="text"
                maxLength={1000}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Ask about Cement prices, Steel alternatives, your BOQ, Order status, or construction stages..."
                className="flex-1 rounded-xl border border-concrete-300 px-4 py-2.5 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
              <Button type="submit" variant="gold" leftIcon={Send} loading={sending}>
                Ask AI
              </Button>
            </form>
          </Card>
        </div>
      ) : activeMode === 'recommend' ? (
        /* Smart Material Recommendations Mode */
        <div className="space-y-6">
          <Card>
            <form onSubmit={handleRunRecommendations} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase text-navy-900 mb-1">Type</label>
                  <select
                    value={recForm.constructionType}
                    onChange={(e) => setRecForm((p) => ({ ...p, constructionType: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold"
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
                <Input
                  label="Built-up Area (sq.ft)"
                  type="number"
                  min="100"
                  value={recForm.builtUpAreaSqFt}
                  onChange={(e) => setRecForm((p) => ({ ...p, builtUpAreaSqFt: e.target.value }))}
                  required
                />
                <Input
                  label="Floors"
                  type="number"
                  min="1"
                  max="50"
                  value={recForm.floors}
                  onChange={(e) => setRecForm((p) => ({ ...p, floors: e.target.value }))}
                  required
                />
                <div>
                  <label className="block text-xs font-bold uppercase text-navy-900 mb-1">Quality</label>
                  <select
                    value={recForm.quality}
                    onChange={(e) => setRecForm((p) => ({ ...p, quality: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Standard">Standard</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-navy-900 mb-1">Category</label>
                  <select
                    value={recForm.category}
                    onChange={(e) => setRecForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold"
                  >
                    <option value="All">All Material Categories</option>
                    {(config?.categories || []).map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Budget Cap (₹, Optional)"
                  type="number"
                  min="0"
                  value={recForm.budget}
                  onChange={(e) => setRecForm((p) => ({ ...p, budget: e.target.value }))}
                  placeholder="e.g. 800000"
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="gold" leftIcon={Sparkles} loading={recLoading}>
                  Generate Smart Recommendations
                </Button>
              </div>
            </form>
          </Card>

          {recData && (
            <div className="space-y-6">
              {recData.unavailableWithAlternatives?.length > 0 && (
                <Card className="border-amber-300 bg-amber-50/70 space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    Out-of-Stock Products &amp; Suggested Same-Category Alternatives
                  </p>
                  {recData.unavailableWithAlternatives.map((u) => (
                    <div key={u.unavailableProduct._id} className="text-xs text-amber-950 p-3 rounded-xl bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{u.unavailableProduct.name} ({u.unavailableProduct.categoryName}) — Out of Stock</p>
                        <p className="text-concrete-600 mt-0.5">{u.explanation}</p>
                      </div>
                      {u.availableAlternatives[0] && (
                        <Link to={`/customer/products/${u.availableAlternatives[0]._id}`}>
                          <Button size="sm" variant="gold">
                            View Alternative ({formatCurrencyINR(u.availableAlternatives[0].effectivePrice)})
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </Card>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {(recData.recommended || []).map((r) => (
                  <Card key={r._id} className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-xl overflow-hidden border border-concrete-200 shrink-0">
                          <SafeImage src={r.image} alt={r.name} iconClassName="w-6 h-6 text-gold-400" />
                        </div>
                        <div className="min-w-0">
                          <Badge tone={STOCK_TONE[r.stockStatus] || 'success'} dot>
                            {r.stockStatus} ({r.availableQuantity})
                          </Badge>
                          <h3 className="text-sm font-extrabold text-navy-900 mt-1 line-clamp-2">{r.name}</h3>
                          <p className="font-mono text-xs text-gold-700 font-bold">
                            {formatCurrencyINR(r.effectivePrice)} / {r.unit}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-concrete-600 leading-relaxed">{r.reason}</p>

                      {(r.alternatives || []).length > 0 && (
                        <div className="p-2.5 rounded-xl bg-concrete-50 border border-concrete-200 text-[11px]">
                          <p className="font-bold text-navy-900 mb-1">Same-Category Alternative:</p>
                          {r.alternatives.slice(0, 2).map((alt) => (
                            <p key={alt._id} className="text-concrete-600">
                              • {alt.name}: {formatCurrencyINR(alt.effectivePrice)}/{alt.unit} (
                              {alt.priceDifference >= 0 ? `+₹${alt.priceDifference}` : `-₹${Math.abs(alt.priceDifference)}`})
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 pt-3 border-t border-concrete-200">
                      <Link to={`/customer/products/${r._id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                          View Product
                        </Button>
                      </Link>
                      <Button
                        variant="gold"
                        size="sm"
                        leftIcon={ShoppingCart}
                        onClick={() => addToCart(r._id, 1)}
                      >
                        Add
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Construction Budget Planner Mode */
        <div className="space-y-6">
          <Card>
            <form onSubmit={handleRunBudgetEstimate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase text-navy-900 mb-1">Project Type</label>
                  <select
                    value={budgetForm.projectType}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, projectType: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold"
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
                <Input
                  label="Built-up Area (sq.ft)"
                  type="number"
                  min="100"
                  value={budgetForm.builtUpAreaSqFt}
                  onChange={(e) => setBudgetForm((p) => ({ ...p, builtUpAreaSqFt: e.target.value }))}
                  required
                />
                <Input
                  label="Floors"
                  type="number"
                  min="1"
                  max="50"
                  value={budgetForm.floors}
                  onChange={(e) => setBudgetForm((p) => ({ ...p, floors: e.target.value }))}
                  required
                />
                <div>
                  <label className="block text-xs font-bold uppercase text-navy-900 mb-1">Quality</label>
                  <select
                    value={budgetForm.quality}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, quality: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Standard">Standard</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
                <Input
                  label="Min Budget (₹)"
                  type="number"
                  min="0"
                  value={budgetForm.minBudget}
                  onChange={(e) => setBudgetForm((p) => ({ ...p, minBudget: e.target.value }))}
                />
                <Input
                  label="Max Budget (₹)"
                  type="number"
                  min="0"
                  value={budgetForm.maxBudget}
                  onChange={(e) => setBudgetForm((p) => ({ ...p, maxBudget: e.target.value }))}
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="gold" leftIcon={IndianRupee} loading={budgetLoading}>
                  Generate Material Budget Plan
                </Button>
              </div>
            </form>
          </Card>

          {budgetData && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="p-5 bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <Badge tone="gold">{budgetData.summary.budgetStatus}</Badge>
                  <h2 className="text-lg font-extrabold mt-1">
                    Approximate Category-Wise Material Budget
                  </h2>
                  <p className="text-xs text-concrete-300">
                    Calculated using live catalog prices &amp; Srii Thulasi Trader&apos;s estimation engine.
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs text-gold-300 font-bold uppercase">Estimated Material Total</p>
                  <p className="text-2xl font-extrabold font-mono text-gold-300">
                    {formatCurrencyINR(budgetData.summary.grandTotal)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-concrete-100 text-navy-900 text-xs uppercase">
                    <tr>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Catalog Material</th>
                      <th className="py-3 px-4 text-center">Est. Qty</th>
                      <th className="py-3 px-4 text-right">Live Price</th>
                      <th className="py-3 px-4 text-right">Cost Share</th>
                      <th className="py-3 px-4 text-right">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-concrete-200">
                    {(budgetData.categoryBreakdown || []).map((row) => (
                      <tr key={row.materialKey}>
                        <td className="py-3 px-4 font-bold text-navy-900">{row.categoryName}</td>
                        <td className="py-3 px-4 text-xs text-concrete-700">{row.productName || 'Unavailable'}</td>
                        <td className="py-3 px-4 text-center font-mono">{row.requiredQuantity} {row.unit}</td>
                        <td className="py-3 px-4 text-right font-mono">{formatCurrencyINR(row.unitPrice)}</td>
                        <td className="py-3 px-4 text-right font-mono text-concrete-600">{row.sharePercent}%</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-navy-900">
                          {formatCurrencyINR(row.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-5 bg-concrete-50 border-t border-concrete-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <p className="text-amber-900 max-w-2xl">
                  <strong>Indicative Budget Notice:</strong> {budgetData.disclaimer}
                </p>
                <Link to="/customer/cost-estimator">
                  <Button variant="primary" size="sm" leftIcon={Calculator}>
                    Customize Full BOQ in Estimator
                  </Button>
                </Link>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
