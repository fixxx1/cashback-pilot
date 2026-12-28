import {
  CATEGORY_PRESETS,
  MCC_DESCRIPTIONS,
  MERCHANT_PRESETS,
  getCategoryById,
} from '../data/catalog';
import {
  BankCard,
  CardRecommendation,
  CategoryPreset,
  CategoryRule,
  CheatSheetItem,
  CustomMerchant,
  MerchantPreset,
  PurchaseRecord,
  RoundingMode,
} from '../types';
import { getTodayDateISO } from './storage';

export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isPartnerRule(rule: CategoryRule): boolean {
  return Boolean(
    rule.isPartner ||
      rule.categoryId.startsWith('partner_') ||
      rule.categoryId.startsWith('custom_')
  );
}

export function calculateCashbackAmount(
  amountRub: number,
  ratePercent: number,
  roundingMode: RoundingMode
): number {
  if (amountRub <= 0 || ratePercent <= 0) return 0;
  if (roundingMode === 'floor_100') {
    const base = Math.floor(amountRub / 100) * 100;
    return Math.floor((base * ratePercent) / 100);
  }
  const exact = (amountRub * ratePercent) / 100;
  if (roundingMode === 'floor_rub') {
    return Math.floor(exact);
  }
  return Math.round(exact * 100) / 100;
}

export function isRuleExpired(rule: CategoryRule, todayISO: string = getTodayDateISO()): boolean {
  if (!rule.expiresAt) return false;
  return rule.expiresAt < todayISO;
}

export interface SearchResolution {
  query: string;
  detectedMcc: string | null;
  mccDescription: string | null;
  matchedMerchants: MerchantPreset[];
  matchedCategories: CategoryPreset[];
  primaryCategory: CategoryPreset | null;
  tip: string | null;
}

export function resolveQuery(
  rawQuery: string,
  customMerchants: CustomMerchant[]
): SearchResolution {
  const q = normalizeText(rawQuery);
  const mccMatch = rawQuery.match(/\b(\d{4})\b/);
  const detectedMcc = mccMatch ? mccMatch[1] : null;
  const mccDescription = detectedMcc ? MCC_DESCRIPTIONS[detectedMcc] ?? null : null;

  if (!q && !detectedMcc) {
    return {
      query: rawQuery,
      detectedMcc: null,
      mccDescription: null,
      matchedMerchants: [],
      matchedCategories: [],
      primaryCategory: null,
      tip: null,
    };
  }

  const allMerchants: MerchantPreset[] = [
    ...customMerchants.map((cm) => ({
      id: cm.id,
      name: cm.name,
      categoryId: cm.categoryId,
      mccCodes: cm.mcc ? [cm.mcc] : [],
      aliases: [],
      tip: 'Пользовательский магазин',
    })),
    ...MERCHANT_PRESETS,
  ];

  const merchantsMatchedByName =
    q && !/^\d{4}$/.test(q)
      ? allMerchants.filter((m) => {
          const hay = [m.name, ...m.aliases].map(normalizeText);
          return hay.some((item) => item.includes(q) || q.includes(item));
        })
      : [];

  const matchedMerchants = [...merchantsMatchedByName];
  const matchedCategoryIds = new Set<string>();
  const matchedCategories: CategoryPreset[] = [];

  const addCat = (cat: CategoryPreset | undefined) => {
    if (cat && !matchedCategoryIds.has(cat.id)) {
      matchedCategoryIds.add(cat.id);
      matchedCategories.push(cat);
    }
  };

  if (detectedMcc) {
    for (const cat of CATEGORY_PRESETS) {
      if (cat.mccCodes.includes(detectedMcc)) {
        addCat(cat);
      }
    }
    for (const m of allMerchants) {
      if (m.mccCodes.includes(detectedMcc) && !matchedMerchants.some((x) => x.id === m.id)) {
        matchedMerchants.push(m);
      }
    }
  }

  for (const m of merchantsMatchedByName) {
    if (!detectedMcc || m.mccCodes.includes(detectedMcc)) {
      addCat(getCategoryById(m.categoryId));
    }
  }

  if (q) {
    for (const cat of CATEGORY_PRESETS) {
      const words = [cat.name, ...cat.aliases, ...cat.mccCodes].map(normalizeText);
      if (words.some((w) => w.includes(q) || (w.length >= 3 && q.includes(w)))) {
        addCat(cat);
      }
    }
  }

  const primaryCategory = matchedCategories[0] ?? null;
  const tip =
    matchedMerchants.find((m) => m.tip)?.tip ??
    (detectedMcc && !mccDescription
      ? `MCC ${detectedMcc} не найден в базовом списке, проверьте совпадение по категории.`
      : null);

  return {
    query: rawQuery,
    detectedMcc,
    mccDescription,
    matchedMerchants,
    matchedCategories,
    primaryCategory,
    tip,
  };
}

export function getCardEarnedInMonth(
  card: BankCard,
  purchases: PurchaseRecord[],
  monthKey: string
): number {
  const fromPurchases = purchases
    .filter((p) => p.cardId === card.id && p.monthKey === monthKey)
    .reduce((sum, p) => sum + p.cashbackRub, 0);
  return Math.round((card.manualEarnedRub + fromPurchases) * 100) / 100;
}

export function getRuleEarnedInMonth(
  rule: CategoryRule,
  purchases: PurchaseRecord[],
  monthKey: string
): number {
  const sum = purchases
    .filter(
      (p) =>
        p.cardId === rule.cardId &&
        p.monthKey === monthKey &&
        p.categoryId === rule.categoryId
    )
    .reduce((acc, p) => acc + p.cashbackRub, 0);
  return Math.round(sum * 100) / 100;
}

function partnerRuleMatchScore(
  rule: CategoryRule,
  normQuery: string,
  matchedMerchantTerms: string[]
): number {
  const ruleTerms = [rule.categoryName, ...rule.keywords]
    .map(normalizeText)
    .filter((t) => t.length >= 2);
  if (ruleTerms.length === 0) return 0;

  const searchTerms = [normQuery, ...matchedMerchantTerms].filter((t) => t.length >= 2);
  if (searchTerms.length === 0) return 0;

  let best = 0;
  for (const rt of ruleTerms) {
    for (const st of searchTerms) {
      if (rt === st) best = Math.max(best, 3);
      else if (rt.includes(st) && st.length >= 3) best = Math.max(best, 2);
      else if (st.includes(rt) && rt.length >= 3) best = Math.max(best, 2);
    }
  }
  return best;
}

export function rankCardsForPurchase(params: {
  cards: BankCard[];
  rules: CategoryRule[];
  purchases: PurchaseRecord[];
  customMerchants: CustomMerchant[];
  activeMonthKey: string;
  query: string;
  selectedCategoryId?: string | null;
  amountRub: number;
}): {
  resolution: SearchResolution;
  recommendations: CardRecommendation[];
} {
  const {
    cards,
    rules,
    purchases,
    customMerchants,
    activeMonthKey,
    query,
    selectedCategoryId,
    amountRub,
  } = params;

  const todayISO = getTodayDateISO();
  const resolution = resolveQuery(query, customMerchants);
  const targetCategoryIds = new Set<string>(
    selectedCategoryId
      ? [selectedCategoryId]
      : resolution.matchedCategories.map((c) => c.id)
  );
  const targetMccs = new Set<string>(
    [
      ...(resolution.detectedMcc ? [resolution.detectedMcc] : []),
      ...resolution.matchedMerchants.flatMap((m) => m.mccCodes),
    ].filter(Boolean)
  );
  const normQuery = normalizeText(query);
  const matchedMerchantTerms = resolution.matchedMerchants.flatMap((m) =>
    [m.name, ...m.aliases].map(normalizeText)
  );

  const recommendations: CardRecommendation[] = cards
    .filter((c) => c.isActive)
    .map((card) => {
      const cardRules = rules.filter((r) => r.cardId === card.id && !isRuleExpired(r, todayISO));
      const earnedThisMonthRub = getCardEarnedInMonth(card, purchases, activeMonthKey);

      const remainingMonthlyLimitRub =
        card.monthlyLimitRub !== null
          ? Math.max(0, Math.round((card.monthlyLimitRub - earnedThisMonthRub) * 100) / 100)
          : null;

      let bestRule: CategoryRule | null = null;
      let matchType: CardRecommendation['matchType'] = 'base_rate';
      let matchReason = `Базовый кэшбэк на все покупки (${card.baseRatePercent}%)`;

      const hasSearchTarget =
        Boolean(selectedCategoryId) || normQuery.length > 0 || targetMccs.size > 0;

      if (!hasSearchTarget) {
        const topRule = [...cardRules].sort((a, b) => b.ratePercent - a.ratePercent)[0] ?? null;
        if (topRule && topRule.ratePercent > card.baseRatePercent) {
          bestRule = topRule;
          matchType = 'exact_category';
          matchReason = isPartnerRule(topRule)
            ? `Макс. партнёр: ${topRule.categoryName}`
            : `Макс. категория: ${topRule.categoryName}`;
        }
      } else {
        interface RuleCandidate {
          rule: CategoryRule;
          type: CardRecommendation['matchType'];
          reason: string;
          specificity: number;
        }
        const candidates: RuleCandidate[] = [];

        for (const r of cardRules) {
          if (r.categoryId === 'all') continue;

          if (isPartnerRule(r)) {
            // Partner rules match by explicit selected categoryId OR by store/keyword name
            if (selectedCategoryId && r.categoryId === selectedCategoryId) {
              candidates.push({
                rule: r,
                type: 'exact_category',
                reason: `Партнёр «${r.categoryName}»`,
                specificity: 4,
              });
            } else {
              const pScore = partnerRuleMatchScore(r, normQuery, matchedMerchantTerms);
              if (pScore > 0) {
                candidates.push({
                  rule: r,
                  type: 'keyword_match',
                  reason: `Партнёр «${r.categoryName}»`,
                  specificity: 3 + pScore,
                });
              }
            }
            continue;
          }

          // Standard category rules
          if (targetCategoryIds.has(r.categoryId)) {
            candidates.push({
              rule: r,
              type: 'exact_category',
              reason: `Категория «${r.categoryName}»`,
              specificity: 3,
            });
          } else if (r.mccCodes.some((code) => targetMccs.has(code))) {
            candidates.push({
              rule: r,
              type: 'mcc_match',
              reason: `По MCC (${r.categoryName})`,
              specificity: 2,
            });
          } else if (normQuery.length >= 2) {
            const hay = [r.categoryName, ...r.keywords, r.note ?? ''].map(normalizeText);
            if (hay.some((w) => w.includes(normQuery) || (w.length >= 3 && normQuery.includes(w)))) {
              candidates.push({
                rule: r,
                type: 'keyword_match',
                reason: `Совпадение: ${r.categoryName}`,
                specificity: 1,
              });
            }
          }
        }

        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            if (b.rule.ratePercent !== a.rule.ratePercent) {
              return b.rule.ratePercent - a.rule.ratePercent;
            }
            return b.specificity - a.specificity;
          });
          bestRule = candidates[0].rule;
          matchType = candidates[0].type;
          matchReason = candidates[0].reason;
        } else {
          const allRule = cardRules.find((r) => r.categoryId === 'all');
          if (allRule && allRule.ratePercent >= card.baseRatePercent) {
            bestRule = allRule;
            matchType = 'base_rate';
            matchReason = `Категория «На все покупки» (${allRule.ratePercent}%)`;
          }
        }
      }

      const effectiveRatePercent = bestRule
        ? Math.max(bestRule.ratePercent, card.baseRatePercent)
        : card.baseRatePercent;

      let remainingCategoryLimitRub: number | null = null;
      if (bestRule && bestRule.categoryLimitRub !== null) {
        const catEarned = getRuleEarnedInMonth(bestRule, purchases, activeMonthKey);
        remainingCategoryLimitRub = Math.max(
          0,
          Math.round((bestRule.categoryLimitRub - catEarned) * 100) / 100
        );
      }

      const rawCashback =
        amountRub > 0
          ? calculateCashbackAmount(amountRub, effectiveRatePercent, card.roundingMode)
          : 0;

      let cap = Infinity;
      if (remainingMonthlyLimitRub !== null) cap = Math.min(cap, remainingMonthlyLimitRub);
      if (remainingCategoryLimitRub !== null) cap = Math.min(cap, remainingCategoryLimitRub);

      const cappedCashbackRub =
        amountRub > 0
          ? cap === Infinity
            ? rawCashback
            : Math.min(rawCashback, cap)
          : 0;

      const pointValue = card.pointValue || 1;
      const effectiveValueRub = Math.round(cappedCashbackRub * pointValue * 100) / 100;

      const isLimitExhausted =
        (remainingMonthlyLimitRub !== null && remainingMonthlyLimitRub <= 0) ||
        (remainingCategoryLimitRub !== null && remainingCategoryLimitRub <= 0);

      const isNearLimit =
        !isLimitExhausted &&
        card.monthlyLimitRub !== null &&
        card.monthlyLimitRub > 0 &&
        earnedThisMonthRub / card.monthlyLimitRub >= 0.8;

      const weightedRate = effectiveRatePercent * pointValue;
      const primaryMetric = amountRub > 0 ? effectiveValueRub : weightedRate;
      const score =
        (isLimitExhausted ? -100000 : 0) +
        primaryMetric * 1000 +
        weightedRate * 10 +
        (bestRule && isPartnerRule(bestRule) ? 5 : matchType === 'exact_category' ? 3 : matchType === 'mcc_match' ? 2 : 0);

      return {
        card,
        matchedRule: bestRule,
        effectiveRatePercent,
        matchType,
        matchReason,
        earnedThisMonthRub,
        remainingMonthlyLimitRub,
        remainingCategoryLimitRub,
        estimatedCashbackRub: rawCashback,
        cappedCashbackRub,
        effectiveValueRub,
        isLimitExhausted,
        isNearLimit,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);

  if (amountRub > 0 && recommendations.length >= 2 && !recommendations[0].isLimitExhausted) {
    const winner = recommendations[0];
    const cappedHigherRate = recommendations.find(
      (r, idx) =>
        idx > 0 &&
        !r.isLimitExhausted &&
        r.effectiveRatePercent > winner.effectiveRatePercent &&
        r.cappedCashbackRub < r.estimatedCashbackRub
    );
    if (cappedHigherRate) {
      winner.limitedByCapWinnerNote = `Выгоднее по сумме: у ${cappedHigherRate.card.bankName} (${cappedHigherRate.effectiveRatePercent}%) осталось мало лимита`;
    }
  }

  return { resolution, recommendations };
}

export function getQuickCheatSheet(
  cards: BankCard[],
  rules: CategoryRule[],
  purchases: PurchaseRecord[],
  activeMonthKey: string
): CheatSheetItem[] {
  const activeCards = cards.filter((c) => c.isActive);
  if (activeCards.length === 0) return [];

  const todayISO = getTodayDateISO();
  const validRules = rules.filter(
    (r) => activeCards.some((c) => c.id === r.cardId) && !isRuleExpired(r, todayISO)
  );

  const categoryIds = new Set<string>(validRules.map((r) => r.categoryId));
  categoryIds.add('all');

  const items: CheatSheetItem[] = [];

  for (const catId of categoryIds) {
    const preset = getCategoryById(catId);
    const { recommendations } = rankCardsForPurchase({
      cards: activeCards,
      rules: validRules,
      purchases,
      customMerchants: [],
      activeMonthKey,
      query: '',
      selectedCategoryId: catId,
      amountRub: 0,
    });

    const top = recommendations[0];
    if (!top) continue;
    if (catId !== 'all' && !top.matchedRule) continue;

    const partner = top.matchedRule ? isPartnerRule(top.matchedRule) : false;

    items.push({
      categoryId: catId,
      categoryName: top.matchedRule?.categoryName ?? preset?.name ?? 'На все покупки',
      icon: partner ? '🤝' : preset?.icon ?? '📌',
      bestCard: top.card,
      ratePercent: top.effectiveRatePercent,
      paymentMethod: top.matchedRule?.paymentMethod ?? 'any',
      isExhausted: top.isLimitExhausted,
      isPartner: partner,
    });
  }

  return items.sort((a, b) => {
    if (a.isExhausted !== b.isExhausted) return a.isExhausted ? 1 : -1;
    if (a.categoryId === 'all' && b.categoryId !== 'all') return 1;
    if (b.categoryId === 'all' && a.categoryId !== 'all') return -1;
    return b.ratePercent - a.ratePercent;
  });
}
