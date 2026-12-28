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

export function createDemoState(): AppState {
  const monthKey = getCurrentMonthKey();
  return {
    version: 2,
    cards: [
      {
        id: 'card-tbank-demo',
        bankId: 'tbank',
        bankName: 'Т-Банк',
        cardName: 'Black',
        color: '#FFDD2D',
        accentColor: '#333333',
        textColor: '#111827',
        monthlyLimitRub: 3000,
        baseRatePercent: 1,
        isActive: true,
        resetDay: 1,
        manualEarnedRub: 0,
        pointValue: 1,
        roundingMode: 'floor_100',
        pickLimit: 4,
        notes: 'Пример карты — округляет покупки кратно 100 ₽',
      },
      {
        id: 'card-alfa-demo',
        bankId: 'alfa',
        bankName: 'Альфа-Банк',
        cardName: 'Альфа-Карта',
        color: '#EF3124',
        accentColor: '#991B1B',
        textColor: '#FFFFFF',
        monthlyLimitRub: 5000,
        baseRatePercent: 1,
        isActive: true,
        resetDay: 1,
        manualEarnedRub: 0,
        pointValue: 1,
        roundingMode: 'floor_rub',
        pickLimit: 4,
        notes: 'Пример карты — можно удалить или изменить',
      },
      {
        id: 'card-sber-demo',
        bankId: 'sber',
        bankName: 'Сбербанк',
        cardName: 'СберКарта',
        color: '#21A038',
        accentColor: '#0E6B21',
        textColor: '#FFFFFF',
        monthlyLimitRub: 5000,
        baseRatePercent: 0.5,
        isActive: true,
        resetDay: 1,
        manualEarnedRub: 0,
        pointValue: 0.9,
        roundingMode: 'floor_rub',
        pickLimit: 4,
      },
    ],
    rules: [
      {
        id: 'rule-1',
        cardId: 'card-tbank-demo',
        categoryId: 'supermarkets',
        categoryName: 'Супермаркеты',
        ratePercent: 5,
        categoryLimitRub: null,
        mccCodes: ['5411', '5422', '5441', '5451', '5499'],
        keywords: ['продукты', 'пятёрочка', 'магнит', 'перекрёсток', 'вкусвилл'],
        isPermanent: false,
        paymentMethod: 'card_nfc',
      },
      {
        id: 'rule-2',
        cardId: 'card-tbank-demo',
        categoryId: 'taxi',
        categoryName: 'Такси',
        ratePercent: 7,
        categoryLimitRub: null,
        mccCodes: ['4121'],
        keywords: ['яндекс такси', 'uber'],
        isPermanent: false,
        paymentMethod: 'any',
      },
      {
        id: 'rule-3',
        cardId: 'card-alfa-demo',
        categoryId: 'cafes',
        categoryName: 'Кафе и рестораны',
        ratePercent: 5,
        categoryLimitRub: null,
        mccCodes: ['5812', '5813'],
        keywords: ['рестораны', 'кафе', 'кофе'],
        isPermanent: false,
        paymentMethod: 'card_nfc',
      },
      {
        id: 'rule-4',
        cardId: 'card-alfa-demo',
        categoryId: 'pharmacy',
        categoryName: 'Аптеки',
        ratePercent: 7,
        categoryLimitRub: null,
        mccCodes: ['5912', '5122'],
        keywords: ['лекарства', 'аптека'],
        isPermanent: false,
        paymentMethod: 'card_nfc',
      },
      {
        id: 'rule-5',
        cardId: 'card-sber-demo',
        categoryId: 'fuel',
        categoryName: 'АЗС и топливо',
        ratePercent: 5,
        categoryLimitRub: null,
        mccCodes: ['5541', '5542', '5983'],
        keywords: ['бензин', 'заправка', 'азс'],
        isPermanent: false,
        paymentMethod: 'any',
      },
      {
        id: 'rule-6',
        cardId: 'card-sber-demo',
        categoryId: 'fastfood',
        categoryName: 'Фастфуд',
        ratePercent: 5,
        categoryLimitRub: null,
        mccCodes: ['5814'],
        keywords: ['вкусно и точка', 'бургер', 'додо'],
        isPermanent: false,
        paymentMethod: 'any',
      },
    ],
    purchases: [],
    customMerchants: [],
    settings: {
      activeMonthKey: monthKey,
      reminderEnabled: false,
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
      ? parsed.settings
      : { activeMonthKey: getCurrentMonthKey(), reminderEnabled: false },
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDemoState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.cards) || !Array.isArray(parsed.rules)) {
      return createDemoState();
    }
    return normalizeLoadedState(parsed);
  } catch {
    return createDemoState();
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
