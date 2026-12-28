import { AppState, BankCard, CategoryRule } from '../types';

const STORAGE_KEY = 'cashback_pilot_state_v1';

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

export function getNextMonthReminderStatus(activeMonthKey: string, now: Date = new Date()): {
  needsNewMonthUpdate: boolean;
  isEndOfMonthSoon: boolean;
  currentMonthKey: string;
  daysLeftInMonth: number;
} {
  const currentMonthKey = getCurrentMonthKey(now);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeftInMonth = lastDay - now.getDate();

  return {
    needsNewMonthUpdate: activeMonthKey !== currentMonthKey,
    isEndOfMonthSoon: daysLeftInMonth <= 3,
    currentMonthKey,
    daysLeftInMonth,
  };
}

export function createEmptyState(theme?: AppState['settings']['theme']): AppState {
  return {
    version: 2,
    cards: [],
    rules: [],
    purchases: [],
    customMerchants: [],
    settings: {
      activeMonthKey: getCurrentMonthKey(),
      reminderEnabled: false,
      theme: theme ?? 'dark',
    },
  };
}

export function normalizeLoadedState(parsed: Partial<AppState>): AppState {
  const cards: BankCard[] = (parsed.cards ?? []).map((c) => ({
    ...c,
    pointValue: typeof c.pointValue === 'number' && c.pointValue > 0 ? c.pointValue : 1,
    roundingMode: c.roundingMode ?? 'exact',
    pickLimit: typeof c.pickLimit === 'number' && c.pickLimit > 0 ? c.pickLimit : 4,
  }));

  const rules: CategoryRule[] = (parsed.rules ?? []).map((r) => ({
    ...r,
    paymentMethod: r.paymentMethod ?? 'any',
    expiresAt: r.expiresAt ?? null,
  }));

  return {
    version: 2,
    cards,
    rules,
    purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    customMerchants: Array.isArray(parsed.customMerchants) ? parsed.customMerchants : [],
    settings: parsed.settings?.activeMonthKey
      ? {
          ...parsed.settings,
          theme: parsed.settings.theme ?? 'dark',
        }
      : { activeMonthKey: getCurrentMonthKey(), reminderEnabled: false, theme: 'dark' },
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.cards) || !Array.isArray(parsed.rules)) {
      return createEmptyState();
    }
    return normalizeLoadedState(parsed);
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Ошибка сохранения данных:', err);
  }
}

export function generateIcsReminder(): string {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 10, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dtStart = `${nextMonth.getFullYear()}${pad(nextMonth.getMonth() + 1)}${pad(nextMonth.getDate())}T100000`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CashbackPilot//RU',
    'BEGIN:VEVENT',
    `UID:cashback-monthly-reset-${dtStart}@cashbackpilot`,
    `DTSTART:${dtStart}`,
    'RRULE:FREQ=MONTHLY;BYMONTHDAY=1',
    'SUMMARY:Выбрать категории кэшбэка в банках',
    'DESCRIPTION:Откройте банковские приложения (Т-Банк, Сбер, Альфа, ВТБ, Ozon, Я.Пэй) и обновите категории в Кэшбэк-Штурмане.',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Пора выбрать категории кэшбэка на новый месяц!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
