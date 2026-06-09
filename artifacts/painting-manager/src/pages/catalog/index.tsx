import { useState } from "react";
import { Layout } from "@/components/layout";
import { useListItems, useListCategories, getListItemsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STATUS_LABELS, STATUS_COLORS, formatPrice } from "@/lib/constants";
import { Skeleton } from "@/components/ui/skeleton";
import { Image as ImageIcon } from "lucide-react";

export default function Catalog() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const { data: categories } = useListCategories();
  
  const queryParams: Record<string, unknown> = {};
  if (statusFilter !== "all") queryParams.status = statusFilter;
  if (categoryFilter !== "all") queryParams.categoryId = parseInt(categoryFilter);

  const { data: items, isLoading } = useListItems(queryParams as Parameters<typeof useListItems>[0]);

  return (
    <Layout>
      <div className="p-4 flex flex-col h-full space-y-4">
        <div>
          <h1 className="text-2xl font-bold mb-4">Каталог</h1>
          
          <Tabs defaultValue="all" value={statusFilter} onValueChange={setStatusFilter} className="w-full mb-4">
            <TabsList className="w-full grid grid-cols-4 h-12">
              <TabsTrigger value="all" className="text-xs">Все</TabsTrigger>
              <TabsTrigger value="for_sale" className="text-xs">В продаже</TabsTrigger>
              <TabsTrigger value="sold" className="text-xs">Продано</TabsTrigger>
              <TabsTrigger value="finished" className="text-xs">Готово</TabsTrigger>
            </TabsList>
          </Tabs>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full h-12 bg-card">
              <SelectValue placeholder="Все категории" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все категории</SelectItem>
              {categories?.map((cat) => (
                <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 space-y-3 pb-4">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <div className="flex h-28">
                  <Skeleton className="w-28 h-full rounded-none" />
                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <div className="flex justify-between items-end mt-2">
                      <Skeleton className="h-5 w-20" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  </div>
                </div>
              </Card>
            ))
          ) : items?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground flex flex-col items-center">
              <ImageIcon className="w-12 h-12 mb-3 opacity-20" />
              <p>Ничего не найдено</p>
              <p className="text-sm mt-1">Измените фильтры или добавьте новую работу</p>
            </div>
          ) : (
            items?.map((item) => (
              <Link key={item.id} href={`/catalog/${item.id}`} className="block">
                <Card className="overflow-hidden hover-elevate active-elevate transition-all border-border/50">
                  <div className="flex h-[120px]">
                    <div className="w-[120px] bg-muted relative shrink-0">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>
                    <div className="p-3 flex-1 flex flex-col min-w-0">
                      <div className="flex justify-between items-start gap-2 mb-1">
                        <h3 className="font-semibold text-base truncate" title={item.name}>{item.name}</h3>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mb-auto">{item.categoryName}</p>
                      
                      <div className="flex justify-between items-end mt-2">
                        <p className="font-bold text-primary">{formatPrice(item.price)}</p>
                        <Badge variant="outline" className={`text-[10px] font-medium px-2 py-0.5 ${STATUS_COLORS[item.status]}`}>
                          {STATUS_LABELS[item.status]}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
