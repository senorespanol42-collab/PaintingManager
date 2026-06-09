export interface AvitoCredentials {
  clientId: string;
  clientSecret: string;
}

export interface PublishResult {
  success: boolean;
  externalUrl?: string;
  externalId?: string;
  error?: string;
}

const AVITO_AUTH = "https://api.avito.ru/token";
const AVITO_API = "https://api.avito.ru";

async function getToken(creds: AvitoCredentials): Promise<string | null> {
  const params = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    grant_type: "client_credentials",
  });
  const resp = await fetch(AVITO_AUTH, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const data = await resp.json() as { access_token?: string; error?: string };
  return data.access_token ?? null;
}

export async function publishToAvito(
  creds: AvitoCredentials,
  item: { name: string; price: number; description?: string }
): Promise<PublishResult> {
  const token = await getToken(creds);
  if (!token) return { success: false, error: "Не удалось получить токен Авито. Проверьте Client ID и Secret." };

  const body = {
    items: [
      {
        category: { id: 90 },
        title: item.name,
        description: item.description ?? item.name,
        price: Math.round(item.price),
        address: "Россия",
        contact: { phone: "hide" },
        status: "active",
      },
    ],
  };

  const resp = await fetch(`${AVITO_API}/core/v1/accounts/items`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json() as { result?: { added?: { id: string }[] }; error?: { message: string }; status?: string };

  if (data.error) return { success: false, error: `Авито: ${data.error.message}` };

  const itemId = data.result?.added?.[0]?.id;
  const externalUrl = itemId ? `https://www.avito.ru/items/${itemId}` : undefined;
  return { success: true, externalUrl, externalId: itemId };
}

export async function updateDescriptionOnAvito(
  creds: AvitoCredentials,
  externalId: string,
  item: { name: string; price: number; description?: string }
): Promise<{ success: boolean; error?: string }> {
  const token = await getToken(creds);
  if (!token) return { success: false, error: "Не удалось получить токен Авито." };

  const resp = await fetch(`${AVITO_API}/core/v1/accounts/items/${externalId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: item.name,
      description: item.description ?? item.name,
    }),
  });
  if (!resp.ok) {
    const err = await resp.text();
    return { success: false, error: `Авито: ${resp.status} ${err.slice(0, 200)}` };
  }
  return { success: true };
}

export async function testAvito(creds: AvitoCredentials): Promise<{ success: boolean; message: string }> {
  const token = await getToken(creds);
  if (!token) return { success: false, message: "Не удалось получить токен. Проверьте Client ID и Secret." };

  const resp = await fetch(`${AVITO_API}/core/v1/accounts/self`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await resp.json() as { name?: string; email?: string; error?: { message: string } };
  if (data.error) return { success: false, message: `Авито: ${data.error.message}` };
  return { success: true, message: `Подключено: ${data.name ?? data.email}` };
}
