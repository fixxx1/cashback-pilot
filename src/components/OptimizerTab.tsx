import React, { useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, Plus, Sparkles, SlidersHorizontal, Trash2, Wand2 } from 'lucide-react';
import { CATEGORY_PRESETS, getCategoryById } from '../data/catalog';
import { BankCard, CategoryRule, OptimizerOffer } from '../types';
import { recognizeCashbackFromImage } from '../utils/ocrParser';
import { DEFAULT_MONTHLY_SPEND_BY_CAT, optimizeMonthPicks } from '../utils/optimizer';
import { BankLogo } from './BankLogo';

interface OptimizerTabProps {
  cards: BankCard[];
  onApplyPlan: (
    chosenByCard: Record<string, Omit<CategoryRule, 'id' | 'cardId'>[]>,
    replaceTemporary: boolean
  ) => void;
}

const SPEND_DISPLAY_CATS = [
  'supermarkets',
  'marketplaces',
  'fuel',
  'cafes',
  'fastfood',
  'delivery',
  'taxi',
  'pharmacy',
  'clothing',
  'home',
  'all',
];

export const OptimizerTab: React.FC<OptimizerTabProps> = ({ cards, onApplyPlan }) => {
  const activeCards = useMemo(() => cards.filter((c) => c.isActive), [cards]);

  const [offersByCard, setOffersByCard] = useState<Record<string, OptimizerOffer[]>>({});
  const [pickLimits, setPickLimits] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    cards.forEach((c) => {
      map[c.id] = c.pickLimit ?? 4;
    });
    return map;
  });
  const [spendWeights, setSpendWeights] = useState<Record<string, number>>(
    DEFAULT_MONTHLY_SPEND_BY_CAT
  );
  const [showSpendEditor, setShowSpendEditor] = useState(false);
  const [replaceTemporary, setReplaceTemporary] = useState(true);
  const [manualSelectionIds, setManualSelectionIds] = useState<Set<string> | null>(null);
  const [ocrStatus, setOcrStatus] = useState<{ cardId: string; msg: string; pct: number } | null>(
    null
  );
  const [appliedBanner, setAppliedBanner] = useState(false);

  const [newOfferCat, setNewOfferCat] = useState<Record<string, string>>({});
  const [newOfferRate, setNewOfferRate] = useState<Record<string, string>>({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const totalOffersCount = useMemo(
    () => Object.values(offersByCard).reduce((sum, list) => sum + list.length, 0),
    [offersByCard]
  );

  const autoResult = useMemo(() => {
    if (totalOffersCount === 0) return null;
    return optimizeMonthPicks({
      cards: activeCards,
      offersByCard,
      pickLimits,
      spendWeights,
    });
  }, [activeCards, offersByCard, pickLimits, spendWeights, totalOffersCount]);

  const selectedSet = manualSelectionIds ?? autoResult?.selectedOfferIds ?? new Set<string>();

  const handleOcrForCard = async (cardId: string, file: File) => {
    setManualSelectionIds(null);
    setOcrStatus({ cardId, msg: 'Улучшение и чтение скриншота...', pct: 0.1 });
    try {
      const { candidates } = await recognizeCashbackFromImage(file, (msg, pct) => {
        setOcrStatus({ cardId, msg, pct });
      });
      if (candidates.length === 0) {
        setOcrStatus({ cardId, msg: 'Не удалось найти проценты на скрине — добавьте вручную.', pct: 1 });
        return;
      }
      const mapped: OptimizerOffer[] = candidates.map((c, idx) => ({
        id: `opt-${cardId}-${Date.now()}-${idx}`,
        cardId,
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        ratePercent: c.ratePercent,
        paymentMethod: c.paymentMethod,
        mccCodes: c.isPartner ? [] : c.mccCodes,
        keywords: c.keywords.length > 0 ? c.keywords : c.matchedPreset ? c.matchedPreset.aliases.slice(0, 4) : [],
        isPartner: c.isPartner,
      }));
      setOffersByCard((prev) => ({
        ...prev,
        [cardId]: [...(prev[cardId] ?? []), ...mapped],
      }));
      setOcrStatus(null);
    } catch {
      setOcrStatus({ cardId, msg: 'Ошибка распознавания скриншота.', pct: 1 });
    }
  };

  const addManualOffer = (cardId: string) => {
    const catId = newOfferCat[cardId] ?? 'supermarkets';
    const rate = Math.max(0.5, Math.min(100, Number(newOfferRate[cardId] ?? '5') || 5));
    const preset = getCategoryById(catId);
    const offer: OptimizerOffer = {
      id: `opt-m-${cardId}-${Date.now()}`,
      cardId,
      categoryId: catId,
      categoryName: preset?.name ?? 'Категория',
      ratePercent: rate,
      paymentMethod: 'any',
      mccCodes: preset?.mccCodes ?? [],
      keywords: preset ? preset.aliases.slice(0, 4) : [],
    };
    setManualSelectionIds(null);
    setOffersByCard((prev) => ({
      ...prev,
      [cardId]: [...(prev[cardId] ?? []), offer],
    }));
  };

  const toggleOfferPick = (offerId: string) => {
    const next = new Set(selectedSet);
    if (next.has(offerId)) next.delete(offerId);
    else next.add(offerId);
    setManualSelectionIds(next);
  };

  const handleApplyToCards = () => {
    const chosenByCard: Record<string, Omit<CategoryRule, 'id' | 'cardId'>[]> = {};
    for (const card of activeCards) {
      const picked = (offersByCard[card.id] ?? []).filter((o) => selectedSet.has(o.id));
      if (picked.length > 0) {
        chosenByCard[card.id] = picked.map((o) => ({
          categoryId: o.categoryId,
          categoryName: o.categoryName,
          ratePercent: o.ratePercent,
          categoryLimitRub: null,
          mccCodes: o.mccCodes,
          keywords: o.keywords,
          paymentMethod: o.paymentMethod,
          isPartner: o.isPartner,
          isPermanent: false,
        }));
      }
    }
    onApplyPlan(chosenByCard, replaceTemporary);
    setAppliedBanner(true);
    setTimeout(() => setAppliedBanner(false), 4000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--badge-amber-text)" />
              <h2 style={{ margin: 0, fontSize: 18 }}>Помощник выбора 1-го числа</h2>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Загрузите скриншоты предложенных категорий из каждого банка — алгоритм подберёт лучший набор без дублей и с учётом лимитов.
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowSpendEditor((v) => !v)}
          >
            <SlidersHorizontal size={14} /> Мои примерные траты
          </button>
        </div>

        {showSpendEditor && (
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 12,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Укажите примерный бюджет в месяц (₽), чтобы алгоритм понимал, какие категории для вас важнее:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
              {SPEND_DISPLAY_CATS.map((catId) => {
                const preset = getCategoryById(catId);
                if (!preset) return null;
                return (
                  <div key={catId}>
                    <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2 }}>
                      {preset.icon} {preset.name}
                    </label>
                    <input
                      className="input"
                      style={{ padding: '6px 8px', fontSize: 13 }}
                      type="number"
                      step="any"
                      min="0"
                      value={spendWeights[catId] ?? 3000}
                      onChange={(e) => {
                        setManualSelectionIds(null);
                        setSpendWeights((prev) => ({
                          ...prev,
                          [catId]: Math.max(0, Number(e.target.value) || 0),
                        }));
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Per-card offer loader */}
      {activeCards.length === 0 ? (
        <div className="card-panel" style={{ textAlign: 'center', padding: 28 }}>
          Добавьте хотя бы одну активную карту во вкладке «Мои карты».
        </div>
      ) : (
        activeCards.map((card) => {
          const offers = offersByCard[card.id] ?? [];
          const limit = pickLimits[card.id] ?? card.pickLimit ?? 4;
          const pickedHere = offers.filter((o) => selectedSet.has(o.id)).length;

          return (
            <div key={card.id} className="card-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <BankLogo bankId={card.bankId} bankName={card.bankName} color={card.color} size={32} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>
                      {card.bankName} · {card.cardName}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Лимит карты: {card.monthlyLimitRub ? `${card.monthlyLimitRub.toLocaleString('ru-RU')} ₽` : 'без лимита'} ·
                      выбрано {pickedHere} из {limit}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    Выбрать штук:
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="15"
                      style={{ width: 56, padding: '5px 8px', fontSize: 13 }}
                      value={limit}
                      onChange={(e) => {
                        setManualSelectionIds(null);
                        setPickLimits((prev) => ({
                          ...prev,
                          [card.id]: Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                        }));
                      }}
                    />
                  </label>
                  <input
                    ref={(el) => {
                      fileInputRefs.current[card.id] = el;
                    }}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleOcrForCard(card.id, f);
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => fileInputRefs.current[card.id]?.click()}
                  >
                    <Camera size={14} color="var(--accent-text)" /> Загрузить скрин
                  </button>
                  {offers.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setManualSelectionIds(null);
                        setOffersByCard((prev) => ({ ...prev, [card.id]: [] }));
                      }}
                    >
                      Очистить
                    </button>
                  )}
                </div>
              </div>

              {ocrStatus?.cardId === card.id && (
                <div style={{ marginTop: 10, fontSize: 12, color: 'var(--badge-emerald-text)' }}>
                  {ocrStatus.msg} ({Math.round(ocrStatus.pct * 100)}%)
                </div>
              )}

              {/* Quick manual offer adder */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 82px auto', gap: 6, marginTop: 10 }}>
                <select
                  className="input"
                  style={{ padding: '7px 8px', fontSize: 13 }}
                  value={newOfferCat[card.id] ?? 'supermarkets'}
                  onChange={(e) =>
                    setNewOfferCat((prev) => ({ ...prev, [card.id]: e.target.value }))
                  }
                >
                  {CATEGORY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.icon} {p.name}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  type="number"
                  step="any"
                  min="0.1"
                  max="100"
                  style={{ padding: '7px 8px', fontSize: 13 }}
                  value={newOfferRate[card.id] ?? '5'}
                  onChange={(e) =>
                    setNewOfferRate((prev) => ({ ...prev, [card.id]: e.target.value }))
                  }
                  placeholder="%"
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => addManualOffer(card.id)}
                >
                  <Plus size={14} /> Добавить
                </button>
              </div>

              {/* Candidate chips */}
              {offers.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {offers.map((offer) => {
                    const isPicked = selectedSet.has(offer.id);
                    const preset = getCategoryById(offer.categoryId);
                    return (
                      <div
                        key={offer.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 10px',
                          borderRadius: 12,
                          background: isPicked ? 'var(--emerald-soft)' : 'var(--bg-secondary)',
                          border: isPicked
                            ? '1px solid var(--emerald)'
                            : '1px solid var(--border)',
                          cursor: 'pointer',
                          fontSize: 13,
                        }}
                        onClick={() => toggleOfferPick(offer.id)}
                      >
                        <input
                          type="checkbox"
                          checked={isPicked}
                          onChange={() => {}}
                          style={{ pointerEvents: 'none' }}
                        />
                        <span>{preset?.icon ?? '📌'}</span>
                        <span style={{ fontWeight: isPicked ? 700 : 500 }}>{offer.categoryName}</span>
                        <span className="badge badge-emerald">{offer.ratePercent}%</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setManualSelectionIds(null);
                            setOffersByCard((prev) => ({
                              ...prev,
                              [card.id]: (prev[card.id] ?? []).filter((x) => x.id !== offer.id),
                            }));
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--badge-rose-text)',
                            padding: 2,
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      )}

      {/* Optimization Summary & Apply */}
      {autoResult && (
        <div
          className="card-panel"
          style={{ borderColor: 'rgba(16, 185, 129, 0.5)', background: 'var(--hero-bg)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Прогноз выгоды при оптимальном выборе
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent-text)' }}>
                ~{autoResult.totalEstimatedCashbackRub.toLocaleString('ru-RU')} ₽ / месяц
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {manualSelectionIds && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setManualSelectionIds(null)}
                >
                  <Wand2 size={14} /> Сбросить к автоподбору
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={selectedSet.size === 0}
                onClick={handleApplyToCards}
              >
                <CheckCircle2 size={16} />
                Применить к картам ({selectedSet.size})
              </button>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', marginTop: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={replaceTemporary}
              onChange={(e) => setReplaceTemporary(e.target.checked)}
            />
            Заменить старые месячные категории на выбранных картах
          </label>

          {autoResult.categoryWinners.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {autoResult.categoryWinners.map((w) => {
                const preset = getCategoryById(w.categoryId);
                return (
                  <span
                    key={`${w.categoryId}-${w.card.id}`}
                    style={{
                      fontSize: 12,
                      padding: '5px 10px',
                      borderRadius: 10,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {preset?.icon ?? '📌'} <b>{w.categoryName}</b> → {w.card.bankName} ({w.ratePercent}%, ~{w.estimatedCashbackRub} ₽)
                  </span>
                );
              })}
            </div>
          )}

          {appliedBanner && (
            <div className="badge-emerald" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, fontSize: 13 }}>
              Выбранные категории сохранены в «Мои карты» и уже работают во вкладке «Чем платить»!
            </div>
          )}
        </div>
      )}
    </div>
  );
};
