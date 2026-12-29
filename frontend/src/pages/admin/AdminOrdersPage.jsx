import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FileText,
  History,
  MessageSquarePlus,
  Printer,
  Search,
  ShoppingCart,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock, Spinner } from '../../components/common/Loader';
import {
  escapeHtmlStr,
  exportInvoicePdf,
  exportRowsToExcel,
  exportRowsToPdf,
  formatCurrencyINR,
  formatDateShort,
  printFormattedDocument,
} from '../../utils/exportUtils';

const ORDER_STATUSES = [
  'All',
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PAYMENT_FILTERS = ['All', 'Pending', 'Successful', 'Failed', 'Partially Refunded', 'Refunded'];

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

export function AdminOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [pendingCancellations, setPendingCancellations] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [cancelReviewNote, setCancelReviewNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.listOrders({
        search: search.trim() || undefined,
        orderStatus: statusFilter,
        paymentStatus: paymentFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy,
        page,
        limit: 12,
      });
      setOrders(res.data?.orders || []);
      setPendingCancellations(res.data?.pendingCancellations || 0);
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(err.message, 'Orders Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, startDate, endDate, sortBy, page, toast]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, 200);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  const openDetails = async (ord) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setNextStatus(ord.orderStatus);
    setNoteInput('');
    setCancelReviewNote('');
    try {
      const res = await adminAPI.getOrderById(ord._id);
      setDetailData(res.data);
      setNextStatus(res.data.order.orderStatus);
    } catch (err) {
      toast.error(err.message, 'Detail Load Failed');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleQuickStatus = async (ord, targetStatus) => {
    setUpdating(true);
    try {
      const res = await adminAPI.updateOrderStatus(ord._id, { orderStatus: targetStatus });
      toast.success(res.message, 'Order Updated');
      await loadOrders();
      if (detailData?.order?._id === ord._id) {
        const refreshed = await adminAPI.getOrderById(ord._id);
        setDetailData(refreshed.data);
        setNextStatus(refreshed.data.order.orderStatus);
      }
    } catch (err) {
      toast.error(err.message, 'Order Update Error');
    } finally {
      setUpdating(false);
    }
  };

  const handleReviewCancellation = async (decision) => {
    if (!detailData?.order) return;
    setUpdating(true);
    try {
      const res = await adminAPI.reviewOrderCancellation(detailData.order._id, {
        decision,
        reviewNote: cancelReviewNote.trim(),
      });
      toast.success(res.message, `Cancellation ${decision}`);
      await loadOrders();
      const refreshed = await adminAPI.getOrderById(detailData.order._id);
      setDetailData(refreshed.data);
      setNextStatus(refreshed.data.order.orderStatus);
    } catch (err) {
      toast.error(err.message, 'Review Failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!detailData?.order || !noteInput.trim()) return;
    setUpdating(true);
    try {
      const res = await adminAPI.addOrderNote(detailData.order._id, noteInput.trim());
      toast.success(res.message, 'Note Added');
      setNoteInput('');
      const refreshed = await adminAPI.getOrderById(detailData.order._id);
      setDetailData(refreshed.data);
    } catch (err) {
      toast.error(err.message, 'Note Failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleDownloadInvoice = async (orderId) => {
    setDownloadingInvoice(true);
    try {
      const res = await adminAPI.getOrderInvoice(orderId);
      if (res.data?.invoice) {
        await exportInvoicePdf(res.data.invoice);
        toast.success(`Downloaded Invoice ${res.data.invoice.invoiceNumber}.`, 'Invoice Ready');
      }
    } catch (err) {
      toast.error(err.message, 'Invoice Error');
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const handlePrintOrder = (ord) => {
    const addr = [ord.shippingAddress?.address, ord.shippingAddress?.city, ord.shippingAddress?.state, ord.shippingAddress?.pincode]
      .filter(Boolean)
      .join(', ');
    const itemsRows = (ord.items || [])
      .map(
        (it) =>
          `<tr><td>${escapeHtmlStr(it.productId)} - ${escapeHtmlStr(it.productName)}</td><td>${Number(it.quantity)} ${escapeHtmlStr(it.unit)}</td><td>INR ${Number(it.unitPrice).toLocaleString('en-IN')}</td><td>INR ${Number(it.lineTotal).toLocaleString('en-IN')}</td></tr>`
      )
      .join('');

    printFormattedDocument({
      title: `Order ${ord.orderId}`,
      subtitle: `Order Slip • ${ord.orderId} • ${formatDateShort(ord.orderDate)}`,
      rowsHtml: `
        <p><strong>Customer:</strong> ${escapeHtmlStr(ord.customerName)} (${escapeHtmlStr(ord.customerId || '-')})<br/>
        <strong>Delivery Address:</strong> ${escapeHtmlStr(addr || 'Registered Address')}<br/>
        <strong>Order Status:</strong> ${escapeHtmlStr(ord.orderStatus)} | <strong>Delivery:</strong> ${escapeHtmlStr(ord.delivery?.status || 'Not Assigned')} ${ord.delivery?.deliveryRef ? `(${escapeHtmlStr(ord.delivery.deliveryRef)})` : ''}</p>
        <table><thead><tr><th>Product</th><th>Qty</th><th>Rate</th><th>Line Total</th></tr></thead><tbody>${itemsRows}</tbody></table>
      `,
      totalsHtml: `<strong>Payment Status: ${escapeHtmlStr(ord.paymentStatus)}<br/>Grand Total: INR ${Number(ord.totalAmount).toLocaleString('en-IN')}</strong>`,
    });
  };

  const handleExport = async (format) => {
    const columns = [
      'Order ID',
      'Customer ID',
      'Customer Name',
      'Order Date',
      'Items',
      'Total (INR)',
      'Payment Status',
      'Order Status',
      'Delivery Status',
      'Delivery Address',
    ];
    const rows = orders.map((o) => ({
      orderId: o.orderId,
      customerId: o.customerId || '—',
      customerName: o.customerName,
      orderDate: formatDateShort(o.orderDate),
      itemsCount: (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0),
      totalAmount: o.totalAmount,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      deliveryStatus: o.delivery?.status || 'Not Assigned',
      address: [o.shippingAddress?.address, o.shippingAddress?.city, o.shippingAddress?.pincode]
        .filter(Boolean)
        .join(', '),
    }));

    try {
      if (format === 'excel') {
        await exportRowsToExcel({
          title: "Srii Thulasi Trader's - Filtered Orders Report",
          filename: 'thulasi-orders-export',
          columns,
          rows,
        });
        toast.success('Exported filtered orders to Excel.', 'Export Complete');
      } else {
        await exportRowsToPdf({
          title: 'Filtered Orders Report',
          filename: 'thulasi-orders-export',
          columns,
          rows,
          summaryEntries: [`Total Listed: ${orders.length}`],
        });
        toast.success('Exported filtered orders to PDF.', 'Export Complete');
      }
    } catch (err) {
      toast.error(err.message || 'Export failed.', 'Export Error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Orders
        </h1>

        <div className="flex flex-wrap gap-2">
          {pendingCancellations > 0 && (
            <Badge tone="error" dot>{pendingCancellations} Cancel Request(s)</Badge>
          )}
          <Link to="/admin/deliveries">
            <Button variant="outline" size="sm" leftIcon={Truck}>
              Delivery Dispatch Desk
            </Button>
          </Link>
          <Button variant="outline" size="sm" leftIcon={Download} disabled={orders.length === 0} onClick={() => handleExport('excel')}>
            Excel
          </Button>
          <Button variant="gold" size="sm" leftIcon={FileDown} disabled={orders.length === 0} onClick={() => handleExport('pdf')}>
            PDF
          </Button>
        </div>
      </div>

      {/* Filters & Sorting */}
      <Card padding="p-4" className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search Order ID, Customer ID, Name, Delivery Ref..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm focus:bg-white focus:outline-none focus:border-gold-500"
            />
          </div>

          <Input
            label="From Date"
            type="date"
            value={startDate}
            onChange={(e) => {
              setPage(1);
              setStartDate(e.target.value);
            }}
          />

          <Input
            label="To Date"
            type="date"
            value={endDate}
            onChange={(e) => {
              setPage(1);
              setEndDate(e.target.value);
            }}
          />

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => {
                setPage(1);
                setSortBy(e.target.value);
              }}
              className="w-full h-10 px-3 rounded-xl border border-concrete-300 bg-white text-xs font-bold text-navy-900"
            >
              <option value="newest">Newest Orders</option>
              <option value="oldest">Oldest Orders</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {ORDER_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatusFilter(st);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  statusFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-concrete-600 border-concrete-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase text-concrete-500">Payment:</span>
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPage(1);
                setPaymentFilter(e.target.value);
              }}
              className="rounded-xl border border-concrete-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-900"
            >
              {PAYMENT_FILTERS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Orders Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && orders.length === 0 ? (
          <div className="p-6 space-y-3">
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
          </div>
        ) : orders.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <ShoppingCart className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Materials &amp; Qty</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Order Status</th>
                  <th className="py-3.5 px-4">Delivery &amp; Address</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {orders.map((ord) => {
                  const totalQty = (ord.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
                  const addr = [ord.shippingAddress?.address, ord.shippingAddress?.city, ord.shippingAddress?.pincode]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <tr key={ord._id} className="hover:bg-concrete-50">
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                        {ord.orderId}
                        {ord.cancellation?.requestStatus === 'Requested' && (
                          <span className="block mt-1 text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded w-fit">
                            Cancel Requested
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-navy-900">{ord.customerName}</p>
                        <p className="text-xs font-mono text-concrete-500">{ord.customerId || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-concrete-600 whitespace-nowrap">
                        {formatDateShort(ord.orderDate)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <p className="font-semibold text-navy-900">
                          {ord.items?.[0]?.productName || 'Item'}
                          {ord.items?.length > 1 ? ` +${ord.items.length - 1} more` : ''}
                        </p>
                        <p className="text-concrete-500 font-mono">Qty: {totalQty}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-navy-900 whitespace-nowrap">
                        {formatCurrencyINR(ord.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={PAY_TONE[ord.paymentStatus] || 'neutral'}>{ord.paymentStatus}</Badge>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge tone={ORDER_TONE[ord.orderStatus] || 'neutral'} dot>{ord.orderStatus}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-xs max-w-[190px]">
                        <p className="font-bold text-navy-900">{ord.delivery?.status || 'Not Assigned'}</p>
                        {ord.delivery?.deliveryRef && (
                          <p className="font-mono text-[10px] text-gold-700">{ord.delivery.deliveryRef}</p>
                        )}
                        <p className="text-[11px] text-concrete-500 truncate">{addr || 'Registered Address'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetails(ord)}
                            title="Inspect Order Details"
                            className="p-2 rounded-lg border border-concrete-200 hover:bg-navy-900 hover:text-white"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadInvoice(ord._id)}
                            title="Download Order Invoice PDF"
                            className="p-2 rounded-lg border border-concrete-200 hover:bg-[#B58A4A] hover:text-white"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          {ord.orderStatus === 'Pending' && (
                            <button
                              type="button"
                              disabled={updating}
                              onClick={() => handleQuickStatus(ord, 'Confirmed')}
                              title="Confirm Order"
                              className="p-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                            >
                              <CheckCircle2 className="w-4 h-4" />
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

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-concrete-200 flex items-center justify-between text-xs">
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      {/* Full Order Details & Cancellation Review Modal */}
      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setDetailOpen(false)} />
          <div className="relative z-10 w-full max-w-4xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between gap-4">
              <div>
                <span className="font-mono text-xs text-gold-300">{detailData?.order?.orderId}</span>
                <h2 className="text-lg font-extrabold">Order Fulfillment, Cancellation &amp; Invoice</h2>
              </div>
              <div className="flex items-center gap-2">
                {detailData?.order && (
                  <>
                    <Button size="sm" variant="outlineLight" leftIcon={Printer} onClick={() => handlePrintOrder(detailData.order)}>
                      Print
                    </Button>
                    <Button
                      size="sm"
                      variant="gold"
                      leftIcon={FileDown}
                      loading={downloadingInvoice}
                      onClick={() => handleDownloadInvoice(detailData.order._id)}
                    >
                      Invoice PDF
                    </Button>
                  </>
                )}
                <button type="button" onClick={() => setDetailOpen(false)} className="p-1.5 text-concrete-300 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading || !detailData?.order ? (
                <div className="py-12 flex justify-center"><Spinner size="lg" /></div>
              ) : (
                <>
                  {/* Customer & Delivery / Payment Meta */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="font-bold uppercase text-concrete-500">Customer &amp; Site Address</p>
                      <p className="text-sm font-bold text-navy-900">
                        {detailData.order.customer?.name || detailData.order.customerName}
                      </p>
                      <p className="font-mono">{detailData.order.customerId} • {detailData.order.shippingAddress?.phone || detailData.order.customer?.phone}</p>
                      <p className="text-concrete-600">
                        {[detailData.order.shippingAddress?.address, detailData.order.shippingAddress?.city, detailData.order.shippingAddress?.state, detailData.order.shippingAddress?.pincode]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="font-bold uppercase text-concrete-500">Payment &amp; Inventory</p>
                      <p className="text-sm font-extrabold font-mono text-navy-900">
                        {formatCurrencyINR(detailData.order.totalAmount)}
                      </p>
                      <p>Payment: <Badge tone={PAY_TONE[detailData.order.paymentStatus]}>{detailData.order.paymentStatus}</Badge></p>
                      <p>Stock Reserved: <span className="font-bold">{detailData.order.stockDeducted ? 'Yes' : detailData.order.stockRestored ? 'Restored' : 'No'}</span></p>
                      {detailData.order.invoice?.invoiceNumber && (
                        <p className="font-mono text-gold-700 font-bold">Invoice: {detailData.order.invoice.invoiceNumber}</p>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="font-bold uppercase text-concrete-500">Delivery Dispatch</p>
                      <p className="font-bold text-navy-900">{detailData.order.delivery?.status || 'Not Assigned'}</p>
                      {detailData.order.delivery?.deliveryRef && (
                        <p className="font-mono text-gold-700 font-bold">{detailData.order.delivery.deliveryRef}</p>
                      )}
                      {detailData.order.delivery?.personName && (
                        <p>{detailData.order.delivery.personName} ({detailData.order.delivery.personPhone})</p>
                      )}
                      {detailData.order.delivery?.expectedDeliveryDate && (
                        <p>ETA: {formatDateShort(detailData.order.delivery.expectedDeliveryDate)}</p>
                      )}
                    </div>
                  </div>

                  {/* Cancellation Request Banner if Requested */}
                  {detailData.order.cancellation?.requestStatus === 'Requested' && (
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-extrabold text-red-900">
                          Customer Cancellation Request Pending Review
                        </p>
                        <span className="text-xs font-mono text-red-700">
                          {formatDateShort(detailData.order.cancellation.requestedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-red-800">
                        <strong>Reason:</strong> {detailData.order.cancellation.reason}
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={cancelReviewNote}
                          onChange={(e) => setCancelReviewNote(e.target.value)}
                          placeholder="Review note / refund instructions..."
                          className="flex-1 rounded-xl border border-red-300 bg-white px-3 py-2 text-xs text-navy-900"
                        />
                        <Button size="sm" variant="danger" leftIcon={CheckCircle2} loading={updating} onClick={() => handleReviewCancellation('Approved')}>
                          Approve &amp; Restock
                        </Button>
                        <Button size="sm" variant="outline" leftIcon={XCircle} loading={updating} onClick={() => handleReviewCancellation('Rejected')}>
                          Reject Request
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Line Items */}
                  <div className="border border-concrete-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-concrete-100 text-navy-900 font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Product</th>
                          <th className="py-2.5 px-3">Qty</th>
                          <th className="py-2.5 px-3">Unit Price</th>
                          <th className="py-2.5 px-3 text-right">Line Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-concrete-200">
                        {detailData.order.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 px-3 font-semibold">{item.productId} — {item.productName}</td>
                            <td className="py-2.5 px-3 font-mono">{item.quantity} {item.unit}</td>
                            <td className="py-2.5 px-3 font-mono">{formatCurrencyINR(item.unitPrice)}</td>
                            <td className="py-2.5 px-3 font-mono text-right font-bold">{formatCurrencyINR(item.lineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Validated Order Status Transition */}
                  <div className="p-4 rounded-xl bg-navy-50 border border-navy-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-navy-900 uppercase">Order Stage:</span>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        className="rounded-xl border border-concrete-300 bg-white px-3 py-2 text-xs font-bold"
                      >
                        {ORDER_STATUSES.filter((s) => s !== 'All').map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <Button variant="gold" size="sm" loading={updating} onClick={() => handleQuickStatus(detailData.order, nextStatus)}>
                      Apply Status Transition
                    </Button>
                  </div>

                  {/* Notes & Audit History */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-bold uppercase text-navy-900">Internal Notes</h3>
                      <div className="space-y-2 max-h-36 overflow-y-auto">
                        {(detailData.order.internalNotes || []).map((n) => (
                          <div key={n._id} className="p-2.5 rounded-xl bg-concrete-50 border border-concrete-200 text-xs">
                            <p className="text-navy-900">{n.note}</p>
                            <p className="text-[10px] text-concrete-500 mt-1">{n.addedByName} • {formatDateShort(n.createdAt)}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleAddNote} className="flex gap-2">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Add internal operations note..."
                          className="flex-1 rounded-xl border border-concrete-200 px-3 py-2 text-xs"
                        />
                        <Button type="submit" variant="primary" size="sm" leftIcon={MessageSquarePlus} loading={updating}>
                          Add
                        </Button>
                      </form>
                    </div>

                    <div className="space-y-2.5">
                      <h3 className="text-xs font-bold uppercase text-navy-900 flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-gold-600" />
                        <span>Audit History ({(detailData.order.auditLogs || []).length})</span>
                      </h3>
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {(detailData.order.auditLogs || []).slice().reverse().map((a, idx) => (
                          <div key={a._id || idx} className="p-2.5 rounded-xl bg-concrete-50 border border-concrete-200 text-[11px]">
                            <div className="flex justify-between font-bold text-navy-900">
                              <span>{a.action}</span>
                              <span className="font-mono text-concrete-500">{formatDateShort(a.timestamp)}</span>
                            </div>
                            <p className="text-concrete-600 mt-0.5">{a.detail}</p>
                            <p className="text-[10px] text-concrete-400">By: {a.actorName} ({a.actorRole})</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
