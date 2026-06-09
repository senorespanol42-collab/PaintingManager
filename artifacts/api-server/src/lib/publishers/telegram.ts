export interface TelegramCredentials {
  botToken: string;
  chatId: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  externalId?: string;
  error?: string;
}

export async function publishToTelegram(
  creds: TelegramCredentials,
  item: { name: string; price: number; description?: string; imageUrl?: string; publicBaseUrl: string }
): Promise<PublishResult> {
  const { botToken, chatId } = creds;
  const caption = buildCaption(item);

  if (item.imageUrl) {
    const fullImageUrl = item.imageUrl.startsWith("http")
      ? item.imageUrl
      : `${item.publicBaseUrl}${item.imageUrl}`;

    const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, photo: fullImageUrl, caption, parse_mode: "HTML" }),
    });
    const data = await resp.json() as { ok: boolean; result?: { message_id: number }; description?: string };
    if (!data.ok) return { success: false, error: data.description };
    const msgId = data.result?.message_id;
    const channelHandle = chatId.startsWith("@") ? chatId.slice(1) : null;
    const externalUrl = channelHandle && msgId
      ? `https://t.me/${channelHandle}/${msgId}`
      : undefined;
    return { success: true, externalUrl, externalId: msgId ? String(msgId) : undefined };
  }

  const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: caption, parse_mode: "HTML" }),
  });
  const data = await resp.json() as { ok: boolean; result?: { message_id: number }; description?: string };
  if (!data.ok) return { success: false, error: data.description };
  const msgId = data.result?.message_id;
  const channelHandle = chatId.startsWith("@") ? chatId.slice(1) : null;
  const externalUrl = channelHandle && msgId ? `https://t.me/${channelHandle}/${msgId}` : undefined;
  return { success: true, externalUrl, externalId: msgId ? String(msgId) : undefined };
}

export async function updateDescriptionOnTelegram(
  creds: TelegramCredentials,
  externalId: string,
  item: { name: string; price: number; description?: string }
): Promise<{ success: boolean; error?: string }> {
  const { botToken, chatId } = creds;
  const caption = buildCaption(item);

  const tryEditCaption = await fetch(`https://api.telegram.org/bot${botToken}/editMessageCaption`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: Number(externalId), caption, parse_mode: "HTML" }),
  });
  const captionData = await tryEditCaption.json() as { ok: boolean; description?: string };
  if (captionData.ok) return { success: true };

  const tryEditText = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: Number(externalId), text: caption, parse_mode: "HTML" }),
  });
  const textData = await tryEditText.json() as { ok: boolean; description?: string };
  if (textData.ok) return { success: true };

  return { success: false, error: textData.description ?? "Telegram update failed" };
}

export async function testTelegram(creds: TelegramCredentials): Promise<{ success: boolean; message: string }> {
  const resp = await fetch(`https://api.telegram.org/bot${creds.botToken}/getMe`);
  const data = await resp.json() as { ok: boolean; result?: { username: string }; description?: string };
  if (!data.ok) return { success: false, message: `Ошибка: ${data.description}` };
  return { success: true, message: `Подключено: @${data.result?.username}` };
}

function buildCaption(item: { name: string; price: number; description?: string }): string {
  const price = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(item.price);
  const lines: string[] = [];
  lines.push(`<b>${item.name}</b>`);
  if (item.description) {
    lines.push("");
    lines.push(item.description);
  }
  lines.push("");
  lines.push(`${price}`);
  return lines.join("\n");
}
