import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Heart,
  Home,
  LayoutGrid,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CartDrawer } from './CartDrawer';
import { NotificationsBell } from './NotificationsBell';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, cart, wishlistIds, setCartOpen } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/catalogue?q=${encodeURIComponent(q)}` : '/catalogue');
    setMobileSearchOpen(false);
  };

  const navLinks = [
    { to: '/catalogue', label: 'Catalogue' },
    { to: '/catalogue?category=homme', label: 'Homme' },
    { to: '/catalogue?category=femme', label: 'Femme' },
    { to: '/catalogue?category=sport', label: 'Sport' },
    { to: '/catalogue?category=limite', label: 'Limité' },
    { to: '/catalogue?onSale=true', label: 'Promos', accent: true },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#111110]">
      {/* Announcement strip */}
      <div className="no-print bg-[#111110] text-[#F8F7F4] text-[11px] sm:text-xs py-2 px-4 text-center tracking-wide">
        Livraison offerte dès <span className="font-semibold">60 000 FCFA</span> · Code{' '}
        <span className="font-semibold text-[#F48A6D]">SOLE10</span> (-10%) · Paiement Mobile Money,
        Carte & à la livraison
      </div>

      {/* Sticky Header */}
      <header className="no-print sticky top-0 z-40 bg-[#F8F7F4]/92 backdrop-blur-md border-b border-[#E5E2DB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <span className="w-8 h-8 rounded-lg bg-[#111110] text-white flex items-center justify-center font-display font-bold text-sm tracking-tighter group-hover:bg-[#E14D2A] transition-colors">
              SF
            </span>
            <span className="font-display font-bold text-xl tracking-tight">
              Sole<span className="text-[#E14D2A]">Flow</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`transition-colors whitespace-nowrap ${
                  link.accent
                    ? 'text-[#E14D2A] hover:text-[#C83E1E]'
                    : 'text-[#3F3E3A] hover:text-[#111110]'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Search + Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-[#78756E] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Rechercher une paire..."
                className="w-48 lg:w-56 pl-9 pr-3 py-1.5 rounded-full bg-white border border-[#E5E2DB] text-sm placeholder:text-[#8E8B84] focus:outline-none focus:border-[#111110] transition-colors"
              />
            </form>

            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Rechercher"
              className="md:hidden p-2 rounded-full hover:bg-[#ECEAE4] transition-colors"
            >
              {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111110] text-white text-xs font-medium hover:bg-[#E14D2A] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}

            <NotificationsBell />

            <Link
              to="/favoris"
              aria-label="Favoris"
              className="relative p-2 rounded-full hover:bg-[#ECEAE4] transition-colors hidden sm:flex"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.size > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#E14D2A]" />
              )}
            </Link>

            <Link
              to="/compte"
              aria-label="Compte"
              className="p-2 rounded-full hover:bg-[#ECEAE4] transition-colors hidden sm:flex items-center gap-1.5"
            >
              <User className="w-5 h-5" />
              {user && (
                <span className="text-xs font-medium max-w-[80px] truncate hidden xl:inline">
                  {user.name.split(' ')[0]}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Ouvrir le panier"
              className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#111110] text-white hover:bg-[#E14D2A] transition-colors text-xs font-semibold cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">{cart.itemCount}</span>
            </button>
          </div>
        </div>

        {/* Mobile expandable search bar */}
        {mobileSearchOpen && (
          <form
            onSubmit={handleSearch}
            className="md:hidden px-4 pb-3 pt-1 border-t border-[#E5E2DB] bg-[#F8F7F4]"
          >
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#78756E] absolute left-3.5" />
              <input
                autoFocus
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nike, New Balance, Running..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
              />
            </div>
          </form>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      {/* Footer */}
      <footer className="no-print bg-[#111110] text-[#D8D5CD] mt-16 border-t border-[#242320]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#E14D2A] text-white flex items-center justify-center font-display font-bold text-sm">
                SF
              </span>
              <span className="font-display font-bold text-xl text-white tracking-tight">
                SoleFlow
              </span>
            </div>
            <p className="text-sm text-[#9C988F] max-w-sm leading-relaxed">
              Votre destination mobile-first pour les sneakers, le running technique et les
              classiques intemporels. Stock en temps réel, livraison rapide et paiement sécurisé.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-display font-semibold text-white text-xs uppercase tracking-widest">
              Boutique
            </h4>
            <ul className="space-y-1.5 text-[#9C988F]">
              <li>
                <Link to="/catalogue" className="hover:text-white transition-colors">
                  Tout le catalogue
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=homme" className="hover:text-white transition-colors">
                  Homme
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=femme" className="hover:text-white transition-colors">
                  Femme
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=sport" className="hover:text-white transition-colors">
                  Sport & Running
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-display font-semibold text-white text-xs uppercase tracking-widest">
              Service Client
            </h4>
            <ul className="space-y-1.5 text-[#9C988F]">
              <li>
                <Link to="/compte" className="hover:text-white transition-colors">
                  Suivi de commande
                </Link>
              </li>
              <li>
                <Link to="/favoris" className="hover:text-white transition-colors">
                  Liste de souhaits
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Back-office Admin
                </Link>
              </li>
              <li className="text-xs text-[#737069] pt-1">
                Orange Money · MTN MoMo · Wave · Carte · COD
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#242320] py-4 px-4 text-center text-xs text-[#737069]">
          © {new Date().getFullYear()} SoleFlow. Tous droits réservés.
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E2DB] flex items-center justify-around h-16 px-2">
        <Link
          to="/"
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
            isActive('/') ? 'text-[#E14D2A]' : 'text-[#62605A]'
          }`}
        >
          <Home className="w-5 h-5" />
          Accueil
        </Link>
        <Link
          to="/catalogue"
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
            isActive('/catalogue') ? 'text-[#E14D2A]' : 'text-[#62605A]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          Catalogue
        </Link>
        <Link
          to="/favoris"
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium relative ${
            isActive('/favoris') ? 'text-[#E14D2A]' : 'text-[#62605A]'
          }`}
        >
          <Heart className="w-5 h-5" />
          Favoris
          {wishlistIds.size > 0 && (
            <span className="absolute -top-0.5 right-1 w-2 h-2 rounded-full bg-[#E14D2A]" />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-medium text-[#62605A] relative"
        >
          <ShoppingBag className="w-5 h-5" />
          Panier
          {cart.itemCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E14D2A] text-white text-[9px] font-bold flex items-center justify-center">
              {cart.itemCount}
            </span>
          )}
        </button>
        <Link
          to="/compte"
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
            isActive('/compte') || isActive('/admin') ? 'text-[#E14D2A]' : 'text-[#62605A]'
          }`}
        >
          <User className="w-5 h-5" />
          Compte
        </Link>
      </nav>

      {/* Slide-out Cart Drawer */}
      <CartDrawer />
    </div>
  );
}
