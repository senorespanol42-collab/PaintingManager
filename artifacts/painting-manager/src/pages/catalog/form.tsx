import { useParams, useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";
import { Layout } from "@/components/layout";
import {
  useGetItem,
  useCreateItem,
  useUpdateItem,
  useListCategories,
  getGetItemQueryKey,
  getListItemsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Image as ImageIcon, Upload } from "lucide-react";
import { Link } from "wouter";

export default function ItemForm() {
  const { id } = useParams<{ id?: string }>();
  const itemId = id ? parseInt(id) : null;
  const isEdit = !!itemId;
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [gallery, setGallery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [status, setStatus] = useState<"for_sale" | "sold" | "finished">("for_sale");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: item, isLoading: isLoadingItem } = useGetItem(itemId ?? 0, {
    query: { enabled: isEdit, queryKey: getGetItemQueryKey(itemId ?? 0) },
  });
  const { data: categories } = useListCategories();
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();

  useEffect(() => {
    if (item) {
      setName(item.name);
      setPrice(String(item.price));
      setDescription(item.description ?? "");
      setGallery(item.gallery ?? "");
      setCategoryId(String(item.categoryId));
      setStatus(item.status as "for_sale" | "sold" | "finished");
      setImagePreview(item.imageUrl ?? null);
    }
  }, [item]);

  useEffect(() => {
    if (!isEdit && categories && categories.length > 0 && !categoryId) {
      setCategoryId(String(categories[0].id));
    }
  }, [categories, isEdit, categoryId]);

  function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    setSaving(true);

    try {
      let createdId = itemId;

      if (isEdit && itemId) {
        await updateItem.mutateAsync({
          id: itemId,
          data: {
            name: name.trim(),
            price: parseFloat(price) || 0,
            description: description.trim() || undefined,
            gallery: gallery.trim() || undefined,
            categoryId: parseInt(categoryId),
            status,
          },
        });
        queryClient.invalidateQueries({ queryKey: getGetItemQueryKey(itemId) });
      } else {
        const newItem = await createItem.mutateAsync({
          data: {
            name: name.trim(),
            price: parseFloat(price) || 0,
            description: description.trim() || undefined,
            gallery: gallery.trim() || undefined,
            categoryId: parseInt(categoryId),
            status,
          },
        });
        createdId = newItem.id;
      }

      if (pendingFile && createdId) {
        const formData = new FormData();
        formData.append("image", pendingFile);
        await fetch(`/api/items/${createdId}/image`, { method: "POST", body: formData });
      }

      queryClient.invalidateQueries({ queryKey: getListItemsQueryKey() });
      toast({ title: isEdit ? "Товар обновлён" : "Товар добавлен" });
      navigate(isEdit ? `/catalog/${itemId}` : "/catalog");
    } catch {
      toast({ title: "Ошибка", description: "Не удалось сохранить товар", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoadingItem) {
    return (
      <Layout>
        <div className="p-4 space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <form onSubmit={handleSubmit} className="flex flex-col min-h-full">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 pt-4">
          <Link href={isEdit ? `/catalog/${itemId}` : "/catalog"}>
            <Button type="button" variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold">{isEdit ? "Редактировать" : "Новый товар"}</h1>
        </div>

        <div className="p-4 space-y-5 flex-1">
          {/* Image picker */}
          <div
            className="rounded-2xl overflow-hidden bg-muted relative cursor-pointer flex items-center justify-center"
            style={{ height: 200 }}
            onClick={() => fileInputRef.current?.click()}
          >
            {imagePreview ? (
              <>
                <img src={imagePreview} alt="Предпросмотр" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <Upload className="w-8 h-8 text-white" />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <ImageIcon className="w-10 h-10 opacity-40" />
                <span className="text-sm">Нажмите для выбора фото</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImagePick}
            />
          </div>

          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Название</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Летний пейзаж"
              required
              className="h-12 rounded-xl text-base"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Описание</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Расскажите о работе: техника, материалы, вдохновение..."
              className="rounded-xl resize-none text-base"
              rows={4}
            />
          </div>

          {/* Price */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Цена (₽)</Label>
            <Input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0"
              min="0"
              step="100"
              className="h-12 rounded-xl text-base"
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Категория</Label>
            <Select value={categoryId} onValueChange={setCategoryId} required>
              <SelectTrigger className="h-12 rounded-xl text-base">
                <SelectValue placeholder="Выберите категорию" />
              </SelectTrigger>
              <SelectContent>
                {categories?.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)} className="text-base">
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Gallery / location */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Галерея / Местонахождение</Label>
            <Input
              value={gallery}
              onChange={(e) => setGallery(e.target.value)}
              placeholder="Например: Центральная галерея"
              className="h-12 rounded-xl text-base"
            />
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Статус</Label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: "for_sale", label: "На продаже", color: "border-green-300 data-[active=true]:bg-green-50 data-[active=true]:border-green-500" },
                { value: "sold", label: "Продано", color: "border-blue-300 data-[active=true]:bg-blue-50 data-[active=true]:border-blue-500" },
                { value: "finished", label: "Получено", color: "border-gray-300 data-[active=true]:bg-gray-50 data-[active=true]:border-gray-500" },
              ].map((s) => (
                <button
                  key={s.value}
                  type="button"
                  data-active={status === s.value}
                  className={`h-12 rounded-xl border-2 text-xs font-medium transition-all ${s.color} ${status === s.value ? "ring-2 ring-primary ring-offset-1" : ""}`}
                  onClick={() => setStatus(s.value as "for_sale" | "sold" | "finished")}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="p-4 pb-6">
          <Button
            type="submit"
            className="w-full h-14 rounded-2xl text-base font-semibold"
            disabled={saving || !name.trim() || !categoryId}
          >
            {saving ? "Сохранение..." : isEdit ? "Сохранить изменения" : "Добавить товар"}
          </Button>
        </div>
      </form>
    </Layout>
  );
}
