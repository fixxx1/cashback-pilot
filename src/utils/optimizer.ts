import { BankCard, OptimizerOffer } from '../types';

export const DEFAULT_MONTHLY_SPEND_BY_CAT: Record<string, number> = {
  supermarkets: 25000,
  marketplaces: 12000,
  fuel: 8000,
  cafes: 6000,
  fastfood: 4000,
  delivery: 5000,
  clothing: 6000,
  home: 6000,
  electronics: 5000,
  taxi: 3500,
  pharmacy: 3000,
  telecom: 3000,
  beauty: 3000,
  transport: 2500,
  entertainment: 2500,
  health: 3000,
  auto: 3000,
  pets: 2500,
  kids: 3000,
  sport: 2500,
  travel: 4000,
  books: 1500,
  flowers: 1500,
  digital: 1500,
  alcohol: 2000,
  education: 2000,
  all: 12000,
};

export interface OptimizedCardPlan {
  cardId: string;
  selectedOfferIds: string[];
  estimatedCashbackRub: number;
}

export interface OptimizationResult {
  totalEstimatedCashbackRub: number;
  selectedOfferIds: Set<string>;
  perCardPlans: OptimizedCardPlan[];
  categoryWinners: {
    categoryId: string;
    categoryName: string;
    spendRub: number;
    card: BankCard;
    ratePercent: number;
    estimatedCashbackRub: number;
  }[];
}

function evaluatePortfolio(
  cards: BankCard[],
  selectedByCard: Map<string, OptimizerOffer[]>,
  spendMap: Record<string, number>
): {
  totalValue: number;
  perCardCashback: Map<string, number>;
  winners: OptimizationResult['categoryWinners'];
} {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const allCategoryIds = new Set<string>();
  for (const list of selectedByCard.values()) {
    for (const o of list) allCategoryIds.add(o.categoryId);
  }
  allCategoryIds.add('all');

  const cardUsedCap = new Map<string, number>();
  for (const c of cards) cardUsedCap.set(c.id, 0);

  // Process highest-rate categories first so tight monthly caps get used on best percentages
  const candidatesPerCategory: {
    categoryId: string;
    categoryName: string;
    spendRub: number;
    bestRate: number;
    options: { card: BankCard; rate: number; effectiveValuePerRub: number }[];
  }[] = [];

  for (const catId of allCategoryIds) {
    const spend = spendMap[catId] ?? 3000;
    const options: { card: BankCard; rate: number; effectiveValuePerRub: number; catName: string }[] = [];

    for (const card of cards) {
      if (!card.isActive) continue;
      const picked = selectedByCard.get(card.id) ?? [];
      const matchingOffer = picked.find((o) => o.categoryId === catId);
      const allOffer = picked.find((o) => o.categoryId === 'all');
      const rate = matchingOffer
        ? Math.max(matchingOffer.ratePercent, card.baseRatePercent)
        : allOffer
        ? Math.max(allOffer.ratePercent, card.baseRatePercent)
        : card.baseRatePercent;

      options.push({
        card,
        rate,
        effectiveValuePerRub: (rate / 100) * (card.pointValue || 1),
        catName: matchingOffer?.categoryName ?? catId,
      });
    }

    options.sort((a, b) => b.effectiveValuePerRub - a.effectiveValuePerRub);
    if (options.length > 0) {
      candidatesPerCategory.push({
        categoryId: catId,
        categoryName: options[0].catName,
        spendRub: spend,
        bestRate: options[0].rate,
        options,
      });
    }
  }

  candidatesPerCategory.sort((a, b) => b.bestRate - a.bestRate);

  let totalValue = 0;
  const winners: OptimizationResult['categoryWinners'] = [];

  for (const item of candidatesPerCategory) {
    let remainingSpend = item.spendRub;
    let bestCardForDisplay = item.options[0].card;
    let bestRateForDisplay = item.options[0].rate;
    let catEarned = 0;

    for (const opt of item.options) {
      if (remainingSpend <= 0) break;
      const cap = opt.card.monthlyLimitRub;
      const used = cardUsedCap.get(opt.card.id) ?? 0;
      const availCap = cap === null ? Infinity : Math.max(0, cap - used);
      if (availCap <= 0) continue;

      const raw = (remainingSpend * opt.rate) / 100;
      const gained = Math.min(raw, availCap);
      const spentCovered = opt.rate > 0 ? (gained / opt.rate) * 100 : remainingSpend;

      cardUsedCap.set(opt.card.id, used + gained);
      const valueGained = gained * (opt.card.pointValue || 1);
      totalValue += valueGained;
      catEarned += valueGained;

      if (catEarned === valueGained) {
        bestCardForDisplay = opt.card;
        bestRateForDisplay = opt.rate;
      }

      remainingSpend = Math.max(0, remainingSpend - spentCovered);
    }

    if (item.categoryId !== 'all' || catEarned > 0) {
      const pickedName =
        selectedByCard
          .get(bestCardForDisplay.id)
          ?.find((o) => o.categoryId === item.categoryId)?.categoryName ??
        (item.categoryId === 'all' ? 'На все покупки' : item.categoryName);

      winners.push({
        categoryId: item.categoryId,
        categoryName: pickedName,
        spendRub: item.spendRub,
        card: cardById.get(bestCardForDisplay.id)!,
        ratePercent: bestRateForDisplay,
        estimatedCashbackRub: Math.round(catEarned),
      });
    }
  }

  return { totalValue, perCardCashback: cardUsedCap, winners };
}

export function optimizeMonthPicks(params: {
  cards: BankCard[];
  offersByCard: Record<string, OptimizerOffer[]>;
  pickLimits: Record<string, number>;
  spendWeights?: Record<string, number>;
}): OptimizationResult {
  const activeCards = params.cards.filter((c) => c.isActive);
  const spendMap = { ...DEFAULT_MONTHLY_SPEND_BY_CAT, ...(params.spendWeights ?? {}) };
  const selectedByCard = new Map<string, OptimizerOffer[]>();

  // Step 1: Greedy marginal gain across all cards
  for (const card of activeCards) {
    selectedByCard.set(card.id, []);
  }

  let changed = true;
  while (changed) {
    changed = false;
    const baseEval = evaluatePortfolio(activeCards, selectedByCard, spendMap).totalValue;
    let bestGain = 0;
    let bestCardId: string | null = null;
    let bestOffer: OptimizerOffer | null = null;

    for (const card of activeCards) {
      const limit = params.pickLimits[card.id] ?? card.pickLimit ?? 4;
      const current = selectedByCard.get(card.id) ?? [];
      if (current.length >= limit) continue;

      const offers = params.offersByCard[card.id] ?? [];
      for (const offer of offers) {
        if (current.some((o) => o.id === offer.id)) continue;
        selectedByCard.set(card.id, [...current, offer]);
        const nextVal = evaluatePortfolio(activeCards, selectedByCard, spendMap).totalValue;
        const gain = nextVal - baseEval;
        if (gain > bestGain + 0.01) {
          bestGain = gain;
          bestCardId = card.id;
          bestOffer = offer;
        }
        selectedByCard.set(card.id, current);
      }
    }

    if (bestCardId && bestOffer) {
      selectedByCard.set(bestCardId, [...(selectedByCard.get(bestCardId) ?? []), bestOffer]);
      changed = true;
    }
  }

  // Fill any remaining pick slots with highest remaining percentage on that card
  for (const card of activeCards) {
    const limit = params.pickLimits[card.id] ?? card.pickLimit ?? 4;
    const current = selectedByCard.get(card.id) ?? [];
    const remaining = (params.offersByCard[card.id] ?? [])
      .filter((o) => !current.some((c) => c.id === o.id))
      .sort((a, b) => b.ratePercent - a.ratePercent);
    while (current.length < limit && remaining.length > 0) {
      current.push(remaining.shift()!);
    }
    selectedByCard.set(card.id, current);
  }

  // Step 2: 1-swap refinement per card
  for (let pass = 0; pass < 3; pass++) {
    let improved = false;
    for (const card of activeCards) {
      const picked = selectedByCard.get(card.id) ?? [];
      const unpicked = (params.offersByCard[card.id] ?? []).filter(
        (o) => !picked.some((p) => p.id === o.id)
      );
      if (unpicked.length === 0 || picked.length === 0) continue;

      let bestVal = evaluatePortfolio(activeCards, selectedByCard, spendMap).totalValue;
      for (let i = 0; i < picked.length; i++) {
        for (const candidate of unpicked) {
          const trial = [...picked];
          trial[i] = candidate;
          selectedByCard.set(card.id, trial);
          const trialVal = evaluatePortfolio(activeCards, selectedByCard, spendMap).totalValue;
          if (trialVal > bestVal + 0.5) {
            bestVal = trialVal;
            picked[i] = candidate;
            improved = true;
          } else {
            selectedByCard.set(card.id, picked);
          }
        }
      }
      selectedByCard.set(card.id, picked);
    }
    if (!improved) break;
  }

  const finalEval = evaluatePortfolio(activeCards, selectedByCard, spendMap);
  const selectedOfferIds = new Set<string>();
  const perCardPlans: OptimizedCardPlan[] = activeCards.map((card) => {
    const picked = selectedByCard.get(card.id) ?? [];
    picked.forEach((o) => selectedOfferIds.add(o.id));
    return {
      cardId: card.id,
      selectedOfferIds: picked.map((o) => o.id),
      estimatedCashbackRub: Math.round(finalEval.perCardCashback.get(card.id) ?? 0),
    };
  });

  return {
    totalEstimatedCashbackRub: Math.round(finalEval.totalValue),
    selectedOfferIds,
    perCardPlans,
    categoryWinners: finalEval.winners.sort((a, b) => b.estimatedCashbackRub - a.estimatedCashbackRub),
  };
}
