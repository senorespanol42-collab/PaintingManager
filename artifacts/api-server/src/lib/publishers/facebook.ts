export interface FacebookCredentials {
  pageAccessToken: string;
  pageId: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  externalId?: string;
  error?: string;
}

const GRAPH_URL = "https://graph.facebook.com/v19.0";

export async function publishToFacebook(
  creds: FacebookCredentials,
  item: { name: string; price: number; description?: string; imageUrl?: string; publicBaseUrl: string }
): Promise<PublishResult> {
  const { pageAccessToken, pageId } = creds;
  const message = buildMessage(item);

  if (item.imageUrl) {
    const fullImageUrl = item.imageUrl.startsWith("http")
      ? item.imageUrl
      : `${item.publicBaseUrl}${item.imageUrl}`;

    const resp = await fetch(`${GRAPH_URL}/${pageId}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: fullImageUrl, message, access_token: pageAccessToken }),
    });
    const data = await resp.json() as { id?: string; post_id?: string; error?: { message: string } };
    if (!data.id && !data.post_id) return { success: false, error: `Facebook: ${data.error?.message}` };
    const postId = data.post_id ?? data.id;
    return { success: true, externalUrl: `https://www.facebook.com/${pageId}/posts/${postId}`, externalId: postId };
  }

  const resp = await fetch(`${GRAPH_URL}/${pageId}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, access_token: pageAccessToken }),
  });
  const data = await resp.json() as { id?: string; error?: { message: string } };
  if (!data.id) return { success: false, error: `Facebook: ${data.error?.message}` };
  const rawId = data.id;
  const postId = rawId.split("_")[1] ?? rawId;
  return { success: true, externalUrl: `https://www.facebook.com/${pageId}/posts/${postId}`, externalId: rawId };
}

export async function updateDescriptionOnFacebook(
  creds: FacebookCredentials,
  externalId: string,
  item: { name: string; price: number; description?: string }
): Promise<{ success: boolean; error?: string }> {
  const message = buildMessage(item);
  const resp = await fetch(`${GRAPH_URL}/${externalId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, access_token: creds.pageAccessToken }),
  });
  const data = await resp.json() as { success?: boolean; error?: { message: string } };
  if (data.error) return { success: false, error: `Facebook: ${data.error.message}` };
  return { success: true };
}

export async function testFacebook(creds: FacebookCredentials): Promise<{ success: boolean; message: string }> {
  const resp = await fetch(`${GRAPH_URL}/${creds.pageId}?fields=name&access_token=${creds.pageAccessToken}`);
  const data = await resp.json() as { name?: string; error?: { message: string } };
  if (data.error) return { success: false, message: `Facebook: ${data.error.message}` };
  return { success: true, message: `Подключено: ${data.name}` };
}

function buildMessage(item: { name: string; price: number; description?: string }): string {
  const price = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(item.price);
  const lines: string[] = [];
  lines.push(item.name);
  if (item.description) {
    lines.push("");
    lines.push(item.description);
  }
  lines.push("");
  lines.push(price);
  return lines.join("\n");
}
