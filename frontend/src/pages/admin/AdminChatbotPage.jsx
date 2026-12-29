import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Edit3,
  MessageCircleQuestion,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { SkeletonBlock } from '../../components/common/Loader';

const EMPTY_FAQ = {
  question: '',
  answer: '',
  category: 'General',
  botScope: 'Both',
  keywords: '',
  isApprovedCompanyInfo: true,
  isActive: true,
};

export function AdminChatbotPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('faqs');
  const [faqs, setFaqs] = useState([]);
  const [overview, setOverview] = useState({ stats: {}, conversations: [] });
  const [botFilter, setBotFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqForm, setFaqForm] = useState(EMPTY_FAQ);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [promoteToFaq, setPromoteToFaq] = useState(true);

  const [aiSettings, setAiSettings] = useState({
    isEnabled: true,
    welcomeMessage: '',
    suggestedQuestionsText: '',
    maxResponseLength: 1400,
    maxMessagesPerWindow: 30,
    disclaimer: '',
  });
  const [savingAiSettings, setSavingAiSettings] = useState(false);

  const loadChatbotData = useCallback(async () => {
    setLoading(true);
    try {
      const [faqRes, ovRes, aiSetRes] = await Promise.all([
        adminAPI.listFaqs({ botScope: botFilter, search: search.trim() || undefined }),
        adminAPI.getChatbotOverview({ botType: botFilter === 'Both' ? 'All' : botFilter }),
        adminAPI.getAiSettings(),
      ]);
      setFaqs(faqRes.data?.faqs || []);
      setOverview(ovRes.data || { stats: {}, conversations: [], anonymizedFeedback: [] });
      const cfg = aiSetRes.data?.aiConfig;
      if (cfg) {
        setAiSettings({
          isEnabled: Boolean(cfg.isEnabled),
          welcomeMessage: cfg.welcomeMessage || '',
          suggestedQuestionsText: (cfg.suggestedQuestions || []).join('\n'),
          maxResponseLength: cfg.maxResponseLength ?? 1400,
          maxMessagesPerWindow: cfg.maxMessagesPerWindow ?? 30,
          disclaimer: cfg.disclaimer || '',
        });
      }
    } catch (err) {
      toast.error(err.message, 'Chatbot Load Error');
    } finally {
      setLoading(false);
    }
  }, [botFilter, search, toast]);

  useEffect(() => {
    const timer = setTimeout(loadChatbotData, 200);
    return () => clearTimeout(timer);
  }, [loadChatbotData]);

  const openAddFaq = () => {
    setEditingFaq(null);
    setFaqForm(EMPTY_FAQ);
    setFaqModalOpen(true);
  };

  const openEditFaq = (faq) => {
    setEditingFaq(faq);
    setFaqForm({
      question: faq.question,
      answer: faq.answer,
      category: faq.category || 'General',
      botScope: faq.botScope || 'Both',
      keywords: (faq.keywords || []).join(', '),
      isApprovedCompanyInfo: Boolean(faq.isApprovedCompanyInfo),
      isActive: Boolean(faq.isActive),
    });
    setFaqModalOpen(true);
  };

  const handleSaveFaq = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingFaq) {
        const res = await adminAPI.updateFaq(editingFaq._id, faqForm);
        toast.success(res.message, 'FAQ Updated');
      } else {
        const res = await adminAPI.createFaq(faqForm);
        toast.success(res.message, 'FAQ Added');
      }
      setFaqModalOpen(false);
      await loadChatbotData();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFaq = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminAPI.deleteFaq(deleteTarget._id);
      toast.success(res.message, 'FAQ Deleted');
      setDeleteTarget(null);
      await loadChatbotData();
    } catch (err) {
      toast.error(err.message, 'Delete Failed');
    } finally {
      setDeleting(false);
    }
  };

  const handleResolveConversation = async (e) => {
    e.preventDefault();
    if (!resolveTarget || !resolutionNote.trim()) return;
    setSaving(true);
    try {
      const res = await adminAPI.resolveChatbotConversation(resolveTarget._id, {
        resolutionNote: resolutionNote.trim(),
        promoteToFaq,
      });
      toast.success(res.message, 'Question Resolved');
      setResolveTarget(null);
      setResolutionNote('');
      await loadChatbotData();
    } catch (err) {
      toast.error(err.message, 'Resolution Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAiSettings = async (e) => {
    e.preventDefault();
    setSavingAiSettings(true);
    try {
      const res = await adminAPI.updateAiSettings({
        isEnabled: aiSettings.isEnabled,
        welcomeMessage: aiSettings.welcomeMessage,
        suggestedQuestions: aiSettings.suggestedQuestionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        maxResponseLength: Number(aiSettings.maxResponseLength),
        maxMessagesPerWindow: Number(aiSettings.maxMessagesPerWindow),
        disclaimer: aiSettings.disclaimer,
      });
      toast.success(res.message, 'AI Config Saved');
      await loadChatbotData();
    } catch (err) {
      toast.error(err.message, 'AI Settings Failed');
    } finally {
      setSavingAiSettings(false);
    }
  };

  const stats = overview.stats || {};
  const aiStats = stats.aiAnalytics || {};

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Chatbot &amp; AI Management
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openAddFaq}>
          Add FAQ
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Total FAQs</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1 font-mono">{stats.totalFaqs ?? 0}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Approved Info</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">{stats.approvedCompanyFaqs ?? 0}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Total Bot Hits</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1 font-mono">{stats.totalFaqHits ?? 0}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Unresolved Queries</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 font-mono">{stats.unresolvedCount ?? 0}</p>
        </Card>
      </div>

      {/* Mode Switcher & Scope Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-concrete-200 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('faqs')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'faqs' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>FAQs &amp; Company Knowledge ({faqs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('conversations')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'conversations' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <MessageCircleQuestion className="w-3.5 h-3.5" />
            <span>Conversations &amp; Unresolved ({overview.conversations?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai_config')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'ai_config' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>AI Config &amp; Limits</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai_feedback')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'ai_feedback' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>AI Stats &amp; Feedback ({aiStats.helpfulCount || 0}/{aiStats.notHelpfulCount || 0})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search FAQ..."
              className="rounded-xl border border-concrete-200 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>
          {['All', 'Customer Support', 'AI Assistant', 'Both'].map((scope) => (
            <button
              key={scope}
              type="button"
              onClick={() => setBotFilter(scope)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                botFilter === scope
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-concrete-600 border-concrete-200'
              }`}
            >
              {scope}
            </button>
          ))}
        </div>
      </div>

      {loading && faqs.length === 0 ? (
        <SkeletonBlock className="h-56" />
      ) : activeTab === 'faqs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {faqs.map((faq) => (
            <Card key={faq._id} className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-gold-700">{faq.faqId}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={faq.botScope === 'AI Assistant' ? 'navy' : 'gold'}>
                      {faq.botScope}
                    </Badge>
                    {faq.isApprovedCompanyInfo && (
                      <Badge tone="success">
                        <ShieldCheck className="w-3 h-3" /> Approved
                      </Badge>
                    )}
                  </div>
                </div>
                <h3 className="text-sm font-extrabold text-navy-900">{faq.question}</h3>
                <p className="text-xs text-concrete-600 leading-relaxed">{faq.answer}</p>
              </div>

              <div className="pt-3 border-t border-concrete-200 flex items-center justify-between text-xs">
                <span className="text-concrete-500">
                  {faq.category} • {faq.usageCount} hits
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditFaq(faq)}
                    className="p-1.5 rounded-lg border border-concrete-200 hover:bg-[#B58A4A] hover:text-white"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(faq)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : activeTab === 'ai_config' ? (
        <Card>
          <form onSubmit={handleSaveAiSettings} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-concrete-200">
              <div>
                <h2 className="text-lg font-extrabold text-navy-900">
                  AI Construction Assistant Controls
                </h2>
                <p className="text-xs text-concrete-500">
                  Enable/disable the AI assistant, update suggested prompts, and set response/rate limits.
                </p>
              </div>
              <label className="flex items-center gap-2.5 px-4 py-2 rounded-xl border border-concrete-200 bg-concrete-50 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiSettings.isEnabled}
                  onChange={(e) => setAiSettings((p) => ({ ...p, isEnabled: e.target.checked }))}
                />
                <span>{aiSettings.isEnabled ? 'AI Assistant Enabled' : 'AI Assistant Disabled'}</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Assistant Welcome Message
              </label>
              <textarea
                rows={2}
                value={aiSettings.welcomeMessage}
                onChange={(e) => setAiSettings((p) => ({ ...p, welcomeMessage: e.target.value }))}
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Suggested Questions (One per line)
              </label>
              <textarea
                rows={4}
                value={aiSettings.suggestedQuestionsText}
                onChange={(e) =>
                  setAiSettings((p) => ({ ...p, suggestedQuestionsText: e.target.value }))
                }
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-xs text-navy-900 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Max Response Character Limit"
                type="number"
                min="250"
                max="5000"
                value={aiSettings.maxResponseLength}
                onChange={(e) => setAiSettings((p) => ({ ...p, maxResponseLength: e.target.value }))}
              />
              <Input
                label="Max Customer Messages / Hour"
                type="number"
                min="2"
                max="200"
                value={aiSettings.maxMessagesPerWindow}
                onChange={(e) =>
                  setAiSettings((p) => ({ ...p, maxMessagesPerWindow: e.target.value }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                AI Engineering Disclaimer
              </label>
              <textarea
                rows={2}
                value={aiSettings.disclaimer}
                onChange={(e) => setAiSettings((p) => ({ ...p, disclaimer: e.target.value }))}
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-xs text-navy-900"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="gold" loading={savingAiSettings}>
                Save AI Assistant Settings
              </Button>
            </div>
          </form>
        </Card>
      ) : activeTab === 'ai_feedback' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card padding="p-4">
              <p className="text-xs font-bold uppercase text-concrete-500">AI Conversations</p>
              <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">
                {aiStats.totalAiConversations ?? 0}
              </p>
            </Card>
            <Card padding="p-4">
              <p className="text-xs font-bold uppercase text-concrete-500">Total Messages</p>
              <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">
                {aiStats.totalAiMessages ?? 0}
              </p>
            </Card>
            <Card padding="p-4">
              <p className="text-xs font-bold uppercase text-concrete-500">Unresolved AI</p>
              <p className="text-2xl font-extrabold font-mono text-amber-700 mt-1">
                {aiStats.unresolvedAiQueries ?? 0}
              </p>
            </Card>
            <Card padding="p-4">
              <p className="text-xs font-bold uppercase text-concrete-500">Helpful Ratings</p>
              <p className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">
                {aiStats.helpfulCount ?? 0} ({aiStats.feedbackSatisfactionRate ?? 0}%)
              </p>
            </Card>
            <Card padding="p-4">
              <p className="text-xs font-bold uppercase text-concrete-500">Reported Incorrect</p>
              <p className="text-2xl font-extrabold font-mono text-red-700 mt-1">
                {aiStats.reportedIncorrectCount ?? 0}
              </p>
            </Card>
          </div>

          <AlertBanner
            type="info"
            title="Aggregated Privacy-Safe Feedback"
            message="Private customer chat histories, customer IDs, and personal order details are hidden from this panel. Only anonymized rating summaries and flagged response snippets appear below."
          />

          <div className="space-y-3">
            {(overview.anonymizedFeedback || []).length === 0 ? (
              <Card className="py-10 text-center text-sm text-concrete-500">
                No customer AI ratings or feedback reports submitted yet.
              </Card>
            ) : (
              overview.anonymizedFeedback.map((fb, idx) => (
                <Card key={idx} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={fb.rating === 'Helpful' ? 'success' : 'warning'}>
                        {fb.rating}
                      </Badge>
                      {fb.reportedIncorrect && <Badge tone="error">Reported Incorrect</Badge>}
                    </div>
                    <span className="font-mono text-concrete-400">
                      {fb.submittedAt ? new Date(fb.submittedAt).toLocaleDateString('en-IN') : ''}
                    </span>
                  </div>
                  {fb.comment && <p className="font-bold text-navy-900">Feedback: {fb.comment}</p>}
                  <p className="text-concrete-500">Response Snippet: {fb.responsePreview}...</p>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <AlertBanner
            type="info"
            title="Privacy Safeguard Active"
            message="Private customer conversations are automatically excluded. Only anonymized support/assistant logs appear here for quality monitoring."
          />

          <div className="space-y-3">
            {(overview.conversations || []).map((conv) => (
              <Card key={conv._id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-navy-900">{conv.sessionId}</span>
                    <Badge tone={conv.botType === 'AI Assistant' ? 'navy' : 'gold'}>
                      {conv.botType}
                    </Badge>
                    <Badge tone={conv.status === 'Unresolved' ? 'warning' : 'success'} dot>
                      {conv.status}
                    </Badge>
                  </div>
                  {conv.status === 'Unresolved' && (
                    <Button
                      size="sm"
                      variant="gold"
                      leftIcon={CheckCircle2}
                      onClick={() => {
                        setResolveTarget(conv);
                        setResolutionNote('');
                      }}
                    >
                      Resolve Query
                    </Button>
                  )}
                </div>

                {conv.unresolvedQuestion && (
                  <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Unresolved Question: {conv.unresolvedQuestion}
                  </p>
                )}

                <div className="space-y-1.5 text-xs">
                  {(conv.messages || []).map((m, idx) => (
                    <div
                      key={idx}
                      className={`px-3 py-2 rounded-lg ${
                        m.sender === 'customer'
                          ? 'bg-concrete-100 text-navy-900'
                          : 'bg-navy-50 text-navy-900'
                      }`}
                    >
                      <span className="font-bold uppercase text-[10px] mr-2">{m.sender}:</span>
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit FAQ Modal */}
      {faqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setFaqModalOpen(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editingFaq ? `Edit FAQ (${editingFaq.faqId})` : 'Add FAQ / Approved Company Info'}
              </h2>
              <button type="button" onClick={() => !saving && setFaqModalOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFaq} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold uppercase text-navy-800">Bot Scope</label>
                  <select
                    value={faqForm.botScope}
                    onChange={(e) => setFaqForm((p) => ({ ...p, botScope: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3 py-2 text-sm"
                  >
                    <option value="Both">Both Bots</option>
                    <option value="Customer Support">Customer Support Bot</option>
                    <option value="AI Assistant">AI Assistant</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold uppercase text-navy-800">Category</label>
                  <select
                    value={faqForm.category}
                    onChange={(e) => setFaqForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3 py-2 text-sm"
                  >
                    {['General', 'Materials', 'Pricing', 'Delivery', 'Orders', 'Consultancy', 'Company Info'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                label="Question"
                value={faqForm.question}
                onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))}
                required
              />

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase text-navy-800">Approved Answer *</label>
                <textarea
                  rows={4}
                  required
                  value={faqForm.answer}
                  onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2 text-sm"
                />
              </div>

              <Input
                label="Keywords (Comma separated)"
                placeholder="cement, delivery, timing"
                value={faqForm.keywords}
                onChange={(e) => setFaqForm((p) => ({ ...p, keywords: e.target.value }))}
              />

              <div className="flex items-center gap-6 text-xs font-semibold text-navy-900">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faqForm.isApprovedCompanyInfo}
                    onChange={(e) => setFaqForm((p) => ({ ...p, isApprovedCompanyInfo: e.target.checked }))}
                  />
                  <Sparkles className="w-3.5 h-3.5 text-gold-600" />
                  <span>Approved Company Info</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faqForm.isActive}
                    onChange={(e) => setFaqForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Active</span>
                </label>
              </div>

              <div className="pt-2 border-t border-concrete-200 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setFaqModalOpen(false)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Save FAQ</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve Conversation Modal */}
      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setResolveTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Resolve Unanswered Query</h2>
              <button type="button" onClick={() => !saving && setResolveTarget(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResolveConversation} className="p-6 space-y-4">
              <p className="text-xs font-bold text-navy-900 bg-concrete-50 p-3 rounded-xl border border-concrete-200">
                {resolveTarget.unresolvedQuestion}
              </p>
              <textarea
                rows={4}
                required
                placeholder="Provide official answer..."
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                className="w-full rounded-xl border border-concrete-200 px-3.5 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promoteToFaq}
                  onChange={(e) => setPromoteToFaq(e.target.checked)}
                />
                <span>Also add this Q&amp;A to Approved FAQs</span>
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setResolveTarget(null)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Mark Resolved</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete FAQ?"
        message={`Delete "${deleteTarget?.faqId}: ${deleteTarget?.question}"?`}
        confirmLabel="Delete FAQ"
        loading={deleting}
        onConfirm={handleDeleteFaq}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
