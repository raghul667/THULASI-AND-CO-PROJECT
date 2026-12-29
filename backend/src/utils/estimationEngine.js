export const VALID_CONSTRUCTION_TYPES = ['Residential', 'Commercial'];
export const VALID_BUILDING_TYPES = ['Individual House', 'Apartment', 'Other'];
export const VALID_QUALITY_TIERS = ['Basic', 'Standard', 'Premium'];
export const VALID_BOQ_STATUSES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Quotation Sent',
  'Accepted',
  'Rejected',
];

export const DEFAULT_ESTIMATION_CONFIG = {
  cementBagsPerSqFt: 0.42,
  steelKgPerSqFt: 3.8,
  bricksPiecesPerSqFt: 9.5,
  sandCftPerSqFt: 1.8,
  aggregatesCftPerSqFt: 1.35,
  paintLitresPerSqFt: 0.14,
  tilesSqFtRatio: 1.1,
  plumbingUnitsPerBathroom: 6,
  electricalBundlesPerRoom: 1.5,
  extraFloorFactor: 0.06,
  qualityMultipliers: {
    Basic: 0.9,
    Standard: 1.0,
    Premium: 1.18,
  },
  constructionTypeMultipliers: {
    Residential: 1.0,
    Commercial: 1.15,
  },
  buildingTypeMultipliers: {
    'Individual House': 1.0,
    Apartment: 1.08,
    Other: 1.05,
  },
  includeTaxInBoq: true,
  boqTaxPercent: 18,
  freeDeliveryThreshold: 15000,
  standardDeliveryCharge: 450,
  assumptionsNote:
    'Material quantities are calculated using standard empirical construction thumb rules adjusted for built-up area, number of floors, construction type, building type, quality grade, room count, and bathroom count.',
  disclaimer:
    'Approximate Estimate Only: This Bill of Quantities (BOQ) is intended for preliminary budgeting and material planning. It is NOT engineering-certified and must not replace structural drawings or formal take-offs from a qualified architect or structural engineer.',
};

export const CANONICAL_MATERIALS = [
  {
    key: 'cement',
    label: 'Cement (50kg Structural Bags)',
    categoryHint: 'Cement',
    engineeringUnit: 'Bags',
    basis: 'area',
    rateKey: 'cementBagsPerSqFt',
  },
  {
    key: 'steel',
    label: 'TMT Steel Reinforcement',
    categoryHint: 'Steel',
    engineeringUnit: 'Kg',
    basis: 'area',
    rateKey: 'steelKgPerSqFt',
  },
  {
    key: 'bricks',
    label: 'Bricks / Masonry Blocks',
    categoryHint: 'Bricks',
    engineeringUnit: 'Pieces',
    basis: 'area',
    rateKey: 'bricksPiecesPerSqFt',
  },
  {
    key: 'sand',
    label: 'Construction Sand (M-Sand / River Sand)',
    categoryHint: 'Sand',
    engineeringUnit: 'Cubic Ft',
    basis: 'area',
    rateKey: 'sandCftPerSqFt',
  },
  {
    key: 'aggregates',
    label: 'Coarse Aggregates / Blue Metal',
    categoryHint: 'Aggregates',
    engineeringUnit: 'Cubic Ft',
    basis: 'area',
    rateKey: 'aggregatesCftPerSqFt',
  },
  {
    key: 'paint',
    label: 'Wall Primer & Exterior/Interior Paint',
    categoryHint: 'Paint',
    engineeringUnit: 'Litres',
    basis: 'area',
    rateKey: 'paintLitresPerSqFt',
  },
  {
    key: 'tiles',
    label: 'Floor & Wall Tiles',
    categoryHint: 'Tiles',
    engineeringUnit: 'Sq Ft',
    basis: 'area',
    rateKey: 'tilesSqFtRatio',
  },
  {
    key: 'plumbing',
    label: 'Plumbing Pipes & Sanitary Fittings',
    categoryHint: 'Plumbing Materials',
    engineeringUnit: 'Units',
    basis: 'bathrooms',
    rateKey: 'plumbingUnitsPerBathroom',
  },
  {
    key: 'electrical',
    label: 'Electrical Wiring Cables & Conduits',
    categoryHint: 'Electrical Materials',
    engineeringUnit: 'Bundles',
    basis: 'rooms',
    rateKey: 'electricalBundlesPerRoom',
  },
];

/**
 * Compute live selling price & active promotional offer for a product document.
 */
export function enrichProductWithLiveOffer(productDoc, now = new Date()) {
  const offer = productDoc.scheduledOffer || {};
  const offerLive = Boolean(
    offer.isActive &&
      (!offer.startDate || new Date(offer.startDate) <= now) &&
      (!offer.endDate || new Date(offer.endDate) >= now)
  );
  const effectiveDiscount = offerLive
    ? Math.max(productDoc.discount || 0, offer.discountPercent || 0)
    : productDoc.discount || 0;
  const effectivePrice =
    Math.round(productDoc.sellingPrice * (1 - effectiveDiscount / 100) * 100) / 100;

  return {
    ...productDoc,
    effectiveDiscount,
    effectivePrice,
    activeOfferLabel: offerLive ? offer.label : '',
    offerLive,
  };
}

export function getMergedEstimationConfig(companySettings) {
  const raw = companySettings?.estimationConfig || {};
  return {
    ...DEFAULT_ESTIMATION_CONFIG,
    ...raw,
    qualityMultipliers: {
      ...DEFAULT_ESTIMATION_CONFIG.qualityMultipliers,
      ...(raw.qualityMultipliers || {}),
    },
    constructionTypeMultipliers: {
      ...DEFAULT_ESTIMATION_CONFIG.constructionTypeMultipliers,
      ...(raw.constructionTypeMultipliers || {}),
    },
    buildingTypeMultipliers: {
      ...DEFAULT_ESTIMATION_CONFIG.buildingTypeMultipliers,
      ...(raw.buildingTypeMultipliers || {}),
    },
  };
}

export function validateProjectDetails(raw = {}) {
  const errors = [];

  const projectName = String(raw.projectName || '').trim();
  const constructionType = String(raw.constructionType || '').trim();
  const buildingType = String(raw.buildingType || '').trim();
  const quality = String(raw.quality || '').trim();
  const projectLocation = String(raw.projectLocation || '').trim();
  const builtUpAreaSqFt = Number(raw.builtUpAreaSqFt);
  const floors = Number(raw.floors);
  const rooms = Number(raw.rooms);
  const bathrooms = Number(raw.bathrooms);
  const startDateObj = raw.estimatedStartDate ? new Date(raw.estimatedStartDate) : null;

  if (projectName.length < 3) {
    errors.push('Project Name must be at least 3 characters.');
  }
  if (!VALID_CONSTRUCTION_TYPES.includes(constructionType)) {
    errors.push('Construction Type must be Residential or Commercial.');
  }
  if (!VALID_BUILDING_TYPES.includes(buildingType)) {
    errors.push('Building Type must be Individual House, Apartment, or Other.');
  }
  if (!Number.isFinite(builtUpAreaSqFt) || builtUpAreaSqFt < 100 || builtUpAreaSqFt > 500000) {
    errors.push('Total Built-up Area must be between 100 and 500,000 sq.ft.');
  }
  if (!Number.isInteger(floors) || floors < 1 || floors > 50) {
    errors.push('Number of Floors must be a whole number between 1 and 50.');
  }
  if (!VALID_QUALITY_TIERS.includes(quality)) {
    errors.push('Construction Quality must be Basic, Standard, or Premium.');
  }
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 500) {
    errors.push('Number of Rooms must be at least 1.');
  }
  if (!Number.isInteger(bathrooms) || bathrooms < 1 || bathrooms > 200) {
    errors.push('Number of Bathrooms must be at least 1.');
  }
  if (projectLocation.length < 2) {
    errors.push('Project Location is required.');
  }
  if (!startDateObj || Number.isNaN(startDateObj.getTime())) {
    errors.push('A valid Estimated Start Date is required.');
  }

  return {
    valid: errors.length === 0,
    errors,
    cleaned: {
      projectName,
      constructionType,
      buildingType,
      builtUpAreaSqFt,
      floors,
      quality,
      rooms,
      bathrooms,
      projectLocation,
      estimatedStartDate: startDateObj,
    },
  };
}

/**
 * Convert engineering estimate units to a catalog product's selling unit
 * so Required Quantity * Unit Price = Estimated Material Cost holds exactly.
 */
export function convertEngineeringQtyToCatalogUnit(materialKey, engineeringQty, catalogUnit = '') {
  const unitLower = String(catalogUnit || '').trim().toLowerCase();

  if (materialKey === 'steel' && unitLower === 'ton') {
    return {
      recommendedCatalogQty: Math.max(Math.ceil(engineeringQty / 1000), 1),
      conversionNote: `Converted ${engineeringQty.toLocaleString('en-IN')} kg ÷ 1,000 kg/Ton`,
    };
  }

  if ((materialKey === 'sand' || materialKey === 'aggregates') && unitLower === 'brass') {
    return {
      recommendedCatalogQty: Math.max(Math.ceil(engineeringQty / 100), 1),
      conversionNote: `Converted ${engineeringQty.toLocaleString('en-IN')} CFT ÷ 100 CFT/Brass`,
    };
  }

  if (materialKey === 'bricks' && (unitLower === 'cubic ft' || unitLower === 'cft')) {
    // 1 Cubic Ft masonry block/brick equivalent ≈ 14 standard clay bricks
    return {
      recommendedCatalogQty: Math.max(Math.ceil(engineeringQty / 14), 1),
      conversionNote: `Converted ${engineeringQty.toLocaleString('en-IN')} brick eq. ÷ 14 per CFT`,
    };
  }

  return {
    recommendedCatalogQty: Math.max(Math.ceil(engineeringQty), 1),
    conversionNote: '',
  };
}

/**
 * Compute complete server-authoritative BOQ breakdown from project details & live MongoDB catalog.
 */
export function calculateServerBoq({
  projectDetails,
  companySettings,
  itemOverrides = [],
  liveProducts = [],
  categories = [],
}) {
  const now = new Date();
  const cfg = getMergedEstimationConfig(companySettings);

  const qualityMult = cfg.qualityMultipliers[projectDetails.quality] ?? 1.0;
  const typeMult = cfg.constructionTypeMultipliers[projectDetails.constructionType] ?? 1.0;
  const buildingMult = cfg.buildingTypeMultipliers[projectDetails.buildingType] ?? 1.0;
  const floorMult = 1 + Math.max(projectDetails.floors - 1, 0) * cfg.extraFloorFactor;
  const combinedMultiplier = Math.round(qualityMult * typeMult * buildingMult * floorMult * 1000) / 1000;

  const overrideMap = new Map(
    (Array.isArray(itemOverrides) ? itemOverrides : []).map((o) => [String(o.materialKey), o])
  );

  const enrichedProducts = liveProducts.map((p) => enrichProductWithLiveOffer(p, now));

  const computedItems = CANONICAL_MATERIALS.map((spec) => {
    const matchedCategory =
      categories.find((c) => c.name.toLowerCase() === spec.categoryHint.toLowerCase()) ||
      categories.find((c) => c.name.toLowerCase().includes(spec.categoryHint.toLowerCase())) ||
      null;

    // Candidate products belonging to this material's category
    const categoryProducts = matchedCategory
      ? enrichedProducts.filter(
          (p) => String(p.category?._id || p.category) === String(matchedCategory._id)
        )
      : enrichedProducts.filter((p) =>
          (p.category?.name || '').toLowerCase().includes(spec.categoryHint.toLowerCase())
        );

    const rate = Number(cfg[spec.rateKey]) || 1;
    let rawEngQty = 0;

    if (spec.basis === 'area') {
      // Scale structural reinforcement & wall materials smoothly across floors & area
      const structuralSteelBoost =
        spec.key === 'steel' ? 1 + Math.max(projectDetails.floors - 1, 0) * 0.04 : 1;
      rawEngQty =
        projectDetails.builtUpAreaSqFt * rate * combinedMultiplier * structuralSteelBoost;
    } else if (spec.basis === 'bathrooms') {
      rawEngQty =
        projectDetails.bathrooms * rate * qualityMult * typeMult * (1 + Math.max(projectDetails.floors - 1, 0) * 0.05);
    } else if (spec.basis === 'rooms') {
      rawEngQty =
        projectDetails.rooms * rate * qualityMult * typeMult * buildingMult;
    }

    const engineeringQuantity = Math.max(Math.ceil(rawEngQty), 1);

    const override = overrideMap.get(spec.key);
    let selectedProduct = null;

    if (override?.selectedProductId) {
      selectedProduct =
        categoryProducts.find((p) => String(p._id) === String(override.selectedProductId)) ||
        enrichedProducts.find((p) => String(p._id) === String(override.selectedProductId)) ||
        null;
    }

    if (!selectedProduct) {
      // Prefer in-stock active product automatically, fallback to first active product in category
      selectedProduct =
        categoryProducts.find((p) => p.availableQuantity > 0) || categoryProducts[0] || null;
    }

    const { recommendedCatalogQty, conversionNote } = convertEngineeringQtyToCatalogUnit(
      spec.key,
      engineeringQuantity,
      selectedProduct?.unit || spec.engineeringUnit
    );

    let requiredQuantity = recommendedCatalogQty;
    if (
      override &&
      override.manualQuantity !== undefined &&
      override.manualQuantity !== null &&
      override.manualQuantity !== ''
    ) {
      const parsedManual = Number(override.manualQuantity);
      if (Number.isFinite(parsedManual) && parsedManual >= 0) {
        requiredQuantity = Math.round(parsedManual);
      }
    }

    const isQuantityEdited = requiredQuantity !== recommendedCatalogQty;

    let availabilityStatus = 'Unavailable';
    let originalUnitPrice = 0;
    let discountPercent = 0;
    let unitPrice = 0;
    let availableStock = 0;

    if (selectedProduct) {
      availableStock = Math.max(Number(selectedProduct.availableQuantity) || 0, 0);
      originalUnitPrice = Number(selectedProduct.sellingPrice) || 0;
      discountPercent = Number(selectedProduct.effectiveDiscount) || 0;
      unitPrice = Number(selectedProduct.effectivePrice) || 0;

      if (availableStock <= 0) {
        availabilityStatus = 'Out of Stock';
      } else if (requiredQuantity > availableStock) {
        availabilityStatus = 'Partial Stock';
      } else {
        availabilityStatus = 'Available';
      }
    }

    // Never price unavailable items that do not exist in active catalogue;
    // out-of-stock products show catalog unit rate, OR 0 only if no catalog item exists.
    const lineTotal = selectedProduct
      ? Math.round(requiredQuantity * unitPrice * 100) / 100
      : 0;

    const alternatives = categoryProducts.map((p) => ({
      _id: p._id,
      productId: p.productId,
      name: p.name,
      image: p.image || '',
      unit: p.unit,
      sellingPrice: p.sellingPrice,
      effectiveDiscount: p.effectiveDiscount,
      effectivePrice: p.effectivePrice,
      availableQuantity: p.availableQuantity,
      stockStatus: p.stockStatus,
    }));

    return {
      materialKey: spec.key,
      materialLabel: spec.label,
      categoryName: matchedCategory?.name || spec.categoryHint,
      categoryId: matchedCategory?._id || null,
      product: selectedProduct?._id || null,
      productId: selectedProduct?.productId || '',
      productName: selectedProduct?.name || '',
      productImage: selectedProduct?.image || '',
      unit: selectedProduct?.unit || spec.engineeringUnit,
      engineeringQuantity,
      engineeringUnit: spec.engineeringUnit,
      recommendedQuantity: recommendedCatalogQty,
      requiredQuantity,
      isQuantityEdited,
      originalUnitPrice,
      discountPercent,
      unitPrice,
      lineTotal,
      availabilityStatus,
      availableStock,
      conversionNote,
      alternatives,
    };
  });

  const subtotal = Math.round(computedItems.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
  const deliveryCharges =
    subtotal > 0 && subtotal < cfg.freeDeliveryThreshold ? cfg.standardDeliveryCharge : 0;
  const taxPercent = cfg.includeTaxInBoq ? cfg.boqTaxPercent : 0;
  const taxAmount = Math.round(((subtotal + deliveryCharges) * taxPercent) / 100 * 100) / 100;
  const grandTotal = Math.round((subtotal + deliveryCharges + taxAmount) * 100) / 100;

  const assumptionsSnapshot = {
    rates: {
      cementBagsPerSqFt: cfg.cementBagsPerSqFt,
      steelKgPerSqFt: cfg.steelKgPerSqFt,
      bricksPiecesPerSqFt: cfg.bricksPiecesPerSqFt,
      sandCftPerSqFt: cfg.sandCftPerSqFt,
      aggregatesCftPerSqFt: cfg.aggregatesCftPerSqFt,
      paintLitresPerSqFt: cfg.paintLitresPerSqFt,
      tilesSqFtRatio: cfg.tilesSqFtRatio,
      plumbingUnitsPerBathroom: cfg.plumbingUnitsPerBathroom,
      electricalBundlesPerRoom: cfg.electricalBundlesPerRoom,
    },
    multipliers: {
      qualityTier: projectDetails.quality,
      qualityMultiplier: qualityMult,
      constructionType: projectDetails.constructionType,
      constructionTypeMultiplier: typeMult,
      buildingType: projectDetails.buildingType,
      buildingTypeMultiplier: buildingMult,
      floors: projectDetails.floors,
      extraFloorFactorPerFloor: cfg.extraFloorFactor,
      floorMultiplier: Math.round(floorMult * 1000) / 1000,
      combinedAreaMultiplier: combinedMultiplier,
    },
    chargesAndTax: {
      freeDeliveryThreshold: cfg.freeDeliveryThreshold,
      standardDeliveryCharge: cfg.standardDeliveryCharge,
      includeTaxInBoq: cfg.includeTaxInBoq,
      boqTaxPercent: taxPercent,
    },
    assumptionsNote: cfg.assumptionsNote,
  };

  return {
    projectDetails,
    items: computedItems,
    subtotal,
    deliveryCharges,
    taxPercent,
    taxAmount,
    grandTotal,
    assumptionsSnapshot,
    disclaimer: cfg.disclaimer,
  };
}
