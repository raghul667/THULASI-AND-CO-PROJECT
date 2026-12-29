import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, FileText, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SkeletonBlock } from '../../components/common/Loader';
import { exportRowsToExcel, exportRowsToPdf } from '../../utils/exportUtils';

const REPORT_TYPES = [
  { key: 'sales', label: 'Sales Report' },
  { key: 'customer', label: 'Customer Report' },
  { key: 'product', label: 'Product Report' },
  { key: 'inventory', label: 'Inventory Report' },
  { key: 'order', label: 'Order Summary Report' },
  { key: 'payment', label: 'Payment Report' },
  { key: 'delivery', label: 'Delivery Report' },
  { key: 'refunds', label: 'Cancellation & Refund Report' },
  { key: 'supplier', label: 'Supplier Report' },
  { key: 'quotation', label: 'Quotation Report' },
  { key: 'boq', label: 'BOQ Report' },
  { key: 'consultancy', label: 'Consultancy Report' },
];

const PERIOD_OPTIONS = [
  { key: 'all', label: 'All Time' },
  { key: 'daily', label: 'Daily (Today)' },
  { key: 'weekly', label: 'Weekly (7 Days)' },
  { key: 'monthly', label: 'Monthly (30 Days)' },
  { key: 'custom', label: 'Custom Range' },
];

export function AdminReportsPage() {
  const toast = useToast();
  const [reportType, setReportType] = useState('sales');
  const [period, setPeriod] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.generateReport({
        type: reportType,
        period,
        startDate: period === 'custom' ? startDate || undefined : undefined,
        endDate: period === 'custom' ? endDate || undefined : undefined,
        search: search.trim() || undefined,
      });
      setReport(res.data);
    } catch (err) {
      toast.error(err.message, 'Report Error');
    } finally {
      setLoading(false);
    }
  }, [reportType, period, startDate, endDate, search, toast]);

  useEffect(() => {
    const timer = setTimeout(loadReport, 220);
    return () => clearTimeout(timer);
  }, [loadReport]);

  const handleExportPdf = async () => {
    if (!report) return;
    try {
      const summaryEntries = Object.entries(report.summary || {}).map(
        ([k, v]) => `${k}: ${v}`
      );
      await exportRowsToPdf({
        title: report.reportTitle,
        columns: report.columns,
        rows: report.rows,
        filename: `thulasi-${report.reportType}-report`,
        summaryEntries,
      });
      toast.success(`Downloaded ${report.reportTitle} PDF.`, 'PDF Exported');
    } catch (err) {
      toast.error(err.message || 'Failed to generate PDF report.', 'Export Error');
    }
  };

  const handleExportExcel = async () => {
    if (!report) return;
    try {
      await exportRowsToExcel({
        title: `Srii Thulasi Trader's - ${report.reportTitle}`,
        columns: report.columns,
        rows: report.rows,
        filename: `thulasi-${report.reportType}-report`,
      });
      toast.success(`Downloaded ${report.reportTitle} Excel file.`, 'Excel Exported');
    } catch (err) {
      toast.error(err.message || 'Failed to generate Excel report.', 'Export Error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Reports
        </h1>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={FileText}
            disabled={!report?.rows?.length}
            onClick={handleExportPdf}
          >
            Export PDF
          </Button>
          <Button
            variant="gold"
            size="sm"
            leftIcon={Download}
            disabled={!report?.rows?.length}
            onClick={handleExportExcel}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {/* 9 Report Type Selector */}
      <Card padding="p-4" className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.key}
              type="button"
              onClick={() => setReportType(rt.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                reportType === rt.key
                  ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                  : 'bg-white text-concrete-700 border-concrete-200 hover:border-navy-400'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-concrete-200">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report records..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="md:col-span-3 rounded-xl border border-concrete-200 bg-white px-3 py-2 text-sm font-semibold"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>

          {period === 'custom' && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="md:col-span-2 rounded-xl border border-concrete-200 px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="md:col-span-2 rounded-xl border border-concrete-200 px-3 py-2 text-xs"
              />
            </>
          )}
        </div>
      </Card>

      {loading && !report ? (
        <SkeletonBlock className="h-72" />
      ) : (
        <>
          {/* Summary + Graphical Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-gold-600">
                <FileSpreadsheet className="w-4 h-4" />
                <span>Report Summary</span>
              </div>
              <h2 className="text-lg font-extrabold text-navy-900">{report?.reportTitle}</h2>
              <div className="space-y-2 pt-2">
                {Object.entries(report?.summary || {}).map(([key, val]) => (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-concrete-50 border border-concrete-200 flex items-center justify-between text-xs"
                  >
                    <span className="capitalize font-semibold text-concrete-600">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <span className="font-mono font-extrabold text-navy-900">
                      {typeof val === 'number' && key.toLowerCase().includes('val') || key.toLowerCase().includes('total') && !key.toLowerCase().includes('records')
                        ? val.toLocaleString('en-IN')
                        : val}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-900 mb-3">
                <BarChart3 className="w-4 h-4 text-gold-600" />
                <span>Graphical Breakdown</span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report?.chartData || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DED9CE" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#737373' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#737373' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#DED9CE',
                        borderRadius: '10px',
                        color: '#263238',
                      }}
                    />
                    <Bar dataKey="value" fill="#263238" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Report Table */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                  <tr>
                    {(report?.columns || []).map((col) => (
                      <th key={col} className="py-3.5 px-4 whitespace-nowrap">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {(report?.rows || []).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-concrete-50">
                      {Object.values(row).map((cell, cIdx) => (
                        <td key={cIdx} className="py-3 px-4 text-xs text-navy-900 whitespace-nowrap">
                          {typeof cell === 'number' ? cell.toLocaleString('en-IN') : String(cell ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {(report?.rows || []).length === 0 && (
                    <tr>
                      <td colSpan={report?.columns?.length || 1} className="py-10 text-center text-xs text-concrete-500">
                        No records match this report criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
