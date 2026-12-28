interface KvNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  CASHBACK_SYNC: KvNamespace;
  ASSETS: AssetsFetcher;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function hashSyncKey(rawKey: string): Promise<string> {
  const normalized = rawKey.trim();
  const data = new TextEncoder().encode(`cashback-pilot-v1:${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(digest));
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sync:${hex}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/sync') {
      if (request.method === 'GET') {
        const rawKey = url.searchParams.get('key') ?? '';
        if (rawKey.trim().length < 8) {
          return jsonResponse({ error: 'Код синхронизации должен быть от 8 символов' }, 400);
        }
        const kvKey = await hashSyncKey(rawKey);
        const stored = await env.CASHBACK_SYNC.get(kvKey);
        if (!stored) {
          return jsonResponse({ error: 'Данные по этому коду не найдены' }, 404);
        }
        return new Response(stored, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (request.method === 'PUT' || request.method === 'POST') {
        const rawBody = await request.text();
        if (rawBody.length > 262144) {
          return jsonResponse({ error: 'Размер данных превышает 256 КБ' }, 413);
        }
        let parsed: { key?: string; state?: { cards?: unknown[]; rules?: unknown[] } };
        try {
          parsed = JSON.parse(rawBody);
        } catch {
          return jsonResponse({ error: 'Некорректный JSON' }, 400);
        }

        const rawKey = typeof parsed.key === 'string' ? parsed.key.trim() : '';
        if (rawKey.length < 8) {
          return jsonResponse({ error: 'Код синхронизации должен быть от 8 символов' }, 400);
        }
        if (
          !parsed.state ||
          !Array.isArray(parsed.state.cards) ||
          !Array.isArray(parsed.state.rules)
        ) {
          return jsonResponse({ error: 'Неверная структура данных' }, 400);
        }

        const kvKey = await hashSyncKey(rawKey);
        const updatedAt = new Date().toISOString();
        const record = JSON.stringify({ updatedAt, state: parsed.state });
        await env.CASHBACK_SYNC.put(kvKey, record);
        return jsonResponse({ ok: true, updatedAt }, 200);
      }

      return jsonResponse({ error: 'Method Not Allowed' }, 405);
    }

    return env.ASSETS.fetch(request);
  },
};
