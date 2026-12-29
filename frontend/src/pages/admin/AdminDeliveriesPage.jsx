import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Phone,
  Search,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const DELIVERY_STATUSES = [
  'All',
  'Not Assigned',
  'Assigned',
  'Preparing',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Delivery Failed',
];

const DELIVERY_TONE = {
  'Not Assigned': 'neutral',
  Assigned: 'navy',
  Preparing: 'warning',
  Dispatched: 'gold',
  'In Transit': 'gold',
  Delivered: 'success',
  'Delivery Failed': 'error',
};

export function AdminDeliveriesPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('All');
  const [readyOnly, setReadyOnly] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    personName: '',
    personPhone: '',
    vehicleDetails: '',
    dispatchDate: '',
    expectedDeliveryDate: '',
    instructions: '',
    status: 'Assigned',
    proofOfDeliveryNote: '',
    proofConfirmed: false,
  });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.listOrders({
        search: search.trim() || undefined,
        deliveryStatus: deliveryFilter !== 'All' ? deliveryFilter : undefined,
        orderStatus: readyOnly ? 'Ready for Dispatch' : undefined,
        limit: 100,
      });
      setOrders(res.data?.orders || []);
    } catch (err) {
      toast.error(err.message, 'Deliveries Load Failed');
    } finally {
      setLoading(false);
    }
  }, [search, deliveryFilter, readyOnly, toast]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, 200);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  const openModal = (ord) => {
    if (ord.orderStatus === 'Cancelled') {
      toast.error('Cancelled orders cannot be assigned for delivery.', 'Blocked');
      return;
    }
    const del = ord.delivery || {};
    setSelectedOrder(ord);
    setForm({
      personName: del.personName || '',
      personPhone: del.personPhone || '',
      vehicleDetails: del.vehicleDetails || '',
      dispatchDate: del.dispatchDate
        ? new Date(del.dispatchDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      expectedDeliveryDate: del.expectedDeliveryDate
        ? new Date(del.expectedDeliveryDate).toISOString().slice(0, 10)
        : new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
      instructions: del.instructions || '',
      status: del.status && del.status !== 'Not Assigned' ? del.status : 'Assigned',
      proofOfDeliveryNote: del.proofOfDeliveryNote || '',
      proofConfirmed: Boolean(del.proofConfirmedAt || del.status === 'Delivered'),
    });
  };

  const handleSaveDelivery = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (!form.personName.trim() || !form.personPhone.trim()) {
      toast.error('Delivery person name and contact number are required.', 'Validation Error');
      return;
    }

    setSaving(true);
    try {
      const res = await adminAPI.updateOrderDelivery(selectedOrder._id, {
        ...form,
        personName: form.personName.trim(),
        personPhone: form.personPhone.trim(),
        vehicleDetails: form.vehicleDetails.trim(),
        instructions: form.instructions.trim(),
        proofOfDeliveryNote: form.proofOfDeliveryNote.trim(),
      });
      toast.success(res.message, 'Delivery Updated');
      setSelectedOrder(null);
      await loadOrders();
    } catch (err) {
      toast.error(err.message, 'Delivery Update Error');
    } finally {
      setSaving(false);
    }
  };

  const readyCount = orders.filter((o) => o.orderStatus === 'Ready for Dispatch').length;
  const transitCount = orders.filter((o) =>
    ['Assigned', 'Preparing', 'Dispatched', 'In Transit'].includes(o.delivery?.status)
  ).length;
  const deliveredCount = orders.filter((o) => o.delivery?.status === 'Delivered').length;
  const failedCount = orders.filter((o) => o.delivery?.status === 'Delivery Failed').length;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Delivery Management
        </h1>

        <Button
          variant={readyOnly ? 'gold' : 'outline'}
          size="sm"
          leftIcon={Truck}
          onClick={() => setReadyOnly((v) => !v)}
        >
          {readyOnly ? 'Showing Ready for Dispatch Only' : `Ready for Dispatch (${readyCount})`}
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Ready for Dispatch</p>
          <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">{readyCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Active / In Transit</p>
          <p className="text-2xl font-extrabold font-mono text-gold-700 mt-1">{transitCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Completed Deliveries</p>
          <p className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">{deliveredCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Delivery Exceptions</p>
          <p className="text-2xl font-extrabold font-mono text-red-700 mt-1">{failedCount}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="p-4" className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, Delivery Ref, Customer, or Driver..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm focus:bg-white focus:outline-none focus:border-gold-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DELIVERY_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setDeliveryFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  deliveryFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-concrete-600 border-concrete-200 hover:bg-concrete-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Deliveries Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && orders.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-52" /></div>
        ) : orders.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Truck className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No orders match this delivery filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Order / Delivery Ref</th>
                  <th className="py-3.5 px-4">Customer &amp; Site Address</th>
                  <th className="py-3.5 px-4">Assigned Driver / Vehicle</th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 px-4">Order Status</th>
                  <th className="py-3.5 px-4">Delivery Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {orders.map((ord) => {
                  const del = ord.delivery || {};
                  const isCancelled = ord.orderStatus === 'Cancelled';
                  return (
                    <tr key={ord._id} className="hover:bg-concrete-50">
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-xs font-extrabold text-navy-900">{ord.orderId}</p>
                        <p className="font-mono text-[11px] text-gold-700 font-bold">
                          {del.deliveryRef || 'No Delivery Ref'}
                        </p>
                        <p className="text-[11px] text-concrete-500 font-mono">
                          {formatCurrencyINR(ord.totalAmount)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <p className="font-bold text-navy-900">{ord.customerName}</p>
                        <p className="text-xs text-concrete-500 flex items-start gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-navy-700" />
                          <span>
                            {[ord.shippingAddress?.address, ord.shippingAddress?.city, ord.shippingAddress?.pincode]
                              .filter(Boolean)
                              .join(', ') || 'Registered Address'}
                          </span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {del.personName ? (
                          <div className="space-y-0.5">
                            <p className="font-bold text-navy-900 flex items-center gap-1">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              {del.personName}
                            </p>
                            <p className="font-mono text-concrete-600 flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {del.personPhone}
                            </p>
                            {del.vehicleDetails && (
                              <p className="text-[11px] text-concrete-500">{del.vehicleDetails}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-concrete-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-concrete-600 whitespace-nowrap">
                        <p>Dispatch: {formatDateShort(del.dispatchDate)}</p>
                        <p>ETA: {formatDateShort(del.expectedDeliveryDate)}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={isCancelled ? 'error' : 'navy'}>{ord.orderStatus}</Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={DELIVERY_TONE[del.status || 'Not Assigned'] || 'neutral'} dot>
                          {del.status || 'Not Assigned'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant={isCancelled ? 'outline' : 'gold'}
                          disabled={isCancelled}
                          onClick={() => openModal(ord)}
                        >
                          {isCancelled ? 'Cancelled' : del.personName ? 'Update Delivery' : 'Assign Delivery'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Assign / Update Delivery Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDelivery}
            className="bg-white rounded-2xl shadow-modal border border-concrete-200 max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-concrete-200 pb-3">
              <div>
                <p className="font-mono text-xs font-extrabold text-gold-700">
                  {selectedOrder.orderId}
                  {selectedOrder.delivery?.deliveryRef ? ` • ${selectedOrder.delivery.deliveryRef}` : ''}
                </p>
                <h2 className="text-lg font-extrabold text-navy-900">
                  Assign &amp; Track Fleet Delivery
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-lg text-concrete-500 hover:bg-concrete-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Delivery Person Name *"
                value={form.personName}
                onChange={(e) => setForm((p) => ({ ...p, personName: e.target.value }))}
                placeholder="e.g., Karthik Murugan"
                required
              />
              <Input
                label="Contact Phone *"
                value={form.personPhone}
                onChange={(e) => setForm((p) => ({ ...p, personPhone: e.target.value }))}
                placeholder="10-digit driver mobile"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Vehicle Details"
                value={form.vehicleDetails}
                onChange={(e) => setForm((p) => ({ ...p, vehicleDetails: e.target.value }))}
                placeholder="e.g., Ashok Leyland Tipper TN-09-BW-4821"
              />
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                  Delivery Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold text-navy-900"
                >
                  {DELIVERY_STATUSES.filter((s) => s !== 'All').map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Dispatch Date"
                type="date"
                value={form.dispatchDate}
                onChange={(e) => setForm((p) => ({ ...p, dispatchDate: e.target.value }))}
              />
              <Input
                label="Expected Delivery Date"
                type="date"
                value={form.expectedDeliveryDate}
                onChange={(e) => setForm((p) => ({ ...p, expectedDeliveryDate: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Site Delivery Instructions
              </label>
              <textarea
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
                placeholder="Gate clearance notes, crane/unloading instructions..."
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
                <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                <span>Proof of Delivery Confirmation</span>
              </div>
              <Input
                label="Proof Note / Receiver Signatory"
                value={form.proofOfDeliveryNote}
                onChange={(e) => setForm((p) => ({ ...p, proofOfDeliveryNote: e.target.value }))}
                placeholder="Signed by site supervisor / weighbridge slip #..."
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.proofConfirmed}
                  onChange={(e) => setForm((p) => ({ ...p, proofConfirmed: e.target.checked }))}
                />
                <span>Mark proof of delivery verified &amp; confirmed</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSelectedOrder(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" leftIcon={CheckCircle2} loading={saving}>
                Save Delivery &amp; Notify Customer
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
