import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Eye,
  Hash,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { adminCustomerAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { SkeletonBlock, Spinner } from '../../components/common/Loader';

const STATUS_BADGE_TONE = {
  Active: 'success',
  Inactive: 'warning',
  Blocked: 'error',
};

const STATUS_FILTERS = ['All', 'Active', 'Inactive', 'Blocked'];

function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function AdminUsersPage() {
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, inactive: 0, blocked: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Profile Drawer / Modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailTab, setDetailTab] = useState('profile');

  // Edit Customer Modal state
  const [editCustomer, setEditCustomer] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Confirm Dialog state (Block / Deactivate / Delete)
  const [confirmState, setConfirmState] = useState({
    open: false,
    action: null,
    customer: null,
    loading: false,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const response = await adminCustomerAPI.listCustomers({
        search: debouncedSearch || undefined,
        status: statusFilter,
        limit: 50,
      });
      setCustomers(response.data?.customers || []);
      setCounts(response.data?.counts || { total: 0, active: 0, inactive: 0, blocked: 0 });
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Customer Directory Error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, toast]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openProfileModal = async (customer) => {
    setDetailOpen(true);
    setDetailTab('profile');
    setDetailLoading(true);
    setDetailData({ customer, orderHistory: [], enquiryHistory: [] });
    try {
      const res = await adminCustomerAPI.getCustomerById(customer._id);
      setDetailData(res.data);
    } catch (err) {
      toast.error(err.message, 'Could Not Load Details');
    } finally {
      setDetailLoading(false);
    }
  };

  const openEditModal = (customer) => {
    setEditCustomer(customer);
    setEditError('');
    setEditForm({
      name: customer.name || '',
      email: customer.email || '',
      phone: customer.phone || '',
      companyName: customer.companyName || '',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      pincode: customer.pincode || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editCustomer) return;

    setEditError('');
    setSavingEdit(true);
    try {
      const res = await adminCustomerAPI.updateCustomerInfo(editCustomer._id, editForm);
      toast.success(res.message, 'Customer Updated');
      setEditCustomer(null);
      await fetchCustomers();
    } catch (err) {
      setEditError(err.message);
      toast.error(err.message, 'Update Failed');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChangeImmediate = async (customer, nextStatus) => {
    try {
      const res = await adminCustomerAPI.updateCustomerStatus(customer._id, nextStatus);
      toast.success(res.message, 'Status Updated');
      await fetchCustomers();
    } catch (err) {
      toast.error(err.message, 'Status Change Failed');
    }
  };

  const requestConfirmAction = (action, customer) => {
    setConfirmState({
      open: true,
      action,
      customer,
      loading: false,
    });
  };

  const handleConfirmExecute = async () => {
    const { action, customer } = confirmState;
    if (!customer) return;

    setConfirmState((prev) => ({ ...prev, loading: true }));
    try {
      if (action === 'block') {
        const res = await adminCustomerAPI.updateCustomerStatus(customer._id, 'Blocked');
        toast.success(res.message, 'Customer Blocked');
      } else if (action === 'deactivate') {
        const res = await adminCustomerAPI.updateCustomerStatus(customer._id, 'Inactive');
        toast.success(res.message, 'Customer Deactivated');
      } else if (action === 'delete') {
        const res = await adminCustomerAPI.deleteCustomer(customer._id);
        toast.success(res.message, 'Customer Deleted');
      }
      setConfirmState({ open: false, action: null, customer: null, loading: false });
      await fetchCustomers();
    } catch (err) {
      toast.error(err.message, 'Action Failed');
      setConfirmState((prev) => ({ ...prev, loading: false }));
    }
  };

  const getConfirmDetails = () => {
    const { action, customer } = confirmState;
    const label = `${customer?.name || 'Customer'} (${customer?.customerId || 'No ID'})`;

    if (action === 'block') {
      return {
        title: 'Block Customer Account?',
        message: `Are you sure you want to block ${label}? Blocked customers cannot sign in or access the Customer Portal until reactivated.`,
        confirmLabel: 'Block Account',
        variant: 'danger',
      };
    }
    if (action === 'deactivate') {
      return {
        title: 'Deactivate Customer Account?',
        message: `Deactivating ${label} temporarily suspends login access until reactivated by an administrator.`,
        confirmLabel: 'Deactivate Account',
        variant: 'warning',
      };
    }
    return {
      title: 'Delete Customer Account Permanently?',
      message: `This will permanently remove ${label} from MongoDB. This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      variant: 'danger',
    };
  };

  const confirmCopy = getConfirmDetails();

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Customer Management
        </h1>

        <Button
          variant="outline"
          size="sm"
          leftIcon={RefreshCw}
          loading={loading}
          onClick={fetchCustomers}
        >
          Refresh
        </Button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete-500">
            <span>Total Customers</span>
            <Users className="w-4 h-4 text-navy-700" />
          </div>
          <p className="text-2xl font-extrabold text-navy-900 mt-2 font-mono">{counts.total}</p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete-500">
            <span>Active</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-2 font-mono">{counts.active}</p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete-500">
            <span>Inactive</span>
            <UserX className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700 mt-2 font-mono">{counts.inactive}</p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete-500">
            <span>Blocked</span>
            <Ban className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-2xl font-extrabold text-red-700 mt-2 font-mono">{counts.blocked}</p>
        </Card>
      </div>

      {/* Search & Status Filter Toolbar */}
      <Card padding="p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Customer ID (THC-CUS-0001), name, or email..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-9 py-2.5 text-sm text-concrete-900 placeholder:text-concrete-400 focus:bg-white focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-100"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-concrete-400 hover:text-navy-900"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                  statusFilter === status
                    ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                    : 'bg-white text-concrete-600 border-concrete-200 hover:border-navy-400'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {errorMsg && (
        <AlertBanner type="error" title="Directory Error" message={errorMsg} />
      )}

      {/* Customers Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && customers.length === 0 ? (
          <div className="p-6 space-y-3">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
          </div>
        ) : customers.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <Users className="w-10 h-10 text-concrete-400 mx-auto" />
            <h3 className="text-base font-bold text-navy-900">
              No matching customer accounts found
            </h3>
            <p className="text-xs sm:text-sm text-concrete-500">
              Try clearing your search query or switching the status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold">Customer ID</th>
                  <th className="py-3.5 px-4 font-bold">Customer Name</th>
                  <th className="py-3.5 px-4 font-bold">Email</th>
                  <th className="py-3.5 px-4 font-bold">Mobile Number</th>
                  <th className="py-3.5 px-4 font-bold">Registration Date</th>
                  <th className="py-3.5 px-4 font-bold">Account Status</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200 text-sm">
                {customers.map((cust) => {
                  const status = cust.status || (cust.isActive === false ? 'Inactive' : 'Active');
                  return (
                    <tr
                      key={cust._id}
                      className="hover:bg-concrete-50/90 transition-colors"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-navy-50 text-navy-900 border border-navy-200">
                          {cust.customerId || '—'}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-bold text-navy-900">{cust.name}</p>
                        {(cust.companyName || cust.city) && (
                          <p className="text-xs text-concrete-500">
                            {[cust.companyName, cust.city].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-concrete-700 whitespace-nowrap">
                        {cust.email}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-concrete-700 whitespace-nowrap">
                        {cust.phone || '—'}
                      </td>
                      <td className="py-4 px-4 text-xs text-concrete-600 whitespace-nowrap">
                        {formatDate(cust.createdAt)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <Badge tone={STATUS_BADGE_TONE[status] || 'neutral'} dot>
                          {status}
                        </Badge>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProfileModal(cust)}
                            title="View customer profile & history"
                            className="p-2 rounded-lg border border-concrete-200 text-navy-800 hover:bg-navy-900 hover:text-white transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(cust)}
                            title="Edit customer details"
                            className="p-2 rounded-lg border border-concrete-200 text-navy-800 hover:bg-[#B58A4A] hover:text-white transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {status !== 'Active' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChangeImmediate(cust, 'Active')}
                              title="Activate customer account"
                              className="p-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-colors"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}

                          {status !== 'Inactive' && (
                            <button
                              type="button"
                              onClick={() => requestConfirmAction('deactivate', cust)}
                              title="Deactivate customer account"
                              className="p-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-500 hover:text-white transition-colors"
                            >
                              <UserX className="w-4 h-4" />
                            </button>
                          )}

                          {status !== 'Blocked' && (
                            <button
                              type="button"
                              onClick={() => requestConfirmAction('block', cust)}
                              title="Block customer account"
                              className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white transition-colors"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => requestConfirmAction('delete', cust)}
                            title="Delete customer account"
                            className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* Customer Profile + Order & Enquiry History Modal */}
      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setDetailOpen(false)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white border border-concrete-200 shadow-elevated overflow-hidden animate-fade-slide-up max-h-[90vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-5 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-navy-800 border border-gold-400/40 text-gold-300">
                    {detailData?.customer?.customerId || 'Customer'}
                  </span>
                  <Badge
                    tone={
                      STATUS_BADGE_TONE[detailData?.customer?.status || 'Active'] ||
                      'neutral'
                    }
                  >
                    {detailData?.customer?.status || 'Active'}
                  </Badge>
                </div>
                <h2 className="text-lg font-extrabold mt-1.5">
                  {detailData?.customer?.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Close customer profile"
                className="p-1.5 rounded-lg text-concrete-300 hover:bg-navy-800 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Detail Tabs */}
            <div className="px-6 pt-4 border-b border-concrete-200 flex items-center gap-2 bg-concrete-50">
              {[
                { key: 'profile', label: 'Profile & Address', icon: Hash },
                {
                  key: 'orders',
                  label: `Order History (${detailData?.orderHistory?.length || 0})`,
                  icon: Package,
                },
                {
                  key: 'enquiries',
                  label: `Enquiry History (${detailData?.enquiryHistory?.length || 0})`,
                  icon: ClipboardList,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setDetailTab(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                      detailTab === tab.key
                        ? 'border-navy-900 text-navy-900'
                        : 'border-transparent text-concrete-500 hover:text-navy-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading ? (
                <div className="py-10 flex justify-center">
                  <Spinner size="lg" />
                </div>
              ) : detailTab === 'profile' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="p-3.5 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="text-xs font-bold text-concrete-500 uppercase flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-gold-600" /> Email
                      </p>
                      <p className="font-semibold text-navy-900 break-all">
                        {detailData?.customer?.email}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="text-xs font-bold text-concrete-500 uppercase flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-gold-600" /> Mobile Number
                      </p>
                      <p className="font-semibold text-navy-900 font-mono">
                        {detailData?.customer?.phone || 'Not provided'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="text-xs font-bold text-concrete-500 uppercase flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-gold-600" /> Company / Firm
                      </p>
                      <p className="font-semibold text-navy-900">
                        {detailData?.customer?.companyName || 'Individual Customer'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1">
                      <p className="text-xs font-bold text-concrete-500 uppercase flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gold-600" /> Registration Date
                      </p>
                      <p className="font-semibold text-navy-900">
                        {formatDate(detailData?.customer?.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-1.5">
                    <p className="text-xs font-bold text-concrete-500 uppercase flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gold-600" /> House / Delivery Address
                    </p>
                    <p className="text-sm text-navy-900 font-medium">
                      {[
                        detailData?.customer?.address,
                        detailData?.customer?.city,
                        detailData?.customer?.state,
                        detailData?.customer?.pincode,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'No address recorded.'}
                    </p>
                  </div>

                  <AlertBanner
                    type="info"
                    title="Security & Privacy Policy"
                    message="Passwords are encrypted with salted bcrypt and are never accessible to administrators. Customer roles cannot be escalated here."
                  />
                </div>
              ) : detailTab === 'orders' ? (
                detailData?.orderHistory?.length > 0 ? (
                  <div className="space-y-2">
                    {detailData.orderHistory.map((order, index) => (
                      <div
                        key={order._id || index}
                        className="p-3.5 rounded-xl border border-concrete-200 flex items-center justify-between text-sm"
                      >
                        <div>
                          <p className="font-bold text-navy-900">
                            Order #{order.orderNumber || order._id}
                          </p>
                          <p className="text-xs text-concrete-500">
                            {formatDate(order.createdAt)}
                          </p>
                        </div>
                        <Badge tone="navy">{order.status || 'Recorded'}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center space-y-2">
                    <Package className="w-9 h-9 text-concrete-400 mx-auto" />
                    <p className="text-sm font-bold text-navy-900">No Orders Placed Yet</p>
                    <p className="text-xs text-concrete-500 max-w-sm mx-auto">
                      Customer purchase history will appear here once the Orders module records
                      material transactions.
                    </p>
                  </div>
                )
              ) : detailData?.enquiryHistory?.length > 0 ? (
                <div className="space-y-2">
                  {detailData.enquiryHistory.map((enq, index) => (
                    <div
                      key={enq._id || index}
                      className="p-3.5 rounded-xl border border-concrete-200 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-bold text-navy-900">
                          {enq.subject || `Enquiry #${enq._id}`}
                        </p>
                        <p className="text-xs text-concrete-500">{formatDate(enq.createdAt)}</p>
                      </div>
                      <Badge tone="gold">{enq.status || 'Logged'}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center space-y-2">
                  <ClipboardList className="w-9 h-9 text-concrete-400 mx-auto" />
                  <p className="text-sm font-bold text-navy-900">No Enquiry History Yet</p>
                  <p className="text-xs text-concrete-500 max-w-sm mx-auto">
                    Customer BOQ quotations and consultancy enquiries will appear here automatically.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Info Modal */}
      {editCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => !savingEdit && setEditCustomer(null)}
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white border border-concrete-200 shadow-elevated overflow-hidden animate-fade-slide-up max-h-[90vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
                  Edit Customer Information
                </p>
                <h2 className="text-base font-extrabold">
                  {editCustomer.customerId} — {editCustomer.name}
                </h2>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditCustomer(null)}
                className="p-1 rounded-lg text-concrete-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 overflow-y-auto space-y-4">
              {editError && (
                <AlertBanner type="error" title="Update Error" message={editError} />
              )}

              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>
                  Customer Role (<span className="font-mono font-bold">customer</span>) and password
                  cannot be modified from this dialog.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  name="name"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <Input
                  label="Email Address"
                  name="email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  required
                />
                <Input
                  label="Mobile Number"
                  name="phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                />
                <Input
                  label="Company Name"
                  name="companyName"
                  value={editForm.companyName}
                  onChange={(e) => setEditForm((p) => ({ ...p, companyName: e.target.value }))}
                />
              </div>

              <Input
                label="House Address"
                name="address"
                value={editForm.address}
                onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="City"
                  name="city"
                  value={editForm.city}
                  onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
                />
                <Input
                  label="State"
                  name="state"
                  value={editForm.state}
                  onChange={(e) => setEditForm((p) => ({ ...p, state: e.target.value }))}
                />
                <Input
                  label="Pincode"
                  name="pincode"
                  maxLength={6}
                  value={editForm.pincode}
                  onChange={(e) => setEditForm((p) => ({ ...p, pincode: e.target.value }))}
                />
              </div>

              <div className="pt-3 border-t border-concrete-200 flex justify-end gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={savingEdit}
                  onClick={() => setEditCustomer(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="gold" size="sm" loading={savingEdit}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Block / Deactivate / Delete */}
      <ConfirmModal
        open={confirmState.open}
        title={confirmCopy.title}
        message={confirmCopy.message}
        confirmLabel={confirmCopy.confirmLabel}
        variant={confirmCopy.variant}
        loading={confirmState.loading}
        onConfirm={handleConfirmExecute}
        onClose={() =>
          setConfirmState({ open: false, action: null, customer: null, loading: false })
        }
      />
    </div>
  );
}
