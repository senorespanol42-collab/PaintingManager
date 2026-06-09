import { useParams, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import {
  useGetCategory,
  useCreateCategory,
  useUpdateCategory,
  useListPlatforms,
  getListCategoriesQueryKey,
  getGetCategoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Check } from "lucide-react";
import { Link } from "wouter";

export default function CategoryForm() {
  const { id } = useParams<{ id?: string }>();
  const catId = id ? parseInt(id) : null;
  const isEdit = !!catId;
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: category, isLoading: isLoadingCat } = useGetCategory(catId ?? 0, {
    query: { enabled: isEdit, queryKey: getGetCategoryQueryKey(catId ?? 0) },
  });
  const { data: platforms, isLoading: isLoadingPlatforms } = useListPlatforms();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();

  useEffect(() => {
    if (category) {
      setName(category.name);
      setSelectedPlatforms(category.enabledPlatforms);
    }
  }, [category]);

  function togglePlatform(platformId: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(platformId) ? prev.filter((p) => p !== platformId) : [...prev, platformId]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);

    try {
      if (isEdit && catId) {
        await updateCategory.mutateAsync({
          id: catId,
          data: { name: name.trim(), enabledPlatforms: selectedPlatforms },
        });
        queryClient.invalidateQueries({ queryKey: getGetCategoryQueryKey(catId) });
      } else {
        await createCategory.mutateAsync({
          data: { name: name.trim(), enabledPlatforms: selectedPlatforms },
        });
      }
      queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
      toast({ title: isEdit ? "Категория обновлена" : "Категория создана" });
      navigate("/categories");
    } catch {
      toast({ title: "Ошибка", description: "Не удалось сохранить", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoadingCat) {
    return (
      <Layout>
        <div className="p-4 space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </Layout>
    );
  }

  const marketplaces = platforms?.filter((p) => p.type === "marketplace") ?? [];
  const socials = platforms?.filter((p) => p.type === "social") ?? [];

  return (
    <Layout>
      <form onSubmit={handleSubmit} className="flex flex-col min-h-full">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 pt-4">
          <Link href="/categories">
            <Button type="button" variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold">{isEdit ? "Редактировать категорию" : "Новая категория"}</h1>
        </div>

        <div className="p-4 space-y-6 flex-1">
          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Название категории</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Картины"
              required
              className="h-12 rounded-xl text-base"
            />
          </div>

          {/* Platforms */}
          <div className="space-y-3">
            <div>
              <Label className="text-sm font-medium">Площадки для публикации</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Товары из этой категории можно будет публиковать на выбранных площадках
              </p>
            </div>

            {isLoadingPlatforms ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Marketplaces */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Маркетплейсы
                  </p>
                  {marketplaces.map((platform) => {
                    const isSelected = selectedPlatforms.includes(platform.id);
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        onClick={() => togglePlatform(platform.id)}
                        className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all text-left ${
                          isSelected
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border bg-card text-foreground"
                        }`}
                      >
                        <span className="font-medium text-sm">{platform.nameRu}</span>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Socials */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Социальные сети
                  </p>
                  {socials.map((platform) => {
                    const isSelected = selectedPlatforms.includes(platform.id);
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        onClick={() => togglePlatform(platform.id)}
                        className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all text-left ${
                          isSelected
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border bg-card text-foreground"
                        }`}
                      >
                        <span className="font-medium text-sm">{platform.nameRu}</span>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Save */}
        <div className="p-4 pb-6">
          <Button
            type="submit"
            className="w-full h-14 rounded-2xl text-base font-semibold"
            disabled={saving || !name.trim()}
          >
            {saving ? "Сохранение..." : isEdit ? "Сохранить изменения" : "Создать категорию"}
          </Button>
        </div>
      </form>
    </Layout>
  );
}
