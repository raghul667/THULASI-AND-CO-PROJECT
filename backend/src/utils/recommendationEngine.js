import Product from '../models/Product.js';
import Category from '../models/Category.js';
import CompanySetting from '../models/CompanySetting.js';
import {
  calculateServerBoq,
  enrichProductWithLiveOffer,
  VALID_BUILDING_TYPES,
  VALID_CONSTRUCTION_TYPES,
  VALID_QUALITY_TIERS,
} from './estimationEngine.js';

function scoreProductForQuality(product, quality = 'Standard', budgetLimit = null) {
  let score = 0;
  const price = product.effectivePrice ?? product.sellingPrice;
  const nameLower = `${product.name} ${product.description || ''}`.toLowerCase();

  // Strictly prioritize in-stock items for primary recommendations
  if (product.availableQuantity > 0) score += 100;
  if (product.stockStatus === 'In Stock') score += 20;
  if (product.effectiveDiscount > 0) score += 10 + product.effectiveDiscount;

  if (quality === 'Basic') {
    // Prefer economical pricing
    score += Math.max(50 - price / 1500, 0);
  } else if (quality === 'Premium') {
    // Prefer premium / high-strength structural specifications
    if (/(53 grade|fe-550|weathershield|ultrafresh|double-charged|heavy|seismic|aac)/i.test(nameLower)) {
      score += 35;
    }
    score += Math.min(price / 2000, 15);
  } else {
    // Standard balanced specification
    score += 20;
    if (/(ppc|fe-500|fe-550|washed|upvc|fr-lsh|vitrified)/i.test(nameLower)) {
      score += 15;
    }
  }

  if (budgetLimit && Number(budgetLimit) > 0 && price <= Number(budgetLimit)) {
    score += 15;
  }

  return score;
}

function buildRecommendationReason(product, quality, hasBudgetMatch, estimatedLineCost) {
  const parts = [];
  if (product.availableQuantity > 0) {
    parts.push(`Currently ${product.stockStatus} (${product.availableQuantity} ${product.unit} ready)`);
  } else {
    parts.push('Currently Out of Stock in yard inventory');
  }
  if (quality === 'Premium') {
    parts.push('Matches Premium structural/finish grade criteria');
  } else if (quality === 'Basic') {
    parts.push('Economical option suited for cost-conscious builds');
  } else {
    parts.push('Balanced quality-to-price choice for Standard construction');
  }
  if (product.effectiveDiscount > 0) {
    parts.push(`Active ${product.effectiveDiscount}% discount lowers unit cost to ₹${product.effectivePrice}`);
  }
  if (estimatedLineCost > 0) {
    parts.push(`Estimated project batch cost: ₹${estimatedLineCost.toLocaleString('en-IN')}`);
  }
  if (hasBudgetMatch) {
    parts.push('Fits within budget guideline');
  }
  return `${parts.join('. ')}.`;
}

/**
 * Smart Material Recommendation Engine grounded strictly in live MongoDB inventory & estimationEngine.
 */
export async function getSmartMaterialRecommendations({
  constructionType = 'Residential',
  buildingType = 'Individual House',
  builtUpAreaSqFt = 1200,
  floors = 1,
  quality = 'Standard',
  category = 'All',
  budget = null,
} = {}) {
  const safeType = VALID_CONSTRUCTION_TYPES.includes(constructionType) ? constructionType : 'Residential';
  const safeBuilding = VALID_BUILDING_TYPES.includes(buildingType) ? buildingType : 'Individual House';
  const safeQuality = VALID_QUALITY_TIERS.includes(quality) ? quality : 'Standard';
  const safeArea = Math.min(Math.max(Number(builtUpAreaSqFt) || 1200, 100), 200000);
  const safeFloors = Math.min(Math.max(Math.round(Number(floors) || 1), 1), 50);
  const numericBudget = budget !== null && budget !== '' && Number(budget) > 0 ? Number(budget) : null;

  let companySettings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
  if (!companySettings) {
    companySettings = await CompanySetting.create({ key: 'thulasy_settings' });
  }

  const now = new Date();
  const [categories, rawProducts] = await Promise.all([
    Category.find({ status: 'Active' }).sort({ name: 1 }).lean(),
    Product.find({ status: 'Active' }).populate('category', 'name categoryId').lean(),
  ]);

  const enrichedProducts = rawProducts.map((p) => enrichProductWithLiveOffer(p, now));

  const boqEstimate = calculateServerBoq({
    projectDetails: {
      projectName: 'Smart Recommendation Preview',
      constructionType: safeType,
      buildingType: safeBuilding,
      builtUpAreaSqFt: safeArea,
      floors: safeFloors,
      quality: safeQuality,
      rooms: Math.max(Math.round(safeArea / 300), 2),
      bathrooms: Math.max(safeFloors + 1, 1),
      projectLocation: companySettings.city || 'Chennai',
      estimatedStartDate: new Date(Date.now() + 14 * 86400000),
    },
    companySettings,
    liveProducts: rawProducts,
    categories,
  });

  // Filter categories if customer requested a specific category ID or Name
  const catNormalized = String(category || 'All').trim();
  const matchingProducts =
    catNormalized && catNormalized !== 'All'
      ? enrichedProducts.filter(
          (p) =>
            String(p.category?._id || p.category) === catNormalized ||
            (p.category?.name || '').toLowerCase() === catNormalized.toLowerCase() ||
            (p.category?.name || '').toLowerCase().includes(catNormalized.toLowerCase())
        )
      : enrichedProducts;

  const boqByCatName = new Map(
    (boqEstimate.items || []).map((i) => [String(i.categoryName || '').toLowerCase(), i])
  );

  // Score & sort in-stock recommendations vs out-of-stock products requiring alternatives
  const recommended = [];
  const unavailableWithAlternatives = [];

  // Group products by category for clean comparison and alternative matching
  const productsByCategory = new Map();
  for (const p of matchingProducts) {
    const cName = p.category?.name || 'Construction Materials';
    if (!productsByCategory.has(cName)) productsByCategory.set(cName, []);
    productsByCategory.get(cName).push(p);
  }

  for (const [catName, list] of productsByCategory.entries()) {
    const inStockSorted = list
      .filter((p) => p.availableQuantity > 0)
      .sort(
        (a, b) =>
          scoreProductForQuality(b, safeQuality, numericBudget) -
          scoreProductForQuality(a, safeQuality, numericBudget)
      );

    const outOfStockList = list.filter((p) => p.availableQuantity <= 0);
    const estLine = boqByCatName.get(catName.toLowerCase()) || null;

    if (inStockSorted.length > 0) {
      const topPick = inStockSorted[0];
      const estQty = estLine?.recommendedQuantity || 1;
      const estBatchCost = Math.round(estQty * topPick.effectivePrice * 100) / 100;
      const withinBudget = numericBudget ? estBatchCost <= numericBudget : false;

      recommended.push({
        _id: topPick._id,
        productId: topPick.productId,
        name: topPick.name,
        categoryName: catName,
        image: topPick.image || '',
        unit: topPick.unit,
        sellingPrice: topPick.sellingPrice,
        effectiveDiscount: topPick.effectiveDiscount,
        effectivePrice: topPick.effectivePrice,
        activeOfferLabel: topPick.activeOfferLabel || '',
        availableQuantity: topPick.availableQuantity,
        stockStatus: topPick.stockStatus,
        estimatedRequiredQty: estLine ? estQty : null,
        estimatedBatchCost: estLine ? estBatchCost : null,
        reason: buildRecommendationReason(topPick, safeQuality, withinBudget, estLine ? estBatchCost : 0),
        alternatives: inStockSorted.slice(1).map((alt) => ({
          _id: alt._id,
          productId: alt.productId,
          name: alt.name,
          unit: alt.unit,
          sellingPrice: alt.sellingPrice,
          effectiveDiscount: alt.effectiveDiscount,
          effectivePrice: alt.effectivePrice,
          availableQuantity: alt.availableQuantity,
          stockStatus: alt.stockStatus,
          priceDifference: Math.round((alt.effectivePrice - topPick.effectivePrice) * 100) / 100,
        })),
      });
    }

    for (const oos of outOfStockList) {
      unavailableWithAlternatives.push({
        unavailableProduct: {
          _id: oos._id,
          productId: oos.productId,
          name: oos.name,
          categoryName: catName,
          unit: oos.unit,
          sellingPrice: oos.sellingPrice,
          effectivePrice: oos.effectivePrice,
          stockStatus: oos.stockStatus,
          availableQuantity: 0,
        },
        availableAlternatives: inStockSorted.map((alt) => ({
          _id: alt._id,
          productId: alt.productId,
          name: alt.name,
          image: alt.image || '',
          unit: alt.unit,
          effectivePrice: alt.effectivePrice,
          effectiveDiscount: alt.effectiveDiscount,
          availableQuantity: alt.availableQuantity,
          stockStatus: alt.stockStatus,
        })),
        explanation:
          inStockSorted.length > 0
            ? `"${oos.name}" is currently Out of Stock. Consider "${inStockSorted[0].name}" (${inStockSorted[0].availableQuantity} ${inStockSorted[0].unit} available at ₹${inStockSorted[0].effectivePrice}/${inStockSorted[0].unit}).`
            : `"${oos.name}" is currently Out of Stock and no active in-stock alternatives are listed in ${catName} right now.`,
      });
    }
  }

  return {
    criteria: {
      constructionType: safeType,
      buildingType: safeBuilding,
      builtUpAreaSqFt: safeArea,
      floors: safeFloors,
      quality: safeQuality,
      category: catNormalized,
      budget: numericBudget,
    },
    recommended,
    unavailableWithAlternatives,
    estimatedSummary: {
      subtotal: boqEstimate.subtotal,
      deliveryCharges: boqEstimate.deliveryCharges,
      taxAmount: boqEstimate.taxAmount,
      grandTotal: boqEstimate.grandTotal,
    },
    disclaimer:
      "Recommendations and material pairings use live Srii Thulasi Trader's inventory and heuristic rules. They are NOT engineering-certified structural specifications.",
  };
}

/**
 * Construction Budget Planning Assistant powered by live MongoDB catalog + estimationEngine.
 */
export async function generateConstructionBudgetPlan({
  projectType = 'Residential',
  buildingType = 'Individual House',
  builtUpAreaSqFt = 1200,
  floors = 1,
  quality = 'Standard',
  minBudget = 0,
  maxBudget = 0,
} = {}) {
  const safeType = VALID_CONSTRUCTION_TYPES.includes(projectType) ? projectType : 'Residential';
  const safeBuilding = VALID_BUILDING_TYPES.includes(buildingType) ? buildingType : 'Individual House';
  const safeQuality = VALID_QUALITY_TIERS.includes(quality) ? quality : 'Standard';
  const safeArea = Math.min(Math.max(Number(builtUpAreaSqFt) || 1200, 100), 200000);
  const safeFloors = Math.min(Math.max(Math.round(Number(floors) || 1), 1), 50);
  const minB = Math.max(Number(minBudget) || 0, 0);
  const maxB = Math.max(Number(maxBudget) || 0, 0);

  let companySettings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
  if (!companySettings) {
    companySettings = await CompanySetting.create({ key: 'thulasy_settings' });
  }

  const [categories, rawProducts] = await Promise.all([
    Category.find({ status: 'Active' }).sort({ name: 1 }).lean(),
    Product.find({ status: 'Active' }).populate('category', 'name categoryId').lean(),
  ]);

  const boq = calculateServerBoq({
    projectDetails: {
      projectName: `${safeType} Budget Plan (${safeArea} sq.ft)`,
      constructionType: safeType,
      buildingType: safeBuilding,
      builtUpAreaSqFt: safeArea,
      floors: safeFloors,
      quality: safeQuality,
      rooms: Math.max(Math.round(safeArea / 300), 2),
      bathrooms: Math.max(safeFloors + 1, 1),
      projectLocation: companySettings.city || 'Chennai',
      estimatedStartDate: new Date(Date.now() + 14 * 86400000),
    },
    companySettings,
    liveProducts: rawProducts,
    categories,
  });

  const grandTotal = boq.grandTotal || 0;
  let budgetStatus = 'Estimated Material Budget Calculated';
  let budgetDifference = 0;

  if (maxB > 0 && grandTotal > maxB) {
    budgetDifference = Math.round((grandTotal - maxB) * 100) / 100;
    budgetStatus = `Above Target Max Budget by ₹${budgetDifference.toLocaleString('en-IN')}`;
  } else if (minB > 0 && grandTotal < minB) {
    budgetDifference = Math.round((minB - grandTotal) * 100) / 100;
    budgetStatus = `Below Target Min Budget by ₹${budgetDifference.toLocaleString('en-IN')}`;
  } else if (maxB > 0 || minB > 0) {
    budgetStatus = 'Within Your Target Material Budget Range';
  }

  // Find lower-priced in-stock alternatives where available
  const costSavingSuggestions = [];
  for (const item of boq.items) {
    const alts = (item.alternatives || []).filter(
      (a) => a.availableQuantity > 0 && String(a._id) !== String(item.product)
    );
    const cheaper = alts.sort((a, b) => a.effectivePrice - b.effectivePrice)[0];
    if (cheaper && cheaper.effectivePrice < item.unitPrice) {
      const potentialSavings = Math.round((item.unitPrice - cheaper.effectivePrice) * item.requiredQuantity);
      costSavingSuggestions.push({
        categoryName: item.categoryName,
        currentProduct: item.productName,
        suggestedAlternative: cheaper.name,
        suggestedProductId: cheaper._id,
        unitPrice: cheaper.effectivePrice,
        potentialSavings,
      });
    }
  }

  const categoryBreakdown = boq.items.map((i) => ({
    materialKey: i.materialKey,
    categoryName: i.categoryName,
    materialLabel: i.materialLabel,
    product: i.product,
    productId: i.productId,
    productName: i.productName,
    unit: i.unit,
    requiredQuantity: i.requiredQuantity,
    unitPrice: i.unitPrice,
    lineTotal: i.lineTotal,
    availabilityStatus: i.availabilityStatus,
    sharePercent:
      boq.subtotal > 0 ? Math.round((i.lineTotal / boq.subtotal) * 1000) / 10 : 0,
  }));

  return {
    inputs: {
      projectType: safeType,
      buildingType: safeBuilding,
      builtUpAreaSqFt: safeArea,
      floors: safeFloors,
      quality: safeQuality,
      minBudget: minB,
      maxBudget: maxB,
    },
    summary: {
      subtotal: boq.subtotal,
      deliveryCharges: boq.deliveryCharges,
      taxPercent: boq.taxPercent,
      taxAmount: boq.taxAmount,
      grandTotal,
      budgetStatus,
      budgetDifference,
    },
    categoryBreakdown,
    costSavingSuggestions,
    disclaimer:
      'Indicative Material Budget Only: Actual project costs depend on site soil conditions, labour charges, structural steel detailing, plumbing/electrical fixture grades, and architectural design fees. Always verify with a licensed engineer/contractor.',
  };
}
