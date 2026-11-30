import { useEffect, useRef, useState } from 'react';

const clamp = (n: number) => Math.max(0, Math.min(1000000, Math.round(n * 100) / 100));
export function elasticChange(distance: number) {
  const steps = [0, 2, 4, 10, 20, 50, 100];
  return Math.sign(distance) * steps[Math.min(6, Math.floor((Math.abs(distance) + 4) / 12))];
}
export function ElasticAmount({ value, disabled, onChange, onCommit }: { value: number; disabled: boolean; onChange: (n: number) => void; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value || '')), [pull, setPull] = useState(0), [delta, setDelta] = useState<number | null>(null);
  const control = useRef<HTMLButtonElement>(null), drag = useRef<{ y: number; base: number; next: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef({ value, disabled, onChange, onCommit }); latest.current = { value, disabled, onChange, onCommit };
  useEffect(() => setText(String(value || '')), [value]);
  const preview = (n: number) => { setText(String(n || '')); latest.current.value = n; latest.current.onChange(n); };
  const finish = () => {
    clearTimeout(timer.current);
    const current = drag.current; drag.current = null; setPull(0); setDelta(null);
    if (current) latest.current.onCommit(current.next);
  };
  const cancel = () => {
    const current = drag.current; drag.current = null;
    if (current) preview(current.base);
    setPull(0); setDelta(null);
  };
  useEffect(() => {
    const node = control.current;
    const wheel = (event: WheelEvent) => {
      if (latest.current.disabled || event.ctrlKey || drag.current || !event.deltaY) return;
      event.preventDefault();
      const n = clamp(latest.current.value + (event.deltaY < 0 ? 2 : -2));
      preview(n); setDelta(event.deltaY < 0 ? 2 : -2);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { setDelta(null); if (!latest.current.disabled) latest.current.onCommit(latest.current.value); }, 180);
    };
    node?.addEventListener('wheel', wheel, { passive: false });
    return () => { node?.removeEventListener('wheel', wheel); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { if (disabled) { clearTimeout(timer.current); drag.current = null; setPull(0); setDelta(null); } }, [disabled]);
  return <span className="bs-elastic-amount">
    <input aria-label="Stake per column" className="input bs-amount" inputMode="decimal" disabled={disabled} value={text} placeholder="0.00"
      onChange={e => { const next = e.target.value; if (!/^\d*([.,]\d{0,2})?$/.test(next)) return; clearTimeout(timer.current); setText(next); latest.current.value = Number(next.replace(',', '.')) || 0; onChange(latest.current.value); }}
      onBlur={() => { clearTimeout(timer.current); onCommit(Number(text.replace(',', '.')) || 0); }} />
    <button ref={control} type="button" className={`bs-elastic ${drag.current ? 'dragging' : ''}`} disabled={disabled}
      aria-label="Adjust stake: drag up or down, scroll, or use arrow keys" title="Drag up to add, down to subtract. Pull further for larger changes. Scroll or arrow keys: 2."
      onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); clearTimeout(timer.current); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, base: latest.current.value, next: latest.current.value }; setDelta(0); }}
      onPointerMove={e => { const d = drag.current; if (!d) return; const distance = d.y - e.clientY; d.next = clamp(d.base + elasticChange(distance)); setPull(Math.max(-14, Math.min(14, -distance / 4))); setDelta(Math.round((d.next - d.base) * 100) / 100); preview(d.next); }}
      onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={() => { if (drag.current) cancel(); }}
      onKeyDown={e => { if (e.key === 'Escape') { cancel(); return; } if (!['ArrowUp', 'ArrowDown'].includes(e.key) || e.repeat) return; e.preventDefault(); const n = clamp(latest.current.value + (e.key === 'ArrowUp' ? 2 : -2)); preview(n); onCommit(n); }}>
      <span className="bs-elastic-plus" aria-hidden="true">+</span><span className="bs-elastic-thumb" style={{ transform: `translateY(${pull}px)` }} aria-hidden="true">↕</span><span className="bs-elastic-minus" aria-hidden="true">−</span>
    </button>
    {delta !== null && <output className="bs-elastic-tip" aria-live="polite">{delta > 0 ? '+' : ''}{delta}</output>}
  </span>;
}
