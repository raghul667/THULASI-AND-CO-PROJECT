import mongoose from 'mongoose';

const companySettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'thulasy_settings',
    },
    companyName: {
      type: String,
      required: true,
      default: "Srii Thulasi Trader's",
      trim: true,
    },
    ownerName: {
      type: String,
      default: 'V. K. Karthik',
      trim: true,
    },
    subtitle: {
      type: String,
      required: true,
      default: 'Construction Materials Management Platform',
      trim: true,
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true,
    },
    contactEmail: {
      type: String,
      default: 'midhunkarthi82@gmail.com',
      trim: true,
    },
    supportEmail: {
      type: String,
      default: 'midhunkarthi82@gmail.com',
      trim: true,
    },
    contactPhone: {
      type: String,
      default: '9965239595',
      trim: true,
    },
    alternatePhone: {
      type: String,
      default: '',
      trim: true,
    },
    gstNumber: {
      type: String,
      default: '33ASJPK7378N1ZO',
      trim: true,
    },
    address: {
      type: String,
      default: '27, Kodumudi Road',
      trim: true,
    },
    city: {
      type: String,
      default: 'Arachalur',
      trim: true,
    },
    state: {
      type: String,
      default: 'Tamil Nadu',
      trim: true,
    },
    pincode: {
      type: String,
      default: '',
      trim: true,
    },
    notificationPreferences: {
      lowStockAlerts: { type: Boolean, default: true },
      newOrderAlerts: { type: Boolean, default: true },
      enquiryAlerts: { type: Boolean, default: true },
      consultancyAlerts: { type: Boolean, default: true },
      dailyDigestEmail: { type: Boolean, default: false },
    },
    securitySettings: {
      sessionTimeoutMinutes: { type: Number, default: 60, min: 15, max: 1440 },
      lowStockDefaultThreshold: { type: Number, default: 25, min: 1, max: 1000 },
      enforceAtomicStockOnConfirm: { type: Boolean, default: true },
      allowCustomerSelfRegistration: { type: Boolean, default: true },
    },
    estimationConfig: {
      cementBagsPerSqFt: { type: Number, default: 0.42, min: 0.05, max: 5 },
      steelKgPerSqFt: { type: Number, default: 3.8, min: 0.5, max: 20 },
      bricksPiecesPerSqFt: { type: Number, default: 9.5, min: 1, max: 50 },
      sandCftPerSqFt: { type: Number, default: 1.8, min: 0.1, max: 15 },
      aggregatesCftPerSqFt: { type: Number, default: 1.35, min: 0.1, max: 15 },
      paintLitresPerSqFt: { type: Number, default: 0.14, min: 0.01, max: 3 },
      tilesSqFtRatio: { type: Number, default: 1.1, min: 0.1, max: 3 },
      plumbingUnitsPerBathroom: { type: Number, default: 6, min: 1, max: 50 },
      electricalBundlesPerRoom: { type: Number, default: 1.5, min: 0.25, max: 20 },
      extraFloorFactor: { type: Number, default: 0.06, min: 0, max: 0.5 },
      qualityMultipliers: {
        Basic: { type: Number, default: 0.9, min: 0.5, max: 2 },
        Standard: { type: Number, default: 1.0, min: 0.5, max: 2.5 },
        Premium: { type: Number, default: 1.18, min: 0.5, max: 3 },
      },
      constructionTypeMultipliers: {
        Residential: { type: Number, default: 1.0, min: 0.5, max: 2.5 },
        Commercial: { type: Number, default: 1.15, min: 0.5, max: 3 },
      },
      buildingTypeMultipliers: {
        'Individual House': { type: Number, default: 1.0, min: 0.5, max: 2.5 },
        Apartment: { type: Number, default: 1.08, min: 0.5, max: 2.5 },
        Other: { type: Number, default: 1.05, min: 0.5, max: 2.5 },
      },
      includeTaxInBoq: { type: Boolean, default: true },
      boqTaxPercent: { type: Number, default: 18, min: 0, max: 28 },
      freeDeliveryThreshold: { type: Number, default: 15000, min: 0 },
      standardDeliveryCharge: { type: Number, default: 450, min: 0 },
      assumptionsNote: {
        type: String,
        default:
          'Material quantities are calculated using standard empirical construction thumb rules adjusted for built-up area, number of floors, construction type, building type, quality grade, room count, and bathroom count.',
      },
      disclaimer: {
        type: String,
        default:
          'Approximate Estimate Only: This Bill of Quantities (BOQ) is intended for preliminary budgeting and material planning. It is NOT engineering-certified and must not replace structural drawings or formal take-offs from a qualified architect or structural engineer.',
      },
    },
    aiAssistantConfig: {
      isEnabled: { type: Boolean, default: true },
      welcomeMessage: {
        type: String,
        default:
          "Welcome to Srii Thulasi Trader's AI Construction Assistant! Ask about cement, steel, bricks, sand, live catalog prices, stock availability, BOQ estimates, orders, or project planning.",
        trim: true,
      },
      suggestedQuestions: {
        type: [String],
        default: [
          'What Cement brands, live prices, and stock are available right now?',
          'Compare TMT Steel products and show available alternatives if out of stock',
          'Explain my latest saved BOQ and material quantities',
          'Recommend materials for a 1500 sq.ft 2-floor Standard residential home',
          'What is the status of my recent orders and deliveries?',
          'What are the main stages of house construction?',
        ],
      },
      maxResponseLength: { type: Number, default: 1400, min: 250, max: 5000 },
      maxMessagesPerWindow: { type: Number, default: 30, min: 2, max: 200 },
      disclaimer: {
        type: String,
        default:
          "AI Construction Assistant provides informational guidance and live Srii Thulasi Trader's catalog data. Material recommendations and budgets are NOT engineering-certified structural advice.",
      },
    },
  },
  {
    timestamps: true,
  }
);

const CompanySetting = mongoose.model('CompanySetting', companySettingSchema);

export default CompanySetting;
