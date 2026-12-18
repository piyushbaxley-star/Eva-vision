import type { User } from 'firebase/auth';
import { ShoppingBag } from 'lucide-react';

interface HeaderProps {
  user: User | null;
  cartCount: number;
  onOpenCart: () => void;
  onSignIn: () => void;
}

export function Header({ user, cartCount, onOpenCart, onSignIn }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#fbfbfb]/95 backdrop-blur-sm border-b border-[#e4e0d8]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="font-display text-xl font-medium tracking-tight text-[#121212] whitespace-nowrap shrink-0"
        >
          Kova Roastery
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm text-[#4f4940]">
          <a
            href="#waitlist"
            className="hover:text-[#121212] transition-colors whitespace-nowrap shrink-0"
          >
            Waitlist
          </a>
          <a
            href="#catalogue"
            className="hover:text-[#121212] transition-colors whitespace-nowrap shrink-0"
          >
            Catalogue
          </a>
          <a
            href="#studio"
            className="hover:text-[#121212] transition-colors whitespace-nowrap shrink-0"
          >
            Label Studio
          </a>
          {user ? (
            <a
              href="#account"
              className="hover:text-[#121212] transition-colors whitespace-nowrap shrink-0"
            >
              Account
            </a>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-[#121212] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#121212] text-[#fbfbfb] text-xs font-medium hover:bg-[#2c2a26] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121212]"
            aria-label={`Open shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="font-mono-tabular">Bag ({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
