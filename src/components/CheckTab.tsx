import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  CreditCard,
  History,
  Search,
  Sparkles,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORY_PRESETS, getCategoryById } from '../data/catalog';
import {
  BankCard,
  CardRecommendation,
  CategoryRule,
  CustomMerchant,
  PaymentMethodRule,
  PurchaseRecord,
} from '../types';
import { getQuickCheatSheet, rankCardsForPurchase } from '../utils/matcher';

interface CheckTabProps {
  cards: BankCard[];
  rules: CategoryRule[];
  purchases: PurchaseRecord[];
  customMerchants: CustomMerchant[];
  activeMonthKey: string;
  onLogPurchase: (rec: CardRecommendation, amountRub: number, merchantLabel: string) => void;
  onAddCustomMerchant: (name: string, categoryId: string, mcc?: string) => void;
}

const QUICK_CATEGORY_IDS = [
  'supermarkets',
  'fastfood',
  'cafes',
  'delivery',
  'pharmacy',
  'taxi',
  'fuel',
  'marketplaces',
  'clothing',
  'home',
  'electronics',
  'transport',
  'beauty',
];

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export function formatPaymentBadge(method?: PaymentMethodRule): { label: string; tone: string } | null {
  if (method === 'card_nfc') return { label: 'Карта / NFC (без СБП!)', tone: 'badge-amber' };
  if (method === 'bank_app') return { label: 'Только в приложении банка', tone: 'badge-amber' };
  if (method === 'qr_sbp') return { label: 'QR / СБП', tone: 'badge-blue' };
  return null;
}

export const CheckTab: React.FC<CheckTabProps> = ({
  cards,
  rules,
  purchases,
  customMerchants,
  activeMonthKey,
  onLogPurchase,
  onAddCustomMerchant,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('');
  const [loggingCardId, setLoggingCardId] = useState<string | null>(null);
  const [quickAmountInput, setQuickAmountInput] = useState('');
  const [justLoggedBanner, setJustLoggedBanner] = useState<string | null>(null);

  const [showBindMerchant, setShowBindMerchant] = useState(false);
  const [bindCategoryId, setBindCategoryId] = useState('supermarkets');
  const [bindMcc, setBindMcc] = useState('');

  const amountRub = useMemo(() => {
    const num = Number(amountText.replace(/\s+/g, '').replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [amountText]);

  const { resolution, recommendations } = useMemo(
    () =>
      rankCardsForPurchase({
        cards,
        rules,
        purchases,
        customMerchants,
        activeMonthKey,
        query,
        selectedCategoryId,
        amountRub,
      }),
    [cards, rules, purchases, customMerchants, activeMonthKey, query, selectedCategoryId, amountRub]
  );

  const cheatSheet = useMemo(
    () => getQuickCheatSheet(cards, rules, purchases, activeMonthKey),
    [cards, rules, purchases, activeMonthKey]
  );

  const recentMerchants = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (let i = purchases.length - 1; i >= 0 && list.length < 4; i--) {
      const m = purchases[i].merchantName?.trim();
      if (m && !seen.has(m.toLowerCase())) {
        seen.add(m.toLowerCase());
        list.push(m);
      }
    }
    return list;
  }, [purchases]);

  const selectedPreset = selectedCategoryId ? getCategoryById(selectedCategoryId) : null;
  const activeDisplayCategory = selectedPreset ?? resolution.primaryCategory;
  const isIdleOverview = !query.trim() && !selectedCategoryId;
  const isUnrecognizedQuery =
    query.trim().length >= 2 &&
    !selectedCategoryId &&
    resolution.matchedCategories.length === 0 &&
    resolution.matchedMerchants.length === 0 &&
    !resolution.detectedMcc;

  const handleChipClick = (catId: string) => {
    if (selectedCategoryId === catId) {
      setSelectedCategoryId(null);
    } else {
      setSelectedCategoryId(catId);
      setQuery('');
    }
  };

  const handleConfirmPurchase = (rec: CardRecommendation, explicitAmount?: number) => {
    const amt = explicitAmount ?? amountRub;
    if (amt <= 0) {
      setLoggingCardId(rec.card.id);
      setQuickAmountInput('');
      return;
    }
    const label =
      query.trim() ||
      activeDisplayCategory?.name ||
      rec.matchedRule?.categoryName ||
      'Покупка';
    onLogPurchase(rec, amt, label);

    const savedCashback =
      explicitAmount !== undefined
        ? (() => {
            const { recommendations: recalculated } = rankCardsForPurchase({
              cards: [rec.card],
              rules,
              purchases,
              customMerchants,
              activeMonthKey,
              query,
              selectedCategoryId,
              amountRub: amt,
            });
            return recalculated[0]?.cappedCashbackRub ?? 0;
          })()
        : rec.cappedCashbackRub;

    setLoggingCardId(null);
    setJustLoggedBanner(
      `Записано: ${label} на ${amt.toLocaleString('ru-RU')} ₽ · ${rec.card.bankName} (+${savedCashback.toLocaleString('ru-RU')} ₽)`
    );
    setTimeout(() => setJustLoggedBanner(null), 4500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Hero Search Card */}
      <div className="card-panel" style={{ background: 'linear-gradient(145deg, #161f33 0%, #0f172a 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} color="#10b981" />
            <span style={{ fontWeight: 700, fontSize: 16 }}>Чем платить прямо сейчас?</span>
          </div>
          {amountRub > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ padding: '3px 8px', fontSize: 12 }}
              onClick={() => setAmountText('')}
            >
              Сбросить сумму
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 125px', gap: 10 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={17}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: 13 }}
            />
            <input
              className="input"
              style={{ paddingLeft: 38, paddingRight: query ? 34 : 12 }}
              placeholder="Магазин, категория или MCC (Пятёрочка, АЗС, 5411...)"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (selectedCategoryId) setSelectedCategoryId(null);
                setShowBindMerchant(false);
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: 9,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  padding: 4,
                }}
                aria-label="Очистить поиск"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <input
              className="input"
              type="number"
              min="0"
              step="10"
              placeholder="Сумма"
              style={{ paddingRight: 26 }}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
            <span
              style={{
                position: 'absolute',
                right: 10,
                top: 12,
                color: 'var(--text-muted)',
                fontSize: 14,
              }}
            >
              ₽
            </span>
          </div>
        </div>

        {/* Quick amount presets + recent places */}
        <div className="chips-scroll" style={{ marginTop: 10 }}>
          {QUICK_AMOUNTS.map((presetAmt) => (
            <button
              key={presetAmt}
              type="button"
              className="chip"
              style={{ padding: '5px 10px', fontSize: 12, background: 'var(--bg-secondary)' }}
              onClick={() => setAmountText(String(amountRub + presetAmt))}
            >
              +{presetAmt.toLocaleString('ru-RU')} ₽
            </button>
          ))}
          {recentMerchants.map((m) => (
            <button
              key={m}
              type="button"
              className="chip"
              style={{ padding: '5px 10px', fontSize: 12, borderColor: 'rgba(59, 130, 246, 0.35)' }}
              onClick={() => {
                setSelectedCategoryId(null);
                setQuery(m);
              }}
            >
              <History size={11} color="#93c5fd" />
              {m}
            </button>
          ))}
        </div>

        {/* Quick category chips */}
        <div className="chips-scroll" style={{ marginTop: 8 }}>
          {QUICK_CATEGORY_IDS.map((catId) => {
            const cat = getCategoryById(catId);
            if (!cat) return null;
            const isActive =
              selectedCategoryId === cat.id ||
              (!selectedCategoryId && resolution.primaryCategory?.id === cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                className={`chip ${isActive ? 'active' : ''}`}
                onClick={() => handleChipClick(cat.id)}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* Search resolution info */}
        {(activeDisplayCategory || resolution.detectedMcc || resolution.matchedMerchants.length > 0) && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 13 }}>
              {resolution.matchedMerchants[0] && (
                <span style={{ fontWeight: 700, color: '#f8fafc' }}>
                  {resolution.matchedMerchants[0].name} →
                </span>
              )}
              {activeDisplayCategory && (
                <span className="badge badge-emerald">
                  {activeDisplayCategory.icon} {activeDisplayCategory.name}
                </span>
              )}
              {resolution.detectedMcc && (
                <span className="badge badge-blue">
                  MCC {resolution.detectedMcc}
                  {resolution.mccDescription ? ` · ${resolution.mccDescription}` : ''}
                </span>
              )}
              {!resolution.detectedMcc && resolution.matchedMerchants[0]?.mccCodes.length ? (
                <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  Обычно MCC: {resolution.matchedMerchants[0].mccCodes.join(', ')}
                </span>
              ) : null}
            </div>
            {resolution.tip && (
              <div style={{ fontSize: 12, color: '#fcd34d' }}>💡 {resolution.tip}</div>
            )}
          </div>
        )}

        {/* Offer to remember unknown merchant */}
        {isUnrecognizedQuery && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                Магазин «{query.trim()}» не найден в базе. Привязать к категории?
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowBindMerchant((v) => !v)}
              >
                <BookmarkPlus size={14} /> Запомнить магазин
              </button>
            </div>
            {showBindMerchant && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 95px auto', gap: 8, marginTop: 10 }}>
                <select
                  className="input"
                  style={{ padding: '7px 10px' }}
                  value={bindCategoryId}
                  onChange={(e) => setBindCategoryId(e.target.value)}
                >
                  {CATEGORY_PRESETS.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  style={{ padding: '7px 10px' }}
                  placeholder="MCC"
                  maxLength={4}
                  value={bindMcc}
                  onChange={(e) => setBindMcc(e.target.value.replace(/\D/g, ''))}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    onAddCustomMerchant(query.trim(), bindCategoryId, bindMcc || undefined);
                    setShowBindMerchant(false);
                  }}
                >
                  Сохранить
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cheat sheet when idle */}
      {isIdleOverview && cheatSheet.length > 0 && (
        <div className="card-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Zap size={16} color="#fcd34d" />
            <span style={{ fontWeight: 700, fontSize: 15 }}>Шпаргалка одним взглядом</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>нажмите для расчёта</span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
              gap: 8,
            }}
          >
            {cheatSheet.map((item) => (
              <button
                key={item.categoryId}
                type="button"
                onClick={() => handleChipClick(item.categoryId)}
                style={{
                  textAlign: 'left',
                  padding: '9px 10px',
                  borderRadius: 12,
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  opacity: item.isExhausted ? 0.55 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.icon} {item.categoryName}
                  </span>
                  <span style={{ color: '#34d399', fontWeight: 800, fontSize: 13 }}>
                    {item.ratePercent}%
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 11, color: 'var(--text-secondary)' }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: item.bestCard.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.bestCard.bankName}
                  </span>
                  {item.paymentMethod === 'card_nfc' && (
                    <span style={{ color: '#fcd34d' }} title="Только карта/NFC">· не СБП</span>
                  )}
                  {item.paymentMethod === 'bank_app' && (
                    <span style={{ color: '#fcd34d' }} title="В приложении банка">· в прил.</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {justLoggedBanner && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 14,
            fontWeight: 600,
            color: '#6ee7b7',
          }}
        >
          <CheckCircle2 size={18} />
          <span>{justLoggedBanner}</span>
        </div>
      )}

      {/* Ranked Cards */}
      {recommendations.length === 0 ? (
        <div className="card-panel" style={{ textAlign: 'center', padding: 32 }}>
          <CreditCard size={34} color="var(--text-muted)" style={{ marginBottom: 10 }} />
          <div style={{ fontWeight: 600, fontSize: 16 }}>Нет активных карт</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            Перейдите во вкладку «Мои карты» и добавьте свои банковские карты с категориями кэшбэка.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {recommendations.map((rec, index) => {
            const isTop = index === 0 && !rec.isLimitExhausted;
            const limitPct =
              rec.card.monthlyLimitRub && rec.card.monthlyLimitRub > 0
                ? Math.min(100, Math.round((rec.earnedThisMonthRub / rec.card.monthlyLimitRub) * 100))
                : 0;
            const paymentBadge = formatPaymentBadge(rec.matchedRule?.paymentMethod);

            return (
              <div
                key={rec.card.id}
                className="card-panel"
                style={{
                  borderColor: isTop
                    ? 'rgba(16, 185, 129, 0.65)'
                    : rec.isLimitExhausted
                    ? 'rgba(244, 63, 94, 0.35)'
                    : 'var(--border)',
                  boxShadow: isTop
                    ? '0 0 0 1px rgba(16, 185, 129, 0.25), 0 10px 28px rgba(16,185,129,0.08)'
                    : undefined,
                  opacity: rec.isLimitExhausted ? 0.72 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        background: rec.card.color,
                        color: rec.card.textColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: 13,
                        flexShrink: 0,
                        border: '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      {rec.card.bankName.slice(0, 4)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 16 }}>
                          {rec.card.bankName} · {rec.card.cardName}
                        </span>
                        {isTop && <span className="badge badge-emerald">Лучший выбор</span>}
                        {rec.isLimitExhausted && (
                          <span className="badge badge-rose">
                            <AlertTriangle size={12} /> Лимит исчерпан
                          </span>
                        )}
                        {rec.isNearLimit && !rec.isLimitExhausted && (
                          <span className="badge badge-amber">Лимит почти всё</span>
                        )}
                        {paymentBadge && (
                          <span className={`badge ${paymentBadge.tone}`}>{paymentBadge.label}</span>
                        )}
                        {rec.matchedRule?.expiresAt && (
                          <span className="badge badge-blue">
                            до {rec.matchedRule.expiresAt.slice(5).split('-').reverse().join('.')}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                        {rec.matchReason}
                        {rec.matchedRule?.note ? ` · ${rec.matchedRule.note}` : ''}
                        {rec.card.roundingMode === 'floor_100' && ' · округл. по 100 ₽'}
                        {rec.card.pointValue !== 1 && ` · ценность ×${rec.card.pointValue}`}
                      </div>
                      {rec.limitedByCapWinnerNote && (
                        <div style={{ fontSize: 12, color: '#93c5fd', marginTop: 2 }}>
                          ℹ️ {rec.limitedByCapWinnerNote}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontSize: 24,
                        fontWeight: 800,
                        color: rec.isLimitExhausted ? 'var(--text-muted)' : '#34d399',
                        lineHeight: 1.1,
                      }}
                    >
                      {rec.effectiveRatePercent}%
                    </div>
                    {amountRub > 0 && (
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0', marginTop: 2 }}>
                        +{rec.cappedCashbackRub.toLocaleString('ru-RU')}
                        {rec.card.pointValue === 1 ? ' ₽' : ` б. (~${rec.effectiveValueRub} ₽)`}
                        {rec.cappedCashbackRub < rec.estimatedCashbackRub && (
                          <span style={{ color: '#fda4af', fontSize: 11, display: 'block' }}>
                            (упрётся в лимит)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 12,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ flex: '1 1 200px' }}>
                    {rec.card.monthlyLimitRub !== null ? (
                      <>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                            marginBottom: 4,
                          }}
                        >
                          <span>
                            Накоплено: {rec.earnedThisMonthRub.toLocaleString('ru-RU')} /{' '}
                            {rec.card.monthlyLimitRub.toLocaleString('ru-RU')} ₽
                          </span>
                          <span>
                            Осталось: {(rec.remainingMonthlyLimitRub ?? 0).toLocaleString('ru-RU')} ₽
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${limitPct}%`,
                              background:
                                limitPct >= 100
                                  ? 'var(--rose)'
                                  : limitPct >= 80
                                  ? 'var(--amber)'
                                  : 'var(--emerald)',
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Без лимита в месяц · Накоплено: {rec.earnedThisMonthRub.toLocaleString('ru-RU')} ₽
                      </span>
                    )}
                  </div>

                  {loggingCardId === rec.card.id ? (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        placeholder="Сумма ₽"
                        style={{ width: 110, padding: '6px 10px' }}
                        value={quickAmountInput}
                        onChange={(e) => setQuickAmountInput(e.target.value)}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          const val = Number(quickAmountInput);
                          if (val > 0) handleConfirmPurchase(rec, val);
                        }}
                      >
                        Ок
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setLoggingCardId(null)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`btn btn-sm ${isTop ? 'btn-primary' : ''}`}
                      onClick={() => handleConfirmPurchase(rec)}
                    >
                      <Wallet size={14} />
                      {amountRub > 0
                        ? `Записать (${amountRub.toLocaleString('ru-RU')} ₽)`
                        : 'Записать покупку'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
