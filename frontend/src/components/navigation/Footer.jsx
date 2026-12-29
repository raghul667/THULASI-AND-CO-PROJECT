import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, Clock, UserCheck, FileBadge2 } from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { customerAPI } from '../../services/api';

const DEFAULT_FOOTER_COMPANY = {
  companyName: "Srii Thulasi Trader's",
  ownerName: 'V. K. Karthik',
  gstNumber: '33ASJPK7378N1ZO',
  address: '27, Kodumudi Road',
  city: 'Arachalur',
  state: 'Tamil Nadu',
  pincode: '',
  contactPhone: '9965239595',
  contactEmail: 'midhunkarthi82@gmail.com',
};

export function Footer() {
  const [company, setCompany] = useState(DEFAULT_FOOTER_COMPANY);

  useEffect(() => {
    let active = true;
    customerAPI
      .getCompanyInfo()
      .then((res) => {
        if (active && res?.data) {
          setCompany((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fullAddress =
    [company.address, company.city, company.state, company.pincode]
      .filter(Boolean)
      .join(', ') || '27, Kodumudi Road, Arachalur';

  return (
    <footer className="bg-[#263238] text-[#DED9CE] border-t border-[#37464E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-3">
            <BrandLogo variant="dark" size="md" companyName={company.companyName || "Srii Thulasi Trader's"} />
            <p className="text-sm text-[#DED9CE]/85 max-w-sm">
              Construction materials supply and order management.
            </p>
          </div>

          {/* Navigation Column */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#B58A4A] mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-[#B58A4A] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#B58A4A] transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#B58A4A] transition-colors">
                  Customer Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#B58A4A] transition-colors">
                  Register
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-[#B58A4A] transition-colors">
                  Admin Login
                </Link>
              </li>
              <li>
                <Link to="/customer/products" className="hover:text-[#B58A4A] transition-colors">
                  Products
                </Link>
              </li>
              <li>
                <Link to="/customer/cost-estimator" className="hover:text-[#B58A4A] transition-colors">
                  Cost Estimation
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Yard Info */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#B58A4A] mb-4">
              Registered Office &amp; Yard
            </h4>
            <ul className="space-y-3 text-sm text-[#DED9CE]">
              <li className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                <span className="font-medium text-[#F8F6F1]">{company.ownerName || 'V. K. Karthik'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#B58A4A] flex-shrink-0 mt-0.5" />
                <span>{fullAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                <span>{company.contactPhone || '9965239595'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                <span className="break-all">{company.contactEmail || 'midhunkarthi82@gmail.com'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <FileBadge2 className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                <span className="font-mono text-xs">GST: {company.gstNumber || '33ASJPK7378N1ZO'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                <span>Mon – Sat: 06:30 AM – 08:30 PM</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#37464E] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#DED9CE]/80">
          <p>
            © {new Date().getFullYear()} <span className="text-[#F8F6F1] font-semibold">{company.companyName || "Srii Thulasi Trader's"}</span>. All rights reserved.
          </p>
          <p>Construction Materials Management Platform</p>
        </div>
      </div>
    </footer>
  );
}
