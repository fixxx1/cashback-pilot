import LZString from 'lz-string';
import QRCode from 'qrcode';
import { AppState } from '../types';
import { normalizeLoadedState } from './storage';

export function buildCompactTransferPayload(state: AppState, includePurchases: boolean): string {
  const minimal: Partial<AppState> = {
    version: 2,
    cards: state.cards,
    rules: state.rules,
    customMerchants: state.customMerchants,
    purchases: includePurchases ? state.purchases : [],
    settings: state.settings,
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(minimal));
}

export function decodeStateFromSyncParam(param: string): AppState | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(param);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.cards) || !Array.isArray(parsed.rules)) {
      return null;
    }
    return normalizeLoadedState(parsed);
  } catch {
    return null;
  }
}

export async function generateQrCodeDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 280,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export function generateSyncCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) out += '-';
    out += alphabet[bytes[i] % alphabet.length];
  }
  return `CP-${out}`;
}

export async function pushStateToCloud(
  syncCode: string,
  state: AppState
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch('/api/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: syncCode.trim(), state }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      updatedAt?: string;
      error?: string;
    };
    if (res.status === 404 || res.status === 405) {
      return {
        ok: false,
        error: 'Облачная синхронизация на статическом хостинге (GitHub Pages) недоступна. Используйте вкладку «По QR-коду» или Экспорт JSON.',
      };
    }
    if (!res.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, updatedAt: data.updatedAt };
  } catch {
    return {
      ok: false,
      error: 'Облако недоступно (нет сети или локальный сервер запущен без Worker API).',
    };
  }
}

export async function pullStateFromCloud(
  syncCode: string
): Promise<{ ok: boolean; state?: AppState; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch(`/api/sync?key=${encodeURIComponent(syncCode.trim())}`);
    const data = (await res.json().catch(() => ({}))) as {
      state?: Partial<AppState>;
      updatedAt?: string;
      error?: string;
    };
    if (res.status === 405 || (res.status === 404 && !data.error)) {
      return {
        ok: false,
        error: 'Облачная синхронизация на статическом хостинге (GitHub Pages) недоступна. Используйте вкладку «По QR-коду» или Экспорт JSON.',
      };
    }
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      state: normalizeLoadedState(data.state),
      updatedAt: data.updatedAt,
    };
  } catch {
    return {
      ok: false,
      error: 'Облако недоступно (нет сети или локальный сервер запущен без Worker API).',
    };
  }
}
