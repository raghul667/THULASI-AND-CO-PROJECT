import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileDown,
  FileSpreadsheet,
  FolderClock,
  Info,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import {
  exportBoqPdf,
  formatCurrencyINR,
  formatDateShort,
} from '../../utils/exportUtils';

const AVAILABILITY_TONE = {
  Available: 'success',
  'Partial Stock': 'warning',
  'Out of Stock': 'error',
  Unavailable: 'neutral',
};

const BOQ_STATUS_TONE = {
  Draft: 'neutral',
  Submitted: 'gold',
  'Under Review': 'navy',
  'Quotation Sent': 'gold',
  Accepted: 'success',
  Rejected: 'error',
};

function defaultStartDate() {
  return new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
}

export function CustomerCostEstimatorPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [initialLoading, setInitialLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [savingBoq, setSavingBoq] = useState(false);
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [addingCart, setAddingCart] = useState(false);

  const [companyInfo, setCompanyInfo] = useState(null);
  const [estimationConfig, setEstimationConfig] = useState(null);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [savedBoqs, setSavedBoqs] = useState([]);

  // Project details form state
  const [projectForm, setProjectForm] = useState({
    projectName: 'Residential Home Construction',
    constructionType: 'Residential',
    buildingType: 'Individual House',
    builtUpAreaSqFt: '1200',
    floors: '1',
    quality: 'Standard',
    rooms: '4',
    bathrooms: '2',
    projectLocation: [user?.city, user?.state].filter(Boolean).join(', ') || 'Chennai, Tamil Nadu',
    estimatedStartDate: defaultStartDate(),
  });
  const [customerNotes, setCustomerNotes] = useState('');
  const [formErrors, setFormErrors] = useState({});

  // Overrides map per materialKey: { selectedProductId, manualQuantity }
  const [itemOverrides, setItemOverrides] = useState({});
  const [selectedCartKeys, setSelectedCartKeys] = useState({});
  const [activeBoq, setActiveBoq] = useState(null);
  const [activeSavedId, setActiveSavedId] = useState(null);
  const [isViewingHistorical, setIsViewingHistorical] = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const validateFormClient = useCallback((form) => {
    const errs = {};
    if (!form.projectName || form.projectName.trim().length < 3) {
      errs.projectName = 'Project name must be at least 3 characters.';
    }
    const area = Number(form.builtUpAreaSqFt);
    if (!Number.isFinite(area) || area < 100 || area > 500000) {
      errs.builtUpAreaSqFt = 'Enter area between 100 and 500,000 sq.ft.';
    }
    const floors = Number(form.floors);
    if (!Number.isInteger(floors) || floors < 1 || floors > 50) {
      errs.floors = 'Floors must be a whole number (1–50).';
    }
    const rooms = Number(form.rooms);
    if (!Number.isInteger(rooms) || rooms < 1) {
      errs.rooms = 'Rooms must be at least 1.';
    }
    const bathrooms = Number(form.bathrooms);
    if (!Number.isInteger(bathrooms) || bathrooms < 1) {
      errs.bathrooms = 'Bathrooms must be at least 1.';
    }
    if (!form.projectLocation || form.projectLocation.trim().length < 2) {
      errs.projectLocation = 'Project location is required.';
    }
    if (!form.estimatedStartDate) {
      errs.estimatedStartDate = 'Select an estimated start date.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }, []);

  const serializeOverrides = useCallback(
    (overridesObj) =>
      Object.entries(overridesObj).map(([materialKey, val]) => ({
        materialKey,
        selectedProductId: val.selectedProductId || null,
        manualQuantity:
          val.manualQuantity !== undefined && val.manualQuantity !== ''
            ? Number(val.manualQuantity)
            : undefined,
      })),
    []
  );

  const runServerCalculation = useCallback(
    async (form = projectForm, overridesObj = itemOverrides, showSuccessToast = false) => {
      if (!validateFormClient(form)) {
        toast.error('Please correct the highlighted project details.', 'Validation Error');
        return null;
      }

      setCalculating(true);
      try {
        const res = await customerAPI.calculateBoq({
          projectDetails: {
            projectName: form.projectName.trim(),
            constructionType: form.constructionType,
            buildingType: form.buildingType,
            builtUpAreaSqFt: Number(form.builtUpAreaSqFt),
            floors: Number(form.floors),
            quality: form.quality,
            rooms: Number(form.rooms),
            bathrooms: Number(form.bathrooms),
            projectLocation: form.projectLocation.trim(),
            estimatedStartDate: form.estimatedStartDate,
          },
          items: serializeOverrides(overridesObj),
        });

        const calculated = res.data?.boq;
        if (res.data?.company) setCompanyInfo(res.data.company);
        setActiveBoq(calculated);
        setIsViewingHistorical(false);

        // Sync selected cart keys for available materials on fresh calculate
        setSelectedCartKeys((prev) => {
          const next = { ...prev };
          for (const item of calculated?.items || []) {
            if (next[item.materialKey] === undefined) {
              next[item.materialKey] =
                item.availabilityStatus === 'Available' ||
                item.availabilityStatus === 'Partial Stock';
            }
          }
          return next;
        });

        if (showSuccessToast) {
          toast.success('Quantities and live MongoDB catalog prices calculated.', 'BOQ Calculated');
        }
        return calculated;
      } catch (err) {
        toast.error(err.message, 'Calculation Failed');
        return null;
      } finally {
        setCalculating(false);
      }
    },
    [projectForm, itemOverrides, validateFormClient, serializeOverrides, toast]
  );

  const loadSavedBoqs = useCallback(async () => {
    try {
      const res = await customerAPI.getMyBoqs();
      setSavedBoqs(res.data?.boqs || []);
    } catch {
      // ignore initial history load issues silently
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      setInitialLoading(true);
      try {
        const [cfgRes, boqsRes] = await Promise.all([
          customerAPI.getBoqConfig(),
          customerAPI.getMyBoqs(),
        ]);
        if (!active) return;
        setCompanyInfo(cfgRes.data?.company || null);
        setEstimationConfig(cfgRes.data?.estimationConfig || null);
        setCatalogProducts(cfgRes.data?.products || []);
        setSavedBoqs(boqsRes.data?.boqs || []);
      } catch (err) {
        if (active) toast.error(err.message, 'Estimator Initialization Error');
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [toast]);

  // Run initial baseline calculation cleanly after config loads
  useEffect(() => {
    if (!initialLoading && !activeBoq) {
      runServerCalculation(projectForm, {}, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLoading]);

  const handleProjectFieldChange = (field, value) => {
    setProjectForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleCalculateSubmit = async (e) => {
    e.preventDefault();
    setActiveSavedId(null);
    await runServerCalculation(projectForm, itemOverrides, true);
  };

  const handleSelectAlternativeProduct = async (materialKey, selectedProductId) => {
    const nextOverrides = {
      ...itemOverrides,
      [materialKey]: {
        ...(itemOverrides[materialKey] || {}),
        selectedProductId,
        manualQuantity: undefined, // recalculate recommended qty for the new product's unit!
      },
    };
    setItemOverrides(nextOverrides);
    await runServerCalculation(projectForm, nextOverrides, false);
  };

  const handleManualQuantityChange = (materialKey, rawValue) => {
    if (rawValue !== '' && Number(rawValue) < 0) return;

    setItemOverrides((prev) => ({
      ...prev,
      [materialKey]: {
        ...(prev[materialKey] || {}),
        selectedProductId:
          prev[materialKey]?.selectedProductId ||
          activeBoq?.items?.find((i) => i.materialKey === materialKey)?.product ||
          null,
        manualQuantity: rawValue,
      },
    }));

    // Live UI preview mirror using backend unitPrice & charges rule
    setActiveBoq((prev) => {
      if (!prev) return prev;
      const qtyNum = rawValue === '' ? 0 : Math.max(Math.round(Number(rawValue) || 0), 0);
      const nextItems = prev.items.map((item) => {
        if (item.materialKey !== materialKey) return item;
        const edited = qtyNum !== item.recommendedQuantity;
        const availabilityStatus = !item.product
          ? 'Unavailable'
          : item.availableStock <= 0
            ? 'Out of Stock'
            : qtyNum > item.availableStock
              ? 'Partial Stock'
              : 'Available';
        return {
          ...item,
          requiredQuantity: qtyNum,
          isQuantityEdited: edited,
          availabilityStatus,
          lineTotal: item.product ? Math.round(qtyNum * item.unitPrice * 100) / 100 : 0,
        };
      });

      const threshold = Number(prev.assumptionsSnapshot?.chargesAndTax?.freeDeliveryThreshold ?? 15000);
      const stdDelivery = Number(prev.assumptionsSnapshot?.chargesAndTax?.standardDeliveryCharge ?? 450);
      const taxPct = Number(prev.taxPercent ?? 0);
      const subtotal = Math.round(nextItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
      const deliveryCharges = subtotal > 0 && subtotal < threshold ? stdDelivery : 0;
      const taxAmount = Math.round(((subtotal + deliveryCharges) * taxPct) / 100 * 100) / 100;
      const grandTotal = Math.round((subtotal + deliveryCharges + taxAmount) * 100) / 100;

      return { ...prev, items: nextItems, subtotal, deliveryCharges, taxAmount, grandTotal };
    });
  };

  const handleResetQuantity = async (materialKey) => {
    const nextOverrides = {
      ...itemOverrides,
      [materialKey]: {
        ...(itemOverrides[materialKey] || {}),
        manualQuantity: undefined,
      },
    };
    setItemOverrides(nextOverrides);
    if (!isViewingHistorical) {
      await runServerCalculation(projectForm, nextOverrides, false);
    } else {
      setActiveBoq((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item) => {
          if (item.materialKey !== materialKey) return item;
          const qty = item.recommendedQuantity;
          return {
            ...item,
            requiredQuantity: qty,
            isQuantityEdited: false,
            lineTotal: item.product ? Math.round(qty * item.unitPrice * 100) / 100 : 0,
          };
        });
        const threshold = Number(prev.assumptionsSnapshot?.chargesAndTax?.freeDeliveryThreshold ?? 15000);
        const stdDelivery = Number(prev.assumptionsSnapshot?.chargesAndTax?.standardDeliveryCharge ?? 450);
        const taxPct = Number(prev.taxPercent ?? 0);
        const subtotal = Math.round(nextItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
        const deliveryCharges = subtotal > 0 && subtotal < threshold ? stdDelivery : 0;
        const taxAmount = Math.round(((subtotal + deliveryCharges) * taxPct) / 100 * 100) / 100;
        const grandTotal = Math.round((subtotal + deliveryCharges + taxAmount) * 100) / 100;
        return { ...prev, items: nextItems, subtotal, deliveryCharges, taxAmount, grandTotal };
      });
    }
  };

  const buildPersistPayload = (submitForQuotation = false) => ({
    projectDetails: {
      projectName: projectForm.projectName.trim(),
      constructionType: projectForm.constructionType,
      buildingType: projectForm.buildingType,
      builtUpAreaSqFt: Number(projectForm.builtUpAreaSqFt),
      floors: Number(projectForm.floors),
      quality: projectForm.quality,
      rooms: Number(projectForm.rooms),
      bathrooms: Number(projectForm.bathrooms),
      projectLocation: projectForm.projectLocation.trim(),
      estimatedStartDate: projectForm.estimatedStartDate,
    },
    items: (activeBoq?.items || []).map((item) => ({
      materialKey: item.materialKey,
      selectedProductId: item.product || null,
      manualQuantity: item.requiredQuantity,
    })),
    customerNotes: customerNotes.trim(),
    submitForQuotation,
  });

  const handleSaveBoq = async (submitForQuotation = false) => {
    if (!validateFormClient(projectForm)) {
      toast.error('Please fill all required project fields before saving.', 'Validation Error');
      return;
    }

    const setter = submitForQuotation ? setSubmittingQuote : setSavingBoq;
    setter(true);
    try {
      let res;
      if (activeSavedId && ['Draft', 'Submitted'].includes(activeBoq?.status)) {
        res = await customerAPI.updateBoq(activeSavedId, {
          ...buildPersistPayload(submitForQuotation),
          refreshPrices: !isViewingHistorical,
        });
      } else {
        res = await customerAPI.saveBoq(buildPersistPayload(submitForQuotation));
      }

      const saved = res.data?.boq;
      toast.success(res.message, submitForQuotation ? 'Quotation Requested' : 'BOQ Saved');
      if (saved) {
        setActiveSavedId(saved._id);
        setActiveBoq((prev) => ({
          ...saved,
          items: saved.items.map((si) => {
            const matchAlt = prev?.items?.find((pi) => pi.materialKey === si.materialKey);
            return { ...si, alternatives: matchAlt?.alternatives || [] };
          }),
        }));
      }
      await loadSavedBoqs();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setter(false);
    }
  };

  const handleSubmitExistingDraft = async (boq) => {
    setSubmittingQuote(true);
    try {
      const res = await customerAPI.requestQuotationFromBoq(boq._id);
      toast.success(res.message, 'Quotation Requested');
      await loadSavedBoqs();
      if (activeSavedId === boq._id && res.data?.boq) {
        setActiveBoq((prev) => ({ ...prev, ...res.data.boq }));
      }
    } catch (err) {
      toast.error(err.message, 'Request Failed');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleLoadSavedBoq = async (boqId) => {
    try {
      const res = await customerAPI.getMyBoqById(boqId);
      const doc = res.data?.boq;
      if (!doc) return;

      const pd = doc.projectDetails || {};
      setProjectForm({
        projectName: pd.projectName || '',
        constructionType: pd.constructionType || 'Residential',
        buildingType: pd.buildingType || 'Individual House',
        builtUpAreaSqFt: String(pd.builtUpAreaSqFt || 1200),
        floors: String(pd.floors || 1),
        quality: pd.quality || 'Standard',
        rooms: String(pd.rooms || 4),
        bathrooms: String(pd.bathrooms || 2),
        projectLocation: pd.projectLocation || '',
        estimatedStartDate: pd.estimatedStartDate
          ? new Date(pd.estimatedStartDate).toISOString().slice(0, 10)
          : defaultStartDate(),
      });
      setCustomerNotes(doc.customerNotes || '');
      setActiveSavedId(doc._id);
      setIsViewingHistorical(true);

      // Attach live catalog alternatives for convenience while keeping historical saved prices untouched
      const hydrated = {
        ...doc,
        items: (doc.items || []).map((it) => ({
          ...it,
          alternatives: catalogProducts.filter(
            (p) => String(p.category?._id || p.category) === String(it.categoryId)
          ),
        })),
      };
      setActiveBoq(hydrated);

      const ovMap = {};
      const selMap = {};
      for (const it of doc.items || []) {
        ovMap[it.materialKey] = {
          selectedProductId: it.product || null,
          manualQuantity: it.requiredQuantity,
        };
        selMap[it.materialKey] =
          it.availabilityStatus === 'Available' || it.availabilityStatus === 'Partial Stock';
      }
      setItemOverrides(ovMap);
      setSelectedCartKeys(selMap);
      toast.info(
        `Loaded saved BOQ ${doc.boqId} with historical recorded unit prices.`,
        'Historical BOQ Loaded'
      );
    } catch (err) {
      toast.error(err.message, 'Load BOQ Error');
    }
  };

  const handleAddSelectedToCart = async () => {
    if (!activeBoq?.items?.length) return;

    const chosen = activeBoq.items.filter(
      (i) =>
        selectedCartKeys[i.materialKey] &&
        i.product &&
        i.availableStock > 0 &&
        i.requiredQuantity > 0
    );

    if (chosen.length === 0) {
      toast.error(
        'No selected in-stock materials found. Check boxes or switch out-of-stock items to available alternatives.',
        'Nothing Added'
      );
      return;
    }

    setAddingCart(true);
    let addedCount = 0;
    let cappedCount = 0;
    try {
      for (const item of chosen) {
        const qty = Math.min(item.requiredQuantity, item.availableStock);
        if (qty < item.requiredQuantity) cappedCount += 1;
        if (qty > 0) {
          await addToCart(item.product, qty, { silent: true });
          addedCount += 1;
        }
      }
      toast.success(
        cappedCount > 0
          ? `Added ${addedCount} available materials to cart (${cappedCount} capped to live yard stock).`
          : `Added ${addedCount} BOQ materials to your shopping cart.`,
        'Added to Cart'
      );
      navigate('/customer/cart');
    } catch (err) {
      toast.error(err.message, 'Cart Integration Failed');
    } finally {
      setAddingCart(false);
    }
  };

  const boqForView = activeBoq;
  const boqStatusLocked =
    isViewingHistorical &&
    ['Quotation Sent', 'Accepted', 'Rejected'].includes(boqForView?.status);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-slide-up">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Cost Estimation &amp; BOQ
        </h1>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/customer/quotations">
            <Button variant="outline" size="sm" leftIcon={FileSpreadsheet}>
              My Quotations
            </Button>
          </Link>
          <Link to="/customer/consultancy">
            <Button variant="outline" size="sm" leftIcon={Sparkles}>
              Consult Engineer
            </Button>
          </Link>
        </div>
      </div>

      {/* Prominent Approximate Estimate Disclaimer */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-extrabold uppercase tracking-wider text-xs text-amber-900">
            Approximate Material Estimate Disclaimer
          </p>
          <p className="mt-0.5 leading-relaxed">
            {boqForView?.disclaimer ||
              estimationConfig?.disclaimer ||
              'All calculations provide approximate preliminary material estimates for budgeting only. These values are NOT engineering-certified quantities and do NOT substitute a qualified architect or structural engineer’s design.'}
          </p>
        </div>
      </div>

      {/* Section 1: Project Details Input Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-concrete-200 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-navy-900">1. Construction Project Details</h2>
              <p className="text-xs text-concrete-500">
                Customer: <strong className="text-navy-900">{user?.name}</strong> ({user?.customerId})
              </p>
            </div>
          </div>

          {isViewingHistorical && boqForView?.boqId && (
            <div className="flex items-center gap-2">
              <Badge tone={BOQ_STATUS_TONE[boqForView.status] || 'neutral'} dot>
                Viewing Saved {boqForView.boqId} • {boqForView.status}
              </Badge>
              <Button
                size="sm"
                variant="outline"
                leftIcon={RefreshCw}
                onClick={() => runServerCalculation(projectForm, itemOverrides, true)}
              >
                Use Latest Prices
              </Button>
            </div>
          )}
        </div>

        <form onSubmit={handleCalculateSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Project Name *"
              value={projectForm.projectName}
              onChange={(e) => handleProjectFieldChange('projectName', e.target.value)}
              error={formErrors.projectName}
              placeholder="e.g., Green Park G+1 Villa"
              required
            />

            <Input
              label="Customer Name (Profile Auto-Fill)"
              value={`${user?.name || 'Customer'} (${user?.customerId || ''})`}
              readOnly
              className="bg-concrete-100 cursor-not-allowed"
            />

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Construction Type *
              </label>
              <select
                value={projectForm.constructionType}
                onChange={(e) => handleProjectFieldChange('constructionType', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold text-navy-900 focus:outline-none focus:border-gold-500"
              >
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Building Type *
              </label>
              <select
                value={projectForm.buildingType}
                onChange={(e) => handleProjectFieldChange('buildingType', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold text-navy-900 focus:outline-none focus:border-gold-500"
              >
                <option value="Individual House">Individual House</option>
                <option value="Apartment">Apartment</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <Input
              label="Total Built-up Area (sq.ft) *"
              type="number"
              min="100"
              max="500000"
              value={projectForm.builtUpAreaSqFt}
              onChange={(e) => handleProjectFieldChange('builtUpAreaSqFt', e.target.value)}
              error={formErrors.builtUpAreaSqFt}
              required
            />

            <Input
              label="Number of Floors *"
              type="number"
              min="1"
              max="50"
              value={projectForm.floors}
              onChange={(e) => handleProjectFieldChange('floors', e.target.value)}
              error={formErrors.floors}
              required
            />

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Construction Quality *
              </label>
              <select
                value={projectForm.quality}
                onChange={(e) => handleProjectFieldChange('quality', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold text-navy-900 focus:outline-none focus:border-gold-500"
              >
                <option value="Basic">Basic (Economical Spec)</option>
                <option value="Standard">Standard (IS Balanced Spec)</option>
                <option value="Premium">Premium (Heavy Spec &amp; Finishes)</option>
              </select>
            </div>

            <Input
              label="Number of Rooms *"
              type="number"
              min="1"
              max="500"
              value={projectForm.rooms}
              onChange={(e) => handleProjectFieldChange('rooms', e.target.value)}
              error={formErrors.rooms}
              required
            />

            <Input
              label="Number of Bathrooms *"
              type="number"
              min="1"
              max="200"
              value={projectForm.bathrooms}
              onChange={(e) => handleProjectFieldChange('bathrooms', e.target.value)}
              error={formErrors.bathrooms}
              required
            />

            <Input
              label="Project Location *"
              value={projectForm.projectLocation}
              onChange={(e) => handleProjectFieldChange('projectLocation', e.target.value)}
              error={formErrors.projectLocation}
              placeholder="City, Locality / Pincode"
              required
            />

            <Input
              label="Estimated Start Date *"
              type="date"
              value={projectForm.estimatedStartDate}
              onChange={(e) => handleProjectFieldChange('estimatedStartDate', e.target.value)}
              error={formErrors.estimatedStartDate}
              required
            />

            <Input
              label="Project Notes (Optional)"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Staged site delivery preferences, crane access..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => setShowAssumptions((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-gold-700"
            >
              <Info className="w-4 h-4 text-gold-600" />
              <span>{showAssumptions ? 'Hide' : 'View'} Configurable Estimation Assumptions</span>
              {showAssumptions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <Button type="submit" variant="gold" leftIcon={Calculator} loading={calculating}>
              Calculate Quantities &amp; Live Cost
            </Button>
          </div>
        </form>

        {/* Configurable Estimation Assumptions Box */}
        {showAssumptions && boqForView?.assumptionsSnapshot && (
          <div className="mt-5 p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-3 text-xs">
            <p className="font-extrabold text-navy-900 uppercase tracking-wider">
              Server Estimation Rates &amp; Applied Multipliers (Admin-Configured)
            </p>
            <p className="text-concrete-600">
              {boqForView.assumptionsSnapshot.assumptionsNote}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 font-mono">
              <div className="p-2.5 bg-white rounded-lg border border-concrete-200">
                <p className="text-concrete-500">Cement</p>
                <p className="font-bold text-navy-900">
                  {boqForView.assumptionsSnapshot.rates?.cementBagsPerSqFt} Bag / sq.ft
                </p>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-concrete-200">
                <p className="text-concrete-500">TMT Steel</p>
                <p className="font-bold text-navy-900">
                  {boqForView.assumptionsSnapshot.rates?.steelKgPerSqFt} Kg / sq.ft
                </p>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-concrete-200">
                <p className="text-concrete-500">Bricks / Blocks</p>
                <p className="font-bold text-navy-900">
                  {boqForView.assumptionsSnapshot.rates?.bricksPiecesPerSqFt} Pcs / sq.ft
                </p>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-concrete-200">
                <p className="text-concrete-500">Sand / Aggregates</p>
                <p className="font-bold text-navy-900">
                  {boqForView.assumptionsSnapshot.rates?.sandCftPerSqFt} / {boqForView.assumptionsSnapshot.rates?.aggregatesCftPerSqFt} CFT
                </p>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-concrete-200">
                <p className="text-concrete-500">Combined Multiplier</p>
                <p className="font-bold text-gold-700">
                  ×{boqForView.assumptionsSnapshot.multipliers?.combinedAreaMultiplier} (Q:{boqForView.assumptionsSnapshot.multipliers?.qualityMultiplier}, F:{boqForView.assumptionsSnapshot.multipliers?.floorMultiplier})
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Section 2 & 3: Live Material Breakdown & Editable BOQ Table */}
      {initialLoading ? (
        <SkeletonBlock className="h-80" />
      ) : boqForView ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="p-5 bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <span>2. Material Quantity &amp; Live Price Breakdown</span>
                {isViewingHistorical && (
                  <Badge tone="gold">Historical Prices Preserved</Badge>
                )}
              </h2>
              <p className="text-xs text-concrete-300 mt-0.5">
                Formula: Estimated Material Cost = Required Quantity × Current Backend Unit Price. Edit quantities or select alternative products below.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-gold-300 font-bold">
                Estimated Grand Total
              </p>
              <p className="text-2xl font-extrabold font-mono text-gold-300">
                {formatCurrencyINR(boqForView.grandTotal)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-concrete-100 text-navy-900 text-[11px] uppercase tracking-wider border-b border-concrete-200">
                  <th className="py-3 px-3 text-center">Cart</th>
                  <th className="py-3 px-4">Material &amp; Baseline Est.</th>
                  <th className="py-3 px-4">Catalog Product (Alternative Selector)</th>
                  <th className="py-3 px-3 text-center">Availability</th>
                  <th className="py-3 px-3 text-right">Unit Price</th>
                  <th className="py-3 px-4">Required Qty</th>
                  <th className="py-3 px-4 text-right">Material Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200 text-sm">
                {(boqForView.items || []).map((item) => {
                  const canAdd =
                    Boolean(item.product) &&
                    item.availableStock > 0 &&
                    item.requiredQuantity > 0;
                  const alternatives = item.alternatives || [];

                  return (
                    <tr key={item.materialKey} className="hover:bg-concrete-50/80">
                      <td className="py-3.5 px-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!canAdd}
                          checked={canAdd && Boolean(selectedCartKeys[item.materialKey])}
                          onChange={(e) =>
                            setSelectedCartKeys((prev) => ({
                              ...prev,
                              [item.materialKey]: e.target.checked,
                            }))
                          }
                          aria-label={`Include ${item.materialLabel} for cart`}
                          className="w-4 h-4 accent-gold-600 cursor-pointer disabled:opacity-40"
                        />
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="font-bold text-navy-900">{item.materialLabel}</p>
                        <p className="text-xs text-concrete-500">{item.categoryName}</p>
                        <p className="text-[11px] font-mono text-navy-700 mt-1">
                          Approx. Est: {Number(item.engineeringQuantity || 0).toLocaleString('en-IN')}{' '}
                          {item.engineeringUnit}
                        </p>
                        {item.conversionNote && (
                          <p className="text-[10px] text-concrete-500">{item.conversionNote}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 min-w-[280px]">
                        <div className="flex items-start gap-2.5">
                          <div className="w-11 h-11 rounded-lg overflow-hidden border border-concrete-200 shrink-0">
                            <SafeImage
                              src={item.productImage}
                              alt={item.productName || item.materialLabel}
                              iconClassName="w-5 h-5 text-gold-400"
                            />
                          </div>
                          <div className="flex-1 space-y-1.5 min-w-0">
                            {alternatives.length > 0 && !boqStatusLocked ? (
                              <select
                                value={item.product || ''}
                                onChange={(e) =>
                                  handleSelectAlternativeProduct(item.materialKey, e.target.value)
                                }
                                className="w-full h-9 px-2.5 rounded-lg border border-concrete-300 bg-white text-xs font-semibold text-navy-900 focus:outline-none focus:border-gold-500"
                              >
                                {alternatives.map((alt) => (
                                  <option key={alt._id} value={alt._id}>
                                    {alt.name} — {formatCurrencyINR(alt.effectivePrice)}/{alt.unit}{' '}
                                    ({alt.availableQuantity > 0
                                      ? `${alt.availableQuantity} left`
                                      : 'Out of Stock'})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <p className="text-xs font-bold text-navy-900 line-clamp-2">
                                {item.productName || 'No active catalog product'}
                              </p>
                            )}

                            <p className="text-[11px] text-concrete-500 font-mono">
                              {item.productId ? `${item.productId} · ` : ''}Unit: {item.unit}
                              {item.discountPercent > 0 ? ` · ${item.discountPercent}% off applied` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <Badge tone={AVAILABILITY_TONE[item.availabilityStatus] || 'neutral'} dot>
                          {item.availabilityStatus}
                        </Badge>
                        {item.product && (
                          <p className="text-[10px] font-mono text-concrete-500 mt-1">
                            Stock: {item.availableStock} {item.unit}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        {item.product ? (
                          <div>
                            <p className="font-bold text-navy-900">
                              {formatCurrencyINR(item.unitPrice)}
                            </p>
                            {item.discountPercent > 0 && (
                              <p className="text-[11px] line-through text-concrete-400">
                                {formatCurrencyINR(item.originalUnitPrice)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-concrete-400">Price Not Listed</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 min-w-[155px]">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            disabled={boqStatusLocked}
                            value={item.requiredQuantity}
                            onChange={(e) =>
                              handleManualQuantityChange(item.materialKey, e.target.value)
                            }
                            aria-label={`Required quantity for ${item.materialLabel}`}
                            className="w-24 h-9 px-2.5 rounded-lg border border-concrete-300 bg-white text-sm font-mono font-bold text-navy-900 focus:outline-none focus:border-gold-500 disabled:bg-concrete-100"
                          />
                          {item.isQuantityEdited && !boqStatusLocked && (
                            <button
                              type="button"
                              onClick={() => handleResetQuantity(item.materialKey)}
                              title={`Reset to baseline (${item.recommendedQuantity})`}
                              className="p-1.5 rounded-lg text-gold-700 hover:bg-gold-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {item.isQuantityEdited && (
                          <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-gold-700 bg-gold-50 px-1.5 py-0.5 rounded">
                            Edited (Est: {item.recommendedQuantity})
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-navy-900 whitespace-nowrap">
                        {item.product ? formatCurrencyINR(item.lineTotal) : '₹0 (Unavailable)'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals & Primary Action Buttons */}
          <div className="p-5 sm:p-6 bg-concrete-50 border-t border-concrete-200 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-1.5 text-sm">
              <div className="flex justify-between text-concrete-600">
                <span>Materials Subtotal</span>
                <span className="font-mono font-semibold text-navy-900">
                  {formatCurrencyINR(boqForView.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-concrete-600">
                <span>Delivery Charges</span>
                <span className="font-mono font-semibold text-navy-900">
                  {boqForView.deliveryCharges > 0
                    ? formatCurrencyINR(boqForView.deliveryCharges)
                    : 'FREE'}
                </span>
              </div>
              {boqForView.taxPercent > 0 && (
                <div className="flex justify-between text-concrete-600">
                  <span>Applicable GST ({boqForView.taxPercent}%)</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrencyINR(boqForView.taxAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-concrete-300 text-base sm:text-lg font-extrabold text-navy-900">
                <span>Grand Total (BOQ Estimate)</span>
                <span className="font-mono text-gold-700">
                  {formatCurrencyINR(boqForView.grandTotal)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-wrap lg:justify-end gap-2.5">
              <Button variant="outline" size="sm" leftIcon={Eye} onClick={() => setPreviewOpen(true)}>
                Preview BOQ
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={FileDown}
                onClick={() => exportBoqPdf(boqForView, companyInfo)}
              >
                Download PDF
              </Button>
              {!boqStatusLocked && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={Save}
                  loading={savingBoq}
                  onClick={() => handleSaveBoq(false)}
                >
                  {activeSavedId ? 'Update Saved BOQ' : 'Save BOQ'}
                </Button>
              )}
              {!boqStatusLocked && (
                <Button
                  variant="gold"
                  size="sm"
                  leftIcon={Send}
                  loading={submittingQuote}
                  onClick={() => handleSaveBoq(true)}
                >
                  Request Quotation
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                leftIcon={ShoppingCart}
                loading={addingCart}
                onClick={handleAddSelectedToCart}
              >
                Add Selected to Cart
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Section 4: Customer Saved BOQs History */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-navy-900 flex items-center gap-2">
            <FolderClock className="w-5 h-5 text-gold-600" />
            <span>My Saved BOQs ({savedBoqs.length})</span>
          </h2>
          <p className="text-xs text-concrete-500">
            Saved BOQs retain historical unit prices for audit accuracy.
          </p>
        </div>

        {savedBoqs.length === 0 ? (
          <Card className="py-10 text-center space-y-2">
            <FileSpreadsheet className="w-9 h-9 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No saved BOQs in your account yet</p>
            <p className="text-xs text-concrete-500">
              Click &quot;Save BOQ&quot; or &quot;Request Quotation&quot; above to save your first estimate.
            </p>
          </Card>
        ) : (
          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                    <th className="py-3 px-4">BOQ Reference</th>
                    <th className="py-3 px-4">Project Details</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Recorded Total</th>
                    <th className="py-3 px-4">Status &amp; Quotation</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {savedBoqs.map((b) => (
                    <tr key={b._id} className="hover:bg-concrete-50">
                      <td className="py-3.5 px-4 font-mono font-extrabold text-navy-900 whitespace-nowrap">
                        {b.boqId}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-navy-900">{b.projectDetails?.projectName}</p>
                        <p className="text-xs text-concrete-500">
                          {Number(b.projectDetails?.builtUpAreaSqFt || 0).toLocaleString('en-IN')}{' '}
                          sq.ft · {b.projectDetails?.floors}F · {b.projectDetails?.quality} ·{' '}
                          {b.projectDetails?.projectLocation}
                        </p>
                        {b.adminNotes && (
                          <p className="text-xs text-navy-700 mt-1">
                            <strong>Admin Note:</strong> {b.adminNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-concrete-600 whitespace-nowrap">
                        {formatDateShort(b.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-navy-900 whitespace-nowrap">
                        {formatCurrencyINR(b.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <Badge tone={BOQ_STATUS_TONE[b.status] || 'neutral'} dot>
                          {b.status}
                        </Badge>
                        {b.convertedQuotationId && (
                          <Link
                            to="/customer/quotations"
                            className="block text-[11px] font-mono font-bold text-gold-700 hover:underline"
                          >
                            Quote: {b.convertedQuotationId} →
                          </Link>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={Eye}
                            onClick={() => handleLoadSavedBoq(b._id)}
                          >
                            Load
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={FileDown}
                            onClick={() => exportBoqPdf(b, companyInfo)}
                          >
                            PDF
                          </Button>
                          {b.status === 'Draft' && (
                            <Button
                              size="sm"
                              variant="gold"
                              leftIcon={Send}
                              loading={submittingQuote}
                              onClick={() => handleSubmitExistingDraft(b)}
                            >
                              Request Quote
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      {/* Branded BOQ Preview Modal */}
      {previewOpen && boqForView && (
        <div className="fixed inset-0 z-50 bg-navy-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-modal border border-concrete-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 bg-navy-900 text-white p-5 rounded-xl">
              <div className="space-y-1">
                <BrandLogo variant="dark" size="sm" to="" />
                <p className="text-xs text-gold-300 font-mono font-bold pt-1">
                  BILL OF QUANTITIES (BOQ) • {boqForView.boqId || 'PREVIEW ESTIMATE'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-2 rounded-lg text-concrete-300 hover:bg-navy-800 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-concrete-50 p-4 rounded-xl border border-concrete-200">
              <div className="space-y-1">
                <p className="font-extrabold text-navy-900 uppercase tracking-wider">Customer Details</p>
                <p><strong>Name:</strong> {boqForView.customerName || user?.name}</p>
                <p><strong>Customer ID:</strong> {boqForView.customerId || user?.customerId}</p>
                <p><strong>Email:</strong> {boqForView.customerEmail || user?.email}</p>
                <p><strong>Phone:</strong> {boqForView.customerPhone || user?.phone || '—'}</p>
              </div>
              <div className="space-y-1">
                <p className="font-extrabold text-navy-900 uppercase tracking-wider">Project Specifications</p>
                <p><strong>Project:</strong> {boqForView.projectDetails?.projectName}</p>
                <p>
                  <strong>Scope:</strong> {boqForView.projectDetails?.constructionType} ·{' '}
                  {boqForView.projectDetails?.buildingType} · {boqForView.projectDetails?.quality} Grade
                </p>
                <p>
                  <strong>Size:</strong>{' '}
                  {Number(boqForView.projectDetails?.builtUpAreaSqFt || 0).toLocaleString('en-IN')} sq.ft ·{' '}
                  {boqForView.projectDetails?.floors} Floor(s) · {boqForView.projectDetails?.rooms} Rooms ·{' '}
                  {boqForView.projectDetails?.bathrooms} Baths
                </p>
                <p>
                  <strong>Location:</strong> {boqForView.projectDetails?.projectLocation} ·{' '}
                  <strong>Start:</strong> {formatDateShort(boqForView.projectDetails?.estimatedStartDate)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-concrete-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-900 text-white uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Category / Material</th>
                    <th className="py-2.5 px-3">Catalog Product</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Total Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {(boqForView.items || []).map((it) => (
                    <tr key={it.materialKey}>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-navy-900">{it.materialLabel}</p>
                        <p className="text-[11px] text-concrete-500">{it.categoryName}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        {it.productName || 'Unavailable in catalog'}
                        {it.availabilityStatus !== 'Available' && (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-700">
                            ({it.availabilityStatus})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {it.requiredQuantity}
                        {it.isQuantityEdited ? ' *' : ''}
                      </td>
                      <td className="py-2.5 px-3">{it.unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {it.product ? formatCurrencyINR(it.unitPrice) : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-navy-900">
                        {formatCurrencyINR(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-1.5">
                <p className="font-bold">Assumptions &amp; Engineering Disclaimer</p>
                <p>{boqForView.assumptionsSnapshot?.assumptionsNote}</p>
                <p className="font-semibold">{boqForView.disclaimer}</p>
              </div>
              <div className="bg-navy-900 text-white p-4 rounded-xl space-y-1.5 text-sm">
                <div className="flex justify-between text-concrete-300">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrencyINR(boqForView.subtotal)}</span>
                </div>
                <div className="flex justify-between text-concrete-300">
                  <span>Delivery &amp; Handling</span>
                  <span className="font-mono">
                    {boqForView.deliveryCharges > 0
                      ? formatCurrencyINR(boqForView.deliveryCharges)
                      : 'FREE'}
                  </span>
                </div>
                {boqForView.taxPercent > 0 && (
                  <div className="flex justify-between text-concrete-300">
                    <span>GST ({boqForView.taxPercent}%)</span>
                    <span className="font-mono">{formatCurrencyINR(boqForView.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-navy-700 font-extrabold text-gold-300 text-base">
                  <span>Estimated Grand Total</span>
                  <span className="font-mono">{formatCurrencyINR(boqForView.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPreviewOpen(false)}>
                Close Preview
              </Button>
              <Button
                variant="gold"
                leftIcon={FileDown}
                onClick={() => exportBoqPdf(boqForView, companyInfo)}
              >
                Download Official BOQ PDF
              </Button>
              {!boqStatusLocked && !activeSavedId && (
                <Button
                  variant="primary"
                  leftIcon={CheckCircle2}
                  loading={savingBoq}
                  onClick={async () => {
                    await handleSaveBoq(false);
                    setPreviewOpen(false);
                  }}
                >
                  Save BOQ to Account
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
