import { Link, useLocation } from "wouter";
import { Home, Grid, Folder, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ReactNode } from "react";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background max-w-md mx-auto relative shadow-2xl overflow-hidden">
      <main className="flex-1 overflow-y-auto pb-24 relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="min-h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-card/80 backdrop-blur-md border-t border-border z-50">
        <div className="flex items-center justify-around h-16 px-4">
          <NavItem href="/" icon={<Home />} label="Главная" active={location === "/"} />
          <NavItem href="/catalog" icon={<Grid />} label="Каталог" active={location.startsWith("/catalog") && location !== "/catalog/new"} />
          
          {/* Center FAB */}
          <Link href="/catalog/new" className="relative -top-5">
            <div className="bg-primary text-primary-foreground h-14 w-14 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl active:scale-95 transition-all">
              <Plus className="h-7 w-7" />
            </div>
          </Link>
          
          <NavItem href="/categories" icon={<Folder />} label="Категории" active={location.startsWith("/categories")} />
        </div>
      </nav>
    </div>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href} className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
      <div className={`mb-1 transition-transform ${active ? "scale-110" : ""}`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
