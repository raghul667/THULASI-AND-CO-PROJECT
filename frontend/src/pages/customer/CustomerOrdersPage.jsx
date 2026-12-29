import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Eye,
  FileDown,
  FileText,
  Package,
  Phone,
  Printer,
  RefreshCw,
  Truck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SkeletonBlock } from '../../components/common/Loader';
import {
  escapeHtmlStr,
  exportInvoicePdf,
  formatCurrencyINR,
  formatDateShort,
  printFormattedDocument,
} from '../../utils/exportUtils';

const ORDER_STEPS = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
];

const ORDER_TONE = {
  Pending: 'warning',
  Confirmed: 'navy',
  Processing: 'navy',
  'Ready for Dispatch': 'gold',
  Shipped: 'gold',
  Dispatched: 'gold',
  Delivered: 'success',
  Cancelled: 'error',
};

const PAY_TONE = {
  Pending: 'warning',
  Successful: 'success',
  Failed: 'error',
  'Partially Refunded': 'warning',
  Refunded: 'neutral',
};

const DELIVERY_TONE = {
  'Not Assigned': 'neutral',
  Assigned: 'navy',
  Preparing: 'warning',
  Dispatched: 'gold',
  'In Transit': 'gold',
  Delivered: 'success',
  'Delivery Failed': 'error',
};

function normalizedTimelineIndex(status) {
  if (status === 'Dispatched') return ORDER_STEPS.indexOf('Shipped');
  return ORDER_STEPS.indexOf(status);
}

export function CustomerOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'invoices'
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Cancellation request modal state
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [invoiceBusyId, setInvoiceBusyId] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getOrders();
      setOrders(res.data?.orders || []);
    } catch (err) {
      toast.error(err.message, 'Orders Load Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSubmitCancellationRequest = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    if (!cancelReason || cancelReason.trim().length < 5) {
      toast.error('Please enter a cancellation reason (at least 5 characters).', 'Reason Required');
      return;
    }

    setSubmittingCancel(true);
    try {
      const res = await customerAPI.requestOrderCancellation(
        cancelTarget._id,
        cancelReason.trim()
      );
      toast.success(res.message, 'Cancellation Requested');
      setCancelTarget(null);
      setCancelReason('');
      await loadOrders();
      if (selectedOrder?._id === cancelTarget._id && res.data?.order) {
        setSelectedOrder((prev) => ({ ...prev, ...res.data.order }));
      }
    } catch (err) {
      toast.error(err.message, 'Request Denied');
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleDownloadOrPrintInvoice = async (order, mode = 'pdf') => {
    setInvoiceBusyId(order._id);
    try {
      const res = await customerAPI.getOrderInvoice(order._id);
      const inv = res.data?.invoice;
      if (!inv) return;

      if (mode === 'pdf') {
        await exportInvoicePdf(inv);
        toast.success(`Downloaded Invoice ${inv.invoiceNumber}.`, 'Invoice Ready');
      } else {
        const itemsRows = (inv.items || [])
          .map(
            (it) =>
              `<tr><td>${escapeHtmlStr(it.productId)} - ${escapeHtmlStr(it.productName)}</td><td>${Number(it.quantity)} ${escapeHtmlStr(it.unit)}</td><td>INR ${Number(it.unitPrice).toLocaleString('en-IN')}</td><td>${Number(it.discount || 0)}%</td><td>INR ${Number(it.lineTotal).toLocaleString('en-IN')}</td></tr>`
          )
          .join('');
        printFormattedDocument({
          title: `Invoice ${inv.invoiceNumber}`,
          subtitle: `TAX INVOICE • ${inv.invoiceNumber} • Order ${inv.orderId}`,
          rowsHtml: `
            <p><strong>Company:</strong> ${escapeHtmlStr(inv.company?.companyName || "Srii Thulasi Trader's")} (${escapeHtmlStr(inv.company?.gstNumber || '33ASJPK7378N1ZO')}) • Proprietor: ${escapeHtmlStr(inv.company?.ownerName || 'V. K. Karthik')}<br/>
            <strong>Office &amp; Yard:</strong> ${escapeHtmlStr(inv.company?.address || '27, Kodumudi Road, Arachalur')} • ${escapeHtmlStr(inv.company?.contactPhone || '9965239595')} • ${escapeHtmlStr(inv.company?.contactEmail || 'midhunkarthi82@gmail.com')}<br/>
            <strong>Bill To:</strong> ${escapeHtmlStr(inv.customer?.name)} (${escapeHtmlStr(inv.customer?.customerId)})<br/>
            <strong>Billing Address:</strong> ${escapeHtmlStr(inv.customer?.billingAddress)}<br/>
            <strong>Delivery Address:</strong> ${escapeHtmlStr(inv.customer?.deliveryAddress)}</p>
            <table><thead><tr><th>Material</th><th>Qty</th><th>Unit Rate</th><th>Discount</th><th>Line Total</th></tr></thead><tbody>${itemsRows}</tbody></table>
          `,
          totalsHtml: `
            Subtotal: INR ${Number(inv.subtotal).toLocaleString('en-IN')}<br/>
            Delivery Charges: ${inv.deliveryCharges > 0 ? `INR ${Number(inv.deliveryCharges).toLocaleString('en-IN')}` : 'FREE'}<br/>
            ${inv.taxPercent > 0 ? `Tax (${Number(inv.taxPercent)}%): INR ${Number(inv.taxAmount).toLocaleString('en-IN')}<br/>` : ''}
            <strong>Grand Total: INR ${Number(inv.grandTotal).toLocaleString('en-IN')}</strong><br/>
            <span style="font-size:11px;color:#737373">Payment Status: ${escapeHtmlStr(inv.paymentStatus)} • ${escapeHtmlStr(inv.paymentMethod)}</span>
          `,
        });
      }
      await loadOrders();
    } catch (err) {
      toast.error(err.message, 'Invoice Error');
    } finally {
      setInvoiceBusyId('');
    }
  };

  const invoicedOrders = orders.filter(
    (o) => o.invoice?.invoiceNumber || ['Confirmed', 'Processing', 'Ready for Dispatch', 'Shipped', 'Dispatched', 'Delivered'].includes(o.orderStatus)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          My Orders &amp; Invoices
        </h1>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-xl border border-concrete-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'orders' ? 'bg-navy-900 text-white' : 'text-concrete-600'
              }`}
            >
              My Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'invoices' ? 'bg-navy-900 text-white' : 'text-concrete-600'
              }`}
            >
              Invoices ({invoicedOrders.length})
            </button>
          </div>
          <Button variant="outline" size="sm" leftIcon={RefreshCw} loading={loading} onClick={loadOrders}>
            Refresh
          </Button>
        </div>
      </div>

      {activeTab === 'orders' ? (
        <Card padding="p-0" className="overflow-hidden">
          {loading && orders.length === 0 ? (
            <div className="p-6"><SkeletonBlock className="h-48" /></div>
          ) : orders.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Truck className="w-10 h-10 text-concrete-400 mx-auto" />
              <p className="font-bold text-navy-900">You have not placed any orders yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Order ID</th>
                    <th className="py-3.5 px-4">Order Date</th>
                    <th className="py-3.5 px-4">Ordered Materials</th>
                    <th className="py-3.5 px-4">Total Amount</th>
                    <th className="py-3.5 px-4">Payment</th>
                    <th className="py-3.5 px-4">Order &amp; Delivery</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {orders.map((ord) => {
                    const del = ord.delivery || {};
                    const canRequestCancel =
                      ['Pending', 'Confirmed', 'Processing', 'Ready for Dispatch'].includes(
                        ord.orderStatus
                      ) && ord.cancellation?.requestStatus !== 'Requested';

                    return (
                      <tr key={ord._id} className="hover:bg-concrete-50">
                        <td className="py-4 px-4 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                          {ord.orderId}
                          {del.deliveryRef && (
                            <span className="block text-[10px] text-gold-700 mt-0.5">
                              Del: {del.deliveryRef}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-concrete-600 whitespace-nowrap">
                          {formatDateShort(ord.orderDate)}
                        </td>
                        <td className="py-4 px-4 text-xs">
                          <p className="font-bold text-navy-900">
                            {ord.items?.[0]?.productName}
                            {ord.items?.length > 1 ? ` +${ord.items.length - 1} more` : ''}
                          </p>
                          <p className="text-concrete-500 font-mono">
                            {ord.items?.reduce((s, i) => s + i.quantity, 0)} unit(s) ·{' '}
                            {formatCurrencyINR(ord.items?.[0]?.unitPrice)}
                          </p>
                        </td>
                        <td className="py-4 px-4 font-mono font-bold text-navy-900 whitespace-nowrap">
                          {formatCurrencyINR(ord.totalAmount)}
                        </td>
                        <td className="py-4 px-4">
                          <Badge tone={PAY_TONE[ord.paymentStatus] || 'neutral'}>
                            {ord.paymentStatus}
                          </Badge>
                        </td>
                        <td className="py-4 px-4 space-y-1">
                          <Badge tone={ORDER_TONE[ord.orderStatus] || 'neutral'} dot>
                            {ord.orderStatus}
                          </Badge>
                          {del.expectedDeliveryDate && ord.orderStatus !== 'Cancelled' && (
                            <p className="text-[11px] font-mono text-concrete-500">
                              ETA: {formatDateShort(del.expectedDeliveryDate)}
                            </p>
                          )}
                          {ord.cancellation?.requestStatus && ord.cancellation.requestStatus !== 'None' && (
                            <p className="text-[10px] font-bold text-red-700">
                              Cancel: {ord.cancellation.requestStatus}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={Eye}
                              onClick={() => setSelectedOrder(ord)}
                            >
                              Track
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={FileDown}
                              loading={invoiceBusyId === ord._id}
                              onClick={() => handleDownloadOrPrintInvoice(ord, 'pdf')}
                            >
                              Invoice
                            </Button>
                            {canRequestCancel && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(ord);
                                  setCancelReason('');
                                }}
                                title="Request Order Cancellation"
                                className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        /* Invoices History Tab */
        <Card padding="p-0" className="overflow-hidden">
          {invoicedOrders.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <FileText className="w-10 h-10 text-concrete-400 mx-auto" />
              <p className="font-bold text-navy-900">No invoices available yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Invoice No.</th>
                    <th className="py-3.5 px-4">Order ID</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Payment Status</th>
                    <th className="py-3.5 px-4 text-right">Grand Total</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {invoicedOrders.map((ord) => (
                    <tr key={ord._id} className="hover:bg-concrete-50">
                      <td className="py-3.5 px-4 font-mono text-xs font-extrabold text-gold-700">
                        {ord.invoice?.invoiceNumber || 'Generate on View'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">
                        {ord.orderId}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-concrete-600">
                        {formatDateShort(ord.invoice?.generatedAt || ord.orderDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={PAY_TONE[ord.paymentStatus] || 'neutral'}>
                          {ord.paymentStatus}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-navy-900">
                        {formatCurrencyINR(ord.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={Printer}
                            onClick={() => handleDownloadOrPrintInvoice(ord, 'print')}
                          >
                            Print
                          </Button>
                          <Button
                            size="sm"
                            variant="gold"
                            leftIcon={FileDown}
                            loading={invoiceBusyId === ord._id}
                            onClick={() => handleDownloadOrPrintInvoice(ord, 'pdf')}
                          >
                            Download PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Order Tracking, Fleet & Invoice Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setSelectedOrder(null)} />
          <div className="relative z-10 w-full max-w-3xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-gold-300">
                  {selectedOrder.orderId}
                  {selectedOrder.delivery?.deliveryRef ? ` • ${selectedOrder.delivery.deliveryRef}` : ''}
                </span>
                <h2 className="text-lg font-extrabold">Order Progress, Fleet Delivery &amp; Invoice</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outlineLight" leftIcon={Printer} onClick={() => handleDownloadOrPrintInvoice(selectedOrder, 'print')}>
                  Print Invoice
                </Button>
                <Button size="sm" variant="gold" leftIcon={FileDown} loading={invoiceBusyId === selectedOrder._id} onClick={() => handleDownloadOrPrintInvoice(selectedOrder, 'pdf')}>
                  Invoice PDF
                </Button>
                <button type="button" onClick={() => setSelectedOrder(null)} className="p-1 text-concrete-300 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Order Timeline */}
              {selectedOrder.orderStatus === 'Cancelled' ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm font-bold text-red-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5" />
                    <span>This order has been Cancelled.</span>
                  </div>
                  {selectedOrder.cancellation?.reason && (
                    <p className="text-xs font-normal">Reason: {selectedOrder.cancellation.reason}</p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {ORDER_STEPS.map((step, idx) => {
                    const currentIdx = normalizedTimelineIndex(selectedOrder.orderStatus);
                    const reached = idx <= currentIdx;
                    return (
                      <div key={step} className="text-center space-y-1.5">
                        <div
                          className={`mx-auto w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                            reached
                              ? 'bg-navy-900 text-gold-400 border-gold-500'
                              : 'bg-concrete-100 text-concrete-400 border-concrete-200'
                          }`}
                        >
                          {reached ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </div>
                        <p className={`text-[11px] font-bold leading-tight ${reached ? 'text-navy-900' : 'text-concrete-400'}`}>
                          {step}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Cancellation Review Feedback Banner */}
              {selectedOrder.cancellation?.requestStatus &&
                selectedOrder.cancellation.requestStatus !== 'None' &&
                selectedOrder.orderStatus !== 'Cancelled' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                    <p className="font-bold">
                      Cancellation Status: {selectedOrder.cancellation.requestStatus}
                    </p>
                    <p>Your Reason: {selectedOrder.cancellation.reason}</p>
                    {selectedOrder.cancellation.reviewNote && (
                      <p className="mt-1 font-semibold">
                        Admin Note: {selectedOrder.cancellation.reviewNote}
                      </p>
                    )}
                  </div>
                )}

              {/* Delivery Tracking Card */}
              <div className="p-4 rounded-xl bg-navy-900/5 border border-navy-900/15 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-extrabold text-navy-900 flex items-center gap-1.5 uppercase tracking-wider">
                    <Truck className="w-4 h-4 text-gold-600" />
                    Delivery Dispatch Details
                  </p>
                  <Badge tone={DELIVERY_TONE[selectedOrder.delivery?.status || 'Not Assigned']} dot>
                    {selectedOrder.delivery?.status || 'Not Assigned'}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <p>
                      <strong>Delivery Reference:</strong>{' '}
                      <span className="font-mono text-gold-700 font-bold">
                        {selectedOrder.delivery?.deliveryRef || 'Pending Assignment'}
                      </span>
                    </p>
                    <p>
                      <strong>Expected Delivery:</strong>{' '}
                      {formatDateShort(selectedOrder.delivery?.expectedDeliveryDate)}
                    </p>
                    {selectedOrder.delivery?.dispatchDate && (
                      <p>
                        <strong>Dispatched On:</strong>{' '}
                        {formatDateShort(selectedOrder.delivery.dispatchDate)}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    {selectedOrder.delivery?.personName ? (
                      <>
                        <p className="flex items-center gap-1 font-semibold text-navy-900">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Driver: {selectedOrder.delivery.personName}
                        </p>
                        <p className="flex items-center gap-1 font-mono">
                          <Phone className="w-3.5 h-3.5 text-navy-700" />
                          {selectedOrder.delivery.personPhone}
                        </p>
                        {selectedOrder.delivery.vehicleDetails && (
                          <p>Vehicle: {selectedOrder.delivery.vehicleDetails}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-concrete-500">
                        Driver &amp; vehicle details will appear once assigned by our dispatch team.
                      </p>
                    )}
                  </div>
                </div>
                {selectedOrder.delivery?.proofOfDeliveryNote && (
                  <p className="pt-2 border-t border-concrete-200 text-emerald-900 font-semibold">
                    Proof of Delivery: {selectedOrder.delivery.proofOfDeliveryNote}
                  </p>
                )}
              </div>

              {/* Items Table */}
              <div className="border border-concrete-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-concrete-100 text-navy-900 font-bold">
                    <tr>
                      <th className="py-2.5 px-3"><Package className="w-3.5 h-3.5 inline mr-1" />Item</th>
                      <th className="py-2.5 px-3">Qty</th>
                      <th className="py-2.5 px-3">Unit Rate</th>
                      <th className="py-2.5 px-3 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-concrete-200">
                    {selectedOrder.items.map((item, i) => (
                      <tr key={i}>
                        <td className="py-2.5 px-3 font-semibold">{item.productName}</td>
                        <td className="py-2.5 px-3 font-mono">{item.quantity} {item.unit}</td>
                        <td className="py-2.5 px-3 font-mono">{formatCurrencyINR(item.unitPrice)}</td>
                        <td className="py-2.5 px-3 font-mono text-right font-bold">{formatCurrencyINR(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Payment & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                  <p className="font-bold uppercase text-concrete-500 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-gold-600" /> Payment &amp; Refund Summary
                  </p>
                  <p className="font-mono font-bold text-navy-900">
                    {selectedOrder.payment?.paymentId || 'Pending Record'} • {selectedOrder.payment?.paymentMethod || 'Manual'}
                  </p>
                  <p>
                    Status: <Badge tone={PAY_TONE[selectedOrder.paymentStatus]}>{selectedOrder.paymentStatus}</Badge>
                  </p>
                  {selectedOrder.payment?.transactionReference && (
                    <p className="font-mono text-concrete-600">
                      Ref: {selectedOrder.payment.transactionReference}
                    </p>
                  )}
                  {selectedOrder.payment?.refundAmount > 0 && (
                    <p className="font-mono text-emerald-700 font-bold">
                      Refunded: {formatCurrencyINR(selectedOrder.payment.refundAmount)} (Ref: {selectedOrder.payment.refundReference})
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                  <p className="font-bold uppercase text-concrete-500">Delivery Destination</p>
                  <p className="text-navy-900 font-medium">
                    {[
                      selectedOrder.shippingAddress?.address,
                      selectedOrder.shippingAddress?.city,
                      selectedOrder.shippingAddress?.state,
                      selectedOrder.shippingAddress?.pincode,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Standard registered address'}
                  </p>
                  <p className="font-mono text-concrete-500">{selectedOrder.shippingAddress?.phone}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-concrete-200">
                <p className="text-sm font-extrabold font-mono text-navy-900">
                  Order Total: {formatCurrencyINR(selectedOrder.totalAmount)}
                </p>
                {['Pending', 'Confirmed', 'Processing', 'Ready for Dispatch'].includes(
                  selectedOrder.orderStatus
                ) &&
                  selectedOrder.cancellation?.requestStatus !== 'Requested' && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setCancelTarget(selectedOrder);
                        setCancelReason('');
                      }}
                    >
                      Request Cancellation
                    </Button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer Cancellation Request Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !submittingCancel && setCancelTarget(null)} />
          <form
            onSubmit={handleSubmitCancellationRequest}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-elevated p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-red-700 font-bold">{cancelTarget.orderId}</p>
                <h2 className="text-lg font-extrabold text-navy-900">Request Order Cancellation</h2>
              </div>
              <button type="button" onClick={() => setCancelTarget(null)} className="p-1 text-concrete-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-concrete-600">
              Submit your cancellation reason for admin review. Upon approval, reserved materials will be restocked and eligible payments refunded.
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Cancellation Reason *
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Construction foundation pouring postponed by 2 weeks..."
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Order
              </Button>
              <Button type="submit" variant="danger" loading={submittingCancel}>
                Submit Request
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
