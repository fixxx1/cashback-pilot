import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BANK_PRESETS } from '../data/catalog';
import { BankCard, RoundingMode } from '../types';

interface CardModalProps {
  initialCard?: BankCard | null;
  onSave: (cardData: Omit<BankCard, 'id'>, existingId?: string) => void;
  onClose: () => void;
}

export const CardModal: React.FC<CardModalProps> = ({ initialCard, onSave, onClose }) => {
  const [bankId, setBankId] = useState(initialCard?.bankId ?? 'tbank');
  const [bankName, setBankName] = useState(initialCard?.bankName ?? 'Т-Банк');
  const [cardName, setCardName] = useState(initialCard?.cardName ?? 'Black');
  const [color, setColor] = useState(initialCard?.color ?? '#FFDD2D');
  const [accentColor, setAccentColor] = useState(initialCard?.accentColor ?? '#333333');
  const [textColor, setTextColor] = useState(initialCard?.textColor ?? '#111827');
  const [hasLimit, setHasLimit] = useState(initialCard ? initialCard.monthlyLimitRub !== null : true);
  const [monthlyLimitRub, setMonthlyLimitRub] = useState(
    initialCard?.monthlyLimitRub !== null && initialCard?.monthlyLimitRub !== undefined
      ? String(initialCard.monthlyLimitRub)
      : '3000'
  );
  const [baseRatePercent, setBaseRatePercent] = useState(
    initialCard ? String(initialCard.baseRatePercent) : '1'
  );
  const [manualEarnedRub, setManualEarnedRub] = useState(
    initialCard ? String(initialCard.manualEarnedRub) : '0'
  );
  const [resetDay, setResetDay] = useState(initialCard ? String(initialCard.resetDay) : '1');
  const [roundingMode, setRoundingMode] = useState<RoundingMode>(
    initialCard?.roundingMode ?? 'floor_100'
  );
  const [pointValue, setPointValue] = useState(
    initialCard ? String(initialCard.pointValue) : '1'
  );
  const [pickLimit, setPickLimit] = useState(
    initialCard?.pickLimit ? String(initialCard.pickLimit) : '4'
  );
  const [notes, setNotes] = useState(initialCard?.notes ?? '');

  const handleBankChange = (newBankId: string) => {
    setBankId(newBankId);
    const preset = BANK_PRESETS.find((b) => b.id === newBankId);
    if (!preset) return;
    setBankName(preset.id === 'custom' ? 'Мой банк' : preset.name);
    if (!initialCard) {
      setCardName(preset.shortName === 'Т-Банк' ? 'Black' : 'Основная');
      setHasLimit(preset.defaultLimitRub !== null);
      if (preset.defaultLimitRub !== null) {
        setMonthlyLimitRub(String(preset.defaultLimitRub));
      }
      setBaseRatePercent(String(preset.defaultBaseRate));
      setResetDay(String(preset.resetDay));
      setRoundingMode(preset.defaultRoundingMode);
      setPointValue(String(preset.defaultPointValue));
    }
    setColor(preset.color);
    setAccentColor(preset.accentColor);
    setTextColor(preset.textColor);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const limitVal = hasLimit ? Math.max(0, Number(monthlyLimitRub) || 0) : null;
    const baseRate = Math.max(0, Math.min(100, Number(baseRatePercent.replace(',', '.')) || 0));
    const manualVal = Math.max(0, Number(manualEarnedRub.replace(',', '.')) || 0);
    const reset = Math.max(1, Math.min(31, Number(resetDay) || 1));
    const pv = Math.max(0.1, Math.min(2, Number(pointValue.replace(',', '.')) || 1));
    const picks = Math.max(1, Math.min(15, Number(pickLimit) || 4));

    onSave(
      {
        bankId,
        bankName: bankName.trim() || 'Банк',
        cardName: cardName.trim() || 'Карта',
        color,
        accentColor,
        textColor,
        monthlyLimitRub: limitVal,
        baseRatePercent: baseRate,
        isActive: initialCard ? initialCard.isActive : true,
        resetDay: reset,
        manualEarnedRub: manualVal,
        pointValue: pv,
        roundingMode,
        pickLimit: picks,
        notes: notes.trim() || undefined,
      },
      initialCard?.id
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-body" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>
            {initialCard ? 'Редактировать карту' : 'Добавить карту банка'}
          </h2>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Банк
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {BANK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleBankChange(preset.id)}
                  className={`chip ${bankId === preset.id ? 'active' : ''}`}
                  style={
                    bankId === preset.id
                      ? { borderColor: preset.color, boxShadow: `0 0 0 1px ${preset.color}44` }
                      : undefined
                  }
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: preset.color,
                      display: 'inline-block',
                    }}
                  />
                  {preset.shortName}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Название банка
              </label>
              <input
                className="input"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Название карты
              </label>
              <input
                className="input"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="Например: Black, Мир, Кредитка"
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Базовый кэшбэк (%)
              </label>
              <input
                className="input"
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={baseRatePercent}
                onChange={(e) => setBaseRatePercent(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                День обновления
              </label>
              <input
                className="input"
                type="number"
                min="1"
                max="31"
                value={resetDay}
                onChange={(e) => setResetDay(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Выбор категорий
              </label>
              <input
                className="input"
                type="number"
                min="1"
                max="15"
                value={pickLimit}
                onChange={(e) => setPickLimit(e.target.value)}
                title="Сколько категорий можно выбрать в месяц"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Правило округления банка
              </label>
              <select
                className="input"
                value={roundingMode}
                onChange={(e) => setRoundingMode(e.target.value as RoundingMode)}
              >
                <option value="exact">Точно до копеек</option>
                <option value="floor_rub">Вниз до целого рубля</option>
                <option value="floor_100">Шаг 100 ₽ вниз (Т-Банк)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Ценность 1 балла (₽)
              </label>
              <input
                className="input"
                type="number"
                step="0.05"
                min="0.1"
                max="2"
                value={pointValue}
                onChange={(e) => setPointValue(e.target.value)}
                title="1 = живые рубли, 0.8-0.9 = бонусы"
              />
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', padding: 12, borderRadius: 12, border: '1px solid var(--border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500 }}>
              <input
                type="checkbox"
                checked={hasLimit}
                onChange={(e) => setHasLimit(e.target.checked)}
              />
              Есть месячный лимит кэшбэка
            </label>
            {hasLimit && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                    Лимит в месяц (₽)
                  </label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="100"
                    value={monthlyLimitRub}
                    onChange={(e) => setMonthlyLimitRub(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                    Уже накоплено вручную (₽)
                  </label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    value={manualEarnedRub}
                    onChange={(e) => setManualEarnedRub(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
              Заметка (опционально)
            </label>
            <input
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Например: нужна подписка Pro, или СБП без кэшбэка"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              {initialCard ? 'Сохранить изменения' : 'Добавить карту'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
