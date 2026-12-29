import { Outlet } from 'react-router-dom';
import { CustomerNavbar } from '../components/navigation/CustomerNavbar';
import { Footer } from '../components/navigation/Footer';

export function CustomerLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F1EEE7] overflow-x-clip">
      <CustomerNavbar />
      <main className="flex-1 w-full bg-[#F1EEE7]">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
