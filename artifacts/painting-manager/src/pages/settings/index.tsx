import { useState } from "react";
import { Layout } from "@/components/layout";
import {
  useListPlatformSettings,
  useSavePlatformSettings,
  useClearPlatformSettings,
  useTestPlatformConnection,
  useListPlatforms,
  getListPlatformSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CheckCircle, XCircle, Settings, ArrowLeft, Trash2, Wifi, Eye, EyeOff, ShieldAlert, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";

interface FieldDef {
  key: string;
  label: string;
  placeholder: string;
  hint?: string;
  secret?: boolean;
}

const PLATFORM_FIELDS: Record<string, FieldDef[]> = {
  telegram: [
    { key: "botToken", label: "Токен бота", placeholder: "1234567890:AAF...", hint: "Получите у @BotFather в Telegram", secret: true },
    { key: "chatId", label: "ID канала / чата", placeholder: "@mychannel или -100123456789", hint: "Username канала (@channel) или числовой ID" },
  ],
  vk: [
    { key: "accessToken", label: "Токен доступа", placeholder: "vk1.a.abc...", hint: "OAuth-токен с правами на стену", secret: true },
    { key: "ownerId", label: "ID группы / пользователя", placeholder: "-123456789", hint: "Отрицательный ID для сообществ" },
  ],
  instagram: [
    { key: "accessToken", label: "Токен доступа", placeholder: "IGQVJ...", hint: "Долгосрочный токен Instagram Business", secret: true },
    { key: "accountId", label: "ID аккаунта", placeholder: "17841400000000000", hint: "Instagram Business Account ID" },
  ],
  facebook: [
    { key: "pageAccessToken", label: "Токен страницы", placeholder: "EAABw...", hint: "Page Access Token из Meta Developer Console", secret: true },
    { key: "pageId", label: "ID страницы", placeholder: "123456789", hint: "Числовой ID вашей Facebook-страницы" },
  ],
  avito: [
    { key: "clientId", label: "Client ID", placeholder: "avito.client.id", hint: "Из личного кабинета Авито для разработчиков" },
    { key: "clientSecret", label: "Client Secret", placeholder: "secret...", hint: "Секретный ключ Авито API", secret: true },
  ],
  artmajeur: [
    { key: "apiKey", label: "API ключ", placeholder: "am_key_...", hint: "Ключ из профиля ArtMajeur", secret: true },
    { key: "pseudonym", label: "Псевдоним", placeholder: "myname", hint: "Ваш псевдоним (username) на ArtMajeur" },
  ],
};

const PLATFORM_NAMES: Record<string, string> = {
  avito: "Авито",
  artmajeur: "ArtMajeur",
  vk: "ВКонтакте",
  telegram: "Telegram",
  instagram: "Instagram",
  facebook: "Facebook",
};

const PLATFORM_HINTS: Record<string, string> = {
  telegram: "Создайте бота через @BotFather и добавьте его в канал как администратора",
  vk: "Создайте Standalone-приложение в VK для разработчиков и получите токен через OAuth",
  instagram: "Требуется бизнес-аккаунт Instagram, связанный с Facebook-страницей через Meta for Developers",
  facebook: "Создайте приложение на developers.facebook.com и получите Page Access Token",
  avito: "Зарегистрируйтесь на api.avito.ru как разработчик и создайте клиентское приложение",
  artmajeur: "API-ключ доступен в настройках профиля на artmajeur.com",
};

const PLATFORM_PORTAL_LINKS: Record<string, { label: string; url: string }> = {
  telegram: { label: "Открыть @BotFather", url: "https://t.me/BotFather" },
  vk: { label: "VK для разработчиков", url: "https://dev.vk.com/ru" },
  instagram: { label: "Meta for Developers", url: "https://developers.facebook.com/apps" },
  facebook: { label: "Meta Developer Console", url: "https://developers.facebook.com/apps" },
  avito: { label: "Avito API портал", url: "https://api.avito.ru" },
  artmajeur: { label: "Настройки ArtMajeur", url: "https://www.artmajeur.com/en/profile/settings/api" },
};

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: allSettings, isLoading } = useListPlatformSettings();
  const { data: platforms } = useListPlatforms();
  const saveMutation = useSavePlatformSettings();
  const clearMutation = useClearPlatformSettings();
  const testMutation = useTestPlatformConnection();

  const [editPlatform, setEditPlatform] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [shownFields, setShownFields] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  function openEdit(platformId: string) {
    const settings = allSettings?.find((s) => s.platformId === platformId);
    const creds = (settings?.credentials ?? {}) as Record<string, string>;
    setFormValues(creds);
    setShownFields({});
    setTestResult(null);
    setEditPlatform(platformId);
  }

  async function handleSave() {
    if (!editPlatform) return;
    await saveMutation.mutateAsync({
      id: editPlatform,
      data: { credentials: formValues },
    });
    queryClient.invalidateQueries({ queryKey: getListPlatformSettingsQueryKey() });
    toast({ title: "Настройки сохранены" });
    setEditPlatform(null);
  }

  async function handleClear(platformId: string) {
    await clearMutation.mutateAsync({ id: platformId });
    queryClient.invalidateQueries({ queryKey: getListPlatformSettingsQueryKey() });
    toast({ title: "Данные удалены" });
  }

  async function handleTest() {
    if (!editPlatform) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testMutation.mutateAsync({ id: editPlatform });
      setTestResult(result);
    } catch {
      setTestResult({ success: false, message: "Ошибка соединения" });
    } finally {
      setTesting(false);
    }
  }

  const editFields = editPlatform ? (PLATFORM_FIELDS[editPlatform] ?? []) : [];
  const platformOrder = platforms?.map((p) => p.id) ?? Object.keys(PLATFORM_FIELDS);
  const settingsByPlatform = new Map((allSettings ?? []).map((s) => [s.platformId, s]));

  return (
    <Layout>
      <div className="p-4 space-y-5">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Настройки площадок</h1>
            <p className="text-sm text-muted-foreground mt-0.5">API-ключи для публикации</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {platformOrder.map((platformId, i) => {
              const settings = settingsByPlatform.get(platformId);
              const configured = settings?.isConfigured ?? false;
              const platform = platforms?.find((p) => p.id === platformId);
              const name = PLATFORM_NAMES[platformId] ?? platform?.nameRu ?? platformId;

              return (
                <motion.div key={platformId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <Card className="rounded-2xl border-border/50 shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${configured ? "bg-green-100 dark:bg-green-950/40" : "bg-muted"}`}>
                            {configured
                              ? <CheckCircle className="w-5 h-5 text-green-600" />
                              : <Settings className="w-5 h-5 text-muted-foreground" />}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm">{name}</p>
                            <Badge variant="outline" className={`text-[10px] mt-0.5 ${configured ? "border-green-300 text-green-700 dark:text-green-400" : "text-muted-foreground"}`}>
                              {configured ? "Настроено" : "Не настроено"}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          {configured && (
                            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full text-destructive hover:text-destructive" onClick={() => handleClear(platformId)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="rounded-xl h-9 px-3 text-xs font-medium" onClick={() => openEdit(platformId)}>
                            {configured ? "Изменить" : "Настроить"}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            API-ключи хранятся в базе данных вашего приложения. Никогда не передавайте их третьим лицам.
          </p>
        </div>
      </div>

      {/* Edit Sheet */}
      <Sheet open={!!editPlatform} onOpenChange={(open) => { if (!open) setEditPlatform(null); }}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[90vh] overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle>
              {PLATFORM_NAMES[editPlatform ?? ""] ?? editPlatform} — настройка API
            </SheetTitle>
          </SheetHeader>

          <div className="space-y-5">
            {editPlatform && (PLATFORM_HINTS[editPlatform] || PLATFORM_PORTAL_LINKS[editPlatform]) && (
              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-3 space-y-2">
                {PLATFORM_HINTS[editPlatform] && (
                  <p className="text-xs text-blue-800 dark:text-blue-300 leading-relaxed">{PLATFORM_HINTS[editPlatform]}</p>
                )}
                {PLATFORM_PORTAL_LINKS[editPlatform] && (
                  <a
                    href={PLATFORM_PORTAL_LINKS[editPlatform].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {PLATFORM_PORTAL_LINKS[editPlatform].label}
                  </a>
                )}
              </div>
            )}

            {editFields.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label className="text-sm font-medium">{field.label}</Label>
                <div className="relative">
                  <Input
                    type={field.secret && !shownFields[field.key] ? "password" : "text"}
                    value={formValues[field.key] ?? ""}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="h-12 rounded-xl text-sm pr-10"
                  />
                  {field.secret && (
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShownFields((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                    >
                      {shownFields[field.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
              </div>
            ))}

            {testResult && (
              <div className={`flex items-start gap-2 p-3 rounded-xl text-sm ${testResult.success ? "bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800" : "bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800"}`}>
                {testResult.success ? <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 h-12 rounded-xl"
                onClick={handleTest}
                disabled={testing}
              >
                <Wifi className="w-4 h-4 mr-2" />
                {testing ? "Проверяю..." : "Проверить"}
              </Button>
              <Button
                className="flex-1 h-12 rounded-xl font-semibold"
                onClick={handleSave}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? "Сохраняю..." : "Сохранить"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </Layout>
  );
}
