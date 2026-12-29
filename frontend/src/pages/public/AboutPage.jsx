import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  FileSpreadsheet,
  Truck,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';

export function AboutPage() {
  return (
    <div className="pb-16 space-y-12 bg-[#F1EEE7]">
      {/* Banner */}
      <section className="bg-[#263238] text-[#F8F6F1] py-12 border-b border-[#37464E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <BrandLogo variant="dark" size="lg" to="" />
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8F6F1]">
            About Us
          </h1>
          <p className="text-sm sm:text-base text-[#DED9CE] max-w-2xl">
            Reliable construction material supply, transparent pricing, and direct site delivery.
          </p>
          <div className="flex flex-wrap gap-3 text-xs text-[#263238]">
            <span className="px-3 py-1.5 rounded-lg bg-[#F8F6F1] border border-[#DED9CE] font-semibold">
              Proprietor: V. K. Karthik
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#F8F6F1] border border-[#DED9CE] font-mono text-[#B58A4A] font-semibold">
              GSTIN: 33ASJPK7378N1ZO
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#F8F6F1] border border-[#DED9CE]">
              27, Kodumudi Road, Arachalur • 9965239595 • midhunkarthi82@gmail.com
            </span>
          </div>
        </div>
      </section>

      {/* Core Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-[#263238]">What We Offer</h2>
          <Link to="/login">
            <Button variant="primary" size="sm" rightIcon={ArrowRight}>
              Customer Login
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <div className="w-10 h-10 rounded-xl bg-[#EAE6DD] text-[#B58A4A] flex items-center justify-center mb-3">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#263238]">Construction Materials</h3>
            <p className="text-sm text-[#737373] mt-1.5">
              Cement, TMT steel, bricks, sand, aggregates, plumbing, electrical, paint, tiles, and roofing.
            </p>
          </Card>

          <Card>
            <div className="w-10 h-10 rounded-xl bg-[#EAE6DD] text-[#B58A4A] flex items-center justify-center mb-3">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#263238]">Cost Estimation &amp; Quotations</h3>
            <p className="text-sm text-[#737373] mt-1.5">
              Material quantity estimates, downloadable BOQs, and formal GST quotations.
            </p>
          </Card>

          <Card>
            <div className="w-10 h-10 rounded-xl bg-[#EAE6DD] text-[#B58A4A] flex items-center justify-center mb-3">
              <Truck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#263238]">Delivery &amp; Order Tracking</h3>
            <p className="text-sm text-[#737373] mt-1.5">
              Scheduled site delivery with live dispatch status and GST invoice downloads.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
