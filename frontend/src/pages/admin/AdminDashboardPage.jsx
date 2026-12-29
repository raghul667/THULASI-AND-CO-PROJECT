import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  DollarSign,
  Factory,
  FolderTree,
  MessageSquare,
  Package,
  RefreshCw,
  ShoppingCart,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const CHART_COLORS = ['#263238', '#B58A4A', '#315B50', '#C49A45', '#495A63', '#737373'];
const STOCK_COLORS = ['#315B50', '#C49A45', '#C65353'];

const ORDER_STATUS_TONE = {
  Pending: 'warning',
  Confirmed: 'navy',
  Processing: 'navy',
  Dispatched: 'gold',
  Delivered: 'success',
  Cancelled: 'error',
};

export function AdminDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const response = await adminAPI.getDashboardAnalytics();
      setAnalytics(response.data);
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Dashboard Analytics Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const summary = analytics?.summary || {};
  const charts = analytics?.charts || {};
  const tables = analytics?.tables || {};

  const kpiCards = [
    { label: 'Total Customers', value: summary.totalCustomers ?? 0, icon: Users, to: '/admin/users', tone: 'navy' },
    { label: 'Total Products', value: summary.totalProducts ?? 0, icon: Package, to: '/admin/products', tone: 'navy' },
    { label: 'Total Categories', value: summary.totalCategories ?? 0, icon: FolderTree, to: '/admin/categories', tone: 'navy' },
    { label: 'Total Suppliers', value: summary.totalSuppliers ?? 0, icon: Factory, to: '/admin/suppliers', tone: 'navy' },
    { label: 'Total Orders', value: summary.totalOrders ?? 0, icon: ShoppingCart, to: '/admin/orders', tone: 'navy' },
    { label: 'Pending Orders', value: summary.pendingOrders ?? 0, icon: Clock, to: '/admin/orders', tone: 'amber' },
    { label: 'Completed Orders', value: summary.completedOrders ?? 0, icon: CheckCircle2, to: '/admin/orders', tone: 'emerald' },
    { label: 'Total Revenue', value: formatCurrencyINR(summary.totalRevenue ?? 0), icon: DollarSign, to: '/admin/payments', tone: 'gold' },
    { label: 'Low Stock Products', value: summary.lowStockProducts ?? 0, icon: AlertTriangle, to: '/admin/stock', tone: 'amber' },
    { label: 'Out of Stock Products', value: summary.outOfStockProducts ?? 0, icon: XCircle, to: '/admin/stock', tone: 'red' },
  ];

  return (
    <div className="space-y-8 animate-fade-slide-up">
      {/* Executive Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#263238]">
          Dashboard
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/admin/boqs">
            <Button variant="outline" size="sm">
              BOQs ({summary.totalBoqs ?? 0}{summary.pendingBoqRequests ? ` • ${summary.pendingBoqRequests} Pending` : ''})
            </Button>
          </Link>
          <Link to="/admin/reports">
            <Button variant="outline" size="sm">
              Reports
            </Button>
          </Link>
          <Button
            variant="gold"
            size="sm"
            leftIcon={RefreshCw}
            loading={loading}
            onClick={loadAnalytics}
          >
            Refresh
          </Button>
        </div>
      </div>

      {errorMsg && <AlertBanner type="error" title="Analytics Load Error" message={errorMsg} />}

      {/* 10 Summary KPI Cards */}
      {loading && !analytics ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {kpiCards.map((item) => {
            const Icon = item.icon;
            const iconColors = {
              navy: 'bg-[#263238] text-[#B58A4A]',
              gold: 'bg-[#B58A4A] text-white',
              amber: 'bg-amber-50 text-amber-700 border border-amber-200',
              emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
              red: 'bg-red-50 text-red-700 border border-red-200',
            };
            return (
              <Link key={item.label} to={item.to}>
                <Card hoverable padding="p-5" className="h-full flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-concrete-500 leading-tight">
                      {item.label}
                    </span>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconColors[item.tone]}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <p className="text-xl sm:text-2xl font-extrabold text-navy-900 font-mono truncate">
                      {item.value}
                    </p>
                    <ArrowUpRight className="w-3.5 h-3.5 text-concrete-400" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Extended Order Fulfillment, Payment & Delivery Performance Summary */}
      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card padding="p-4">
            <p className="text-[11px] font-bold uppercase text-concrete-500">Processing / Ready</p>
            <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">
              {summary.processingOrders ?? 0}
            </p>
          </Card>
          <Card padding="p-4">
            <p className="text-[11px] font-bold uppercase text-concrete-500">Shipped Orders</p>
            <p className="text-xl font-extrabold font-mono text-gold-700 mt-1">
              {summary.shippedOrders ?? 0}
            </p>
          </Card>
          <Card padding="p-4">
            <p className="text-[11px] font-bold uppercase text-concrete-500">Cancelled Orders</p>
            <p className="text-xl font-extrabold font-mono text-red-700 mt-1">
              {summary.cancelledOrders ?? 0}
            </p>
          </Card>
          <Card padding="p-4">
            <p className="text-[11px] font-bold uppercase text-concrete-500">Pending Payments</p>
            <p className="text-xl font-extrabold font-mono text-amber-700 mt-1">
              {summary.pendingPaymentsCount ?? 0}
            </p>
            <p className="text-[11px] font-mono text-concrete-500">
              {formatCurrencyINR(summary.pendingPaymentsAmount ?? 0)}
            </p>
          </Card>
          <Card padding="p-4">
            <p className="text-[11px] font-bold uppercase text-concrete-500">Refund Totals</p>
            <p className="text-xl font-extrabold font-mono text-red-700 mt-1">
              {formatCurrencyINR(summary.refundTotals ?? 0)}
            </p>
            <p className="text-[11px] text-concrete-500">
              {summary.successfulPaymentsCount ?? 0} verified paid
            </p>
          </Card>
          <Link to="/admin/deliveries">
            <Card hoverable padding="p-4" className="h-full">
              <p className="text-[11px] font-bold uppercase text-concrete-500">Delivery Performance</p>
              <p className="text-xl font-extrabold font-mono text-emerald-700 mt-1">
                {summary.deliveryPerformance?.completionRate ?? 0}% Rate
              </p>
              <p className="text-[11px] text-concrete-500 font-mono">
                {summary.deliveryPerformance?.deliveredCount ?? 0} Del / {summary.deliveryPerformance?.inTransitCount ?? 0} Transit
              </p>
            </Card>
          </Link>
        </div>
      )}

      {/* 6 Interactive Recharts Visualizations */}
      {loading && !analytics ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonBlock className="h-80" />
          <SkeletonBlock className="h-80" />
          <SkeletonBlock className="h-80" />
          <SkeletonBlock className="h-80" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Monthly Sales Chart */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Monthly Sales</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.monthlySalesChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                    formatter={(val) => formatCurrencyINR(val)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="sales" name="Order Sales" stroke="#263238" fill="#263238" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="revenue" name="Collected Revenue" stroke="#B58A4A" fill="#B58A4A" fillOpacity={0.22} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 2. Monthly Order Statistics */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Monthly Orders</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlyOrderStatsChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="total" name="Total Orders" fill="#263238" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#315B50" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#C49A45" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 3. Product Category Distribution */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Category Distribution</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.categoryDistributionChart || []}
                    dataKey="products"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={82}
                    label={({ category, products }) => `${category} (${products})`}
                  >
                    {(charts.categoryDistributionChart || []).map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Stock Availability Chart */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Stock Availability</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.stockAvailabilityChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                  <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                  />
                  <Bar dataKey="count" name="Products" radius={[6, 6, 0, 0]}>
                    {(charts.stockAvailabilityChart || []).map((_, idx) => (
                      <Cell key={idx} fill={STOCK_COLORS[idx % STOCK_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Revenue Analytics */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Revenue Analytics</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.revenueAnalyticsChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                    formatter={(val) => formatCurrencyINR(val)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="collected" name="Collected (INR)" fill="#B58A4A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending (INR)" fill="#737373" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Customer Registration Statistics */}
          <Card>
            <h2 className="text-base font-bold text-navy-900 mb-4">Customer Registrations</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.customerRegistrationChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737373' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DED9CE',
                      borderRadius: '10px',
                      color: '#263238',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="registrations"
                    name="New Customers"
                    stroke="#263238"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#B58A4A' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Operational Tables: Recent Orders & Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7 overflow-hidden" padding="p-0">
          <div className="px-6 py-4 border-b border-concrete-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-gold-600" />
              <span>Recent Orders</span>
            </h3>
            <Link to="/admin/orders" className="text-xs font-bold text-navy-900 hover:text-gold-600">
              View All Orders →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-concrete-50 text-[11px] uppercase text-concrete-500 border-b border-concrete-200">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {(tables.recentOrders || []).map((ord) => (
                  <tr key={ord._id} className="hover:bg-concrete-50">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-navy-900">{ord.orderId}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-navy-900">{ord.customerName}</p>
                      <p className="text-xs text-concrete-500">{formatDateShort(ord.orderDate)}</p>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-navy-900">
                      {formatCurrencyINR(ord.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge tone={ORDER_STATUS_TONE[ord.orderStatus] || 'neutral'}>
                        {ord.orderStatus}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(tables.recentOrders || []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-concrete-500">
                      No orders recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5" padding="p-0">
          <div className="px-6 py-4 border-b border-concrete-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Low Stock Alerts</span>
            </h3>
            <Link to="/admin/stock" className="text-xs font-bold text-navy-900 hover:text-gold-600">
              Manage Stock →
            </Link>
          </div>
          <div className="p-4 space-y-2.5 max-h-80 overflow-y-auto">
            {(tables.lowStockAlerts || []).map((item) => (
              <div
                key={item._id}
                className="p-3 rounded-xl border border-concrete-200 bg-concrete-50 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono text-concrete-500">{item.productId}</p>
                  <p className="text-sm font-bold text-navy-900 truncate">{item.name}</p>
                  <p className="text-xs text-concrete-600">
                    Qty: <span className="font-bold">{item.availableQuantity}</span> {item.unit} (Min: {item.minStockLevel})
                  </p>
                </div>
                <Badge tone={item.stockStatus === 'Out of Stock' ? 'error' : 'warning'} dot>
                  {item.stockStatus}
                </Badge>
              </div>
            ))}
            {(tables.lowStockAlerts || []).length === 0 && (
              <p className="py-8 text-center text-xs text-emerald-700 font-semibold">
                All products are adequately stocked.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Bottom 3 Feeds: Recent Customers, Recent Enquiries, Latest Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card padding="p-0">
          <div className="px-5 py-4 border-b border-concrete-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-gold-600" />
              <span>Recent Customer Registrations</span>
            </h3>
            <Link to="/admin/users" className="text-xs font-bold text-navy-900 hover:text-gold-600">
              All →
            </Link>
          </div>
          <div className="divide-y divide-concrete-200">
            {(tables.recentCustomers || []).map((c) => (
              <div key={c._id} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy-900 truncate">{c.name}</p>
                  <p className="text-concrete-500 font-mono">{c.customerId || c.email}</p>
                </div>
                <Badge tone={c.status === 'Blocked' ? 'error' : c.status === 'Inactive' ? 'warning' : 'success'}>
                  {c.status || 'Active'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="p-0">
          <div className="px-5 py-4 border-b border-concrete-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-gold-600" />
              <span>Recent Enquiries</span>
            </h3>
            <Link to="/admin/enquiries" className="text-xs font-bold text-navy-900 hover:text-gold-600">
              All →
            </Link>
          </div>
          <div className="divide-y divide-concrete-200">
            {(tables.recentEnquiries || []).map((enq) => (
              <div key={enq._id} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy-900 truncate">{enq.subject}</p>
                  <p className="text-concrete-500">{enq.customerName} • {enq.enquiryId}</p>
                </div>
                <Badge tone={enq.status === 'New' ? 'gold' : 'neutral'}>{enq.status}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="p-0">
          <div className="px-5 py-4 border-b border-concrete-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-gold-600" />
              <span>Latest Activities</span>
            </h3>
            <Boxes className="w-4 h-4 text-concrete-400" />
          </div>
          <div className="divide-y divide-concrete-200 max-h-72 overflow-y-auto">
            {(tables.latestActivities || []).map((act) => (
              <div key={act.id} className="px-5 py-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-navy-900 truncate">{act.title}</span>
                  <span className="text-[10px] font-mono text-concrete-400">
                    {formatDateShort(act.timestamp)}
                  </span>
                </div>
                <p className="text-concrete-600 truncate">{act.detail}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
