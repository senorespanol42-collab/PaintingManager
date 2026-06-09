import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import { initTwa } from "@/lib/twa";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Catalog from "@/pages/catalog/index";
import ItemDetail from "@/pages/catalog/detail";
import ItemForm from "@/pages/catalog/form";
import Categories from "@/pages/categories/index";
import CategoryForm from "@/pages/categories/form";
import SettingsPage from "@/pages/settings/index";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/catalog" component={Catalog} />
      <Route path="/catalog/new" component={ItemForm} />
      <Route path="/catalog/:id/edit" component={ItemForm} />
      <Route path="/catalog/:id" component={ItemDetail} />
      <Route path="/categories" component={Categories} />
      <Route path="/categories/new" component={CategoryForm} />
      <Route path="/categories/:id/edit" component={CategoryForm} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    initTwa();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
