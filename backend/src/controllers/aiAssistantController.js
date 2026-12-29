import { env } from '../config/env.js';
import ChatbotConversation from '../models/ChatbotConversation.js';
import Category from '../models/Category.js';
import CompanySetting from '../models/CompanySetting.js';
import {
  generateAssistantReply,
  getMergedAiConfig,
} from '../services/aiAssistantService.js';
import {
  generateConstructionBudgetPlan,
  getSmartMaterialRecommendations,
} from '../utils/recommendationEngine.js';

async function loadCompanyAndAiConfig() {
  let settings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
  if (!settings) {
    settings = await CompanySetting.create({ key: 'thulasy_settings' });
  }
  return {
    settings,
    aiConfig: getMergedAiConfig(settings),
  };
}

/**
 * GET /api/ai/config
 * Public-safe AI assistant config (never exposes LLM keys).
 */
export async function getAiConfig(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const [{ aiConfig }, categories] = await Promise.all([
      loadCompanyAndAiConfig(),
      Category.find({ status: 'Active' }).select('categoryId name').sort({ name: 1 }).lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        isEnabled: aiConfig.isEnabled,
        welcomeMessage: aiConfig.welcomeMessage,
        suggestedQuestions: aiConfig.suggestedQuestions,
        maxResponseLength: aiConfig.maxResponseLength,
        maxMessagesPerWindow: aiConfig.maxMessagesPerWindow,
        disclaimer: aiConfig.disclaimer,
        fallbackMode: !env.ai.apiKey,
        categories,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/ai/conversations
 * List only the authenticated customer's AI conversations.
 */
export async function listMyConversations(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const conversations = await ChatbotConversation.find({
      customer: req.user._id,
      botType: 'AI Assistant',
    })
      .select('sessionId title status createdAt updatedAt messages')
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean();

    res.status(200).json({
      success: true,
      data: { conversations },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ai/conversations
 * Start a fresh private AI Assistant conversation for the customer.
 */
export async function createConversation(req, res, next) {
  try {
    const { aiConfig } = await loadCompanyAndAiConfig();
    if (!aiConfig.isEnabled) {
      return res.status(503).json({
        success: false,
        message: 'The AI Construction Assistant is currently disabled by administrators.',
      });
    }

    const sessionId = `THC-AI-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const conv = await ChatbotConversation.create({
      sessionId,
      title: String(req.body.title || 'New Construction Consultation').trim().slice(0, 80),
      customer: req.user._id,
      customerAlias: req.user.customerId || 'Customer',
      botType: 'AI Assistant',
      isPrivateConversation: true,
      messages: [
        {
          sender: 'bot',
          text: aiConfig.welcomeMessage,
          modeUsed: env.ai.apiKey ? 'AI Model Connected' : 'Catalog & FAQ Fallback Mode',
        },
      ],
      status: 'Active',
    });

    res.status(201).json({
      success: true,
      data: { conversation: conv },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/ai/conversations/:id
 * Strict per-customer isolation (403 if owned by another user).
 */
export async function getConversationById(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const conv = await ChatbotConversation.findOne({
      _id: req.params.id,
      botType: 'AI Assistant',
    }).lean();

    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (String(conv.customer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own AI conversations.',
      });
    }

    res.status(200).json({
      success: true,
      data: { conversation: conv },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ai/chat
 * Validated, rate-limited, server-grounded AI conversation turn.
 */
export async function sendAiChatMessage(req, res, next) {
  try {
    const { settings, aiConfig } = await loadCompanyAndAiConfig();
    if (!aiConfig.isEnabled) {
      return res.status(503).json({
        success: false,
        message: 'AI Construction Assistant is currently disabled by administrators.',
      });
    }

    const rawMsg = String(req.body.message || '').trim();
    if (!rawMsg) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a message for the assistant.',
      });
    }
    if (rawMsg.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Message is too long (maximum 1,000 characters).',
      });
    }

    // Enforce admin-configured hourly per-customer query limit
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentConvs = await ChatbotConversation.find({
      customer: req.user._id,
      botType: 'AI Assistant',
      updatedAt: { $gte: oneHourAgo },
    })
      .select('messages')
      .lean();

    let hourlyCount = 0;
    for (const c of recentConvs) {
      for (const m of c.messages || []) {
        if (m.sender === 'customer' && new Date(m.timestamp) >= oneHourAgo) {
          hourlyCount += 1;
        }
      }
    }

    if (hourlyCount >= aiConfig.maxMessagesPerWindow) {
      return res.status(429).json({
        success: false,
        message: `AI query limit reached (${aiConfig.maxMessagesPerWindow} messages per hour). Please wait before sending more questions.`,
      });
    }

    let conversation = null;
    if (req.body.conversationId) {
      conversation = await ChatbotConversation.findOne({
        _id: req.body.conversationId,
        botType: 'AI Assistant',
      });
      if (!conversation) {
        return res.status(404).json({ success: false, message: 'Conversation not found.' });
      }
      if (String(conversation.customer) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot post to another customer’s conversation.',
        });
      }
    } else {
      const sessionId = `THC-AI-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      conversation = new ChatbotConversation({
        sessionId,
        title: rawMsg.slice(0, 60),
        customer: req.user._id,
        customerAlias: req.user.customerId || 'Customer',
        botType: 'AI Assistant',
        isPrivateConversation: true,
        messages: [
          {
            sender: 'bot',
            text: aiConfig.welcomeMessage,
            modeUsed: env.ai.apiKey ? 'AI Model Connected' : 'Catalog & FAQ Fallback Mode',
          },
        ],
      });
    }

    if (
      conversation.title === 'New Construction Consultation' ||
      conversation.title === 'Construction Consultation'
    ) {
      conversation.title = rawMsg.slice(0, 60);
    }

    const replyData = await generateAssistantReply({
      user: req.user,
      message: rawMsg,
      conversation,
      companySettings: settings,
    });

    conversation.messages.push({
      sender: 'customer',
      text: rawMsg,
    });

    const botMsgEntry = {
      sender: 'bot',
      text: replyData.text,
      matchedProducts: replyData.matchedProducts,
      recommendations: replyData.recommendations,
      boqSummary: replyData.boqSummary,
      budgetSummary: replyData.budgetSummary,
      modeUsed: replyData.modeUsed,
    };
    conversation.messages.push(botMsgEntry);
    conversation.context = replyData.nextContext;

    if (replyData.isUnresolved) {
      conversation.status = 'Unresolved';
      conversation.unresolvedQuestion = rawMsg.slice(0, 200);
    }

    await conversation.save();
    const savedBotMessage = conversation.messages[conversation.messages.length - 1];

    res.status(200).json({
      success: true,
      data: {
        conversation,
        reply: savedBotMessage,
        fallbackMode: !env.ai.apiKey,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ai/recommend
 */
export async function recommendMaterialsEndpoint(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const { aiConfig } = await loadCompanyAndAiConfig();
    if (!aiConfig.isEnabled) {
      return res.status(503).json({
        success: false,
        message: 'AI Assistant is currently disabled by administrators.',
      });
    }

    const area = Number(req.body.builtUpAreaSqFt ?? 1200);
    if (!Number.isFinite(area) || area < 100 || area > 200000) {
      return res.status(400).json({
        success: false,
        message: 'Built-up area must be between 100 and 200,000 sq.ft.',
      });
    }

    const result = await getSmartMaterialRecommendations(req.body || {});
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ai/budget-estimate
 */
export async function estimateConstructionBudgetEndpoint(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const { aiConfig } = await loadCompanyAndAiConfig();
    if (!aiConfig.isEnabled) {
      return res.status(503).json({
        success: false,
        message: 'AI Assistant is currently disabled by administrators.',
      });
    }

    const area = Number(req.body.builtUpAreaSqFt ?? 1200);
    if (!Number.isFinite(area) || area < 100 || area > 200000) {
      return res.status(400).json({
        success: false,
        message: 'Built-up area must be between 100 and 200,000 sq.ft.',
      });
    }

    const result = await generateConstructionBudgetPlan(req.body || {});
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ai/feedback
 * Allow authenticated customer to rate Helpful/Not Helpful or report incorrect AI response.
 */
export async function submitAiFeedback(req, res, next) {
  try {
    const { conversationId, messageId, rating, reportedIncorrect = false, comment = '' } =
      req.body;

    if (!conversationId || !messageId) {
      return res.status(400).json({
        success: false,
        message: 'Conversation ID and message ID are required.',
      });
    }

    if (!['Helpful', 'Not Helpful'].includes(rating)) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be "Helpful" or "Not Helpful".',
      });
    }

    const conv = await ChatbotConversation.findOne({
      _id: conversationId,
      botType: 'AI Assistant',
    });
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (String(conv.customer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only submit feedback on your own conversations.',
      });
    }

    const targetMsg = conv.messages.find((m) => m.messageId === messageId && m.sender === 'bot');
    if (!targetMsg) {
      return res.status(404).json({ success: false, message: 'AI response message not found.' });
    }

    targetMsg.feedback = {
      rating,
      reportedIncorrect: Boolean(reportedIncorrect),
      comment: String(comment || '').trim().slice(0, 500),
      submittedAt: new Date(),
    };

    if (reportedIncorrect) {
      conv.status = 'Unresolved';
    }

    await conv.save();

    res.status(200).json({
      success: true,
      message: "Thank you for your feedback! It helps improve Srii Thulasi Trader's recommendations.",
      data: { feedback: targetMsg.feedback },
    });
  } catch (error) {
    next(error);
  }
}
