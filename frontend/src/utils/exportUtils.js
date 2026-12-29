async function loadPdfTools() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  return { jsPDF, autoTable };
}

export function formatCurrencyINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatDateShort(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Export tabular report data to a formatted Excel (.xlsx) workbook.
 */
export async function exportRowsToExcel({ title, columns, rows, filename }) {
  const XLSX = await import('xlsx');
  const worksheetData = [
    [title],
    [`Generated on: ${new Date().toLocaleString('en-IN')}`],
    [],
    columns,
    ...rows.map((row) => Object.values(row)),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(worksheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, `${filename || 'thulasi-report'}.xlsx`);
}

/**
 * Export tabular report data to a branded Srii Thulasi Trader's PDF document.
 */
export async function exportRowsToPdf({ title, columns, rows, filename, summaryEntries = [] }) {
  const { jsPDF, autoTable } = await loadPdfTools();
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  doc.setFillColor(38, 50, 56);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, 'F');
  doc.setTextColor(181, 138, 74);
  doc.setFontSize(14);
  doc.text("Srii Thulasi Trader's", 14, 12);
  doc.setTextColor(248, 246, 241);
  doc.setFontSize(9);
  doc.text('Construction Materials Management Platform', 14, 18);
  doc.text(title, 14, 24);

  let startY = 36;
  if (summaryEntries.length > 0) {
    doc.setTextColor(38, 50, 56);
    doc.setFontSize(9);
    doc.text(summaryEntries.join('   |   '), 14, 34);
    startY = 40;
  }

  autoTable(doc, {
    startY,
    head: [columns],
    body: rows.map((r) => Object.values(r).map((v) => String(v ?? '—'))),
    headStyles: { fillColor: [38, 50, 56], textColor: [248, 246, 241] },
    alternateRowStyles: { fillColor: [248, 246, 241] },
    styles: { fontSize: 8, cellPadding: 3 },
  });

  doc.save(`${filename || 'thulasi-report'}.pdf`);
}

/**
 * Generate a formatted PDF for an individual customer quotation.
 */
export async function exportQuotationPdf(quotation) {
  const { jsPDF, autoTable } = await loadPdfTools();
  const doc = new jsPDF();
  const width = doc.internal.pageSize.getWidth();

  doc.setFillColor(38, 50, 56);
  doc.rect(0, 0, width, 34, 'F');
  doc.setTextColor(181, 138, 74);
  doc.setFontSize(16);
  doc.text("Srii Thulasi Trader's", 14, 14);
  doc.setTextColor(248, 246, 241);
  doc.setFontSize(9);
  doc.text('Construction Materials Management Platform', 14, 20);
  doc.text(`OFFICIAL QUOTATION • ${quotation.quotationId}`, 14, 28);

  doc.setTextColor(38, 50, 56);
  doc.setFontSize(10);
  doc.text(`Customer: ${quotation.customerName} (${quotation.customerId || 'N/A'})`, 14, 44);
  doc.text(`Project: ${quotation.projectTitle}`, 14, 50);
  doc.text(`Delivery Address: ${quotation.deliveryAddress || 'As specified'}`, 14, 56);
  doc.text(
    `Status: ${quotation.status}   |   Valid Until: ${formatDateShort(quotation.validUntil)}`,
    14,
    62
  );

  autoTable(doc, {
    startY: 70,
    head: [['Product ID', 'Material', 'Unit', 'Qty', 'Unit Price (INR)', 'Line Total (INR)']],
    body: (quotation.items || []).map((item) => [
      item.productId || '—',
      item.productName,
      item.unit || 'Unit',
      String(item.quotedQuantity),
      Number(item.unitPrice).toLocaleString('en-IN'),
      Number(item.lineTotal).toLocaleString('en-IN'),
    ]),
    headStyles: { fillColor: [38, 50, 56], textColor: [248, 246, 241] },
    styles: { fontSize: 9 },
  });

  let y = doc.lastAutoTable.finalY + 10;

  if ((quotation.additionalCharges || []).length > 0) {
    doc.setFontSize(9);
    doc.text('Additional Charges:', 14, y);
    y += 5;
    for (const ch of quotation.additionalCharges) {
      doc.text(`• ${ch.label}: INR ${Number(ch.amount).toLocaleString('en-IN')}`, 18, y);
      y += 5;
    }
    y += 3;
  }

  doc.setFontSize(10);
  doc.text(`Subtotal: INR ${Number(quotation.subtotal || 0).toLocaleString('en-IN')}`, 14, y);
  doc.text(
    `GST (${quotation.taxPercent ?? 18}%): INR ${Number(quotation.taxAmount || 0).toLocaleString('en-IN')}`,
    14,
    y + 6
  );
  doc.setFontSize(12);
  doc.text(
    `Grand Total: INR ${Number(quotation.totalAmount || 0).toLocaleString('en-IN')}`,
    14,
    y + 14
  );

  if (quotation.termsAndConditions) {
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const termsLines = doc.splitTextToSize(
      `Terms & Conditions:\n${quotation.termsAndConditions}`,
      width - 28
    );
    doc.text(termsLines, 14, y + 26);
  }

  doc.save(`${quotation.quotationId || 'quotation'}.pdf`);
}

/**
 * Generate a detailed branded PDF for a Construction Cost Estimation BOQ.
 */
export async function exportBoqPdf(boq, companyInfo = {}) {
  const { jsPDF, autoTable } = await loadPdfTools();
  const doc = new jsPDF();
  const width = doc.internal.pageSize.getWidth();
  const companyName = companyInfo?.companyName || "Srii Thulasi Trader's";
  const subtitle = companyInfo?.subtitle || 'Construction Materials Management Platform';
  const pd = boq.projectDetails || {};
  const boqRef = boq.boqId || 'ESTIMATE-PREVIEW';

  // Dark Charcoal corporate header + simple Bronze house/construction mark
  doc.setFillColor(38, 50, 56);
  doc.rect(0, 0, width, 38, 'F');

  doc.setDrawColor(181, 138, 74);
  doc.setLineWidth(1.1);
  doc.line(14, 15, 22, 8);
  doc.line(22, 8, 30, 15);
  doc.rect(16, 15, 12, 9);

  doc.setTextColor(181, 138, 74);
  doc.setFontSize(16);
  doc.text(companyName, 36, 15);
  doc.setTextColor(248, 246, 241);
  doc.setFontSize(9);
  doc.text(subtitle, 36, 21);
  doc.text(`BILL OF QUANTITIES (BOQ)  |  REF: ${boqRef}`, 36, 30);

  // Right header date & status
  doc.setFontSize(8.5);
  doc.text(`Date: ${formatDateShort(boq.createdAt || new Date())}`, width - 14, 15, {
    align: 'right',
  });
  doc.text(`Status: ${boq.status || 'Preview'}`, width - 14, 21, { align: 'right' });

  // Customer & Project details
  doc.setTextColor(38, 50, 56);
  doc.setFontSize(9.5);
  doc.text(
    `Customer: ${boq.customerName || 'Valued Client'} (${boq.customerId || 'Customer'})`,
    14,
    47
  );
  doc.text(
    `Contact: ${boq.customerEmail || '-'}   |   ${boq.customerPhone || '-'}`,
    14,
    53
  );
  doc.text(`Project: ${pd.projectName || 'Construction Estimate'}`, 14, 60);
  doc.text(
    `Type: ${pd.constructionType || '-'} / ${pd.buildingType || '-'}   |   Quality: ${pd.quality || '-'}`,
    14,
    66
  );
  doc.text(
    `Area: ${Number(pd.builtUpAreaSqFt || 0).toLocaleString('en-IN')} sq.ft   |   Floors: ${pd.floors || 1}   |   Rooms: ${pd.rooms || 1}   |   Bathrooms: ${pd.bathrooms || 1}`,
    14,
    72
  );
  doc.text(
    `Location: ${pd.projectLocation || '-'}   |   Target Start: ${formatDateShort(pd.estimatedStartDate)}`,
    14,
    78
  );

  autoTable(doc, {
    startY: 85,
    head: [
      [
        'Category / Material',
        'Matched Catalog Product',
        'Unit',
        'Req. Qty',
        'Unit Price (INR)',
        'Status',
        'Total (INR)',
      ],
    ],
    body: (boq.items || []).map((item) => [
      `${item.categoryName}\n(${item.engineeringQuantity} ${item.engineeringUnit} est.)`,
      item.productName || 'Not matched in catalog',
      item.unit || '-',
      `${item.requiredQuantity}${item.isQuantityEdited ? ' *' : ''}`,
      item.unitPrice > 0 ? Number(item.unitPrice).toLocaleString('en-IN') : 'N/A',
      item.availabilityStatus || 'Unavailable',
      item.lineTotal > 0 ? Number(item.lineTotal).toLocaleString('en-IN') : '0',
    ]),
    headStyles: { fillColor: [38, 50, 56], textColor: [248, 246, 241], fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 246, 241] },
    styles: { fontSize: 7.8, cellPadding: 2.5 },
  });

  let y = doc.lastAutoTable.finalY + 8;
  if (y > 235) {
    doc.addPage();
    y = 20;
  }

  // Cost Summary
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(
    `Materials Subtotal: INR ${Number(boq.subtotal || 0).toLocaleString('en-IN')}`,
    14,
    y
  );
  doc.text(
    `Delivery & Handling: ${
      Number(boq.deliveryCharges || 0) > 0
        ? `INR ${Number(boq.deliveryCharges).toLocaleString('en-IN')}`
        : 'FREE'
    }`,
    14,
    y + 6
  );
  let nextY = y + 12;
  if (Number(boq.taxPercent || 0) > 0) {
    doc.text(
      `Applicable GST (${boq.taxPercent}%): INR ${Number(boq.taxAmount || 0).toLocaleString('en-IN')}`,
      14,
      nextY
    );
    nextY += 7;
  }
  doc.setFontSize(12);
  doc.text(
    `Estimated Grand Total: INR ${Number(boq.grandTotal || 0).toLocaleString('en-IN')}`,
    14,
    nextY + 2
  );

  // Assumptions & Disclaimer
  const assumptions = boq.assumptionsSnapshot || {};
  const mult = assumptions.multipliers || {};
  const assumptionText = [
    assumptions.assumptionsNote ||
      'Estimated quantities use configurable construction thumb-rule factors.',
    mult.combinedAreaMultiplier
      ? `Applied Multipliers -> Quality (${mult.qualityTier}): x${mult.qualityMultiplier}, Type (${mult.constructionType}): x${mult.constructionTypeMultiplier}, Building (${mult.buildingType}): x${mult.buildingTypeMultiplier}, Floors (${mult.floors}): x${mult.floorMultiplier}. * indicates customer-edited quantity.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const assLines = doc.splitTextToSize(`Estimation Assumptions: ${assumptionText}`, width - 28);
  doc.text(assLines, 14, nextY + 12);

  const disclaimerY = nextY + 14 + assLines.length * 4;
  const disclaimerText =
    boq.disclaimer ||
    'DISCLAIMER: Approximate estimate only. Not engineering-certified quantities. Consult a licensed architect or structural engineer before final procurement.';
  const disLines = doc.splitTextToSize(disclaimerText, width - 28);
  doc.setTextColor(180, 83, 9);
  doc.text(disLines, 14, disclaimerY);

  doc.save(`${boqRef}.pdf`);
}

/**
 * Generate a branded Srii Thulasi Trader's Tax Invoice PDF from backend-validated invoice data.
 */
export async function exportInvoicePdf(invoice) {
  const { jsPDF, autoTable } = await loadPdfTools();
  const doc = new jsPDF();
  const width = doc.internal.pageSize.getWidth();
  const company = invoice.company || {};
  const customer = invoice.customer || {};

  // Charcoal & Bronze header banner
  doc.setFillColor(38, 50, 56);
  doc.rect(0, 0, width, 40, 'F');

  doc.setDrawColor(181, 138, 74);
  doc.setLineWidth(1.1);
  doc.line(14, 16, 22, 9);
  doc.line(22, 9, 30, 16);
  doc.rect(16, 16, 12, 9);

  doc.setTextColor(181, 138, 74);
  doc.setFontSize(16);
  doc.text(company.companyName || "Srii Thulasi Trader's", 36, 16);
  doc.setTextColor(248, 246, 241);
  doc.setFontSize(8.5);
  doc.text(company.subtitle || 'Construction Materials Management Platform', 36, 22);
  doc.text(`TAX / ORDER INVOICE  |  NO: ${invoice.invoiceNumber}`, 36, 30);
  doc.text(`GSTIN: ${company.gstNumber || '33ASJPK7378N1ZO'}   |   Proprietor: ${company.ownerName || 'V. K. Karthik'}`, 36, 36);
  doc.setFontSize(8.5);
  doc.text(`Invoice Date: ${formatDateShort(invoice.invoiceDate)}`, width - 14, 15, { align: 'right' });
  doc.text(`Order Ref: ${invoice.orderId}`, width - 14, 21, { align: 'right' });
  doc.text(`Payment: ${invoice.paymentStatus}`, width - 14, 27, { align: 'right' });
  if (invoice.deliveryRef) {
    doc.text(`Delivery Ref: ${invoice.deliveryRef}`, width - 14, 33, { align: 'right' });
  }

  // Company Contact + Customer Addresses
  doc.setTextColor(38, 50, 56);
  doc.setFontSize(9);
  doc.text(`From: ${company.address || '27, Kodumudi Road, Arachalur'} | ${company.contactPhone || '9965239595'} | ${company.contactEmail || 'midhunkarthi82@gmail.com'}`, 14, 48);

  doc.text(`Bill To: ${customer.name} (${customer.customerId || 'Customer'})`, 14, 57);
  doc.text(`Phone: ${customer.phone || '-'}   |   Email: ${customer.email || '-'}`, 14, 63);
  doc.text(`Billing Address: ${customer.billingAddress || '-'}`, 14, 69);
  doc.text(`Delivery Address: ${customer.deliveryAddress || '-'}`, 14, 75);

  autoTable(doc, {
    startY: 82,
    head: [['Product ID', 'Material / Product', 'Unit', 'Qty', 'Unit Price (INR)', 'Discount', 'Line Total (INR)']],
    body: (invoice.items || []).map((item) => [
      item.productId || '—',
      item.productName,
      item.unit || 'Unit',
      String(item.quantity),
      Number(item.unitPrice || 0).toLocaleString('en-IN'),
      `${item.discount || 0}%`,
      Number(item.lineTotal || 0).toLocaleString('en-IN'),
    ]),
    headStyles: { fillColor: [38, 50, 56], textColor: [248, 246, 241], fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 246, 241] },
    styles: { fontSize: 8.5, cellPadding: 2.8 },
  });

  let y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(9.5);
  doc.setTextColor(38, 50, 56);
  doc.text(`Subtotal: INR ${Number(invoice.subtotal || 0).toLocaleString('en-IN')}`, 14, y);
  doc.text(
    `Delivery & Handling: ${Number(invoice.deliveryCharges || 0) > 0 ? `INR ${Number(invoice.deliveryCharges).toLocaleString('en-IN')}` : 'FREE'}`,
    14,
    y + 6
  );
  let nextY = y + 12;
  if (Number(invoice.taxPercent || 0) > 0) {
    doc.text(
      `GST (${invoice.taxPercent}%): INR ${Number(invoice.taxAmount || 0).toLocaleString('en-IN')}`,
      14,
      nextY
    );
    nextY += 6;
  }
  doc.setFontSize(12);
  doc.text(`Grand Total: INR ${Number(invoice.grandTotal || 0).toLocaleString('en-IN')}`, 14, nextY + 2);

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Payment Method: ${invoice.paymentMethod}${invoice.transactionReference ? ` | Ref: ${invoice.transactionReference}` : ''}${invoice.isDemoWorkflow ? ' (Manual/Demo Settlement Workflow)' : ''}`,
    14,
    nextY + 12
  );
  doc.text("Authorized Digital Invoice — Srii Thulasi Trader's Construction Materials Management Platform", 14, nextY + 19);

  doc.save(`${invoice.invoiceNumber || invoice.orderId}.pdf`);
}

export function escapeHtmlStr(val = '') {
  return String(val)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Open a clean formatted browser print window for an Invoice or Order summary.
 */
export function printFormattedDocument({ title, subtitle, rowsHtml, totalsHtml = '' }) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!doctype html>
<html>
<head>
  <title>${escapeHtmlStr(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #263238; background: #F1EEE7; margin: 28px; }
    .hdr { background: #263238; color: #F8F6F1; padding: 18px 22px; border-radius: 10px; border-bottom: 4px solid #B58A4A; }
    .hdr h1 { margin: 0; font-size: 20px; color: #B58A4A; }
    .hdr p { margin: 4px 0 0; font-size: 12px; color: #DED9CE; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; background: #FFFFFF; }
    th { background: #EAE6DD; color: #263238; text-align: left; padding: 8px; border-bottom: 2px solid #DED9CE; }
    td { padding: 8px; border-bottom: 1px solid #DED9CE; }
    .totals { margin-top: 18px; text-align: right; font-size: 13px; line-height: 1.7; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>Srii Thulasi Trader's</h1>
    <p>${escapeHtmlStr(subtitle)}</p>
  </div>
  ${rowsHtml}
  ${totalsHtml}
</body>
</html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
