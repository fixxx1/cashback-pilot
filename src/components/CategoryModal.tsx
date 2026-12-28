import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_PRESETS } from '../data/catalog';
import { BankCard, CategoryRule, PaymentMethodRule } from '../types';

interface CategoryModalProps {
  card: BankCard;
  initialRule?: CategoryRule | null;
  onSave: (ruleData: Omit<CategoryRule, 'id'>, existingId?: string) => void;
  onClose: () => void;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  card,
  initialRule,
  onSave,
  onClose,
}) => {
  const [categoryId, setCategoryId] = useState(initialRule?.categoryId ?? 'supermarkets');
  const [categoryName, setCategoryName] = useState(initialRule?.categoryName ?? 'Супермаркеты');
  const [ratePercent, setRatePercent] = useState(initialRule ? String(initialRule.ratePercent) : '5');
  const [mccText, setMccText] = useState(
    initialRule ? initialRule.mccCodes.join(', ') : '5411, 5422, 5441, 5451, 5499'
  );
  const [keywordsText, setKeywordsText] = useState(
    initialRule ? initialRule.keywords.join(', ') : ''
  );
  const [categoryLimitRub, setCategoryLimitRub] = useState(
    initialRule?.categoryLimitRub !== null && initialRule?.categoryLimitRub !== undefined
      ? String(initialRule.categoryLimitRub)
      : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodRule>(
    initialRule?.paymentMethod ?? 'any'
  );
  const [expiresAt, setExpiresAt] = useState(initialRule?.expiresAt ?? '');
  const [isPermanent, setIsPermanent] = useState(Boolean(initialRule?.isPermanent));
  const [note, setNote] = useState(initialRule?.note ?? '');

  const selectPreset = (presetId: string) => {
    const preset = CATEGORY_PRESETS.find((c) => c.id === presetId);
    setCategoryId(presetId);
    if (preset) {
      setCategoryName(preset.name);
      setMccText(preset.mccCodes.join(', '));
      setKeywordsText(preset.aliases.slice(0, 4).join(', '));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mccCodes = mccText
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d{4}$/.test(s));
    const keywords = keywordsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const rate = Math.max(0.1, Math.min(100, Number(ratePercent.replace(',', '.')) || 0));
    const catLimit = categoryLimitRub.trim()
      ? Math.max(0, Number(categoryLimitRub) || 0)
      : null;

    onSave(
      {
        cardId: card.id,
        categoryId,
        categoryName: categoryName.trim() || 'Категория',
        ratePercent: rate,
        categoryLimitRub: catLimit,
        mccCodes,
        keywords,
        isPermanent,
        paymentMethod,
        expiresAt: expiresAt.trim() || null,
        note: note.trim() || undefined,
      },
      initialRule?.id
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-body" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>
              {initialRule ? 'Изменить категорию' : 'Добавить категорию кэшбэка'}
            </h2>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              {card.bankName} · {card.cardName}
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Выберите из готовых категорий
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 160, overflowY: 'auto', paddingRight: 4 }}>
              {CATEGORY_PRESETS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selectPreset(cat.id)}
                  className={`chip ${categoryId === cat.id ? 'active' : ''}`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Название категории
              </label>
              <input
                className="input"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Кэшбэк (%)
              </label>
              <input
                className="input"
                type="number"
                step="0.5"
                min="0.1"
                max="100"
                value={ratePercent}
                onChange={(e) => setRatePercent(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Как платить (условие)
              </label>
              <select
                className="input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodRule)}
              >
                <option value="any">Любым способом</option>
                <option value="card_nfc">Карта / NFC (без СБП!)</option>
                <option value="bank_app">Только в приложении банка</option>
                <option value="qr_sbp">QR / СБП</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Акция действует до (опц.)
              </label>
              <input
                className="input"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                MCC-коды (через запятую)
              </label>
              <input
                className="input"
                value={mccText}
                onChange={(e) => setMccText(e.target.value)}
                placeholder="5411, 5499"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Лимит только на категорию (₽)
              </label>
              <input
                className="input"
                type="number"
                min="0"
                step="100"
                value={categoryLimitRub}
                onChange={(e) => setCategoryLimitRub(e.target.value)}
                placeholder="Общий лимит карты"
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
              Дополнительные слова/магазины (через запятую)
            </label>
            <input
              className="input"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="Например: перекрёсток, лавка, самокат"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
              Примечание
            </label>
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например: на первый заказ или от 1000 ₽"
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={isPermanent}
              onChange={(e) => setIsPermanent(e.target.checked)}
            />
            Постоянная категория (сохранять при смене месяца)
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Сохранить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
