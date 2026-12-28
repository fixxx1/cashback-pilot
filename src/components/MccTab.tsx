import React, { useMemo, useState } from 'react';
import { Plus, Search, Store, Trash2 } from 'lucide-react';
import {
  CATEGORY_PRESETS,
  MCC_DESCRIPTIONS,
  MERCHANT_PRESETS,
  getCategoryById,
} from '../data/catalog';
import { CustomMerchant } from '../types';
import { normalizeText } from '../utils/matcher';

interface MccTabProps {
  customMerchants: CustomMerchant[];
  onAddCustomMerchant: (name: string, categoryId: string, mcc?: string) => void;
  onDeleteCustomMerchant: (id: string) => void;
}

export const MccTab: React.FC<MccTabProps> = ({
  customMerchants,
  onAddCustomMerchant,
  onDeleteCustomMerchant,
}) => {
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newCatId, setNewCatId] = useState('supermarkets');
  const [newMcc, setNewMcc] = useState('');

  const normSearch = normalizeText(search);

  const filteredMerchants = useMemo(() => {
    if (!normSearch) return MERCHANT_PRESETS;
    return MERCHANT_PRESETS.filter((m) => {
      const cat = getCategoryById(m.categoryId);
      const hay = [m.name, ...m.aliases, ...m.mccCodes, cat?.name ?? ''].map(normalizeText);
      return hay.some((s) => s.includes(normSearch));
    });
  }, [normSearch]);

  const filteredMccs = useMemo(() => {
    const entries = Object.entries(MCC_DESCRIPTIONS);
    if (!normSearch) return entries;
    return entries.filter(
      ([code, desc]) =>
        code.includes(normSearch) || normalizeText(desc).includes(normSearch)
    );
  }, [normSearch]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCustomMerchant(newName.trim(), newCatId, newMcc.trim() || undefined);
    setNewName('');
    setNewMcc('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card-panel">
        <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Справочник магазинов и MCC-кодов</h2>
        <div style={{ position: 'relative' }}>
          <Search size={17} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 13 }} />
          <input
            className="input"
            style={{ paddingLeft: 38 }}
            placeholder="Поиск по названию магазина, категории или 4-значному MCC..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Custom user merchants */}
      <div className="card-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Store size={17} color="var(--accent-text)" />
          <h3 style={{ margin: 0, fontSize: 16 }}>Мои сохранённые магазины ({customMerchants.length})</h3>
        </div>

        <form
          onSubmit={handleAdd}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginBottom: 12 }}
        >
          <input
            className="input"
            placeholder="Магазин (напр. Булочная №1)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <select
            className="input"
            value={newCatId}
            onChange={(e) => setNewCatId(e.target.value)}
          >
            {CATEGORY_PRESETS.filter((c) => c.id !== 'all').map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              placeholder="MCC"
              maxLength={4}
              value={newMcc}
              onChange={(e) => setNewMcc(e.target.value.replace(/\D/g, ''))}
            />
            <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
              <Plus size={16} />
            </button>
          </div>
        </form>

        {customMerchants.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {customMerchants.map((cm) => {
              const cat = getCategoryById(cm.categoryId);
              return (
                <div
                  key={cm.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 12,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    fontSize: 13,
                  }}
                >
                  <span>{cat?.icon ?? '🏪'}</span>
                  <span style={{ fontWeight: 600 }}>{cm.name}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{cat?.name}</span>
                  {cm.mcc && <span className="badge badge-blue">{cm.mcc}</span>}
                  <button
                    type="button"
                    onClick={() => onDeleteCustomMerchant(cm.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--badge-rose-text)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Popular stores */}
      <div className="card-panel">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
          Популярные сети и сервисы ({filteredMerchants.length})
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 }}>
          {filteredMerchants.map((m) => {
            const cat = getCategoryById(m.categoryId);
            return (
              <div
                key={m.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{m.name}</span>
                  <span className="badge badge-blue" style={{ fontSize: 11 }}>
                    {m.mccCodes.join(', ')}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {cat?.icon} {cat?.name}
                </div>
                {m.tip && (
                  <div style={{ fontSize: 11, color: 'var(--badge-amber-text)', marginTop: 4 }}>{m.tip}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* MCC table */}
      <div className="card-panel">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
          Коды MCC ({filteredMccs.length})
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 }}>
          {filteredMccs.map(([code, desc]) => {
            const cat = CATEGORY_PRESETS.find((c) => c.mccCodes.includes(code));
            return (
              <div
                key={code}
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  fontSize: 13,
                }}
              >
                <span className="badge badge-blue" style={{ fontFamily: 'monospace' }}>
                  {code}
                </span>
                <div>
                  <div style={{ fontWeight: 500 }}>{desc}</div>
                  {cat && (
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {cat.icon} {cat.name}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
