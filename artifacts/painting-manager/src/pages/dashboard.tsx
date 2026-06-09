import { useGetSummaryStats, useGetStatsByCategory, useGetStatsByStatus } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Grid, Tag, ShoppingBag, CheckCircle, Eye, Share2 } from "lucide-react";
import { Link } from "wouter";
import { formatPrice } from "@/lib/constants";
import { Skeleton } from "@/components/ui/skeleton";
import { Layout } from "@/components/layout";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetSummaryStats();
  const { data: statusStats, isLoading: isLoadingStatus } = useGetStatsByStatus();

  return (
    <Layout>
      <div className="p-4 space-y-6">
        <div>
          <h1 className="text-2xl font-bold mb-1">Сводка</h1>
          <p className="text-muted-foreground text-sm">Ваш каталог и статистика продаж</p>
        </div>

        {/* Quick Access */}
        <div className="grid grid-cols-2 gap-4">
          <Link href="/catalog" className="block">
            <Card className="hover-elevate active-elevate cursor-pointer border-primary/20 bg-primary/5">
              <CardContent className="p-4 flex flex-col items-center justify-center space-y-2 text-center h-24">
                <Grid className="w-6 h-6 text-primary" />
                <span className="font-medium text-sm text-primary">Каталог</span>
              </CardContent>
            </Card>
          </Link>
          <Link href="/categories" className="block">
            <Card className="hover-elevate active-elevate cursor-pointer border-secondary-foreground/10 bg-secondary/50">
              <CardContent className="p-4 flex flex-col items-center justify-center space-y-2 text-center h-24">
                <Tag className="w-6 h-6 text-secondary-foreground" />
                <span className="font-medium text-sm text-secondary-foreground">Категории</span>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Статистика</h2>
          <div className="grid grid-cols-2 gap-3">
            <StatCard 
              title="На продаже" 
              value={isLoadingSummary ? null : summary?.itemsForSale} 
              icon={<ShoppingBag className="w-4 h-4 text-green-600" />}
              className="bg-green-50/50 dark:bg-green-950/20 border-green-100 dark:border-green-900"
            />
            <StatCard 
              title="Продано" 
              value={isLoadingSummary ? null : summary?.itemsSold} 
              icon={<CheckCircle className="w-4 h-4 text-blue-600" />}
              className="bg-blue-50/50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900"
            />
            <StatCard 
              title="Общая выручка" 
              value={isLoadingSummary ? null : (summary?.totalRevenue ? formatPrice(summary.totalRevenue) : "0 ₽")} 
              className="col-span-2"
            />
            <StatCard 
              title="Просмотры" 
              value={isLoadingSummary ? null : summary?.totalViews} 
              icon={<Eye className="w-4 h-4 text-orange-500" />}
            />
            <StatCard 
              title="Публикации" 
              value={isLoadingSummary ? null : summary?.totalPublications} 
              icon={<Share2 className="w-4 h-4 text-purple-500" />}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
}

function StatCard({ title, value, icon, className = "" }: { title: string; value: string | number | null | undefined; icon?: React.ReactNode; className?: string }) {
  return (
    <Card className={`shadow-sm ${className}`}>
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-2">
          <p className="text-xs text-muted-foreground font-medium">{title}</p>
          {icon}
        </div>
        {value === null || value === undefined ? (
          <Skeleton className="h-7 w-16" />
        ) : (
          <p className="text-xl font-bold">{value}</p>
        )}
      </CardContent>
    </Card>
  );
}
