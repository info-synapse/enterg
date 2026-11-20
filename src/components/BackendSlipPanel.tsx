import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackendSlip, type ColumnsResult } from '@/state/BackendSlipContext';
import { useAuth } from '@/state/AuthContext';
import { money, odds } from '@/lib/format';

function Amount({ value, disabled, onChange }: { value: number; disabled: boolean; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value || ''));
  useEffect(() => setText(String(value || '')), [value]);
  return <input aria-label="Stake per column" className="input" style={{ width: 95 }} inputMode="decimal" disabled={disabled} value={text}
    placeholder="0.00" onChange={e => setText(e.target.value)} onBlur={() => { const n = Number(text.replace(',', '.')); if (Number.isFinite(n) && n >= 0 && n !== value) onChange(n); else setText(String(value || '')); }} />;
}
export function BackendSlipPanel() {
  const { draft: d, busy, error, act, reload } = useBackendSlip();
  const { balance } = useAuth(); const [columns, setColumns] = useState<ColumnsResult | null>(null);
  const currency = balance?.currency ?? 'EUR';
  const run = (a: Record<string, unknown>) => { void act(a).catch(() => {}); };
  useEffect(() => { if (!columns) return; const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setColumns(null); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [columns]);
  if (!d) return <div className="slip-body"><p>{error || 'Loading betslip…'}</p><button onClick={() => void reload().catch(() => {})}>Retry</button></div>;
  const systems = d.calculation?.systems ?? [];
  const size = d.variant === 2 ? new Set(d.lines.filter(l => l.group !== 'P').map(l => l.group)).size : d.lines.length;
  const rows = [
    ...d.lines.map(l => ({ key: `single:${l.id}`, count: 1, price: l.odds })),
    ...(d.lines.length >= 2 ? [{ key: 'straight', count: 1, price: d.lines.reduce((a, l) => a * l.odds, 1) }] : []),
    ...systems.filter(s => s.size !== size).map(s => ({ key: `system:${s.size}`, count: s.columnCount, price: s.couponOdds })),
  ];
  const cost = rows.reduce((n, r) => n + (d.stakes[r.key] || 0) * r.count, 0);
  const payout = rows.reduce((n, r) => n + (d.stakes[r.key] || 0) * r.count * d.factor * r.price, 0);
  function stake(key: string) { return <Amount value={d!.stakes[key] || 0} disabled={busy} onChange={value => run({ action: 'stake', key, value })} />; }
  const showColumns = async (system: number) => { try { const result = await act({ action: 'columns', size: system }); if (result) setColumns(result); } catch {} };
  return <div className="slip-body">
    {error && <p role="alert" className="alert">{error}</p>}
    <div className="row-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'calculate' })}>Update</button><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'clear' })}>Clear</button></div>
    {!d.lines.length && <div className="slip-empty">Select backend odds to add up to 20 selections.</div>}
    {d.lines.map(l => <div className="slip-item" key={l.id}>
      <div className="slip-item-top"><strong>{l.eventName}</strong><button className="icon-btn" aria-label={`Remove ${l.label}`} disabled={busy} onClick={() => run({ action: 'remove', id: l.id })}>×</button></div>
      <div>{l.marketName} · <strong>{l.label}</strong> <span className="num">{odds(l.odds)}</span></div>
      {l.blocked && <p role="status">Currently unavailable</p>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 8 }}>
        {d.variant === 2 ? <select className="input" aria-label={`Group for ${l.eventName}`} style={{ width: 65 }} value={l.group} disabled={busy} onChange={e => run({ action: 'line', id: l.id, group: e.target.value })}>{'ABCDEFGHIJKLP'.split('').map(g => <option key={g}>{g}</option>)}</select>
          : <label><input type="checkbox" checked={l.banker} disabled={busy} onChange={e => run({ action: 'line', id: l.id, banker: e.target.checked })} /> Banker</label>}
        {stake(`single:${l.id}`)}
      </div><div className="hint">Estimated winnings: {money((d.stakes[`single:${l.id}`] || 0) * d.factor * l.odds, currency)}</div>
    </div>)}
    {d.lines.length >= 2 && <section className="card"><strong>Straight ({d.lines.length}) · {odds(rows.find(r => r.key === 'straight')!.price)}</strong>{stake('straight')}<span>Estimated winnings: {money((d.stakes.straight || 0) * d.factor * rows.find(r => r.key === 'straight')!.price, currency)}</span></section>}
    {d.calculationError && <p className="alert" role="alert">{d.calculationError}</p>}
    {systems.filter(s => s.size !== size).map(s => <section className="card" key={s.size}>
      <strong>{s.size === 1 ? 'Singles system' : `Multiples ${s.size}/${size}`} · {odds(s.couponOdds)}</strong>
      <div>Lines: {s.columnCount} <button aria-label={`Show columns for system ${s.size}`} disabled={busy} onClick={() => void showColumns(s.size)}>?</button></div>
      {stake(`system:${s.size}`)}<span>Cost: {money((d.stakes[`system:${s.size}`] || 0) * s.columnCount, currency)}</span>
      <span>Estimated winnings: {money((d.stakes[`system:${s.size}`] || 0) * s.columnCount * d.factor * s.couponOdds, currency)}</span>
    </section>)}
    <div className="kv"><span>Total stake</span><strong>{money(cost, currency)}</strong></div><div className="kv"><span>Total payout</span><strong>{money(payout, currency)}</strong></div>
    <button className="btn btn-primary" disabled>Submit — placement not connected</button>
    {columns && createPortal(<div className="backdrop" onClick={() => setColumns(null)}><div role="dialog" aria-modal="true" aria-label="System columns" className="card" onClick={e => e.stopPropagation()} style={{ margin: '5vh auto', width: '95vw', maxHeight: '85vh', overflow: 'auto' }}>
      <h2>System columns</h2><button autoFocus className="btn btn-ghost" onClick={() => setColumns(null)}>Close</button>
      <table className="table"><thead><tr><th>Event</th><th>Market</th><th>P</th>{columns.columns.map(c => <th key={c.index}>{c.index}</th>)}</tr></thead>
        <tbody>{columns.selections.map((s, i) => s.hasPresentationData ? <tr key={i}><td>{s.groupCode} {s.eventDescription}</td><td>{s.gameDescription}</td><td>{s.banker ? 'X' : ''}</td>{columns.columns.map(c => <td key={c.index}>{c.cells[i]?.trim() || ''}</td>)}</tr> : null)}</tbody>
        <tfoot><tr><th colSpan={3}>Total odds</th>{columns.columns.map(c => <td key={c.index}>{odds(c.odds)}</td>)}</tr></tfoot></table>
    </div></div>, document.body)}
  </div>;
}
