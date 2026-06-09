import { Link, useLocation } from "wouter";
import { Home, Grid, Folder, Plus, Settings } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ReactNode, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShieldAlert } from "lucide-react";

export function Layout({ children }: { children: ReactNode }) {
  const [location, navigate] = useLocation();
  const [settingsWarningOpen, setSettingsWarningOpen] = useState(false);

  const isSettings = location.startsWith("/settings");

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
        <div className="flex items-center justify-around h-16 px-2">
          <NavItem href="/" icon={<Home />} label="Главная" active={location === "/"} />
          <NavItem
            href="/catalog"
            icon={<Grid />}
            label="Каталог"
            active={location.startsWith("/catalog") && location !== "/catalog/new"}
          />

          {/* Center FAB */}
          <Link href="/catalog/new" className="relative -top-5">
            <div className="bg-primary text-primary-foreground h-14 w-14 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl active:scale-95 transition-all">
              <Plus className="h-7 w-7" />
            </div>
          </Link>

          <NavItem href="/categories" icon={<Folder />} label="Категории" active={location.startsWith("/categories")} />

          {/* Settings with warning */}
          <button
            className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${isSettings ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => {
              if (isSettings) return;
              setSettingsWarningOpen(true);
            }}
          >
            <div className={`mb-1 transition-transform ${isSettings ? "scale-110" : ""}`}>
              <Settings className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-medium">API</span>
          </button>
        </div>
      </nav>

      {/* Settings warning dialog */}
      <AlertDialog open={settingsWarningOpen} onOpenChange={setSettingsWarningOpen}>
        <AlertDialogContent className="rounded-2xl mx-4">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <ShieldAlert className="h-5 w-5 text-amber-500" />
              <AlertDialogTitle>Настройки API</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-left space-y-2">
              <span className="block">
                Вы входите в раздел, где хранятся <strong>секретные ключи API</strong> для публикации на площадках.
              </span>
              <span className="block">
                Никогда не передавайте эти данные третьим лицам и не вводите их на чужих устройствах.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white"
              onClick={() => navigate("/settings")}
            >
              Понятно, войти
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
    >
      <div className={`mb-1 transition-transform ${active ? "scale-110" : ""}`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
