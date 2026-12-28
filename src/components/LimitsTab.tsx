import React, { useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Cloud,
  Download,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppState, BankCard, CategoryRule, PurchaseRecord, ThemeMode } from '../types';
import { getCardEarnedInMonth } from '../utils/matcher';
import {
  formatMonthLabel,
  generateIcsReminder,
  getCurrentMonthKey,
  getNextMonthReminderStatus,
  normalizeLoadedState,
} from '../utils/storage';
import { BankLogo } from './BankLogo';

interface LimitsTabProps {
  state: AppState;
  onRolloverMonth: (keepTemporaryRules: boolean) => void;
  onDeletePurchase: (purchaseId: string) => void;
  onToggleReminder: (enabled: boolean) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onImportJson: (newState: AppState) => void;
  onClearAllData: () => void;
  onOpenSync: () => void;
}

export const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { id: 'dark', label: 'Тёмная', desc: 'Глубокий тёмный фон', icon: <Moon size={16} /> },
  { id: 'light', label: 'Светлая', desc: 'Чистый светлый интерфейс', icon: <Sun size={16} /> },
  { id: 'system', label: 'Как в системе', desc: 'Автоподстройка под ОС', icon: <Monitor size={16} /> },
  { id: 'liquid-glass', label: 'Liquid Glass', desc: 'Полупрозрачное стекло', icon: <Sparkles size={16} /> },
];

export const LimitsTab: React.FC<LimitsTabProps> = ({
  state,
  onRolloverMonth,
  onDeletePurchase,
  onToggleReminder,
  onChangeTheme,
  onImportJson,
  onClearAllData,
  onOpenSync,
}) => {
  const [keepTempOnRollover, setKeepTempOnRollover] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentTheme: ThemeMode = state.settings.theme ?? 'dark';

  const monthPurchases = state.purchases
    .filter((p) => p.monthKey === state.settings.activeMonthKey)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  const totalEarnedThisMonth = state.cards.reduce(
    (sum, card) => sum + getCardEarnedInMonth(card, state.purchases, state.settings.activeMonthKey),
    0
  );

  const reminderInfo = getNextMonthReminderStatus(state.settings.activeMonthKey);

  const getMaxRateForCard = (card: BankCard, rules: CategoryRule[]) => {
    const rates = rules.filter((r) => r.cardId === card.id).map((r) => r.ratePercent);
    return Math.max(card.baseRatePercent, ...rates);
  };

  const handleNotificationToggle = async () => {
    if (!state.settings.reminderEnabled && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatusMessage('Браузер не дал разрешение на уведомления. Можно скачать напоминание в календарь (.ics).');
        return;
      }
      new Notification('Кэшбэк-Штурман', {
        body: 'Напоминания о выборе категорий 1-го числа включены!',
      });
    }
    onToggleReminder(!state.settings.reminderEnabled);
  };

  const handleDownloadIcs = () => {
    const blob = new Blob([generateIcsReminder()], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cashback-monthly-reminder.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cashback-backup-${getCurrentMonthKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppState>;
      if (!Array.isArray(parsed.cards) || !Array.isArray(parsed.rules)) {
        throw new Error('Неверный формат файла');
      }
      onImportJson(normalizeLoadedState(parsed));
      setStatusMessage('Резервная копия успешно восстановлена!');
    } catch {
      setStatusMessage('Ошибка чтения файла резервной копии.');
    }
  };

  const cardById = new Map(state.cards.map((c) => [c.id, c]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Month Summary & Rollover */}
      <div className="card-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Активный расчётный месяц</div>
            <h2 style={{ margin: '2px 0 4px', fontSize: 20, textTransform: 'capitalize' }}>
              {formatMonthLabel(state.settings.activeMonthKey)}
            </h2>
            <div style={{ fontSize: 14, color: 'var(--accent-text)', fontWeight: 600 }}>
              Всего накоплено кэшбэка: {totalEarnedThisMonth.toLocaleString('ru-RU')} ₽
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onRolloverMonth(keepTempOnRollover);
                setStatusMessage(`Месяц обновлён до ${formatMonthLabel(getCurrentMonthKey())}!`);
              }}
            >
              <RefreshCw size={15} />
              Обновить на новый месяц
            </button>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={keepTempOnRollover}
                onChange={(e) => setKeepTempOnRollover(e.target.checked)}
              />
              Оставить текущие категории (сбросить только лимиты)
            </label>
          </div>
        </div>

        {(reminderInfo.needsNewMonthUpdate || reminderInfo.isEndOfMonthSoon) && (
          <div
            className="badge-amber"
            style={{ marginTop: 12, padding: '10px 12px', borderRadius: 12, fontSize: 13 }}
          >
            {reminderInfo.needsNewMonthUpdate
              ? `Наступил новый месяц (${formatMonthLabel(reminderInfo.currentMonthKey)}). Обновите категории в банках и нажмите «Обновить на новый месяц».`
              : `До конца месяца осталось ${reminderInfo.daysLeftInMonth} дн. — не забудьте выбрать категории в банках на следующий месяц!`}
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="badge-emerald" style={{ padding: '10px 14px', borderRadius: 12, fontSize: 13 }}>
          {statusMessage}
        </div>
      )}

      {/* Per-card Limits */}
      <div className="card-panel">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Лимиты по картам</h3>
        {state.cards.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Карты ещё не добавлены. Перейдите во вкладку «Мои карты», чтобы добавить первую.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {state.cards.map((card) => {
              const earned = getCardEarnedInMonth(card, state.purchases, state.settings.activeMonthKey);
              const maxRate = getMaxRateForCard(card, state.rules);
              const remainingRub =
                card.monthlyLimitRub !== null ? Math.max(0, card.monthlyLimitRub - earned) : null;
              const pct =
                card.monthlyLimitRub && card.monthlyLimitRub > 0
                  ? Math.min(100, Math.round((earned / card.monthlyLimitRub) * 100))
                  : 0;
              const spendCapacity =
                remainingRub !== null && maxRate > 0 ? Math.round((remainingRub / maxRate) * 100) : null;

              return (
                <div
                  key={card.id}
                  style={{
                    background: 'var(--bg-secondary)',
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <BankLogo bankId={card.bankId} bankName={card.bankName} color={card.color} size={24} />
                      <span style={{ fontWeight: 700 }}>
                        {card.bankName} · {card.cardName}
                      </span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>
                      {earned.toLocaleString('ru-RU')}
                      {card.monthlyLimitRub !== null
                        ? ` / ${card.monthlyLimitRub.toLocaleString('ru-RU')} ₽`
                        : ' ₽ (без лимита)'}
                    </span>
                  </div>
                  {card.monthlyLimitRub !== null && (
                    <>
                      <div className="progress-track">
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                        <span>Остаток кэшбэка: {(remainingRub ?? 0).toLocaleString('ru-RU')} ₽</span>
                        {spendCapacity !== null && maxRate > 0 && (
                          <span>Хватит на ~{spendCapacity.toLocaleString('ru-RU')} ₽ покупок при {maxRate}%</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Purchase History */}
      <div className="card-panel">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
          Записанные покупки ({monthPurchases.length})
        </h3>
        {monthPurchases.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Пока нет записанных покупок за этот месяц. Нажимайте «Записать покупку» во вкладке «Чем платить», чтобы лимиты считались автоматически.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {monthPurchases.map((p: PurchaseRecord) => {
              const card = cardById.get(p.cardId);
              const dateLabel = new Date(p.dateISO).toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {card && (
                      <BankLogo bankId={card.bankId} bankName={card.bankName} color={card.color} size={28} />
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        {p.merchantName}{' '}
                        <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                          · {p.categoryName}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {card ? `${card.bankName} ${card.cardName}` : 'Карта'} · {dateLabel}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        {p.amountRub.toLocaleString('ru-RU')} ₽
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--accent-text)', fontWeight: 600 }}>
                        +{p.cashbackRub.toLocaleString('ru-RU')} ₽ ({p.ratePercent}%)
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onDeletePurchase(p.id)}
                      title="Удалить запись"
                    >
                      <Trash2 size={14} color="var(--badge-rose-text)" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Appearance Theme Selector */}
      <div className="card-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Palette size={17} color="var(--accent-text)" />
          <h3 style={{ margin: 0, fontSize: 16 }}>Оформление интерфейса</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 8 }}>
          {THEME_OPTIONS.map((opt) => {
            const active = currentTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTheme(opt.id)}
                className="btn"
                style={{
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  padding: '10px 12px',
                  background: active ? 'var(--emerald-soft)' : 'var(--bg-secondary)',
                  borderColor: active ? 'var(--emerald)' : 'var(--border)',
                  color: active ? 'var(--badge-emerald-text)' : 'var(--text-primary)',
                }}
              >
                {opt.icon}
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 400 }}>
                    {opt.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reminders & Sync & Backup */}
      <div className="card-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>Синхронизация, напоминания и бэкап</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={onOpenSync}>
            <Cloud size={15} />
            Синхронизация (QR / Облако)
          </button>
          <button
            type="button"
            className={`btn ${state.settings.reminderEnabled ? 'btn-primary' : ''}`}
            onClick={() => void handleNotificationToggle()}
          >
            <Bell size={15} />
            {state.settings.reminderEnabled ? 'Уведомления включены' : 'Уведомления 1-го числа'}
          </button>
          <button type="button" className="btn" onClick={handleDownloadIcs}>
            <Calendar size={15} />
            В календарь (.ics)
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <button type="button" className="btn btn-sm" onClick={handleExportJson}>
            <Download size={14} /> Экспорт JSON
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> Импорт JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => void handleImportFile(e)}
          />
          {confirmClear ? (
            <div style={{ display: 'inline-flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                  setStatusMessage('Все данные очищены.');
                }}
              >
                Точно очистить всё?
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setConfirmClear(false)}
              >
                Отмена
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmClear(true)}>
              <RotateCcw size={14} /> Очистить все данные
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
