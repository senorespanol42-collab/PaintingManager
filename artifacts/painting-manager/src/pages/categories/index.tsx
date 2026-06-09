import { Layout } from "@/components/layout";
import {
  useListCategories,
  useDeleteCategory,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Folder, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { PLATFORM_NAMES } from "@/lib/constants";
import { motion } from "framer-motion";

export default function Categories() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: categories, isLoading } = useListCategories();
  const deleteCategory = useDeleteCategory();

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Удалить категорию "${name}"? Все товары в ней останутся без категории.`)) return;
    await deleteCategory.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
    toast({ title: `Категория "${name}" удалена` });
  }

  return (
    <Layout>
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Категории</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Управление типами товаров</p>
          </div>
          <Link href="/categories/new">
            <Button size="sm" className="rounded-full h-10 px-4 gap-1.5">
              <Plus className="w-4 h-4" />
              Добавить
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : categories?.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground flex flex-col items-center">
            <Folder className="w-12 h-12 mb-3 opacity-20" />
            <p className="font-medium">Нет категорий</p>
            <p className="text-sm mt-1">Создайте первую категорию</p>
            <Link href="/categories/new">
              <Button className="mt-4 rounded-full">
                <Plus className="w-4 h-4 mr-2" />
                Создать категорию
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {categories?.map((cat, i) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="rounded-2xl border-border/50 shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <Folder className="w-4 h-4 text-primary shrink-0" />
                          <h3 className="font-semibold text-base truncate">{cat.name}</h3>
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {cat.itemCount} {cat.itemCount === 1 ? "товар" : cat.itemCount < 5 ? "товара" : "товаров"}
                          </Badge>
                        </div>

                        {cat.enabledPlatforms.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {cat.enabledPlatforms.map((p) => (
                              <span
                                key={p}
                                className="text-[10px] font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full"
                              >
                                {PLATFORM_NAMES[p] ?? p}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">Нет площадок</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Link href={`/categories/${cat.id}/edit`}>
                          <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full">
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 rounded-full text-destructive hover:text-destructive"
                          onClick={() => handleDelete(cat.id, cat.name)}
                          disabled={deleteCategory.isPending}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
