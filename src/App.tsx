import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Cloud,
  CreditCard,
  Download,
  PieChart,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { CardModal } from './components/CardModal';
import { CardsTab } from './components/CardsTab';
import { CategoryModal } from './components/CategoryModal';
import { CheckTab } from './components/CheckTab';
import { LimitsTab } from './components/LimitsTab';
import { MccTab } from './components/MccTab';
import { OptimizerTab } from './components/OptimizerTab';
import { ScreenshotImportModal } from './components/ScreenshotImportModal';
import { SyncModal } from './components/SyncModal';
import { AppState, BankCard, CardRecommendation, CategoryRule } from './types';
import { calculateCashbackAmount } from './utils/matcher';
import {
  createDemoState,
  formatMonthLabel,
  getCurrentMonthKey,
  getNextMonthReminderStatus,
  loadState,
  saveState,
} from './utils/storage';
import { decodeStateFromSyncParam } from './utils/sync';

type TabId = 'check' | 'cards' | 'optimizer' | 'limits' | 'mcc';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('check');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<BankCard | null>(null);

  const [categoryModalCard, setCategoryModalCard] = useState<BankCard | null>(null);
  const [editingRule, setEditingRule] = useState<CategoryRule | null>(null);

  const [ocrModalOpen, setOcrModalOpen] = useState(false);
  const [ocrDefaultCardId, setOcrDefaultCardId] = useState<string | undefined>(undefined);

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [pendingQrImport, setPendingQrImport] = useState<AppState | null>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('sync');
      return param ? decodeStateFromSyncParam(param) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const clearSyncQueryParam = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('sync');
      window.history.replaceState({}, '', url.pathname + url.search);
    } catch {
      // ignore
    }
  };

  const reminderStatus = getNextMonthReminderStatus(state.settings.activeMonthKey);
  const showTopReminder =
    (reminderStatus.needsNewMonthUpdate || reminderStatus.isEndOfMonthSoon) &&
    state.settings.lastReminderDismissedMonth !== reminderStatus.currentMonthKey;

  const handleSaveCard = (cardData: Omit<BankCard, 'id'>, existingId?: string) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          cards: prev.cards.map((c) => (c.id === existingId ? { ...cardData, id: existingId } : c)),
        };
      }
      const newCard: BankCard = {
        ...cardData,
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return { ...prev, cards: [...prev.cards, newCard] };
    });
    setCardModalOpen(false);
    setEditingCard(null);
  };

  const handleToggleCardActive = (cardId: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === cardId ? { ...c, isActive: !c.isActive } : c)),
    }));
  };

  const handleDeleteCard = (cardId: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      rules: prev.rules.filter((r) => r.cardId !== cardId),
    }));
  };

  const handleSaveRule = (ruleData: Omit<CategoryRule, 'id'>, existingId?: string) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          rules: prev.rules.map((r) => (r.id === existingId ? { ...ruleData, id: existingId } : r)),
        };
      }
      const newRule: CategoryRule = {
        ...ruleData,
        id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return { ...prev, rules: [...prev.rules, newRule] };
    });
    setCategoryModalCard(null);
    setEditingRule(null);
  };

  const handleDeleteRule = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
    }));
  };

  const handleOcrImport = (
    cardId: string,
    importedRules: Omit<CategoryRule, 'id' | 'cardId'>[],
    replaceTemporary: boolean
  ) => {
    setState((prev) => {
      const keptRules = replaceTemporary
        ? prev.rules.filter((r) => r.cardId !== cardId || r.isPermanent)
        : prev.rules;

      const addedRules: CategoryRule[] = importedRules.map((r, idx) => ({
        ...r,
        id: `rule-ocr-${Date.now()}-${idx}`,
        cardId,
      }));

      return {
        ...prev,
        rules: [...keptRules, ...addedRules],
      };
    });
    setOcrModalOpen(false);
    setOcrDefaultCardId(undefined);
  };

  const handleApplyOptimizerPlan = (
    chosenByCard: Record<string, Omit<CategoryRule, 'id' | 'cardId'>[]>,
    replaceTemporary: boolean
  ) => {
    setState((prev) => {
      const affectedIds = new Set(Object.keys(chosenByCard));
      const keptRules = replaceTemporary
        ? prev.rules.filter((r) => !affectedIds.has(r.cardId) || r.isPermanent)
        : prev.rules;

      const addedRules: CategoryRule[] = [];
      for (const [cardId, list] of Object.entries(chosenByCard)) {
        list.forEach((r, idx) => {
          addedRules.push({
            ...r,
            id: `rule-opt-${Date.now()}-${cardId}-${idx}`,
            cardId,
          });
        });
      }

      return {
        ...prev,
        rules: [...keptRules, ...addedRules],
      };
    });
  };

  const handleLogPurchase = (
    rec: CardRecommendation,
    amountRub: number,
    merchantLabel: string
  ) => {
    const rawCashback = calculateCashbackAmount(
      amountRub,
      rec.effectiveRatePercent,
      rec.card.roundingMode
    );
    let cap = Infinity;
    if (rec.remainingMonthlyLimitRub !== null) cap = Math.min(cap, rec.remainingMonthlyLimitRub);
    if (rec.remainingCategoryLimitRub !== null) cap = Math.min(cap, rec.remainingCategoryLimitRub);
    const cashbackRub = cap === Infinity ? rawCashback : Math.min(rawCashback, cap);

    setState((prev) => ({
      ...prev,
      purchases: [
        ...prev.purchases,
        {
          id: `purchase-${Date.now()}`,
          dateISO: new Date().toISOString(),
          monthKey: prev.settings.activeMonthKey,
          cardId: rec.card.id,
          categoryId: rec.matchedRule?.categoryId ?? 'all',
          categoryName: rec.matchedRule?.categoryName ?? 'На все покупки',
          merchantName: merchantLabel,
          amountRub,
          ratePercent: rec.effectiveRatePercent,
          cashbackRub,
        },
      ],
    }));
  };

  const handleRolloverMonth = (keepTemporaryRules: boolean) => {
    const currentKey = getCurrentMonthKey();
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => ({ ...c, manualEarnedRub: 0 })),
      rules: keepTemporaryRules ? prev.rules : prev.rules.filter((r) => r.isPermanent),
      settings: {
        ...prev.settings,
        activeMonthKey: currentKey,
        lastReminderDismissedMonth: currentKey,
      },
    }));
  };

  const handleAddCustomMerchant = (name: string, categoryId: string, mcc?: string) => {
    setState((prev) => ({
      ...prev,
      customMerchants: [
        ...prev.customMerchants,
        {
          id: `cm-${Date.now()}`,
          name,
          categoryId,
          mcc,
        },
      ],
    }));
  };

  const navItems: { id: TabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'check', label: 'Чем платить', shortLabel: 'Оплата', icon: <Search size={18} /> },
    { id: 'cards', label: 'Мои карты', shortLabel: 'Карты', icon: <CreditCard size={18} /> },
    { id: 'optimizer', label: 'Подбор 1-го', shortLabel: 'Подбор', icon: <Wand2 size={18} /> },
    { id: 'limits', label: 'Лимиты', shortLabel: 'Лимиты', icon: <PieChart size={18} /> },
    { id: 'mcc', label: 'MCC / Магазины', shortLabel: 'MCC', icon: <BookOpen size={18} /> },
  ];

  return (
    <div className="app-shell">
      {/* Header */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: 'linear-gradient(135deg, #10b981, #059669)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#052e16',
              fontWeight: 900,
              fontSize: 18,
            }}
          >
            %
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>
              Кэшбэк-Штурман
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
              {formatMonthLabel(state.settings.activeMonthKey)}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSyncModalOpen(true)}
            title="Синхронизация ПК и телефона"
          >
            <Cloud size={14} color="#93c5fd" /> Синхр.
          </button>

          {installPrompt && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={async () => {
                await installPrompt.prompt();
                const res = await installPrompt.userChoice;
                if (res.outcome === 'accepted') setInstallPrompt(null);
              }}
            >
              <Download size={14} /> Установить
            </button>
          )}

          <nav className="desktop-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="btn btn-sm"
                style={{
                  background: activeTab === item.id ? 'var(--emerald-soft)' : 'transparent',
                  borderColor: activeTab === item.id ? 'var(--emerald)' : 'transparent',
                  color: activeTab === item.id ? '#6ee7b7' : 'var(--text-secondary)',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Pending QR import confirmation */}
      {pendingQrImport && (
        <div
          style={{
            marginBottom: 14,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.5)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, color: '#a7f3d0' }}>
            Получена конфигурация по QR/ссылке: <b>{pendingQrImport.cards.length} карт</b> и{' '}
            <b>{pendingQrImport.rules.length} категорий</b>. Загрузить её на это устройство?
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setState(pendingQrImport);
                setPendingQrImport(null);
                clearSyncQueryParam();
              }}
            >
              Загрузить
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPendingQrImport(null);
                clearSyncQueryParam();
              }}
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {/* Month reminder banner */}
      {showTopReminder && (
        <div
          style={{
            marginBottom: 14,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#fde68a' }}>
            <AlertCircle size={18} />
            <span>
              {reminderStatus.needsNewMonthUpdate
                ? `Наступил новый месяц (${formatMonthLabel(reminderStatus.currentMonthKey)}). Обновите категории кэшбэка!`
                : `До 1-го числа осталось ${reminderStatus.daysLeftInMonth} дн. — проверьте выбор категорий на новый месяц.`}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setActiveTab('optimizer')}
            >
              <Sparkles size={14} /> Подобрать
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    lastReminderDismissedMonth: reminderStatus.currentMonthKey,
                  },
                }))
              }
            >
              Скрыть
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main>
        {activeTab === 'check' && (
          <CheckTab
            cards={state.cards}
            rules={state.rules}
            purchases={state.purchases}
            customMerchants={state.customMerchants}
            activeMonthKey={state.settings.activeMonthKey}
            onLogPurchase={handleLogPurchase}
            onAddCustomMerchant={handleAddCustomMerchant}
          />
        )}

        {activeTab === 'cards' && (
          <CardsTab
            cards={state.cards}
            rules={state.rules}
            purchases={state.purchases}
            activeMonthKey={state.settings.activeMonthKey}
            onAddCard={() => {
              setEditingCard(null);
              setCardModalOpen(true);
            }}
            onEditCard={(card) => {
              setEditingCard(card);
              setCardModalOpen(true);
            }}
            onToggleCardActive={handleToggleCardActive}
            onDeleteCard={handleDeleteCard}
            onAddCategory={(card) => {
              setCategoryModalCard(card);
              setEditingRule(null);
            }}
            onEditCategory={(card, rule) => {
              setCategoryModalCard(card);
              setEditingRule(rule);
            }}
            onDeleteCategory={handleDeleteRule}
            onOpenScreenshotImport={(cardId) => {
              setOcrDefaultCardId(cardId);
              setOcrModalOpen(true);
            }}
            onOpenOptimizer={() => setActiveTab('optimizer')}
          />
        )}

        {activeTab === 'optimizer' && (
          <OptimizerTab
            cards={state.cards}
            onApplyPlan={handleApplyOptimizerPlan}
          />
        )}

        {activeTab === 'limits' && (
          <LimitsTab
            state={state}
            onRolloverMonth={handleRolloverMonth}
            onDeletePurchase={(id) =>
              setState((prev) => ({
                ...prev,
                purchases: prev.purchases.filter((p) => p.id !== id),
              }))
            }
            onToggleReminder={(enabled) =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, reminderEnabled: enabled },
              }))
            }
            onImportJson={(imported) => setState(imported)}
            onResetDemo={() => setState(createDemoState())}
            onOpenSync={() => setSyncModalOpen(true)}
          />
        )}

        {activeTab === 'mcc' && (
          <MccTab
            customMerchants={state.customMerchants}
            onAddCustomMerchant={handleAddCustomMerchant}
            onDeleteCustomMerchant={(id) =>
              setState((prev) => ({
                ...prev,
                customMerchants: prev.customMerchants.filter((m) => m.id !== id),
              }))
            }
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              style={{
                background: 'transparent',
                border: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '6px 2px',
                cursor: 'pointer',
                color: isActive ? '#34d399' : 'var(--text-secondary)',
                fontSize: 10,
                fontWeight: isActive ? 700 : 500,
              }}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {cardModalOpen && (
        <CardModal
          initialCard={editingCard}
          onSave={handleSaveCard}
          onClose={() => {
            setCardModalOpen(false);
            setEditingCard(null);
          }}
        />
      )}

      {categoryModalCard && (
        <CategoryModal
          card={categoryModalCard}
          initialRule={editingRule}
          onSave={handleSaveRule}
          onClose={() => {
            setCategoryModalCard(null);
            setEditingRule(null);
          }}
        />
      )}

      {ocrModalOpen && (
        <ScreenshotImportModal
          cards={state.cards}
          defaultCardId={ocrDefaultCardId}
          onImport={handleOcrImport}
          onClose={() => {
            setOcrModalOpen(false);
            setOcrDefaultCardId(undefined);
          }}
        />
      )}

      {syncModalOpen && (
        <SyncModal
          state={state}
          onUpdateSyncCode={(code, syncedAt) =>
            setState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                syncCode: code,
                lastCloudSyncAt: syncedAt ?? prev.settings.lastCloudSyncAt,
              },
            }))
          }
          onApplyImportedState={(imported) => setState(imported)}
          onClose={() => setSyncModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
