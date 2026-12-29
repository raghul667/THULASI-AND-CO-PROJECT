import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, Home, PackageSearch } from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';

export function NotFoundPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const homePath = isAuthenticated ? (isAdmin ? '/admin/dashboard' : '/customer/home') : '/';

  return (
    <div className="min-h-screen bg-[#F1EEE7] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-[#DED9CE] shadow-elevated overflow-hidden animate-fade-slide-up">
        <div className="bg-[#263238] px-8 py-5 border-b border-[#37464E] flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="sm" to={homePath} />
          <Badge tone="gold">404</Badge>
        </div>

        <div className="p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F8F6F1] border border-[#DED9CE] text-[#263238] flex items-center justify-center">
            <Compass className="w-8 h-8 text-[#B58A4A]" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#263238]">
              Page Not Found
            </h1>
            <p className="text-sm text-[#737373]">
              The page you requested could not be found.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to={homePath}>
              <Button variant="primary" leftIcon={Home}>
                {isAuthenticated ? (isAdmin ? 'Admin Dashboard' : 'Customer Home') : 'Corporate Home'}
              </Button>
            </Link>
            {isAuthenticated && !isAdmin ? (
              <Link to="/customer/products">
                <Button variant="gold" leftIcon={PackageSearch}>
                  Explore Catalog
                </Button>
              </Link>
            ) : (
              <Button variant="outline" leftIcon={ArrowLeft} onClick={() => window.history.back()}>
                Go Back
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
