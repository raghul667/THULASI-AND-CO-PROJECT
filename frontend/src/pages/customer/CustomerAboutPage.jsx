import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calculator,
  Package,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';

const SERVICES = [
  {
    title: 'Bulk Construction Material Supply',
    desc: 'Cement, TMT Steel, M-Sand, Bricks, Aggregates, Tiles, Plumbing & Electrical supplies.',
  },
  {
    title: 'BOQ Quotations & Project Billing',
    desc: 'Itemized quotations with validity dates, PDF downloads, and online acceptance.',
  },
  {
    title: 'Material Cost Estimation',
    desc: 'Sq.ft-based quantity estimation linked to live catalog prices.',
  },
  {
    title: 'Site Delivery & Order Tracking',
    desc: 'Step-by-step order progress tracking from confirmation to delivery.',
  },
];

export function CustomerAboutPage() {
  const [company, setCompany] = useState(null);

  useEffect(() => {
    customerAPI
      .getCompanyInfo()
      .then((res) => setCompany(res.data || null))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-slide-up">
      {/* Intro Header */}
      <Card className="p-7 sm:p-8 bg-[#263238] border border-[#37464E] text-[#F8F6F1] space-y-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8F6F1]">
          About {company?.companyName || "Srii Thulasi Trader's"}
        </h1>
        <p className="text-sm sm:text-base text-[#DED9CE] max-w-2xl">
          Reliable construction materials supply, BOQ cost estimation, quotations, and site delivery tracking.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link to="/customer/products">
            <Button variant="primary" leftIcon={Package}>Shop Products</Button>
          </Link>
          <Link to="/customer/cost-estimator">
            <Button variant="outlineLight" leftIcon={Calculator}>
              Cost Estimation
            </Button>
          </Link>
        </div>
      </Card>

      {/* Company Details */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2.5 text-[#263238]">
          <Building2 className="w-5 h-5 text-[#B58A4A]" />
          <h2 className="text-lg font-extrabold">Company Information</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs text-[#737373] pt-2">
          <div>
            <p className="font-bold text-[#263238]">Proprietor</p>
            <p>{company?.ownerName || 'V. K. Karthik'}</p>
          </div>
          <div>
            <p className="font-bold text-[#263238]">GSTIN</p>
            <p className="font-mono text-[#B58A4A] font-semibold">{company?.gstNumber || '33ASJPK7378N1ZO'}</p>
          </div>
          <div>
            <p className="font-bold text-[#263238]">Contact</p>
            <p>{company?.contactPhone || '9965239595'} • {company?.contactEmail || 'midhunkarthi82@gmail.com'}</p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="font-bold text-[#263238]">Address</p>
            <p>{[company?.address || '27, Kodumudi Road', company?.city || 'Arachalur', company?.state, company?.pincode].filter(Boolean).join(', ')}</p>
          </div>
        </div>
      </Card>

      {/* Our Services */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#263238]">Services</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SERVICES.map((svc, idx) => (
            <Card key={svc.title} className="flex items-start gap-4">
              <span className="w-9 h-9 rounded-xl bg-[#EAE6DD] text-[#B58A4A] font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                0{idx + 1}
              </span>
              <div>
                <h3 className="font-bold text-[#263238]">{svc.title}</h3>
                <p className="text-xs text-[#737373] mt-1">{svc.desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
