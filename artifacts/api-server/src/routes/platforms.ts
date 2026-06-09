import { Router } from "express";

const router = Router();

const PLATFORMS = [
  { id: "avito", name: "Avito", nameRu: "Авито", type: "marketplace" as const, iconUrl: null },
  { id: "artmajeur", name: "ArtMajeur", nameRu: "ArtMajeur", type: "marketplace" as const, iconUrl: null },
  { id: "vk", name: "VKontakte", nameRu: "ВКонтакте", type: "social" as const, iconUrl: null },
  { id: "telegram", name: "Telegram", nameRu: "Telegram", type: "social" as const, iconUrl: null },
  { id: "instagram", name: "Instagram", nameRu: "Instagram", type: "social" as const, iconUrl: null },
  { id: "facebook", name: "Facebook", nameRu: "Facebook", type: "social" as const, iconUrl: null },
];

router.get("/platforms", (_req, res) => {
  res.json(PLATFORMS);
});

export { PLATFORMS };
export default router;
