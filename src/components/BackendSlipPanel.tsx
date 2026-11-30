import { ElasticAmount as Amount } from './ElasticAmount';
import { safeBetEligibility } from '@/lib/safeBet';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackendSlip, type ColumnsResult } from '@/state/BackendSlipContext';
import { useAuth } from '@/state/AuthContext';
import { money, odds } from '@/lib/format';

export function BackendSlipPanel() {
  const { draft: d, busy, error, act, reload, submission, previousSubmission, submit, bonuses, bonusesLoading, bonusesError, bonusId, setBonusId, reloadBonuses } = useBackendSlip();
  const { balance, player } = useAuth(); const [columns, setColumns] = useState<ColumnsResult | null>(null);
  const results = submission ?? previousSubmission;
  const [resultsOpen, setResultsOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columnsError, setColumnsError] = useState('');
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsSize, setColumnsSize] = useState(1);
  useEffect(() => { if (!resultsOpen) return; const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setResultsOpen(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [resultsOpen]);
  const currency = balance?.currency ?? 'EUR';
  const [editing, setEditing] = useState<Record<string, number>>({});
  useEffect(() => setEditing({}), [d?.variant, d?.lines.map(l => l.id).join(',')]);
  const stakes = { ...d?.stakes, ...editing };
  const amount = (key: string) => stakes[key] || 0;
  const [safeBet, setSafeBet] = useState(false), [safeBetHint, setSafeBetHint] = useState('');
  const draftLines = d?.lines ?? [];
  const groupCount = d?.variant === 2 ? new Set(draftLines.filter(l => l.group !== 'P').map(l => l.group)).size : draftLines.length;
  const groupedStraight = d?.calculation?.systems.find(s => s.size === groupCount);
  const straightOdds = d?.variant === 2 ? groupedStraight?.couponOdds ?? 0 : draftLines.reduce((n, l) => n * l.odds, 1);
  const straightColumns = d?.variant === 2 ? groupedStraight?.columnCount ?? 1 : 1;
  const safe = safeBetEligibility(draftLines, straightOdds, amount('straight') * straightColumns);
  const safeFingerprint = JSON.stringify([d?.variant, player?.id, draftLines.map(l => [l.id, l.odds, l.parameter, l.group, l.banker]), amount('straight'), straightOdds, straightColumns]);
  useEffect(() => { setSafeBet(false); setSafeBetHint(''); }, [safeFingerprint]);

  const run = (a: Record<string, unknown>) => { void act(a).catch(() => {}); };
  useEffect(() => { if (!columnsOpen) return; const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setColumnsOpen(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [columnsOpen]);
  if (!d) return <div className="slip-body"><p>{error || 'Loading betslip…'}</p><button onClick={() => void reload().catch(() => {})}>Retry</button></div>;
  const systems = d.calculation?.systems ?? [];
  const size = d.variant === 2 ? new Set(d.lines.filter(l => l.group !== 'P').map(l => l.group)).size : d.lines.length;
  const rows = [
    ...d.lines.map(l => ({ key: `single:${l.id}`, count: 1, price: l.odds })),
    ...(d.lines.length >= 2 ? [{ key: 'straight', count: d.variant === 2 ? systems.find(s => s.size === size)?.columnCount ?? 1 : 1, price: d.variant === 2 ? systems.find(s => s.size === size)?.couponOdds ?? 0 : d.lines.reduce((a, l) => a * l.odds, 1) }] : []),
    ...systems.filter(s => s.size !== size).map(s => ({ key: `system:${s.size}`, count: s.columnCount, price: s.couponOdds })),
  ];
  const cost = rows.reduce((n, r) => n + amount(r.key) * r.count, 0);
  const payout = rows.reduce((n, r) => n + amount(r.key) * d.factor * r.price, 0);
  function stake(key: string) { return <div className="bs-stake"><span>Stake:</span> <Amount value={amount(key)} disabled={busy}
    onChange={value => setEditing(prev => ({ ...prev, [key]: value }))}
    onCommit={value => {
      if (value === (d!.stakes[key] || 0)) return;
      void act({ action: 'stake', key, value }).catch(() => {}).finally(() => setEditing(prev => {
        const next = { ...prev }; if (next[key] === value) delete next[key]; return next;
      }));
    }} /></div>; }
  const winnings = (key: string, price: number) => <span className="bs-winnings">Est. winnings: <strong className="num">{money(amount(key) * d!.factor * price, currency)}</strong></span>;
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
    {player && <>
    <label className="bs-bonus"><span>Bonus</span><select className="input" aria-label="Select bonus" style={{ width: '100%', minWidth: 0 }} value={bonusId} disabled={busy || !player || bonusesLoading} onChange={e => setBonusId(Number(e.target.value))}>
      <option value={0}>{'<select bonus>'}</option>
      {bonusId !== 0 && !bonuses.some(b => b.id === bonusId) && <option value={bonusId}>Selected bonus — reload required</option>}
      {bonuses.map(b => <option key={b.id} value={b.id}>{b.name} — {money(b.amount, currency)}</option>)}
    </select></label>
    {bonusesLoading && <p role="status">Loading bonuses…</p>}
    {bonusesError && <p role="alert">{bonusesError} <button className="btn btn-ghost" disabled={busy || bonusesLoading} onClick={() => void reloadBonuses()}>Reload bonuses</button></p>}
    </>}
    {error && <p role="alert" className="alert">{error}</p>}
    <div className="row-actions bs-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'calculate' })}>Update</button><button className="btn btn-ghost" disabled={busy} onClick={() => run({ action: 'clear' })}>Clear</button></div>
    {!d.lines.length && <div className="slip-empty">Select backend odds to add up to 20 selections.</div>}
    {d.lines.map(l => <div className="bs-selection" key={l.id}>
      <div className="bs-title-row"><strong className="bs-name">{l.eventName}</strong><strong className="num bs-odds">{odds(l.odds)}</strong><button className="bs-remove" aria-label={`Remove ${l.label}`} disabled={busy} onClick={() => run({ action: 'remove', id: l.id })}>×</button></div>
      <div className="bs-market-row"><span>{l.marketName}</span><span className="bs-pick-banker">{d.variant !== 2 && <label className="bs-banker" title="Banker"><input type="checkbox" aria-label={`Banker for ${l.eventName}`} checked={l.banker} disabled={busy} onChange={e => run({ action: 'line', id: l.id, banker: e.target.checked })} /> B</label>}<span>Pick: <strong>{l.label}</strong></span></span></div>
      {l.blocked && <p role="status">Currently unavailable</p>}
      <div className="bs-controls">
        {d.variant === 2 && <select className="input bs-group" aria-label={`Group for ${l.eventName}`} value={l.group} disabled={busy} onChange={e => run({ action: 'line', id: l.id, group: e.target.value })}>{'ABCDEFGHIJKLP'.split('').map(g => <option key={g}>{g}</option>)}</select>}
        {stake(`single:${l.id}`)}
        {winnings(`single:${l.id}`, l.odds)}
      </div>
    </div>)}
    {d.lines.length >= 2 && <section className="bs-system bs-straight">
      <div className="bs-system-title"><strong className="bs-straight-label">Straight ({d.lines.length}){safe.showIcon && <img src="/images/safebet1.png" width={40} height={15} alt="Safe bet" title="Straight odds qualify for safe bet" />}</strong><span>Lines: {rows.find(r => r.key === 'straight')!.count}</span><strong className="num">{odds(rows.find(r => r.key === 'straight')!.price)}</strong></div>
      <div className="bs-controls">{stake('straight')}{winnings('straight', rows.find(r => r.key === 'straight')!.price)}</div>
    </section>}
    {d.calculationError && <p className="alert" role="alert">{d.calculationError}</p>}
    {systems.filter(s => s.size !== size).map(s => <section className="bs-system" key={s.size}>
      <div className="bs-system-title"><strong>{s.size === 1 ? 'Singles system' : `Multiples ${s.size}/${size}`}</strong><span>Lines: {s.columnCount} <button className="bs-help" aria-label={`Show columns for system ${s.size}`} disabled={busy} onClick={() => void showColumns(s.size)}>?</button></span><strong className="num">{odds(s.couponOdds)}</strong></div>
      <div className="bs-controls">{stake(`system:${s.size}`)}{winnings(`system:${s.size}`, s.couponOdds)}</div>
    </section>)}
    <div className="bs-totals"><div className="kv"><span>Total stake</span><strong>{money(cost, currency)}</strong></div><div className="kv"><span>Total payout</span><strong>{money(payout, currency)}</strong></div></div>
    {safe.visible && <label className="bs-safe-bet" onMouseDown={e => e.preventDefault()}><input type="checkbox" checked={safeBet && safe.eligible} disabled={busy} aria-describedby={safeBetHint ? 'safe-bet-hint' : undefined} onChange={e => {
      if (!e.target.checked) { setSafeBet(false); setSafeBetHint(''); }
      else if (safe.eligible) { setSafeBet(true); setSafeBetHint(''); }
      else { setSafeBet(false); setSafeBetHint(safe.reasons.join(' ')); }
    }} />play as safe bet</label>}
    {safeBetHint && <p id="safe-bet-hint" role="alert" className="hint">{safeBetHint}</p>}
    <button className="btn btn-primary" disabled={busy || !player || cost <= 0 || !!(submission && !submission.complete)} onMouseDown={e => e.preventDefault()} onClick={() => { setResultsOpen(true); void submit(stakes, safeBet && safe.eligible).then(() => setEditing({})).catch(() => {}); }}>{player ? 'Submit' : 'Log in to submit'}</button>
    {results && <button className="btn btn-ghost" onClick={() => setResultsOpen(true)}>{submission ? 'View submission results' : 'View previous submission results'}</button>}
    {resultsOpen && createPortal(<div className="backdrop" onClick={() => setResultsOpen(false)}><div role="dialog" aria-modal="true" aria-label="Bet submission results" className="card" onClick={e => e.stopPropagation()} style={{ margin: '8vh auto', width: 'min(95vw, 850px)', maxHeight: '80vh', overflow: 'auto', padding: 16 }}>
      <div className="system-columns-header"><h2>Bet submission results</h2><button autoFocus className="icon-btn" aria-label="Close submission results" onClick={() => setResultsOpen(false)}>×</button></div>
      {error && <p role="alert">{error}</p>}
      {results && !results.complete && <p role="status">Processing bets…</p>}
      <table className="table"><thead><tr><th>Bet</th><th>Status</th><th>Bet ID / reason</th><th /></tr></thead><tbody>{results?.rows.map(r => <tr key={r.key}><td>{r.key}</td><td>{r.status}</td><td>{r.betId ? `${r.betId} · ` : ''}{r.message}</td><td>{r.confirmationStatus === 1 && <button className="btn btn-ghost" disabled title="Pending bets screen will be implemented next">go to pending bets</button>}</td></tr>)}</tbody></table>
    </div></div>, document.body)}
    {columnsOpen && createPortal(<div className="backdrop" onClick={() => setColumnsOpen(false)}><div role="dialog" aria-modal="true" aria-label="System columns" className="card system-columns-dialog" onClick={e => e.stopPropagation()} style={{ margin: '5vh auto', width: '95vw', maxHeight: '85vh', overflow: 'auto' }}>
      <div className="system-columns-header"><h2>System columns</h2><button autoFocus type="button" className="icon-btn" aria-label="Close system columns" onClick={() => setColumnsOpen(false)}>×</button></div>
      {columnsLoading && <p role="status">Loading system columns…</p>}
      {columnsError && <div role="alert">{columnsError} <button className="btn btn-ghost" disabled={busy || columnsLoading} onClick={() => void showColumns(columnsSize)}>Retry</button></div>}
      {columns && <div className="system-columns-scroll" role="region" aria-label="System combinations" tabIndex={0}><table className="table system-columns-table"><thead><tr><th>Event</th><th>Market</th><th>P</th>{columns.columns.map(c => <th key={c.index}>{c.index}</th>)}</tr></thead>
        <tbody>{columns.selections.map((s, i) => s.hasPresentationData ? <tr key={i}><td>{s.groupCode} {s.eventDescription}</td><td>{s.gameDescription}</td><td>{s.banker ? 'X' : ''}</td>{columns.columns.map(c => <td key={c.index}>{c.cells[i]?.trim() || ''}</td>)}</tr> : null)}</tbody>
        <tfoot><tr><th colSpan={3}>Total odds</th>{columns.columns.map(c => <td key={c.index} className="odds-number">{odds(c.odds)}</td>)}</tr></tfoot></table></div>}
    </div></div>, document.body)}
  </div>;
}
