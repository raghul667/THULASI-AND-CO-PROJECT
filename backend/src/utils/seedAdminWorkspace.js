import fs from 'fs';
import path from 'path';
import Category from '../models/Category.js';
import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import PriceHistory from '../models/PriceHistory.js';
import StockMovement from '../models/StockMovement.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Enquiry from '../models/Enquiry.js';
import Quotation from '../models/Quotation.js';
import Consultancy from '../models/Consultancy.js';
import Notification from '../models/Notification.js';
import FAQ from '../models/FAQ.js';
import ChatbotConversation from '../models/ChatbotConversation.js';
import CompanySetting from '../models/CompanySetting.js';
import User from '../models/User.js';
import Counter from '../models/Counter.js';
import { UPLOADS_ROOT } from '../middleware/uploadMiddleware.js';

function ensureSvgThumbnail(folder, filename, label, bgHex = '#0B192C', accentHex = '#D4AF37') {
  const dir = path.join(UPLOADS_ROOT, folder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const fullPath = path.join(dir, filename);
  if (!fs.existsSync(fullPath)) {
    const safeLabel = String(label).replace(/[<>&"]/g, '').slice(0, 22);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
  <rect width="320" height="220" rx="16" fill="${bgHex}"/>
  <rect x="14" y="14" width="292" height="192" rx="12" fill="none" stroke="${accentHex}" stroke-opacity="0.45" stroke-width="2"/>
  <path d="M90 120 L160 66 L230 120" fill="none" stroke="${accentHex}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="115" y="120" width="90" height="44" rx="4" fill="none" stroke="#FFFFFF" stroke-width="3.5"/>
  <text x="160" y="192" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">${safeLabel}</text>
</svg>`;
    fs.writeFileSync(fullPath, svg, 'utf8');
  }
  return `/uploads/${folder}/${filename}`;
}

function monthsAgo(count, day = 12) {
  const d = new Date();
  d.setMonth(d.getMonth() - count);
  d.setDate(Math.min(day, 28));
  return d;
}

/**
 * Idempotently seed initial business data for the Admin Management System
 * ONLY when collections are empty, leaving existing accounts untouched.
 */
export async function seedAdminWorkspace() {
  // 1. Company Settings
  await CompanySetting.findOneAndUpdate(
    { key: 'thulasy_settings' },
    {
      $setOnInsert: {
        key: 'thulasy_settings',
        companyName: "Srii Thulasi Trader's",
        ownerName: 'V. K. Karthik',
        subtitle: 'Construction Materials Management Platform',
      },
    },
    { upsert: true, new: true }
  );

  // 2. Categories (10 core construction categories)
  let categories = await Category.find().lean();
  if (categories.length === 0) {
    const categoryNames = [
      ['Cement', 'OPC 53, PPC, and sulfate-resistant structural cement grades'],
      ['Bricks', 'Wire-cut red clay bricks, fly-ash bricks, and AAC lightweight blocks'],
      ['Sand', 'Double-washed M-Sand, plastering P-Sand, and graded river sand'],
      ['Steel', 'Fe-500D/550D TMT reinforcement bars, structural beams, and binding wire'],
      ['Aggregates', '20mm, 12mm, and 40mm crushed blue metal jelly and GSB sub-base'],
      ['Plumbing Materials', 'UPVC, CPVC, HDPE pipes, brass valves, and drainage fittings'],
      ['Electrical Materials', 'FR-LSH copper conduits, PVC pipes, DB boxes, and switchgear'],
      ['Paint', 'Weather-proof exterior emulsions, primers, putty, and waterproofing'],
      ['Tiles', 'Vitrified floor slabs, anti-skid parking tiles, and granite adhesives'],
      ['Roofing Materials', 'Galvalume color-coated sheets, polycarbonate skylights, and trusses'],
    ];

    const categoryDocs = categoryNames.map(([name, description], idx) => {
      const code = `THC-CAT-${String(idx + 1).padStart(4, '0')}`;
      const img = `/uploads/categories/${code.toLowerCase()}.jpg`;
      return {
        categoryId: code,
        name,
        description,
        image: img,
        status: 'Active',
      };
    });

    await Category.create(categoryDocs);
    await Counter.findOneAndUpdate({ _id: 'categoryId' }, { $set: { seq: categoryDocs.length } }, { upsert: true });
    categories = await Category.find().lean();
    console.log('[Seed] Initialized 10 construction material categories.');
  }

  const catMap = new Map(categories.map((c) => [c.name, c]));

  // 3. Suppliers
  let suppliers = await Supplier.find().lean();
  if (suppliers.length === 0) {
    const supplierDocs = [
      {
        supplierId: 'THC-SUP-0001',
        name: 'Raghavan Narayanan',
        companyName: 'Coromandel Cement & Concrete Distributors',
        email: 'supply@coromandelcement.example',
        phone: '9840111222',
        address: 'Plot 12, Industrial Estate, Ambattur',
        city: 'Chennai',
        pincode: '600058',
        suppliedCategories: [catMap.get('Cement')?._id, catMap.get('Paint')?._id].filter(Boolean),
        status: 'Active',
      },
      {
        supplierId: 'THC-SUP-0002',
        name: 'Suresh Iyer',
        companyName: 'Apex Structural TMT & Steel Mills',
        email: 'orders@apexsteel.example',
        phone: '9840222333',
        address: 'SIPCOT Phase II, Sriperumbudur',
        city: 'Kanchipuram',
        pincode: '602105',
        suppliedCategories: [catMap.get('Steel')?._id, catMap.get('Roofing Materials')?._id].filter(Boolean),
        status: 'Active',
      },
      {
        supplierId: 'THC-SUP-0003',
        name: 'Muruganandam K',
        companyName: 'Cauvery Blue Metal & Quarry Works',
        email: 'quarry@cauveryaggregates.example',
        phone: '9840333444',
        address: 'NH-48 Quarry Logistics Park',
        city: 'Tiruvallur',
        pincode: '602001',
        suppliedCategories: [
          catMap.get('Sand')?._id,
          catMap.get('Aggregates')?._id,
          catMap.get('Bricks')?._id,
        ].filter(Boolean),
        status: 'Active',
      },
      {
        supplierId: 'THC-SUP-0004',
        name: 'Deepak Sharma',
        companyName: 'Metro MEP, Plumbing & Tiles Depot',
        email: 'trade@metromep.example',
        phone: '9840444555',
        address: '88 Mount Poonamallee Road, Porur',
        city: 'Chennai',
        pincode: '600116',
        suppliedCategories: [
          catMap.get('Plumbing Materials')?._id,
          catMap.get('Electrical Materials')?._id,
          catMap.get('Tiles')?._id,
        ].filter(Boolean),
        status: 'Active',
      },
    ];

    await Supplier.create(supplierDocs);
    await Counter.findOneAndUpdate({ _id: 'supplierId' }, { $set: { seq: supplierDocs.length } }, { upsert: true });
    suppliers = await Supplier.find().lean();
    console.log('[Seed] Initialized 4 construction material suppliers.');
  }

  const supMap = new Map(suppliers.map((s) => [s.supplierId, s]));

  // 4. Products + initial PriceHistory & StockMovement
  let products = await Product.find().lean();
  if (products.length === 0) {
    const productSeed = [
      {
        productId: 'THC-PRD-0001',
        name: 'UltraShield OPC 53 Grade Cement (50kg)',
        category: catMap.get('Cement')?._id,
        description: 'High early-strength Ordinary Portland Cement engineered for RCC slabs, columns, and foundations.',
        unit: 'Bag',
        purchasePrice: 365,
        sellingPrice: 415,
        discount: 5,
        availableQuantity: 480,
        minStockLevel: 80,
        supplier: supMap.get('THC-SUP-0001')?._id,
      },
      {
        productId: 'THC-PRD-0002',
        name: 'PPC Weather-Guard Structural Cement (50kg)',
        category: catMap.get('Cement')?._id,
        description: 'Pozzolana Portland Cement offering low heat of hydration and superior resistance to sulfate attack.',
        unit: 'Bag',
        purchasePrice: 345,
        sellingPrice: 390,
        discount: 0,
        availableQuantity: 35,
        minStockLevel: 60,
        supplier: supMap.get('THC-SUP-0001')?._id,
      },
      {
        productId: 'THC-PRD-0003',
        name: 'Fe-550D Seismic TMT Steel Rebars (12mm)',
        category: catMap.get('Steel')?._id,
        description: 'High-ductility thermo-mechanically treated bars compliant with IS 1786 seismic standards.',
        unit: 'Ton',
        purchasePrice: 58500,
        sellingPrice: 64200,
        discount: 3,
        availableQuantity: 42,
        minStockLevel: 10,
        supplier: supMap.get('THC-SUP-0002')?._id,
      },
      {
        productId: 'THC-PRD-0004',
        name: 'Fe-500D Structural TMT Bars (16mm)',
        category: catMap.get('Steel')?._id,
        description: 'Heavy-duty reinforcement steel bars for commercial beams and load-bearing footings.',
        unit: 'Ton',
        purchasePrice: 57200,
        sellingPrice: 62800,
        discount: 0,
        availableQuantity: 0,
        minStockLevel: 8,
        supplier: supMap.get('THC-SUP-0002')?._id,
      },
      {
        productId: 'THC-PRD-0005',
        name: 'AAC Lightweight Autoclaved Blocks (600x200x150mm)',
        category: catMap.get('Bricks')?._id,
        description: 'Thermal-insulating precision AAC blocks reducing dead load on multi-story frames.',
        unit: 'Cubic Ft',
        purchasePrice: 112,
        sellingPrice: 138,
        discount: 4,
        availableQuantity: 920,
        minStockLevel: 150,
        supplier: supMap.get('THC-SUP-0003')?._id,
      },
      {
        productId: 'THC-PRD-0006',
        name: 'Double-Washed Concrete M-Sand',
        category: catMap.get('Sand')?._id,
        description: 'Cubical crushed granite sand free of silt and organic impurities for M25-M40 concrete.',
        unit: 'Brass',
        purchasePrice: 4100,
        sellingPrice: 4950,
        discount: 0,
        availableQuantity: 64,
        minStockLevel: 15,
        supplier: supMap.get('THC-SUP-0003')?._id,
      },
      {
        productId: 'THC-PRD-0007',
        name: '20mm Graded Blue Metal Aggregate',
        category: catMap.get('Aggregates')?._id,
        description: 'Angular crushed granite jelly sized 20mm for structural RCC mixes and road base.',
        unit: 'Brass',
        purchasePrice: 3300,
        sellingPrice: 3950,
        discount: 0,
        availableQuantity: 12,
        minStockLevel: 20,
        supplier: supMap.get('THC-SUP-0003')?._id,
      },
      {
        productId: 'THC-PRD-0008',
        name: 'Schedule-40 UPVC Pressure Pipes (2-inch x 6m)',
        category: catMap.get('Plumbing Materials')?._id,
        description: 'Lead-free cold water plumbing pipes tested to high hydrostatic burst pressures.',
        unit: 'Piece',
        purchasePrice: 420,
        sellingPrice: 525,
        discount: 8,
        availableQuantity: 210,
        minStockLevel: 40,
        supplier: supMap.get('THC-SUP-0004')?._id,
      },
      {
        productId: 'THC-PRD-0009',
        name: 'FR-LSH 2.5 sq.mm Copper Building Wire (90m Coil)',
        category: catMap.get('Electrical Materials')?._id,
        description: 'Flame-retardant low-smoke halogen-free electrolytic copper cable for residential wiring.',
        unit: 'Bundle',
        purchasePrice: 1980,
        sellingPrice: 2350,
        discount: 5,
        availableQuantity: 140,
        minStockLevel: 25,
        supplier: supMap.get('THC-SUP-0004')?._id,
      },
      {
        productId: 'THC-PRD-0010',
        name: 'Apex WeatherShield Exterior Emulsion (20L)',
        category: catMap.get('Paint')?._id,
        description: 'UV-resistant anti-algal exterior wall coating with silicone water-repellent finish.',
        unit: 'Litre',
        purchasePrice: 265,
        sellingPrice: 340,
        discount: 10,
        availableQuantity: 180,
        minStockLevel: 30,
        supplier: supMap.get('THC-SUP-0001')?._id,
      },
      {
        productId: 'THC-PRD-0011',
        name: 'Double-Charged Vitrified Floor Tiles (600x600mm)',
        category: catMap.get('Tiles')?._id,
        description: 'High-abrasion commercial floor tiles packaged 4 slabs per box (15.5 sq.ft).',
        unit: 'Sq Ft',
        purchasePrice: 48,
        sellingPrice: 64,
        discount: 0,
        availableQuantity: 1600,
        minStockLevel: 300,
        supplier: supMap.get('THC-SUP-0004')?._id,
      },
      {
        productId: 'THC-PRD-0012',
        name: 'Galvalume Coated Corrugated Roofing Sheet (0.5mm)',
        category: catMap.get('Roofing Materials')?._id,
        description: 'AZ150 aluminum-zinc alloy coated structural roofing sheets for industrial sheds.',
        unit: 'Sq Ft',
        purchasePrice: 54,
        sellingPrice: 69,
        discount: 0,
        availableQuantity: 14,
        minStockLevel: 50,
        supplier: supMap.get('THC-SUP-0002')?._id,
      },
    ].map((item) => ({
      ...item,
      image: `/uploads/products/${item.productId.toLowerCase()}.jpg`,
      status: 'Active',
    }));

    const createdProducts = await Product.create(productSeed);
    await Counter.findOneAndUpdate(
      { _id: 'productId' },
      { $set: { seq: createdProducts.length } },
      { upsert: true }
    );

    const adminUser = await User.findOne({ role: 'admin' }).lean();
    await StockMovement.create(
      createdProducts.slice(0, 5).map((p) => ({
        product: p._id,
        productId: p.productId,
        productName: p.name,
        type: 'Add',
        quantityChange: p.availableQuantity,
        previousQuantity: 0,
        newQuantity: p.availableQuantity,
        reason: 'Initial yard opening stock audit',
        referenceType: 'Supplier',
        performedBy: adminUser?._id || null,
      }))
    );

    await PriceHistory.create(
      createdProducts.slice(0, 4).map((p) => ({
        product: p._id,
        productId: p.productId,
        productName: p.name,
        previousPrice: Math.round(p.sellingPrice * 0.96),
        newPrice: p.sellingPrice,
        previousDiscount: 0,
        newDiscount: p.discount,
        changeType: 'Price Update',
        reason: 'Quarterly supplier mill index alignment',
        updatedBy: adminUser?._id || null,
      }))
    );

    products = await Product.find().lean();
    console.log('[Seed] Initialized 12 construction material products with stock & price logs.');
  }

  const customerUser = await User.findOne({ role: 'customer' }).lean();
  const prdMap = new Map(products.map((p) => [p.productId, p]));

  // 5. Orders & Verified Payments across multiple months for Recharts analytics
  if ((await Order.countDocuments()) === 0 && customerUser && products.length >= 4) {
    const p1 = prdMap.get('THC-PRD-0001') || products[0];
    const p2 = prdMap.get('THC-PRD-0003') || products[1];
    const p3 = prdMap.get('THC-PRD-0005') || products[2];
    const p4 = prdMap.get('THC-PRD-0006') || products[3];

    const seedOrders = [
      {
        orderId: 'THC-ORD-0001',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        items: [
          {
            product: p1._id,
            productId: p1.productId,
            productName: p1.name,
            unit: p1.unit,
            quantity: 120,
            unitPrice: p1.sellingPrice,
            discount: p1.discount,
            lineTotal: Math.round(120 * p1.sellingPrice * (1 - p1.discount / 100)),
          },
        ],
        paymentStatus: 'Successful',
        orderStatus: 'Delivered',
        stockDeducted: true,
        orderDate: monthsAgo(4, 14),
      },
      {
        orderId: 'THC-ORD-0002',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        items: [
          {
            product: p2._id,
            productId: p2.productId,
            productName: p2.name,
            unit: p2.unit,
            quantity: 3,
            unitPrice: p2.sellingPrice,
            discount: p2.discount,
            lineTotal: Math.round(3 * p2.sellingPrice * (1 - p2.discount / 100)),
          },
        ],
        paymentStatus: 'Successful',
        orderStatus: 'Delivered',
        stockDeducted: true,
        orderDate: monthsAgo(3, 18),
      },
      {
        orderId: 'THC-ORD-0003',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        items: [
          {
            product: p3._id,
            productId: p3.productId,
            productName: p3.name,
            unit: p3.unit,
            quantity: 250,
            unitPrice: p3.sellingPrice,
            discount: p3.discount,
            lineTotal: Math.round(250 * p3.sellingPrice * (1 - p3.discount / 100)),
          },
          {
            product: p4._id,
            productId: p4.productId,
            productName: p4.name,
            unit: p4.unit,
            quantity: 10,
            unitPrice: p4.sellingPrice,
            discount: p4.discount,
            lineTotal: Math.round(10 * p4.sellingPrice * (1 - p4.discount / 100)),
          },
        ],
        paymentStatus: 'Successful',
        orderStatus: 'Dispatched',
        stockDeducted: true,
        orderDate: monthsAgo(2, 9),
      },
      {
        orderId: 'THC-ORD-0004',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        items: [
          {
            product: p1._id,
            productId: p1.productId,
            productName: p1.name,
            unit: p1.unit,
            quantity: 150,
            unitPrice: p1.sellingPrice,
            discount: p1.discount,
            lineTotal: Math.round(150 * p1.sellingPrice * (1 - p1.discount / 100)),
          },
        ],
        paymentStatus: 'Successful',
        orderStatus: 'Processing',
        stockDeducted: true,
        orderDate: monthsAgo(1, 21),
      },
      {
        orderId: 'THC-ORD-0005',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        items: [
          {
            product: p4._id,
            productId: p4.productId,
            productName: p4.name,
            unit: p4.unit,
            quantity: 8,
            unitPrice: p4.sellingPrice,
            discount: p4.discount,
            lineTotal: Math.round(8 * p4.sellingPrice * (1 - p4.discount / 100)),
          },
        ],
        paymentStatus: 'Pending',
        orderStatus: 'Pending',
        stockDeducted: false,
        orderDate: new Date(),
      },
    ].map((ord) => ({
      ...ord,
      totalAmount: ord.items.reduce((sum, i) => sum + i.lineTotal, 0),
      shippingAddress: {
        address: customerUser.address || '18 Anna Salai',
        city: customerUser.city || 'Chennai',
        state: customerUser.state || 'Tamil Nadu',
        pincode: customerUser.pincode || '600032',
        phone: customerUser.phone || '9840020002',
      },
      createdAt: ord.orderDate,
    }));

    const createdOrders = await Order.create(seedOrders);
    await Counter.findOneAndUpdate(
      { _id: 'orderId' },
      { $set: { seq: createdOrders.length } },
      { upsert: true }
    );

    const paymentDocs = createdOrders.map((ord, idx) => ({
      paymentId: `THC-PAY-${String(idx + 1).padStart(4, '0')}`,
      order: ord._id,
      orderId: ord.orderId,
      customer: ord.customer,
      customerId: ord.customerId,
      customerName: ord.customerName,
      paymentMethod: idx % 2 === 0 ? 'NEFT/RTGS' : 'UPI',
      transactionReference: ord.paymentStatus === 'Successful' ? `TXN-THC-8840${idx + 1}` : '',
      amount: ord.totalAmount,
      paymentDate: ord.orderDate,
      status: ord.paymentStatus,
      isVerifiedRecord: ord.paymentStatus === 'Successful',
      reconciliationNote:
        ord.paymentStatus === 'Successful'
          ? 'Verified bank settlement receipt'
          : 'Awaiting settlement verification',
    }));

    await Payment.create(paymentDocs);
    await Counter.findOneAndUpdate(
      { _id: 'paymentId' },
      { $set: { seq: paymentDocs.length } },
      { upsert: true }
    );
    console.log('[Seed] Initialized 5 sample orders and payment transactions.');
  }

  // 6. Enquiries, Quotations, Consultancy, Notifications, FAQs & Chatbot logs
  if ((await Enquiry.countDocuments()) === 0 && customerUser) {
    await Enquiry.create([
      {
        enquiryId: 'THC-ENQ-0001',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        materialCategory: 'Steel',
        subject: 'Bulk Fe-550D 12mm & 16mm TMT Mill Certificate Request',
        message: 'We require 18 tons of Fe-550D TMT bars for our Guindy commercial project. Can you confirm IS 1786 test certificates?',
        status: 'New',
      },
      {
        enquiryId: 'THC-ENQ-0002',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        materialCategory: 'Cement',
        subject: 'Staggered OPC 53 Delivery Schedule for 400 Bags',
        message: 'Can deliveries be split into 200 bags per week over 2 weeks with weighbridge slips?',
        status: 'Responded',
        responses: [
          {
            reply: 'Yes, we support phased dispatch scheduling with digital weighbridge slips for every tipper.',
            responderName: 'THULASI Dispatch Desk',
          },
        ],
      },
    ]);
    await Counter.findOneAndUpdate({ _id: 'enquiryId' }, { $set: { seq: 2 } }, { upsert: true });
  }

  if ((await Quotation.countDocuments()) === 0 && customerUser && products.length >= 2) {
    const p1 = prdMap.get('THC-PRD-0001') || products[0];
    const p3 = prdMap.get('THC-PRD-0005') || products[1];
    const sub1 = 200 * p1.sellingPrice;
    const tax1 = Math.round(sub1 * 0.18);

    await Quotation.create([
      {
        quotationId: 'THC-QUO-0001',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        projectTitle: 'Velachery Phase II Residential Slab Pour',
        deliveryAddress: 'Plot 19, Velachery Bypass Road, Chennai - 600042',
        items: [
          {
            product: p1._id,
            productId: p1.productId,
            productName: p1.name,
            unit: p1.unit,
            requestedQuantity: 200,
            quotedQuantity: 200,
            unitPrice: p1.sellingPrice,
            lineTotal: sub1,
          },
        ],
        additionalCharges: [{ label: 'Flatbed Unloading & Site Transport', amount: 3500 }],
        subtotal: sub1,
        taxPercent: 18,
        taxAmount: tax1,
        totalAmount: sub1 + 3500 + tax1,
        status: 'Pending',
      },
      {
        quotationId: 'THC-QUO-0002',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        projectTitle: 'OMR Commercial Block Masonry Package',
        deliveryAddress: 'OMR IT Corridor, Perungudi, Chennai - 600096',
        items: [
          {
            product: p3._id,
            productId: p3.productId,
            productName: p3.name,
            unit: p3.unit,
            requestedQuantity: 500,
            quotedQuantity: 500,
            unitPrice: p3.sellingPrice,
            lineTotal: 500 * p3.sellingPrice,
          },
        ],
        additionalCharges: [{ label: 'Palletized Crane Delivery', amount: 4500 }],
        subtotal: 500 * p3.sellingPrice,
        taxPercent: 18,
        taxAmount: Math.round(500 * p3.sellingPrice * 0.18),
        totalAmount: 500 * p3.sellingPrice + 4500 + Math.round(500 * p3.sellingPrice * 0.18),
        status: 'Sent',
        sentAt: new Date(),
      },
    ]);
    await Counter.findOneAndUpdate({ _id: 'quotationId' }, { $set: { seq: 2 } }, { upsert: true });
  }

  if ((await Consultancy.countDocuments()) === 0 && customerUser) {
    await Consultancy.create([
      {
        bookingId: 'THC-CON-0001',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        projectType: 'G+3 Commercial RCC Structure',
        siteLocation: 'Guindy Industrial Estate, Chennai',
        estimatedAreaSqFt: 8400,
        projectDetails: 'Seeking BOQ optimization for Fe-550D rebar ratios and M30 concrete grade cement quantities.',
        preferredDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        status: 'Pending',
      },
      {
        bookingId: 'THC-CON-0002',
        customer: customerUser._id,
        customerId: customerUser.customerId || 'THC-CUS-0001',
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone || '9840020002',
        projectType: 'Villa Waterproofing & Exterior Finish',
        siteLocation: 'ECR Neelankarai, Chennai',
        estimatedAreaSqFt: 3600,
        projectDetails: 'Coastal corrosion protection and crystalline basement waterproofing material guidance.',
        preferredDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000),
        scheduledDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000),
        assignedConsultant: 'Er. Sundararajan (Structural Materials Lead)',
        consultancyNotes: 'Recommended PPC cement and dual-coat elastomeric sealants.',
        status: 'Approved',
      },
    ]);
    await Counter.findOneAndUpdate({ _id: 'bookingId' }, { $set: { seq: 2 } }, { upsert: true });
  }

  if ((await FAQ.countDocuments()) === 0) {
    await FAQ.create([
      {
        faqId: 'THC-FAQ-0001',
        question: "What are Srii Thulasi Trader's yard operating hours for dispatch?",
        answer: 'Our central supply yard operates Monday through Saturday from 06:30 AM to 08:30 PM with morning and afternoon site dispatch slots.',
        category: 'Company Info',
        botScope: 'Both',
        keywords: ['hours', 'timing', 'yard', 'dispatch'],
        isApprovedCompanyInfo: true,
        usageCount: 42,
      },
      {
        faqId: 'THC-FAQ-0002',
        question: 'Do you supply IS 1786 certified Fe-550D TMT bars with mill test reports?',
        answer: "Yes. Every structural steel consignment from Srii Thulasi Trader's includes batch traceability and official IS 1786 mill test certification.",
        category: 'Materials',
        botScope: 'AI Assistant',
        keywords: ['steel', 'tmt', 'fe-550d', 'certificate'],
        isApprovedCompanyInfo: true,
        usageCount: 31,
      },
      {
        faqId: 'THC-FAQ-0003',
        question: 'How can contractors request a custom BOQ quotation?',
        answer: 'Signed-in customers can submit BOQ material lists through Quotations, and our team returns itemized GST pricing with delivery charges.',
        category: 'Pricing',
        botScope: 'Customer Support',
        keywords: ['quote', 'boq', 'pricing', 'bulk'],
        isApprovedCompanyInfo: true,
        usageCount: 27,
      },
      {
        faqId: 'THC-FAQ-0004',
        question: 'How is weighbridge accuracy guaranteed on aggregates and M-Sand?',
        answer: 'All bulk tippers pass our calibrated digital weighbridge at yard exit, and the printed slip accompanies the driver delivery challan.',
        category: 'Delivery',
        botScope: 'Both',
        keywords: ['weighbridge', 'sand', 'aggregates', 'delivery'],
        isApprovedCompanyInfo: true,
        usageCount: 19,
      },
    ]);
    await Counter.findOneAndUpdate({ _id: 'faqId' }, { $set: { seq: 4 } }, { upsert: true });
  }

  if ((await ChatbotConversation.countDocuments()) === 0 && customerUser) {
    await ChatbotConversation.create([
      {
        sessionId: 'CHAT-SUP-0001',
        customer: customerUser._id,
        customerAlias: customerUser.customerId || 'THC-CUS-0001',
        botType: 'Customer Support',
        isPrivateConversation: false,
        status: 'Unresolved',
        unresolvedQuestion: 'Do you provide crane unloading for AAC blocks above 1000 sq.ft sites in Tambaram?',
        messages: [
          { sender: 'customer', text: 'Do you provide crane unloading for AAC blocks above 1000 sq.ft sites in Tambaram?' },
          { sender: 'bot', text: 'Let me forward your crane unloading enquiry for Tambaram to our logistics coordinator.' },
        ],
      },
      {
        sessionId: 'CHAT-AI-0002',
        customer: customerUser._id,
        customerAlias: customerUser.customerId || 'THC-CUS-0001',
        botType: 'AI Assistant',
        isPrivateConversation: false,
        status: 'Resolved',
        messages: [
          { sender: 'customer', text: 'Which cement grade is best for RCC roof slab casting?' },
          { sender: 'bot', text: 'OPC 53 Grade Cement is ideal for high early-strength RCC slabs and columns where rapid shuttering turnaround is needed.' },
        ],
      },
    ]);
  }

  if ((await Notification.countDocuments()) === 0 && customerUser) {
    await Notification.create([
      {
        recipient: customerUser._id,
        recipientRole: 'customer',
        title: 'Consultancy Booking Approved',
        message: 'Your consultancy booking THC-CON-0002 has been approved and assigned to Er. Sundararajan.',
        type: 'Consultancy',
        referenceId: 'THC-CON-0002',
      },
      {
        recipient: customerUser._id,
        recipientRole: 'customer',
        title: 'Quotation Sent for Review',
        message: 'Quotation THC-QUO-0002 for OMR Commercial Block Masonry Package is ready for review.',
        type: 'Quotation',
        referenceId: 'THC-QUO-0002',
      },
    ]);
  }
}
