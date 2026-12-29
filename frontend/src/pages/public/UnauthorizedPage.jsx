import { Link } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';

export function UnauthorizedPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const portalPath = isAuthenticated ? (isAdmin ? '/admin/dashboard' : '/customer/home') : '/login';

  return (
    <div className="min-h-screen bg-[#F1EEE7] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-[#DED9CE] shadow-elevated overflow-hidden animate-fade-slide-up">
        <div className="bg-[#263238] px-8 py-5 border-b border-[#37464E] flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="sm" to={portalPath} />
          <Badge tone="warning">403</Badge>
        </div>

        <div className="p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FDF3F3] border border-[#EFC8C8] text-[#C65353] flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#263238]">
              Access Denied
            </h1>
            <p className="text-sm text-[#737373]">
              You do not have permission to view this page.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to={portalPath}>
              <Button variant="primary" leftIcon={Home}>
                {isAuthenticated ? (isAdmin ? 'Return to Admin Dashboard' : 'Return to Customer Portal') : 'Sign In'}
              </Button>
            </Link>
            <Link to="/">
              <Button variant="outline" leftIcon={ArrowLeft}>
                Public Overview
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
