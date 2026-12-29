import { Outlet } from 'react-router-dom';
import { PublicNavbar } from '../components/navigation/PublicNavbar';
import { Footer } from '../components/navigation/Footer';

export function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F1EEE7] overflow-x-clip">
      <PublicNavbar />
      <main className="flex-1 bg-[#F1EEE7]">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
