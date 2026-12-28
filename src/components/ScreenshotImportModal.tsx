import React, { useRef, useState } from 'react';
import { Camera, CheckSquare, ClipboardPaste, Plus, Square, Trash2, Upload, X } from 'lucide-react';
import { CATEGORY_PRESETS } from '../data/catalog';
import { BankCard, CategoryRule, PaymentMethodRule } from '../types';
import {
  ParsedCategoryCandidate,
  parseBankCashbackText,
  recognizeCashbackFromImage,
} from '../utils/ocrParser';

interface ScreenshotImportModalProps {
  cards: BankCard[];
  defaultCardId?: string;
  onImport: (
    cardId: string,
    rules: Omit<CategoryRule, 'id' | 'cardId'>[],
    replaceTemporary: boolean
  ) => void;
  onClose: () => void;
}

export const ScreenshotImportModal: React.FC<ScreenshotImportModalProps> = ({
  cards,
  defaultCardId,
  onImport,
  onClose,
}) => {
  const [selectedCardId, setSelectedCardId] = useState(defaultCardId || cards[0]?.id || '');
  const [replaceTemporary, setReplaceTemporary] = useState(true);
  const [includeEnglish, setIncludeEnglish] = useState(false);
  const [lastImageBlob, setLastImageBlob] = useState<File | Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [candidates, setCandidates] = useState<ParsedCategoryCandidate[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedCount = candidates.filter((c) => c.selected).length;

  const handleImageFile = async (file: File | Blob, useEnglishOverride?: boolean) => {
    setErrorMsg('');
    setIsProcessing(true);
    setProgress(0.05);
    setStatusText('Подготовка изображения...');
    setLastImageBlob(file);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    try {
      const { rawText: text, candidates: parsed } = await recognizeCashbackFromImage(
        file,
        (msg, p) => {
          setStatusText(msg);
          setProgress(p);
        },
        { includeEnglish: useEnglishOverride ?? includeEnglish }
      );
      setRawText(text);
      setCandidates(parsed);
      if (parsed.length === 0) {
        setErrorMsg(
          'Категории не определились автоматически. Поправьте текст ниже и нажмите «Разобрать текст», или добавьте строки вручную.'
        );
      }
    } catch (err) {
      setErrorMsg(
        `Не удалось распознать скриншот (${err instanceof Error ? err.message : 'ошибка OCR'}). Проверьте интернет для первой загрузки русского словаря или вставьте текст вручную.`
      );
    } finally {
      setIsProcessing(false);
      setProgress(1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          void handleImageFile(blob);
          return;
        }
      }
    }
  };

  const handleParseManualText = () => {
    const parsed = parseBankCashbackText(rawText);
    setCandidates(parsed);
    if (parsed.length === 0) {
      setErrorMsg('Не найдено строк вида «Супермаркеты 5%» или «5% Аптеки».');
    } else {
      setErrorMsg('');
    }
  };

  const updateCandidate = (id: string, patch: Partial<ParsedCategoryCandidate>) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (patch.categoryId) {
          const preset = CATEGORY_PRESETS.find((p) => p.id === patch.categoryId);
          if (preset) {
            next.categoryName = preset.name;
            next.mccCodes = preset.mccCodes;
            next.keywords = preset.aliases.slice(0, 4);
            next.matchedPreset = preset;
            next.isPartner = false;
          }
        }
        return next;
      })
    );
  };

  const toggleAll = (val: boolean) => {
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: val })));
  };

  const addEmptyRow = () => {
    const def = CATEGORY_PRESETS[1];
    setCandidates((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        rawText: '',
        categoryId: def.id,
        categoryName: def.name,
        ratePercent: 5,
        mccCodes: def.mccCodes,
        keywords: def.aliases.slice(0, 4),
        matchedPreset: def,
        paymentMethod: 'any',
        isPartner: false,
        selected: true,
      },
    ]);
  };

  const handleSave = () => {
    const chosen = candidates.filter((c) => c.selected);
    if (!selectedCardId || chosen.length === 0) return;
    const rulesToSave: Omit<CategoryRule, 'id' | 'cardId'>[] = chosen.map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      ratePercent: c.ratePercent,
      categoryLimitRub: null,
      mccCodes: c.isPartner ? [] : c.mccCodes,
      keywords:
        c.keywords.length > 0
          ? c.keywords
          : c.matchedPreset
          ? c.matchedPreset.aliases.slice(0, 4)
          : [c.categoryName],
      paymentMethod: c.paymentMethod,
      isPartner: c.isPartner,
      isPermanent: false,
    }));
    onImport(selectedCardId, rulesToSave, replaceTemporary);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} onPaste={handlePaste}>
      <div className="modal-body" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Camera size={20} color="var(--accent-text)" />
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Импорт со скриншота из банка</h2>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Отметьте галочками только нужные категории (если на скрине весь список предложений)
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {cards.length === 0 ? (
          <div className="badge badge-rose" style={{ padding: 12, borderRadius: 12, width: '100%' }}>
            Сначала добавьте хотя бы одну карту во вкладке «Мои карты».
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                  Куда сохранить категории
                </label>
                <select
                  className="input"
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(e.target.value)}
                >
                  {cards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.bankName} · {card.cardName}
                    </option>
                  ))}
                </select>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={replaceTemporary}
                  onChange={(e) => setReplaceTemporary(e.target.checked)}
                />
                Заменить старые месячные категории
              </label>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: '2px dashed var(--border-strong)',
                borderRadius: 16,
                padding: 16,
                textAlign: 'center',
                cursor: 'pointer',
                background: 'var(--bg-secondary)',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageFile(f);
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 6, color: 'var(--badge-emerald-text)' }}>
                <Upload size={20} />
                <ClipboardPaste size={20} />
              </div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>
                Выбрать скриншот или вставить картинку (Ctrl+V)
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Автоматическое повышение резкости и инверсия тёмной темы
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeEnglish}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIncludeEnglish(next);
                  if (lastImageBlob) void handleImageFile(lastImageBlob, next);
                }}
              />
              Искать также английские слова (Ozon, WB — может снижать точность кириллицы)
            </label>

            {isProcessing && (
              <div style={{ background: 'var(--bg-secondary)', padding: 12, borderRadius: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <span>{statusText}</span>
                  <span>{Math.round(progress * 100)}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.round(progress * 100)}%`, background: 'var(--emerald)' }}
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="badge-amber" style={{ padding: '10px 12px', borderRadius: 12, fontSize: 13 }}>
                {errorMsg}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: previewUrl ? '110px 1fr' : '1fr', gap: 12 }}>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Скриншот банка"
                  style={{
                    width: 110,
                    maxHeight: 150,
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                  }}
                />
              )}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Текст (распознанный или вставленный вручную)
                  </label>
                  <button type="button" className="btn btn-sm" onClick={handleParseManualText}>
                    Разобрать текст
                  </button>
                </div>
                <textarea
                  className="input"
                  rows={3}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={'Пример:\nСупермаркеты 5%\nАптеки 7%\n1% на все покупки'}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>
                  Распознано: {candidates.length} · Выбрано: {selectedCount}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {candidates.length > 0 && (
                    <>
                      <button type="button" className="btn btn-sm" onClick={() => toggleAll(true)}>
                        <CheckSquare size={13} /> Все
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => toggleAll(false)}>
                        <Square size={13} /> Снять
                      </button>
                    </>
                  )}
                  <button type="button" className="btn btn-sm" onClick={addEmptyRow}>
                    <Plus size={14} /> Строка
                  </button>
                </div>
              </div>

              {candidates.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {candidates.map((cand) => (
                    <div
                      key={cand.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        background: 'var(--bg-secondary)',
                        padding: 8,
                        borderRadius: 12,
                        border: cand.selected ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid var(--border)',
                        opacity: cand.selected ? 1 : 0.55,
                      }}
                    >
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={cand.selected}
                          onChange={(e) => updateCandidate(cand.id, { selected: e.target.checked })}
                          style={{ width: 18, height: 18, flexShrink: 0, cursor: 'pointer' }}
                          title="Включить в импорт"
                        />

                        <select
                          className="input"
                          style={{ flex: 1, minWidth: 0, padding: '8px 8px', fontSize: 13, fontWeight: 600 }}
                          value={
                            CATEGORY_PRESETS.some((p) => p.id === cand.categoryId)
                              ? cand.categoryId
                              : '__custom__'
                          }
                          onChange={(e) => {
                            if (e.target.value !== '__custom__') {
                              updateCandidate(cand.id, { categoryId: e.target.value });
                            }
                          }}
                        >
                          {CATEGORY_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.icon} {p.name}
                            </option>
                          ))}
                          {!CATEGORY_PRESETS.some((p) => p.id === cand.categoryId) && (
                            <option value="__custom__">
                              {cand.isPartner ? '🤝' : '📌'} {cand.categoryName}
                            </option>
                          )}
                        </select>

                        <div style={{ position: 'relative', width: 72, flexShrink: 0 }}>
                          <input
                            className="input"
                            style={{ padding: '8px 20px 8px 6px', textAlign: 'right', fontSize: 13, fontWeight: 700 }}
                            type="number"
                            step="any"
                            min="0.1"
                            max="100"
                            value={cand.ratePercent}
                            onChange={(e) =>
                              updateCandidate(cand.id, {
                                ratePercent: Math.max(0.1, Number(e.target.value) || 0),
                              })
                            }
                          />
                          <span style={{ position: 'absolute', right: 6, top: 9, fontSize: 12, color: 'var(--text-secondary)' }}>
                            %
                          </span>
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          style={{ padding: 8, flexShrink: 0 }}
                          onClick={() =>
                            setCandidates((prev) => prev.filter((item) => item.id !== cand.id))
                          }
                          aria-label="Удалить строку"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingLeft: 26, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <select
                            className="input"
                            style={{
                              width: 'auto',
                              maxWidth: '100%',
                              padding: '4px 8px',
                              fontSize: 11,
                              color: 'var(--text-secondary)',
                              borderRadius: 8,
                            }}
                            value={cand.paymentMethod}
                            onChange={(e) =>
                              updateCandidate(cand.id, {
                                paymentMethod: e.target.value as PaymentMethodRule,
                              })
                            }
                          >
                            <option value="any">Оплата: любая</option>
                            <option value="card_nfc">Только карта/NFC (не СБП)</option>
                            <option value="bank_app">В приложении банка</option>
                            <option value="qr_sbp">QR / СБП</option>
                          </select>

                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: cand.isPartner ? 'var(--badge-emerald-text)' : 'var(--text-muted)', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={cand.isPartner}
                              onChange={(e) =>
                                updateCandidate(cand.id, { isPartner: e.target.checked })
                              }
                            />
                            🤝 Партнёр
                          </label>
                        </div>

                        {!cand.isPartner && cand.mccCodes.length > 0 && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            MCC: {cand.mccCodes.slice(0, 3).join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Отмена
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={selectedCount === 0 || !selectedCardId}
                onClick={handleSave}
              >
                Сохранить выбранные ({selectedCount})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
