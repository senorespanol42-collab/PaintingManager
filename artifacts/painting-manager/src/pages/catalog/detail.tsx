import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { Layout } from "@/components/layout";
import {
  useGetItem,
  useUpdateItemStatus,
  useListItemPublications,
  usePublishItem,
  useListPlatforms,
  useDeleteItem,
  useSyncItemDescription,
  getGetItemQueryKey,
  getListItemPublicationsQueryKey,
  getListItemsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { STATUS_LABELS, STATUS_COLORS, PLATFORM_NAMES, formatPrice } from "@/lib/constants";
import {
  ArrowLeft,
  Edit,
  Trash2,
  Image as ImageIcon,
  Eye,
  Heart,
  Share2,
  MapPin,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>();
  const itemId = parseInt(id ?? "0");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [publishOpen, setPublishOpen] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);

  const { data: item, isLoading } = useGetItem(itemId, {
    query: { enabled: !!itemId, queryKey: getGetItemQueryKey(itemId) },
  });
  const { data: publications } = useListItemPublications(itemId, {
    query: { enabled: !!itemId, queryKey: getListItemPublicationsQueryKey(itemId) },
  });
  const { data: platforms } = useListPlatforms();
  const updateStatus = useUpdateItemStatus();
  const publishItem = usePublishItem();
  const deleteItem = useDeleteItem();
  const syncDescription = useSyncItemDescription();

  const category = item;
  const enabledPlatforms = platforms?.filter(() => true) ?? [];

  function togglePlatform(platformId: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(platformId) ? prev.filter((p) => p !== platformId) : [...prev, platformId]
    );
  }

  async function handleStatusChange(status: "for_sale" | "sold" | "finished") {
    await updateStatus.mutateAsync({ id: itemId, data: { status } });
    queryClient.invalidateQueries({ queryKey: getGetItemQueryKey(itemId) });
    queryClient.invalidateQueries({ queryKey: getListItemsQueryKey() });
    toast({ title: "Статус обновлён" });
  }

  async function handlePublish() {
    if (selectedPlatforms.length === 0) return;
    await publishItem.mutateAsync({
      id: itemId,
      data: { platforms: selectedPlatforms },
    });
    queryClient.invalidateQueries({ queryKey: getListItemPublicationsQueryKey(itemId) });
    queryClient.invalidateQueries({ queryKey: getGetItemQueryKey(itemId) });
    setPublishOpen(false);
    setSelectedPlatforms([]);
    toast({ title: "Опубликовано!", description: `На ${selectedPlatforms.length} площадках` });
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const results = await syncDescription.mutateAsync({ id: itemId });
      queryClient.invalidateQueries({ queryKey: getListItemPublicationsQueryKey(itemId) });
      const succeeded = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success).length;
      if (results.length === 0) {
        toast({ title: "Нечего синхронизировать", description: "Нет опубликованных площадок с поддержкой обновления" });
      } else if (failed === 0) {
        toast({ title: `Синхронизировано на ${succeeded} площадках` });
      } else {
        toast({ title: `${succeeded} обновлено, ${failed} с ошибкой`, variant: "destructive" });
      }
    } catch {
      toast({ title: "Ошибка синхронизации", variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Удалить этот товар?")) return;
    await deleteItem.mutateAsync({ id: itemId });
    queryClient.invalidateQueries({ queryKey: getListItemsQueryKey() });
    navigate("/catalog");
    toast({ title: "Товар удалён" });
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);
    const res = await fetch(`/api/items/${itemId}/image`, { method: "POST", body: formData });
    if (res.ok) {
      queryClient.invalidateQueries({ queryKey: getGetItemQueryKey(itemId) });
      toast({ title: "Фото обновлено" });
    }
  }

  if (isLoading) {
    return (
      <Layout>
        <div className="p-4 space-y-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      </Layout>
    );
  }

  if (!item) {
    return (
      <Layout>
        <div className="p-4 text-center py-12 text-muted-foreground">Товар не найден</div>
      </Layout>
    );
  }

  const publishedPlatformIds = new Set(item.publishedPlatforms);

  return (
    <Layout>
      <div className="flex flex-col min-h-full">
        {/* Header bar */}
        <div className="flex items-center justify-between px-4 py-3 pt-4">
          <Link href="/catalog">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex gap-2">
            <Link href={`/catalog/${itemId}/edit`}>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Edit className="h-5 w-5" />
              </Button>
            </Link>
            <Button variant="ghost" size="icon" className="rounded-full text-destructive" onClick={handleDelete}>
              <Trash2 className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Image */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mx-4 rounded-2xl overflow-hidden bg-muted relative"
          style={{ height: 260 }}
        >
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <ImageIcon className="w-12 h-12 opacity-30" />
              <span className="text-sm">Нет фото</span>
            </div>
          )}
          <label className="absolute bottom-3 right-3 bg-black/50 text-white rounded-full px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1 hover:bg-black/70 transition-colors">
            <Edit className="w-3 h-3" />
            Изменить
            <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          </label>
        </motion.div>

        <div className="p-4 space-y-5 flex-1">
          {/* Name & price */}
          <div>
            <div className="flex items-start justify-between gap-2 mb-1">
              <h1 className="text-xl font-bold leading-tight">{item.name}</h1>
              <Badge variant="outline" className={`shrink-0 text-xs font-medium ${STATUS_COLORS[item.status as keyof typeof STATUS_COLORS]}`}>
                {STATUS_LABELS[item.status as keyof typeof STATUS_LABELS]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{item.categoryName}</p>
            {item.gallery && (
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                <MapPin className="w-3 h-3" />
                {item.gallery}
              </p>
            )}
            <p className="text-2xl font-bold text-primary mt-2">{formatPrice(item.price)}</p>
            {item.description && (
              <p className="text-sm text-foreground/80 mt-3 leading-relaxed">{item.description}</p>
            )}
          </div>

          {/* Status change */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Изменить статус</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: "for_sale", label: "На продаже", color: "border-green-300 bg-green-50 text-green-800 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800" },
                { value: "sold", label: "Продано", color: "border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800" },
                { value: "finished", label: "Получено", color: "border-gray-300 bg-gray-50 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400 dark:border-gray-700" },
              ].map((s) => (
                <Button
                  key={s.value}
                  variant="outline"
                  size="sm"
                  className={`h-12 text-xs font-medium rounded-xl border-2 transition-all ${s.color} ${item.status === s.value ? "ring-2 ring-primary ring-offset-1" : ""}`}
                  onClick={() => handleStatusChange(s.value as "for_sale" | "sold" | "finished")}
                  disabled={updateStatus.isPending}
                >
                  {item.status === s.value && <CheckCircle className="w-3 h-3 mr-1" />}
                  {s.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Stats */}
          {(item.totalViews > 0 || item.totalLikes > 0) && (
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Eye className="w-4 h-4" />
                <span className="text-sm font-medium">{item.totalViews}</span>
                <span className="text-xs">просмотров</span>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Heart className="w-4 h-4" />
                <span className="text-sm font-medium">{item.totalLikes}</span>
                <span className="text-xs">лайков</span>
              </div>
            </div>
          )}

          {/* Publications */}
          {publications && publications.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Опубликовано на</p>
                {item.description && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground rounded-lg gap-1"
                    onClick={handleSync}
                    disabled={syncing}
                  >
                    <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? "Синхронизация..." : "Синхронизировать"}
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                {publications.map((pub) => (
                  <div key={pub.id} className="flex items-center justify-between bg-muted/50 rounded-xl px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      {pub.status === "published" ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                      )}
                      <div>
                        <span className="text-sm font-medium">{pub.platformName}</span>
                        {pub.lastSyncedAt && (
                          <p className="text-[10px] text-muted-foreground leading-none mt-0.5">
                            Синхр. {new Date(pub.lastSyncedAt).toLocaleDateString("ru-RU")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{pub.views}</span>
                      <span className="flex items-center gap-1"><Heart className="w-3 h-3" />{pub.likes}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Publish button */}
          <Button
            className="w-full h-14 rounded-2xl text-base font-semibold"
            onClick={() => { setPublishOpen(true); setSelectedPlatforms([]); }}
          >
            <Share2 className="w-5 h-5 mr-2" />
            Опубликовать
          </Button>
        </div>
      </div>

      {/* Publish sheet */}
      <Sheet open={publishOpen} onOpenChange={setPublishOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[80vh] overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle>Опубликовать товар</SheetTitle>
          </SheetHeader>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Выберите площадки для публикации</p>

            {/* Marketplaces */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Маркетплейсы</p>
              {platforms?.filter((p) => p.type === "marketplace").map((platform) => (
                <label
                  key={platform.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedPlatforms.includes(platform.id)
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card"
                  } ${publishedPlatformIds.has(platform.id) ? "opacity-50" : ""}`}
                >
                  <Checkbox
                    id={platform.id}
                    checked={selectedPlatforms.includes(platform.id)}
                    onCheckedChange={() => togglePlatform(platform.id)}
                    disabled={publishedPlatformIds.has(platform.id)}
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">{platform.nameRu}</p>
                    {publishedPlatformIds.has(platform.id) && (
                      <p className="text-xs text-muted-foreground">Уже опубликовано</p>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {/* Social */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Социальные сети</p>
              {platforms?.filter((p) => p.type === "social").map((platform) => (
                <label
                  key={platform.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedPlatforms.includes(platform.id)
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card"
                  } ${publishedPlatformIds.has(platform.id) ? "opacity-50" : ""}`}
                >
                  <Checkbox
                    id={platform.id}
                    checked={selectedPlatforms.includes(platform.id)}
                    onCheckedChange={() => togglePlatform(platform.id)}
                    disabled={publishedPlatformIds.has(platform.id)}
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">{platform.nameRu}</p>
                    {publishedPlatformIds.has(platform.id) && (
                      <p className="text-xs text-muted-foreground">Уже опубликовано</p>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {item.description && (
              <div className="bg-muted/50 rounded-xl px-3 py-2.5 text-xs text-muted-foreground leading-relaxed">
                <span className="font-medium text-foreground/70">Описание: </span>{item.description}
              </div>
            )}

            <Button
              className="w-full h-14 rounded-2xl text-base font-semibold"
              onClick={handlePublish}
              disabled={selectedPlatforms.length === 0 || publishItem.isPending}
            >
              {publishItem.isPending
                ? "Публикую..."
                : selectedPlatforms.length === 0
                ? "Выберите площадки"
                : `Опубликовать на ${selectedPlatforms.length} ${selectedPlatforms.length === 1 ? "площадке" : "площадках"}`}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </Layout>
  );
}
