import FAQ from '../models/FAQ.js';
import ChatbotConversation from '../models/ChatbotConversation.js';
import CompanySetting from '../models/CompanySetting.js';
import { generateSequenceId } from '../utils/idGenerator.js';
import { getMergedAiConfig } from '../services/aiAssistantService.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/chatbot/faqs
 */
export async function listFaqs(req, res, next) {
  try {
    const botScope = String(req.query.botScope || 'All').trim();
    const search = String(req.query.search || '').trim();

    const filter = {};
    if (botScope && botScope !== 'All') {
      filter.botScope = botScope;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ faqId: regex }, { question: regex }, { answer: regex }];
    }

    const faqs = await FAQ.find(filter).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      success: true,
      data: { faqs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/chatbot/faqs
 */
export async function createFaq(req, res, next) {
  try {
    const {
      question,
      answer,
      category = 'General',
      botScope = 'Both',
      keywords = [],
      isApprovedCompanyInfo = false,
      isActive = true,
    } = req.body;

    if (!question || !answer) {
      return res.status(400).json({
        success: false,
        message: 'FAQ question and answer are required.',
      });
    }

    const faqId = await generateSequenceId({
      counterKey: 'faqId',
      prefix: 'THC-FAQ-',
      model: FAQ,
      field: 'faqId',
    });

    const parsedKeywords = Array.isArray(keywords)
      ? keywords
      : String(keywords || '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean);

    const faq = await FAQ.create({
      faqId,
      question: String(question).trim(),
      answer: String(answer).trim(),
      category,
      botScope,
      keywords: parsedKeywords,
      isApprovedCompanyInfo: Boolean(isApprovedCompanyInfo),
      isActive: Boolean(isActive),
    });

    res.status(201).json({
      success: true,
      message: `FAQ ${faq.faqId} created.`,
      data: { faq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/chatbot/faqs/:id
 */
export async function updateFaq(req, res, next) {
  try {
    const faq = await FAQ.findById(req.params.id);
    if (!faq) {
      return res.status(404).json({
        success: false,
        message: 'FAQ entry not found.',
      });
    }

    const { question, answer, category, botScope, keywords, isApprovedCompanyInfo, isActive } =
      req.body;

    if (question !== undefined) faq.question = String(question).trim();
    if (answer !== undefined) faq.answer = String(answer).trim();
    if (category !== undefined) faq.category = category;
    if (botScope !== undefined) faq.botScope = botScope;
    if (keywords !== undefined) {
      faq.keywords = Array.isArray(keywords)
        ? keywords
        : String(keywords)
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);
    }
    if (isApprovedCompanyInfo !== undefined) {
      faq.isApprovedCompanyInfo = Boolean(isApprovedCompanyInfo);
    }
    if (isActive !== undefined) faq.isActive = Boolean(isActive);

    await faq.save();

    res.status(200).json({
      success: true,
      message: `FAQ ${faq.faqId} updated.`,
      data: { faq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/chatbot/faqs/:id
 */
export async function deleteFaq(req, res, next) {
  try {
    const faq = await FAQ.findByIdAndDelete(req.params.id);
    if (!faq) {
      return res.status(404).json({
        success: false,
        message: 'FAQ entry not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Deleted FAQ ${faq.faqId}.`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/chatbot/overview
 * Usage stats & non-private chatbot conversation monitoring (private sessions excluded).
 */
export async function getChatbotOverview(req, res, next) {
  try {
    const botType = String(req.query.botType || 'All').trim();
    const status = String(req.query.status || 'All').trim();

    // Never expose private conversations
    const convFilter = { isPrivateConversation: false };
    if (botType && botType !== 'All') convFilter.botType = botType;
    if (status && status !== 'All') convFilter.status = status;

    const [
      conversations,
      totalFaqs,
      activeFaqs,
      approvedCompanyFaqs,
      usageAgg,
      unresolvedCount,
      botStats,
      aiConvDocs,
    ] = await Promise.all([
      ChatbotConversation.find(convFilter)
        .select('-customer')
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
      FAQ.countDocuments(),
      FAQ.countDocuments({ isActive: true }),
      FAQ.countDocuments({ isApprovedCompanyInfo: true }),
      FAQ.aggregate([{ $group: { _id: null, totalHits: { $sum: '$usageCount' } } }]),
      ChatbotConversation.countDocuments({
        isPrivateConversation: false,
        status: 'Unresolved',
      }),
      ChatbotConversation.aggregate([
        { $match: { isPrivateConversation: false } },
        { $group: { _id: '$botType', count: { $sum: 1 } } },
      ]),
      ChatbotConversation.find({ botType: 'AI Assistant' })
        .select('status messages updatedAt')
        .sort({ updatedAt: -1 })
        .limit(200)
        .lean(),
    ]);

    // Aggregate anonymous AI analytics & feedback without exposing private customer chats or identity
    let totalAiMessages = 0;
    let helpfulCount = 0;
    let notHelpfulCount = 0;
    let reportedIncorrectCount = 0;
    let unresolvedAiQueries = 0;
    const anonymizedFeedback = [];

    for (const doc of aiConvDocs) {
      if (doc.status === 'Unresolved') unresolvedAiQueries += 1;
      for (const m of doc.messages || []) {
        totalAiMessages += 1;
        if (m.sender === 'bot' && m.feedback && m.feedback.rating !== 'None') {
          if (m.feedback.rating === 'Helpful') helpfulCount += 1;
          if (m.feedback.rating === 'Not Helpful') notHelpfulCount += 1;
          if (m.feedback.reportedIncorrect) reportedIncorrectCount += 1;

          if (anonymizedFeedback.length < 25) {
            anonymizedFeedback.push({
              rating: m.feedback.rating,
              reportedIncorrect: Boolean(m.feedback.reportedIncorrect),
              comment: m.feedback.comment || '',
              submittedAt: m.feedback.submittedAt,
              responsePreview: String(m.text || '').slice(0, 140),
            });
          }
        }
      }
    }

    const totalRated = helpfulCount + notHelpfulCount;
    const feedbackSatisfactionRate =
      totalRated > 0 ? Math.round((helpfulCount / totalRated) * 100) : 0;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalFaqs,
          activeFaqs,
          approvedCompanyFaqs,
          totalFaqHits: usageAgg[0]?.totalHits || 0,
          unresolvedCount,
          conversationsByBot: botStats,
          aiAnalytics: {
            totalAiConversations: aiConvDocs.length,
            totalAiMessages,
            unresolvedAiQueries,
            helpfulCount,
            notHelpfulCount,
            reportedIncorrectCount,
            feedbackSatisfactionRate,
          },
        },
        conversations,
        anonymizedFeedback,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/chatbot/conversations/:id/resolve
 */
export async function resolveChatbotConversation(req, res, next) {
  try {
    const { resolutionNote, promoteToFaq } = req.body;
    if (!resolutionNote || !String(resolutionNote).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Resolution response is required.',
      });
    }

    const conv = await ChatbotConversation.findOne({
      _id: req.params.id,
      isPrivateConversation: false,
    });
    if (!conv) {
      return res.status(404).json({
        success: false,
        message: 'Conversation record not found.',
      });
    }

    conv.status = 'Resolved';
    conv.adminResolutionNote = String(resolutionNote).trim();
    conv.messages.push({
      sender: 'admin',
      text: String(resolutionNote).trim(),
    });
    await conv.save();

    if (promoteToFaq && conv.unresolvedQuestion) {
      const faqId = await generateSequenceId({
        counterKey: 'faqId',
        prefix: 'THC-FAQ-',
        model: FAQ,
        field: 'faqId',
      });
      await FAQ.create({
        faqId,
        question: conv.unresolvedQuestion,
        answer: String(resolutionNote).trim(),
        category: 'General',
        botScope: conv.botType,
        isApprovedCompanyInfo: true,
        isActive: true,
      });
    }

    res.status(200).json({
      success: true,
      message: `Marked ${conv.sessionId} as Resolved.`,
      data: { conversation: conv },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/chatbot/ai-settings
 */
export async function getAiSettings(_req, res, next) {
  try {
    let settings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
    if (!settings) {
      settings = await CompanySetting.create({ key: 'thulasy_settings' });
    }
    res.status(200).json({
      success: true,
      data: { aiConfig: getMergedAiConfig(settings) },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/chatbot/ai-settings
 */
export async function updateAiSettings(req, res, next) {
  try {
    const existing =
      (await CompanySetting.findOne({ key: 'thulasy_settings' })) ||
      new CompanySetting({ key: 'thulasy_settings' });

    const current = getMergedAiConfig(existing);
    const {
      isEnabled,
      welcomeMessage,
      suggestedQuestions,
      maxResponseLength,
      maxMessagesPerWindow,
      disclaimer,
    } = req.body;

    const nextQuestions =
      Array.isArray(suggestedQuestions)
        ? suggestedQuestions.map((s) => String(s).trim()).filter(Boolean)
        : typeof suggestedQuestions === 'string'
          ? suggestedQuestions
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : current.suggestedQuestions;

    existing.aiAssistantConfig = {
      isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : current.isEnabled,
      welcomeMessage:
        welcomeMessage !== undefined
          ? String(welcomeMessage).trim()
          : current.welcomeMessage,
      suggestedQuestions:
        nextQuestions.length > 0 ? nextQuestions : current.suggestedQuestions,
      maxResponseLength:
        maxResponseLength !== undefined
          ? Math.min(Math.max(Number(maxResponseLength) || 1400, 250), 5000)
          : current.maxResponseLength,
      maxMessagesPerWindow:
        maxMessagesPerWindow !== undefined
          ? Math.min(Math.max(Number(maxMessagesPerWindow) || 30, 2), 200)
          : current.maxMessagesPerWindow,
      disclaimer:
        disclaimer !== undefined ? String(disclaimer).trim() : current.disclaimer,
    };

    await existing.save();

    res.status(200).json({
      success: true,
      message: 'AI Assistant configuration updated.',
      data: { aiConfig: getMergedAiConfig(existing) },
    });
  } catch (error) {
    next(error);
  }
}
