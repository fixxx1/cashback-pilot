import React, { useEffect, useMemo, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Copy, QrCode, RefreshCw, X } from 'lucide-react';
import { AppState } from '../types';
import {
  buildCompactTransferPayload,
  generateQrCodeDataUrl,
  generateSyncCode,
  pullStateFromCloud,
  pushStateToCloud,
} from '../utils/sync';

interface SyncModalProps {
  state: AppState;
  onUpdateSyncCode: (code: string, syncedAt?: string) => void;
  onApplyImportedState: (imported: AppState, syncedAt?: string) => void;
  onClose: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  state,
  onUpdateSyncCode,
  onApplyImportedState,
  onClose,
}) => {
  const [mode, setMode] = useState<'qr' | 'cloud'>('qr');
  const [includePurchasesInQr, setIncludePurchasesInQr] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [qrImage, setQrImage] = useState<string>('');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const [syncCode, setSyncCode] = useState(state.settings.syncCode ?? '');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const transferUrl = useMemo(() => {
    const payload = buildCompactTransferPayload(state, includePurchasesInQr);
    return `${window.location.origin}${window.location.pathname}?sync=${payload}`;
  }, [state, includePurchasesInQr]);

  useEffect(() => {
    setQrUrl(transferUrl);
    if (transferUrl.length > 2600) {
      setQrImage('');
      return;
    }
    let cancelled = false;
    void generateQrCodeDataUrl(transferUrl)
      .then((url) => {
        if (!cancelled) setQrImage(url);
      })
      .catch(() => {
        if (!cancelled) setQrImage('');
      });
    return () => {
      cancelled = true;
    };
  }, [transferUrl]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} скопирован(а)!`);
      setTimeout(() => setCopyStatus(null), 2500);
    } catch {
      setCopyStatus('Не удалось скопировать — выделите текст вручную.');
    }
  };

  const handleCloudPush = async () => {
    const code = syncCode.trim();
    if (code.length < 8) {
      setCloudMsg({ ok: false, text: 'Код синхронизации должен быть не короче 8 символов.' });
      return;
    }
    setCloudBusy(true);
    setCloudMsg(null);
    onUpdateSyncCode(code);
    const res = await pushStateToCloud(code, state);
    setCloudBusy(false);
    if (res.ok) {
      onUpdateSyncCode(code, res.updatedAt);
      setCloudMsg({ ok: true, text: 'База сохранена в облако Cloudflare! На втором устройстве введите этот же код и нажмите «Загрузить».' });
    } else {
      setCloudMsg({ ok: false, text: res.error || 'Ошибка отправки' });
    }
  };

  const handleCloudPull = async () => {
    const code = syncCode.trim();
    if (code.length < 8) {
      setCloudMsg({ ok: false, text: 'Введите код длиной от 8 символов.' });
      return;
    }
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await pullStateFromCloud(code);
    setCloudBusy(false);
    if (res.ok && res.state) {
      onApplyImportedState(
        {
          ...res.state,
          settings: {
            ...res.state.settings,
            syncCode: code,
            lastCloudSyncAt: res.updatedAt,
          },
        },
        res.updatedAt
      );
      setCloudMsg({ ok: true, text: 'Данные успешно загружены из облака!' });
    } else {
      setCloudMsg({ ok: false, text: res.error || 'Данные по этому коду не найдены.' });
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-body" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Синхронизация ПК и телефона</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn ${mode === 'qr' ? 'btn-primary' : ''}`}
            onClick={() => setMode('qr')}
          >
            <QrCode size={16} /> По QR-коду
          </button>
          <button
            type="button"
            className={`btn ${mode === 'cloud' ? 'btn-primary' : ''}`}
            onClick={() => setMode('cloud')}
          >
            <Cloud size={16} /> Облако Cloudflare
          </button>
        </div>

        {mode === 'qr' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
              Откройте камеру телефона и наведите на QR-код — все карты, категории и магазины откроются и предложат сохраниться в телефоне.
            </div>

            {qrImage ? (
              <div style={{ background: '#ffffff', padding: 12, borderRadius: 16 }}>
                <img src={qrImage} alt="QR синхронизации" style={{ width: 240, height: 240, display: 'block' }} />
              </div>
            ) : (
              <div className="badge-amber" style={{ padding: 12, borderRadius: 12, fontSize: 13 }}>
                Слишком много данных для QR-кода ({qrUrl.length} симв.). Выключите историю покупок ниже или используйте вкладку «Облако Cloudflare».
              </div>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includePurchasesInQr}
                onChange={(e) => setIncludePurchasesInQr(e.target.checked)}
              />
              Включить историю покупок в QR ({qrUrl.length} симв.)
            </label>

            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              onClick={() => void handleCopy(qrUrl, 'Ссылка переноса')}
            >
              <Copy size={15} /> Скопировать ссылку переноса
            </button>
            {copyStatus && <div style={{ fontSize: 12, color: 'var(--badge-emerald-text)' }}>{copyStatus}</div>}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Придумайте секретный код (минимум 8 символов) или сгенерируйте случайный — по нему данные синхронизируются через Cloudflare KV между любыми вашими устройствами.
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={syncCode}
                onChange={(e) => setSyncCode(e.target.value)}
                placeholder="Например: CP-ABCD-1234-XYZW"
              />
              <button
                type="button"
                className="btn"
                title="Сгенерировать надёжный код"
                onClick={() => setSyncCode(generateSyncCode())}
              >
                <RefreshCw size={15} />
              </button>
              {syncCode && (
                <button
                  type="button"
                  className="btn"
                  title="Скопировать код"
                  onClick={() => void handleCopy(syncCode, 'Код')}
                >
                  <Copy size={15} />
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={cloudBusy}
                onClick={() => void handleCloudPush()}
              >
                <CloudUpload size={16} /> Сохранить в облако
              </button>
              <button
                type="button"
                className="btn"
                disabled={cloudBusy}
                onClick={() => void handleCloudPull()}
              >
                <CloudDownload size={16} /> Загрузить из облака
              </button>
            </div>

            {state.settings.lastCloudSyncAt && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Последняя синхронизация:{' '}
                {new Date(state.settings.lastCloudSyncAt).toLocaleString('ru-RU')}
              </div>
            )}

            {copyStatus && <div style={{ fontSize: 12, color: 'var(--badge-emerald-text)' }}>{copyStatus}</div>}

            {cloudMsg && (
              <div
                className={cloudMsg.ok ? 'badge-emerald' : 'badge-rose'}
                style={{ padding: '10px 12px', borderRadius: 12, fontSize: 13 }}
              >
                {cloudMsg.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
