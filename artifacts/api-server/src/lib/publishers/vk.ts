export interface VkCredentials {
  accessToken: string;
  ownerId: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  externalId?: string;
  error?: string;
}

const VK_API = "https://api.vk.com/method";
const VK_VERSION = "5.199";

interface VkResponse<T> {
  response?: T;
  error?: { error_msg: string; error_code: number };
}

async function vkCall<T>(method: string, params: Record<string, string>): Promise<VkResponse<T>> {
  const url = new URL(`${VK_API}/${method}`);
  url.searchParams.set("v", VK_VERSION);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const resp = await fetch(url.toString());
  return resp.json() as Promise<VkResponse<T>>;
}

export async function publishToVk(
  creds: VkCredentials,
  item: { name: string; price: number; description?: string; imageUrl?: string; publicBaseUrl: string }
): Promise<PublishResult> {
  const { accessToken, ownerId } = creds;
  const message = buildMessage(item);

  let attachment: string | undefined;

  if (item.imageUrl) {
    const fullImageUrl = item.imageUrl.startsWith("http")
      ? item.imageUrl
      : `${item.publicBaseUrl}${item.imageUrl}`;

    const uploadServerResp = await vkCall<{ upload_url: string }>(
      "photos.getWallUploadServer",
      { owner_id: ownerId, access_token: accessToken }
    );
    if (uploadServerResp.error) {
      return { success: false, error: `VK: ${uploadServerResp.error.error_msg}` };
    }
    const uploadUrl = uploadServerResp.response!.upload_url;

    const imageResp = await fetch(fullImageUrl);
    if (!imageResp.ok) return { success: false, error: "Не удалось загрузить изображение для VK" };
    const imageBlob = await imageResp.blob();

    const form = new FormData();
    form.append("photo", imageBlob, "photo.jpg");
    const uploadResp = await fetch(uploadUrl, { method: "POST", body: form });
    const uploadData = await uploadResp.json() as { photo: string; server: number; hash: string };

    const saveResp = await vkCall<Array<{ owner_id: number; id: number }>>(
      "photos.saveWallPhoto",
      { owner_id: ownerId, photo: uploadData.photo, server: String(uploadData.server), hash: uploadData.hash, access_token: accessToken }
    );
    if (saveResp.error) {
      return { success: false, error: `VK photo save: ${saveResp.error.error_msg}` };
    }
    const photo = saveResp.response![0]!;
    attachment = `photo${photo.owner_id}_${photo.id}`;
  }

  const postResp = await vkCall<{ post_id: number }>("wall.post", {
    owner_id: ownerId,
    message,
    ...(attachment ? { attachments: attachment } : {}),
    from_group: ownerId.startsWith("-") ? "1" : "0",
    access_token: accessToken,
  });

  if (postResp.error) return { success: false, error: `VK wall.post: ${postResp.error.error_msg}` };

  const postId = postResp.response!.post_id;
  const externalUrl = `https://vk.com/wall${ownerId}_${postId}`;
  return { success: true, externalUrl, externalId: String(postId) };
}

export async function updateDescriptionOnVk(
  creds: VkCredentials,
  externalId: string,
  item: { name: string; price: number; description?: string }
): Promise<{ success: boolean; error?: string }> {
  const message = buildMessage(item);
  const resp = await vkCall<{ post_id: number }>("wall.edit", {
    owner_id: creds.ownerId,
    post_id: externalId,
    message,
    access_token: creds.accessToken,
  });
  if (resp.error) return { success: false, error: `VK: ${resp.error.error_msg}` };
  return { success: true };
}

export async function testVk(creds: VkCredentials): Promise<{ success: boolean; message: string }> {
  const resp = await vkCall<Array<{ first_name: string; last_name: string }>>(
    "users.get",
    { access_token: creds.accessToken }
  );
  if (resp.error) return { success: false, message: `Ошибка VK: ${resp.error.error_msg}` };
  const user = resp.response![0]!;
  return { success: true, message: `Подключено: ${user.first_name} ${user.last_name}` };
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
