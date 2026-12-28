import React, { useState } from 'react';
import { Camera, Edit2, Plus, Power, Sparkles, Trash2 } from 'lucide-react';
import { getCategoryById } from '../data/catalog';
import { BankCard, CategoryRule, PurchaseRecord } from '../types';
import { getCardEarnedInMonth, isRuleExpired } from '../utils/matcher';
import { getTodayDateISO } from '../utils/storage';
import { formatPaymentBadge } from './CheckTab';

interface CardsTabProps {
  cards: BankCard[];
  rules: CategoryRule[];
  purchases: PurchaseRecord[];
  activeMonthKey: string;
  onAddCard: () => void;
  onEditCard: (card: BankCard) => void;
  onToggleCardActive: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onAddCategory: (card: BankCard) => void;
  onEditCategory: (card: BankCard, rule: CategoryRule) => void;
  onDeleteCategory: (ruleId: string) => void;
  onOpenScreenshotImport: (cardId?: string) => void;
  onOpenOptimizer: () => void;
}

export const CardsTab: React.FC<CardsTabProps> = ({
  cards,
  rules,
  purchases,
  activeMonthKey,
  onAddCard,
  onEditCard,
  onToggleCardActive,
  onDeleteCard,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onOpenScreenshotImport,
  onOpenOptimizer,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const todayISO = getTodayDateISO();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Мои карты и категории</h2>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Задайте проценты кэшбэка по банкам или распознайте их со скриншота
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={onOpenOptimizer}>
            <Sparkles size={16} color="#fcd34d" />
            Подбор 1-го числа
          </button>
          <button type="button" className="btn" onClick={() => onOpenScreenshotImport()}>
            <Camera size={16} color="#10b981" />
            Со скриншота
          </button>
          <button type="button" className="btn btn-primary" onClick={onAddCard}>
            <Plus size={16} />
            Добавить карту
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="card-panel" style={{ textAlign: 'center', padding: 32 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Карты пока не добавлены</div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '6px 0 16px' }}>
            Добавьте банки, которыми пользуетесь (Т-Банк, Сбер, Альфа, Ozon и др.)
          </div>
          <button type="button" className="btn btn-primary" onClick={onAddCard}>
            <Plus size={16} /> Добавить первую карту
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {cards.map((card) => {
            const cardRules = rules
              .filter((r) => r.cardId === card.id)
              .sort((a, b) => b.ratePercent - a.ratePercent);
            const earned = getCardEarnedInMonth(card, purchases, activeMonthKey);
            const pct =
              card.monthlyLimitRub && card.monthlyLimitRub > 0
                ? Math.min(100, Math.round((earned / card.monthlyLimitRub) * 100))
                : 0;

            return (
              <div
                key={card.id}
                className="card-panel"
                style={{ opacity: card.isActive ? 1 : 0.6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 46,
                        height: 32,
                        borderRadius: 8,
                        background: card.color,
                        color: card.textColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: 11,
                        border: '1px solid rgba(255,255,255,0.15)',
                      }}
                    >
                      {card.bankName.slice(0, 5)}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 16 }}>
                          {card.bankName} · {card.cardName}
                        </span>
                        <span className="badge badge-blue">База {card.baseRatePercent}%</span>
                        {card.pointValue !== 1 && (
                          <span className="badge badge-amber">Балл ×{card.pointValue}</span>
                        )}
                        {!card.isActive && <span className="badge badge-rose">Отключена</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {card.monthlyLimitRub !== null
                          ? `Лимит: ${earned.toLocaleString('ru-RU')} / ${card.monthlyLimitRub.toLocaleString('ru-RU')} ₽`
                          : `Без лимита · Накоплено: ${earned.toLocaleString('ru-RU')} ₽`}
                        {` · Обновление ${card.resetDay}-го`}
                        {card.roundingMode === 'floor_100' && ' · округление по 100 ₽'}
                        {card.roundingMode === 'floor_rub' && ' · округление до ₽'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      title={card.isActive ? 'Временно отключить карту' : 'Включить карту'}
                      onClick={() => onToggleCardActive(card.id)}
                    >
                      <Power size={14} color={card.isActive ? '#10b981' : '#94a3b8'} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Редактировать карту"
                      onClick={() => onEditCard(card)}
                    >
                      <Edit2 size={14} />
                    </button>
                    {confirmDeleteId === card.id ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          onDeleteCard(card.id);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Удалить?
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        title="Удалить карту"
                        onClick={() => setConfirmDeleteId(card.id)}
                      >
                        <Trash2 size={14} color="#fda4af" />
                      </button>
                    )}
                  </div>
                </div>

                {card.monthlyLimitRub !== null && (
                  <div className="progress-track" style={{ marginTop: 10 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${pct}%`,
                        background:
                          pct >= 100
                            ? 'var(--rose)'
                            : pct >= 80
                            ? 'var(--amber)'
                            : 'var(--emerald)',
                      }}
                    />
                  </div>
                )}

                {card.notes && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
                    💬 {card.notes}
                  </div>
                )}

                {/* Categories list */}
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Выбранные категории ({cardRules.length})
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenScreenshotImport(card.id)}
                      >
                        <Camera size={13} /> Со скрина
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onAddCategory(card)}
                      >
                        <Plus size={13} /> Категория
                      </button>
                    </div>
                  </div>

                  {cardRules.length === 0 ? (
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--text-muted)',
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--bg-secondary)',
                      }}
                    >
                      Повышенные категории не заданы — действует базовый кэшбэк {card.baseRatePercent}%.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {cardRules.map((rule) => {
                        const preset = getCategoryById(rule.categoryId);
                        const expired = isRuleExpired(rule, todayISO);
                        const payBadge = formatPaymentBadge(rule.paymentMethod);

                        return (
                          <div
                            key={rule.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 7,
                              padding: '7px 10px',
                              borderRadius: 12,
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border)',
                              fontSize: 13,
                              opacity: expired ? 0.5 : 1,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span>{preset?.icon ?? '📌'}</span>
                            <span style={{ fontWeight: 600 }}>{rule.categoryName}</span>
                            <span className="badge badge-emerald">{rule.ratePercent}%</span>
                            {payBadge && (
                              <span style={{ fontSize: 11, color: '#fcd34d' }}>
                                ({payBadge.label})
                              </span>
                            )}
                            {rule.expiresAt && (
                              <span
                                style={{
                                  fontSize: 11,
                                  color: expired ? '#fda4af' : '#93c5fd',
                                }}
                              >
                                {expired
                                  ? 'Истекло'
                                  : `до ${rule.expiresAt.slice(5).split('-').reverse().join('.')}`}
                              </span>
                            )}
                            {rule.isPermanent && (
                              <span title="Постоянная категория" style={{ fontSize: 11, color: '#93c5fd' }}>
                                ∞
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditCategory(card, rule)}
                              style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: 'var(--text-secondary)',
                                padding: 2,
                              }}
                              title="Изменить"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCategory(rule.id)}
                              style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: '#fda4af',
                                padding: 2,
                              }}
                              title="Удалить"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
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
