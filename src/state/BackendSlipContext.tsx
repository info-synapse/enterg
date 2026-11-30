import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { HTTP_AUTH_MODE } from '@/api/mode';
import { useAuth } from './AuthContext';

export interface BackendPick { eventId: number; gameId: number; forecastCode: number; eventName: string; marketName: string; label: string }
export interface BackendLine extends BackendPick { id: number; odds: number; parameter: number; group: string; banker: boolean; blocked: boolean }
export interface BackendDraft { revision: number; variant: number; lines: BackendLine[]; stakes: Record<string, number>; factor: number; calculationError: string;
  calculation: null | { systems: { size: number; columnCount: number; couponOdds: number }[] }; productionType?: number }
export interface ColumnsResult { selections: { index: number; eventDescription: string; gameDescription: string; groupCode: string; banker: boolean; hasPresentationData: boolean }[]; columns: { index: number; odds: number; cells: string[] }[] }
export interface ActiveBonus { id: number; name: string; amount: number; consumeParam1: number }
export interface Submission { id: string; complete: boolean; rows: { key: string; status: 'pending' | 'saved' | 'rejected' | 'error' | 'negotiation' | 'not-sent'; betId?: string; message: string; confirmationStatus?: number }[] }
type Slip = { draft: BackendDraft | null; busy: boolean; error: string; selectedTab: string; setTab: (tab: string) => void;
  bonuses: ActiveBonus[]; bonusesLoading: boolean; bonusesError: string; bonusId: number; setBonusId: (id: number) => void; reloadBonuses: () => Promise<void>;
  submission: Submission | null; previousSubmission: Submission | null; submit: (stakes: Record<string, number>, safeBet?: boolean) => Promise<void>;
  act: (action: Record<string, unknown>) => Promise<ColumnsResult | undefined>; add: (selection: BackendPick) => Promise<void>; reload: () => Promise<void> };
const Context = createContext<Slip | null>(null);
const base = import.meta.env.VITE_API_BASE_URL ?? '/api';
export function BackendSlipProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<BackendDraft | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const initialTab = import.meta.env.VITE_BETSLIP_TYPE === '2' ? 'bs2' : import.meta.env.VITE_BETSLIP_TYPE === '3' ? 'slip' : 'bs1';
  const [selectedTab, setTab] = useState<string>(initialTab);
  const current = useRef(draft), locked = useRef(false), init = useRef<Promise<void> | null>(null);
  const { player, refreshBalance } = useAuth();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [previousSubmission, setPreviousSubmission] = useState<Submission | null>(null);
  const completedSubmission = useRef('');
  const owner = useRef(player?.id); owner.current = player?.id;
  const storageKey = `enterg-submission:${player?.id ?? 'anonymous'}`;
  const [bonuses, setBonuses] = useState<ActiveBonus[]>([]), [bonusesLoading, setBonusesLoading] = useState(false), [bonusesError, setBonusesError] = useState('');
  const [bonusSelection, setBonusSelection] = useState<{ account: string; id: number } | null>(null);
  const bonusId = bonusSelection?.account === player?.id ? bonusSelection?.id ?? 0 : 0;
  const setBonusId = (id: number) => setBonusSelection(player ? { account: player.id, id } : null);
  const bonusRequest = useRef(0);
  async function reloadBonuses() {
    const version = ++bonusRequest.current, account = player?.id;
    if (!account || !HTTP_AUTH_MODE) { setBonuses([]); setBonusesLoading(false); return; }
    setBonusesLoading(true); setBonusesError('');
    try {
      const result = await request({ action: 'bonuses' });
      if (version === bonusRequest.current && owner.current === account) {
        setBonuses(result.bonuses);
        setBonusSelection(selected => selected && selected.account === account && result.bonuses.some((b: ActiveBonus) => b.id === selected.id) ? selected : null);
      }
    } catch (error) {
      if (version === bonusRequest.current && owner.current === account) { setBonuses([]); setBonusesError((error as Error).message); }
    } finally { if (version === bonusRequest.current) setBonusesLoading(false); }
  }
  useEffect(() => {
    setBonusSelection(null); setBonuses([]); setBonusesError('');
    void reloadBonuses();
    return () => { ++bonusRequest.current; };
  }, [player?.id]);

  useEffect(() => {
    setSubmission(null); setPreviousSubmission(null);
    if (!player || !HTTP_AUTH_MODE) return;
    const account = player.id;
    completedSubmission.current = '';
    let cancelled = false, timer: ReturnType<typeof setTimeout>;
    const previousId = localStorage.getItem(`${storageKey}:previous`);
    if (previousId) void request({ action: 'submission', submissionId: previousId }).then(result => {
      if (!cancelled && owner.current === account) setPreviousSubmission(result.submission);
    }).catch(() => {});
    const poll = async () => {
      const id = localStorage.getItem(storageKey);
      if (id && id !== completedSubmission.current && !locked.current) {
        if (!cancelled) setSubmission(prev => prev?.id === id ? prev : { id, complete: false, rows: [] });
        try {
          const result = await request({ action: 'submission', submissionId: id });
          if (!cancelled && owner.current === account && localStorage.getItem(storageKey) === id) { setSubmission(result.submission); if (result.submission.complete && completedSubmission.current !== id) { completedSubmission.current = id; await reload(); if (result.submission.rows.some((r: Submission['rows'][number]) => ['saved', 'negotiation'].includes(r.status))) await refreshBalance(); } }
        } catch (error) {
          if (!cancelled && !locked.current && owner.current === account && localStorage.getItem(storageKey) === id && (error as Error & { status?: number }).status === 404)
            setSubmission({ id, complete: true, rows: [{ key: 'Submission', status: 'error', message: 'No submission record was found. You can submit again.' }] });
        }
      }
      if (!cancelled) timer = setTimeout(poll, 2000);
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [player?.id]);
  async function submit(stakes: Record<string, number>, safeBet = false) {
    if (!player || locked.current) return;
    if (localStorage.getItem(storageKey) && !submission) { setError('Checking the previous submission. Please wait.'); return; }
    if (submission && !submission.complete) throw new Error('Wait for the current submission to finish.');
    const account = player.id, id = crypto.randomUUID();
    localStorage.setItem(storageKey, id);
    setSubmission({ id, complete: false, rows: Object.entries(stakes).filter(([,v]) => v > 0).map(([key]) => ({ key, status: 'pending', message: 'Submitting…' })) });
    locked.current = true; setBusy(true); setError('');
    try {
      const result = await request({ action: 'submit', submissionId: id, revision: current.current!.revision, stakes, bonusId, safeBet });
      if (owner.current === account) {
        setSubmission(result.submission);
        if (result.submission.complete) {
          completedSubmission.current = id;
          if (result.submission.rows.some((r: Submission['rows'][number]) => ['saved', 'negotiation'].includes(r.status))) void refreshBalance();
        }
      }
    } catch (e) {
      if (owner.current !== account) return;
      setError((e as Error).message);
      // An explicit pre-dispatch error is safe to correct. Network failures remain unknown.
      if ((e as Error & { status?: number }).status && (e as Error & { status?: number }).status! < 500) {
        localStorage.removeItem(storageKey); setSubmission(null);
      } else if (owner.current === account) setSubmission(prev => prev && ({ ...prev, complete: true, rows: prev.rows.map(r => ({ ...r, status: 'error', message: 'Response unavailable. Check bet history before manually submitting again.' })) }));
    } finally { await reload().catch(() => {}); if (owner.current === account) void reloadBonuses(); locked.current = false; setBusy(false); }
  }
  async function request(body?: Record<string, unknown>) {
    const r = await fetch(`${base}/betslip`, { method: body ? 'POST' : 'GET', credentials: 'include', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-EnterG-Request': '1' }, body: body ? JSON.stringify(body) : undefined });
    const value = await r.json();
    if (!r.ok) throw Object.assign(new Error(value.error?.message ?? value.message ?? 'Could not update betslip.'), { status: r.status });
    return value;
  }
  async function reload() {
    if (!init.current) init.current = request().then(value => {
      const first = !current.current; current.current = value; setDraft(value);
      if (first) {
        const type = import.meta.env.VITE_BETSLIP_SHOW_ALL === 'false' ? Number(import.meta.env.VITE_BETSLIP_TYPE ?? value.productionType ?? 1) : value.variant;
        setTab(type === 3 ? 'slip' : type === 2 ? 'bs2' : 'bs1');
      }
    }).finally(() => { init.current = null; });
    return init.current;
  }
  useEffect(() => { if (HTTP_AUTH_MODE) void reload().catch(e => setError(e.message)); }, [player?.id]);
  async function act(action: Record<string, unknown>) {
    if (locked.current) throw new Error('Betslip is updating. Please retry.');
    locked.current = true; setBusy(true); setError('');
    try {
      if (!current.current) await reload();
      const result = await request({ ...action, revision: current.current!.revision });
      if (result.columnsResult) return result.columnsResult as ColumnsResult;
      if (action.action === 'clear' || (action.action === 'variant' && result.variant !== current.current?.variant)) {
        const id = localStorage.getItem(storageKey);
        if (id) {
          localStorage.setItem(`${storageKey}:previous`, id);
          localStorage.removeItem(storageKey);
          setPreviousSubmission(submission);
        }
        setSubmission(null);
      }
      current.current = result; setDraft(result);
      window.dispatchEvent(new CustomEvent('backend-slip-updated', { detail: result }));
      return undefined;
    } catch (e) { setError((e as Error).message); await reload().catch(() => {}); throw e; }
    finally { locked.current = false; setBusy(false); }
  }
  async function add(selection: BackendPick) {
    await act({ action: 'add', selection }); setTab(current.current?.variant === 2 ? 'bs2' : 'bs1');
  }
  return <Context.Provider value={{ draft, busy, error, bonuses, bonusesLoading, bonusesError, bonusId, setBonusId, reloadBonuses, submission, previousSubmission, submit, selectedTab, setTab, act, add, reload }}>{children}</Context.Provider>;
}
export function useBackendSlip() { const value = useContext(Context); if (!value) throw new Error('Missing BackendSlipProvider'); return value; }
