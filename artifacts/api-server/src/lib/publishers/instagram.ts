export interface InstagramCredentials {
  accessToken: string;
  accountId: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  error?: string;
}

const GRAPH_URL = "https://graph.facebook.com/v19.0";

export async function publishToInstagram(
  creds: InstagramCredentials,
  item: { name: string; price: number; description?: string; imageUrl?: string; publicBaseUrl: string }
): Promise<PublishResult> {
  if (!item.imageUrl) {
    return { success: false, error: "Instagram требует фото для публикации" };
  }

  const { accessToken, accountId } = creds;
  const fullImageUrl = item.imageUrl.startsWith("http")
    ? item.imageUrl
    : `${item.publicBaseUrl}${item.imageUrl}`;

  const caption = buildCaption(item);

  const containerResp = await fetch(`${GRAPH_URL}/${accountId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image_url: fullImageUrl, caption, access_token: accessToken }),
  });
  const container = await containerResp.json() as { id?: string; error?: { message: string } };
  if (!container.id) return { success: false, error: `Instagram: ${container.error?.message}` };

  const publishResp = await fetch(`${GRAPH_URL}/${accountId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: container.id, access_token: accessToken }),
  });
  const published = await publishResp.json() as { id?: string; error?: { message: string } };
  if (!published.id) return { success: false, error: `Instagram publish: ${published.error?.message}` };

  return { success: true, externalUrl: `https://www.instagram.com/p/${published.id}/` };
}

export async function testInstagram(creds: InstagramCredentials): Promise<{ success: boolean; message: string }> {
  const resp = await fetch(
    `${GRAPH_URL}/${creds.accountId}?fields=name,username&access_token=${creds.accessToken}`
  );
  const data = await resp.json() as { name?: string; username?: string; error?: { message: string } };
  if (data.error) return { success: false, message: `Instagram: ${data.error.message}` };
  return { success: true, message: `Подключено: @${data.username ?? data.name}` };
}

function buildCaption(item: { name: string; price: number; description?: string }): string {
  const price = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(item.price);
  let text = `${item.name}\n💰 ${price}`;
  if (item.description) text += `\n\n${item.description}`;
  text += "\n\n#арт #живопись #продаётся";
  return text;
}
