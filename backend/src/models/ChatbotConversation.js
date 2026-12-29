import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      default: () => new mongoose.Types.ObjectId().toString(),
    },
    sender: {
      type: String,
      enum: ['customer', 'bot', 'admin'],
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    matchedProducts: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    recommendations: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    boqSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    budgetSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    modeUsed: {
      type: String,
      default: '',
    },
    feedback: {
      rating: {
        type: String,
        enum: ['None', 'Helpful', 'Not Helpful'],
        default: 'None',
      },
      reportedIncorrect: {
        type: Boolean,
        default: false,
      },
      comment: {
        type: String,
        trim: true,
        default: '',
      },
      submittedAt: {
        type: Date,
        default: null,
      },
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const chatbotConversationSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      default: 'Construction Consultation',
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    customerAlias: {
      type: String,
      default: 'Guest Visitor',
      trim: true,
    },
    botType: {
      type: String,
      enum: ['Customer Support', 'AI Assistant'],
      required: true,
    },
    isPrivateConversation: {
      type: Boolean,
      default: false,
    },
    messages: {
      type: [chatMessageSchema],
      default: [],
    },
    context: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    unresolvedQuestion: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Resolved', 'Unresolved'],
      default: 'Active',
    },
    adminResolutionNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

chatbotConversationSchema.index({ botType: 1, status: 1, updatedAt: -1 });
chatbotConversationSchema.index({ customer: 1, botType: 1, updatedAt: -1 });

const ChatbotConversation = mongoose.model('ChatbotConversation', chatbotConversationSchema);

export default ChatbotConversation;
