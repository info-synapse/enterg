import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackendSlip, type ColumnsResult } from '@/state/BackendSlipContext';
import { useAuth } from '@/state/AuthContext';
import { money, odds } from '@/lib/format';

function Amount({ value, disabled, onChange, onCommit }: { value: number; disabled: boolean; onChange: (n: number) => void; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value || ''));
  useEffect(() => setText(String(value || '')), [value]);
  return <input aria-label="Stake per column" className="input bs-amount" inputMode="decimal" disabled={disabled} value={text}
    placeholder="0.00" onChange={e => {
      const next = e.target.value;
      if (!/^\d*([.,]\d{0,2})?$/.test(next)) return;
      setText(next); onChange(Number(next.replace(',', '.')) || 0);
    }} onBlur={() => onCommit(Number(text.replace(',', '.')) || 0)} />;
}
export function BackendSlipPanel() {
  const { draft: d, busy, error, act, reload } = useBackendSlip();
  const { balance } = useAuth(); const [columns, setColumns] = useState<ColumnsResult | null>(null);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columnsError, setColumnsError] = useState('');
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsSize, setColumnsSize] = useState(1);
  const currency = balance?.currency ?? 'EUR';
  const [editing, setEditing] = useState<Record<string, number>>({});
  useEffect(() => setEditing({}), [d?.variant, d?.lines.map(l => l.id).join(',')]);
  const stakes = { ...d?.stakes, ...editing };
  const amount = (key: string) => stakes[key] || 0;
  const run = (a: Record<string, unknown>) => { void act(a).catch(() => {}); };
  useEffect(() => { if (!columnsOpen) return; const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setColumnsOpen(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [columnsOpen]);
  if (!d) return <div className="slip-body"><p>{error || 'Loading betslip…'}</p><button onClick={() => void reload().catch(() => {})}>Retry</button></div>;
  const systems = d.calculation?.systems ?? [];
  const size = d.variant === 2 ? new Set(d.lines.filter(l => l.group !== 'P').map(l => l.group)).size : d.lines.length;
  const rows = [
    ...d.lines.map(l => ({ key: `single:${l.id}`, count: 1, price: l.odds })),
    ...(d.lines.length >= 2 ? [{ key: 'straight', count: 1, price: d.lines.reduce((a, l) => a * l.odds, 1) }] : []),
    ...systems.filter(s => s.size !== size).map(s => ({ key: `system:${s.size}`, count: s.columnCount, price: s.couponOdds })),
  ];
  const cost = rows.reduce((n, r) => n + amount(r.key) * r.count, 0);
  const payout = rows.reduce((n, r) => n + amount(r.key) * r.count * d.factor * r.price, 0);
  function stake(key: string) { return <label className="bs-stake">Stake: <Amount value={amount(key)} disabled={busy}
    onChange={value => setEditing(prev => ({ ...prev, [key]: value }))}
    onCommit={value => {
      if (value === (d!.stakes[key] || 0)) return;
      void act({ action: 'stake', key, value }).catch(() => {}).finally(() => setEditing(prev => {
        const next = { ...prev }; if (next[key] === value) delete next[key]; return next;
      }));
    }} /></label>; }
  const winnings = (key: string, count: number, price: number) => <span className="bs-winnings">Est. winnings: <strong className="num">{money(amount(key) * count * d!.factor * price, currency)}</strong></span>;
  const showColumns = async (system: number) => {
    setColumnsOpen(true); setColumns(null); setColumnsError(''); setColumnsLoading(true); setColumnsSize(system);
    try {
      const result = await act({ action: 'columns', size: system });
      if (!result) throw new Error('No system columns were returned.');
      setColumns(result);
    } catch (e) { setColumnsError((e as Error).message); }
    finally { setColumnsLoading(false); }
  };
  return <div className="slip-body backend-slip-body">
    {error && <p role="alert" className="alert">{error}</p>}
    <div className="row-actions bs-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'calculate' })}>Update</button><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'clear' })}>Clear</button></div>
    {!d.lines.length && <div className="slip-empty">Select backend odds to add up to 20 selections.</div>}
    {d.lines.map(l => <div className="bs-selection" key={l.id}>
      <div className="bs-title-row"><strong className="bs-name">{l.eventName}</strong><strong className="num bs-odds">{odds(l.odds)}</strong><button className="bs-remove" aria-label={`Remove ${l.label}`} disabled={busy} onClick={() => run({ action: 'remove', id: l.id })}>×</button></div>
      <div className="bs-market-row"><span>{l.marketName}</span><span>Pick: <strong>{l.label}</strong></span></div>
      {l.blocked && <p role="status">Currently unavailable</p>}
      <div className="bs-controls">
        {d.variant === 2 ? <select className="input bs-group" aria-label={`Group for ${l.eventName}`} value={l.group} disabled={busy} onChange={e => run({ action: 'line', id: l.id, group: e.target.value })}>{'ABCDEFGHIJKLP'.split('').map(g => <option key={g}>{g}</option>)}</select>
          : <label className="bs-banker" title="Banker"><input type="checkbox" aria-label={`Banker for ${l.eventName}`} checked={l.banker} disabled={busy} onChange={e => run({ action: 'line', id: l.id, banker: e.target.checked })} /> B</label>}
        {stake(`single:${l.id}`)}{winnings(`single:${l.id}`, 1, l.odds)}
      </div>
    </div>)}
    {d.lines.length >= 2 && <section className="bs-system bs-straight">
      <div className="bs-system-title"><strong>Straight ({d.lines.length})</strong><span>Lines: 1</span><strong className="num">{odds(rows.find(r => r.key === 'straight')!.price)}</strong></div>
      <div className="bs-controls">{stake('straight')}{winnings('straight', 1, rows.find(r => r.key === 'straight')!.price)}</div>
    </section>}
    {d.calculationError && <p className="alert" role="alert">{d.calculationError}</p>}
    {systems.filter(s => s.size !== size).map(s => <section className="bs-system" key={s.size}>
      <div className="bs-system-title"><strong>{s.size === 1 ? 'Singles system' : `Multiples ${s.size}/${size}`}</strong><span>Lines: {s.columnCount} <button className="bs-help" aria-label={`Show columns for system ${s.size}`} disabled={busy} onClick={() => void showColumns(s.size)}>?</button></span><strong className="num">{odds(s.couponOdds)}</strong></div>
      <div className="bs-controls">{stake(`system:${s.size}`)}{winnings(`system:${s.size}`, s.columnCount, s.couponOdds)}</div>
    </section>)}
    <div className="bs-totals"><div className="kv"><span>Total stake</span><strong>{money(cost, currency)}</strong></div><div className="kv"><span>Total payout</span><strong>{money(payout, currency)}</strong></div></div>
    <button className="btn btn-primary" disabled>Submit — placement not connected</button>
    {columnsOpen && createPortal(<div className="backdrop" onClick={() => setColumnsOpen(false)}><div role="dialog" aria-modal="true" aria-label="System columns" className="card system-columns-dialog" onClick={e => e.stopPropagation()} style={{ margin: '5vh auto', width: '95vw', maxHeight: '85vh', overflow: 'auto' }}>
      <div className="system-columns-header"><h2>System columns</h2><button autoFocus type="button" className="icon-btn" aria-label="Close system columns" onClick={() => setColumnsOpen(false)}>×</button></div>
      {columnsLoading && <p role="status">Loading system columns…</p>}
      {columnsError && <div role="alert">{columnsError} <button className="btn btn-ghost" disabled={busy || columnsLoading} onClick={() => void showColumns(columnsSize)}>Retry</button></div>}
      {columns && <div className="system-columns-scroll" role="region" aria-label="System combinations" tabIndex={0}><table className="table system-columns-table"><thead><tr><th>Event</th><th>Market</th><th>P</th>{columns.columns.map(c => <th key={c.index}>{c.index}</th>)}</tr></thead>
        <tbody>{columns.selections.map((s, i) => s.hasPresentationData ? <tr key={i}><td>{s.groupCode} {s.eventDescription}</td><td>{s.gameDescription}</td><td>{s.banker ? 'X' : ''}</td>{columns.columns.map(c => <td key={c.index}>{c.cells[i]?.trim() || ''}</td>)}</tr> : null)}</tbody>
        <tfoot><tr><th colSpan={3}>Total odds</th>{columns.columns.map(c => <td key={c.index}>{odds(c.odds)}</td>)}</tr></tfoot></table></div>}
    </div></div>, document.body)}
  </div>;
}
