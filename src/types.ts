export type RoundingMode = 'exact' | 'floor_rub' | 'floor_100';

export type PaymentMethodRule = 'any' | 'card_nfc' | 'bank_app' | 'qr_sbp';

export type ThemeMode = 'dark' | 'light' | 'system' | 'liquid-glass';

export interface BankPreset {
  id: string;
  name: string;
  shortName: string;
  color: string;
  accentColor: string;
  textColor: string;
  defaultLimitRub: number | null;
  defaultBaseRate: number;
  resetDay: number;
  defaultRoundingMode: RoundingMode;
  defaultPointValue: number;
}

export interface CategoryPreset {
  id: string;
  name: string;
  icon: string;
  mccCodes: string[];
  aliases: string[];
  description: string;
  defaultMonthlySpendRub?: number;
}

export interface MerchantPreset {
  id: string;
  name: string;
  categoryId: string;
  mccCodes: string[];
  aliases: string[];
  tip?: string;
}

export interface BankCard {
  id: string;
  bankId: string;
  bankName: string;
  cardName: string;
  color: string;
  accentColor: string;
  textColor: string;
  monthlyLimitRub: number | null;
  baseRatePercent: number;
  isActive: boolean;
  resetDay: number;
  manualEarnedRub: number;
  pointValue: number;
  roundingMode: RoundingMode;
  pickLimit?: number;
  notes?: string;
}

export interface CategoryRule {
  id: string;
  cardId: string;
  categoryId: string;
  categoryName: string;
  ratePercent: number;
  categoryLimitRub: number | null;
  mccCodes: string[];
  keywords: string[];
  isPermanent?: boolean;
  isPartner?: boolean;
  paymentMethod?: PaymentMethodRule;
  expiresAt?: string | null;
  note?: string;
}

export interface PurchaseRecord {
  id: string;
  dateISO: string;
  monthKey: string;
  cardId: string;
  categoryId: string;
  categoryName: string;
  merchantName: string;
  amountRub: number;
  ratePercent: number;
  cashbackRub: number;
  note?: string;
}

export interface CustomMerchant {
  id: string;
  name: string;
  categoryId: string;
  mcc?: string;
}

export interface AppSettings {
  activeMonthKey: string;
  reminderEnabled: boolean;
  lastReminderDismissedMonth?: string;
  syncCode?: string;
  lastCloudSyncAt?: string;
  theme?: ThemeMode;
}

export interface AppState {
  version: number;
  cards: BankCard[];
  rules: CategoryRule[];
  purchases: PurchaseRecord[];
  customMerchants: CustomMerchant[];
  settings: AppSettings;
}

export interface CardRecommendation {
  card: BankCard;
  matchedRule: CategoryRule | null;
  effectiveRatePercent: number;
  matchType: 'exact_category' | 'mcc_match' | 'keyword_match' | 'base_rate';
  matchReason: string;
  earnedThisMonthRub: number;
  remainingMonthlyLimitRub: number | null;
  remainingCategoryLimitRub: number | null;
  estimatedCashbackRub: number;
  cappedCashbackRub: number;
  effectiveValueRub: number;
  isLimitExhausted: boolean;
  isNearLimit: boolean;
  limitedByCapWinnerNote?: string;
  score: number;
}

export interface CheatSheetItem {
  categoryId: string;
  categoryName: string;
  icon: string;
  bestCard: BankCard;
  ratePercent: number;
  paymentMethod: PaymentMethodRule;
  isExhausted: boolean;
  isPartner?: boolean;
}

export interface OptimizerOffer {
  id: string;
  cardId: string;
  categoryId: string;
  categoryName: string;
  ratePercent: number;
  paymentMethod: PaymentMethodRule;
  mccCodes: string[];
  keywords: string[];
  isPartner?: boolean;
}
