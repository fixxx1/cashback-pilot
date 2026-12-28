import { CATEGORY_PRESETS, MERCHANT_PRESETS } from '../data/catalog';
import { CategoryPreset, MerchantPreset, PaymentMethodRule } from '../types';
import { normalizeText } from './matcher';

export interface ParsedCategoryCandidate {
  id: string;
  rawText: string;
  categoryId: string;
  categoryName: string;
  ratePercent: number;
  mccCodes: string[];
  keywords: string[];
  matchedPreset: CategoryPreset | null;
  paymentMethod: PaymentMethodRule;
  isPartner: boolean;
  selected: boolean;
}

const NOISE_WORDS = [
  'выбрать',
  'выбрано',
  'категории',
  'кэшбэк',
  'кешбэк',
  'месяц',
  'осталось',
  'руб',
  'подробнее',
  'условия',
  'лимит',
  'начислим',
  'подтвердить',
  'перейти',
  'свои плюсы',
  'выгода в январе',
  'больше кешбэка',
  'больше кэшбэка',
  'до',
];

const SUBTEXT_SKIP_PATTERNS = [
  'альфа смарт',
  'для зарплатных',
  'дополняет кэшбэк',
  'только в приложении',
  'только по карте',
  'при оплате',
  'подтвердить',
  'условия программ',
  'налогов',
  'вычет',
  'всего можно получить',
];

function matchMerchantPreset(phrase: string): MerchantPreset | null {
  const norm = normalizeText(phrase);
  if (!norm || norm.length < 3) return null;

  // Never confuse an exact standard category name (e.g. "Супермаркеты") with a partial merchant alias ("маркет")
  if (CATEGORY_PRESETS.some((cat) => normalizeText(cat.name) === norm)) {
    return null;
  }

  const words = norm.split(' ');
  for (const m of MERCHANT_PRESETS) {
    const names = [m.name, ...m.aliases].map(normalizeText);
    if (
      names.some(
        (n) =>
          n === norm ||
          (n.length >= 4 && words.includes(n)) ||
          (n.includes(' ') && norm.includes(n))
      )
    ) {
      return m;
    }
  }
  return null;
}

function matchCategoryPreset(phrase: string): CategoryPreset | null {
  const norm = normalizeText(phrase);
  if (!norm || norm.length < 2) return null;

  let bestMatch: CategoryPreset | null = null;
  let bestScore = 0;

  for (const cat of CATEGORY_PRESETS) {
    const candidates = [cat.name, ...cat.aliases].map(normalizeText);
    for (const c of candidates) {
      if (norm === c) return cat;
      if (norm.includes(c) && c.length > bestScore) {
        bestScore = c.length;
        bestMatch = cat;
      } else if (c.includes(norm) && norm.length >= 4 && norm.length > bestScore) {
        bestScore = norm.length;
        bestMatch = cat;
      }
    }
  }
  return bestMatch;
}

function cleanCategoryTitle(raw: string): string {
  let s = raw
    .replace(/\s+[7л/|\\]\s*[@©®#]+\s*\d{1,2}(?:[.,]\d{1,2})?\s*%.*$/u, '')
    .replace(/\s*[@©®#]*\s*\d{1,2}(?:[.,]\d{1,2})?\s*%.*$/u, '')
    .replace(/\d{1,2}(?:[.,]\d{1,2})?\s*%/g, '')
    .replace(/[®©™«»„“”•·|—–_@#*+=<>[\]{}()\\/`~№]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (let pass = 0; pass < 3; pass++) {
    const next = s
      .replace(/^(?:\d+|[a-zа-яё]?[$€₽\d]+|[ФГЕАДБРЖЗЙЛМНПТХЦЧШЩЭЮЯфгеадбржзйлмнптхцчшщэюя])\s+(?=[А-ЯЁA-Z])/u, '')
      .replace(/^[^\p{L}\p{N}]+\s*/u, '')
      .trim();
    if (next === s) break;
    s = next;
  }

  s = s.replace(/\s+(?:л|\/|\\)$/iu, '').trim();
  return s;
}

export function parseBankCashbackText(text: string): ParsedCategoryCandidate[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const results: ParsedCategoryCandidate[] = [];
  const seenKeys = new Set<string>();
  let inPartnersSection = false;

  const pushCandidate = (titleRaw: string, rate: number, rawSource: string) => {
    if (rate <= 0 || rate > 100) return;
    const cleaned = cleanCategoryTitle(titleRaw);
    if (!cleaned || cleaned.length < 3) return;
    if (!/[\p{L}]{3,}/u.test(cleaned)) return;

    const norm = normalizeText(cleaned);
    if (!norm || NOISE_WORDS.some((w) => norm === w)) return;
    if (SUBTEXT_SKIP_PATTERNS.some((p) => norm.includes(p))) return;

    const merchantMatch = matchMerchantPreset(cleaned);
    const preset = matchCategoryPreset(cleaned);

    // If inside partners section, or matches a concrete brand/store, or didn't match a standard category
    const isPartner = Boolean(
      inPartnersSection || merchantMatch || (!preset && cleaned.length >= 3)
    );

    const slug = norm.replace(/\s+/g, '_');
    const categoryId = isPartner
      ? `partner_${slug}`
      : preset
      ? preset.id
      : `custom_${slug}`;
    const categoryName = isPartner ? cleaned : preset ? preset.name : cleaned;

    const keywords = isPartner
      ? Array.from(
          new Set(
            [
              cleaned,
              ...(merchantMatch ? [merchantMatch.name, ...merchantMatch.aliases] : []),
            ].filter(Boolean)
          )
        )
      : preset
      ? preset.aliases.slice(0, 4)
      : [];

    const dedupKey = `${categoryId}:${rate}`;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);

    results.push({
      id: `ocr-${results.length}-${Date.now()}`,
      rawText: rawSource,
      categoryId,
      categoryName,
      ratePercent: rate,
      mccCodes: isPartner ? (merchantMatch?.mccCodes ?? []) : preset ? preset.mccCodes : [],
      keywords,
      matchedPreset: isPartner ? null : preset,
      paymentMethod: 'any',
      isPartner,
      selected: true,
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const normLine = normalizeText(line);

    if (/^\d{1,2}:\d{2}\b/.test(line) && !/\d+%/.test(line)) {
      continue;
    }

    // Track partner vs category section headers in bank screenshots
    if (!/\d+\s*%/.test(line)) {
      if (
        normLine.includes('у партнеров') ||
        normLine.includes('партнеры') ||
        normLine.includes('в городе') ||
        normLine.includes('кэшбэк дня')
      ) {
        inPartnersSection = true;
        continue;
      }
      if (
        normLine.includes('при оплате онлайн') ||
        normLine.includes('выгода в') ||
        normLine.includes('категории на') ||
        normLine.includes('свои плюсы')
      ) {
        inPartnersSection = false;
      }
    }

    if (results.length > 0 && !/\d+\s*%/.test(line)) {
      if (normLine.includes('только в приложении')) {
        results[results.length - 1].paymentMethod = 'bank_app';
        continue;
      }
      if (normLine.includes('без сбп') || normLine.includes('только картой')) {
        results[results.length - 1].paymentMethod = 'card_nfc';
        continue;
      }
    }

    const pctMatch =
      line.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/) ??
      line.match(/\s(\d{1,2})\s*\*\s*$/);

    if (pctMatch) {
      const rate = parseFloat(pctMatch[1].replace(',', '.'));
      const restOfLine = cleanCategoryTitle(line);

      if (restOfLine.length >= 3 && !/^\d+$/.test(restOfLine)) {
        pushCandidate(restOfLine, rate, line);
        continue;
      }

      const nextLine = lines[i + 1];
      const prevLine = lines[i - 1];
      if (nextLine && !/\d+\s*%/.test(nextLine) && cleanCategoryTitle(nextLine).length >= 3) {
        pushCandidate(nextLine, rate, `${line} ${nextLine}`);
        i++;
        continue;
      }
      if (prevLine && !/\d+\s*%/.test(prevLine) && cleanCategoryTitle(prevLine).length >= 3) {
        pushCandidate(prevLine, rate, `${prevLine} ${line}`);
        continue;
      }
    }
  }

  return results;
}

async function loadImageForCanvas(file: File | Blob): Promise<{
  width: number;
  height: number;
  drawRegion: (
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dw: number,
    dh: number
  ) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawRegion: (ctx, sx, sy, sw, sh, dw, dh) =>
        ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh),
      cleanup: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = url;
  });
  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    drawRegion: (ctx, sx, sy, sw, sh, dw, dh) =>
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh),
    cleanup: () => URL.revokeObjectURL(url),
  };
}

function detectDarkThemeFromCanvas(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const data = ctx.getImageData(0, 0, w, h).data;
  let lumSum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 32) {
    lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    count++;
  }
  return count > 0 && lumSum / count < 128;
}

export async function preprocessImageForOcr(file: File | Blob): Promise<Blob[]> {
  const source = await loadImageForCanvas(file);
  try {
    const scale =
      source.width < 700
        ? Math.min(4, Math.max(2.5, 1500 / Math.max(1, source.width)))
        : source.width < 1200
        ? Math.min(2.2, 1800 / source.width)
        : 1.2;

    const isTall = source.height > source.width * 2.1;
    const sliceHeightSrc = isTall ? Math.round(source.width * 1.65) : source.height;
    const overlapSrc = isTall ? Math.round(source.width * 0.35) : 0;

    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = Math.min(400, source.width);
    probeCanvas.height = Math.min(400, source.height);
    const probeCtx = probeCanvas.getContext('2d');
    let isDarkTheme = false;
    if (probeCtx) {
      source.drawRegion(
        probeCtx,
        0,
        0,
        source.width,
        Math.min(source.height, source.width),
        probeCanvas.width,
        probeCanvas.height
      );
      isDarkTheme = detectDarkThemeFromCanvas(probeCtx, probeCanvas.width, probeCanvas.height);
    }

    const blobs: Blob[] = [];
    const step = Math.max(100, sliceHeightSrc - overlapSrc);

    for (let sy = 0; sy < source.height; sy += step) {
      const sh = Math.min(sliceHeightSrc, source.height - sy);
      if (sh < 60 && blobs.length > 0) break;

      const targetW = Math.min(2200, Math.round(source.width * scale));
      const targetH = Math.min(3400, Math.round((sh / Math.max(1, source.width)) * targetW));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      source.drawRegion(ctx, 0, sy, source.width, sh, targetW, targetH);

      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        let val: number;
        if (isDarkTheme) {
          const peak = Math.max(r, g, b);
          val = (255 - peak - 128) * 1.55 + 128;
        } else {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          val = (lum - 128) * 1.35 + 128;
        }

        if (val > 222) val = 255;
        if (val < 0) val = 0;

        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = 255;
      }
      ctx.putImageData(imageData, 0, 0);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob) blobs.push(blob);

      if (sy + sh >= source.height) break;
    }

    return blobs.length > 0 ? blobs : [file];
  } finally {
    source.cleanup();
  }
}

export async function recognizeCashbackFromImage(
  file: File | Blob,
  onProgress?: (status: string, progress: number) => void,
  options?: { includeEnglish?: boolean }
): Promise<{ rawText: string; candidates: ParsedCategoryCandidate[] }> {
  onProgress?.('Подготовка и нарезка скриншота...', 0.08);
  const slices = await preprocessImageForOcr(file);

  const { createWorker, PSM } = await import('tesseract.js');
  const lang = options?.includeEnglish ? 'rus+eng' : 'rus';

  onProgress?.('Загрузка OCR-модели...', 0.2);
  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      if (m.status === 'loading language traineddata') {
        onProgress?.('Загрузка словаря OCR...', 0.2 + (m.progress || 0) * 0.25);
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1',
    });

    const texts: string[] = [];
    for (let idx = 0; idx < slices.length; idx++) {
      onProgress?.(
        slices.length > 1
          ? `Чтение фрагмента ${idx + 1} из ${slices.length}...`
          : 'Чтение категорий со скриншота...',
        0.45 + ((idx + 0.5) / slices.length) * 0.5
      );
      const res = await worker.recognize(slices[idx]);
      if (res.data.text) {
        texts.push(res.data.text);
      }
    }

    const rawText = texts.join('\n');
    const candidates = parseBankCashbackText(rawText);
    return { rawText, candidates };
  } finally {
    await worker.terminate();
  }
}
