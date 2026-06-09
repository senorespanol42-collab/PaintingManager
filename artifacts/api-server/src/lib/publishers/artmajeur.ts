export interface ArtmajeurCredentials {
  apiKey: string;
  pseudonym: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  externalId?: string;
  error?: string;
}

const ARTMAJEUR_API = "https://www.artmajeur.com/api/v1";

export async function publishToArtmajeur(
  creds: ArtmajeurCredentials,
  item: { name: string; price: number; description?: string; imageUrl?: string; publicBaseUrl: string }
): Promise<PublishResult> {
  const { apiKey, pseudonym } = creds;

  const body = {
    title: item.name,
    description: item.description ?? item.name,
    price: item.price,
    currency: "RUB",
    category_id: 1,
    is_for_sale: true,
  };

  const resp = await fetch(`${ARTMAJEUR_API}/artworks`, {
    method: "POST",
    headers: {
      "X-Api-Key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const err = await resp.text();
    return { success: false, error: `ArtMajeur: ${resp.status} ${err.slice(0, 200)}` };
  }

  const data = await resp.json() as { id?: string | number; slug?: string; error?: string };
  if (data.error) return { success: false, error: `ArtMajeur: ${data.error}` };

  const artworkId = data.id ?? data.slug;
  const externalUrl = artworkId
    ? `https://www.artmajeur.com/${pseudonym}/en/artworks/detail/${artworkId}`
    : `https://www.artmajeur.com/${pseudonym}`;

  return { success: true, externalUrl, externalId: artworkId ? String(artworkId) : undefined };
}

export async function updateDescriptionOnArtmajeur(
  creds: ArtmajeurCredentials,
  externalId: string,
  item: { name: string; price: number; description?: string }
): Promise<{ success: boolean; error?: string }> {
  const resp = await fetch(`${ARTMAJEUR_API}/artworks/${externalId}`, {
    method: "PUT",
    headers: {
      "X-Api-Key": creds.apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: item.name,
      description: item.description ?? item.name,
      price: item.price,
    }),
  });
  if (!resp.ok) {
    const err = await resp.text();
    return { success: false, error: `ArtMajeur: ${resp.status} ${err.slice(0, 200)}` };
  }
  return { success: true };
}

export async function testArtmajeur(creds: ArtmajeurCredentials): Promise<{ success: boolean; message: string }> {
  const resp = await fetch(`${ARTMAJEUR_API}/artists/${creds.pseudonym}`, {
    headers: { "X-Api-Key": creds.apiKey },
  });
  if (!resp.ok) return { success: false, message: `ArtMajeur: Ошибка ${resp.status}. Проверьте API ключ и псевдоним.` };
  const data = await resp.json() as { display_name?: string; error?: string };
  if (data.error) return { success: false, message: `ArtMajeur: ${data.error}` };
  return { success: true, message: `Подключено: ${data.display_name ?? creds.pseudonym}` };
}
