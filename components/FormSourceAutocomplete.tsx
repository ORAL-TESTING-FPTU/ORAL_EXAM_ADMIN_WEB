'use client';

import { useEffect, useId, useRef, useState } from 'react';

type Suggestion = { sourceId: string; courseCode: string; formNo: string; title: string; revision: number | null };
type Props = {
  name: string;
  disabled?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
};

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

export default function FormSourceAutocomplete({ name, disabled, value, defaultValue = '', onChange, placeholder = 'Nhập mã đề, môn hoặc tên đề…', className }: Props) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const inputValue = value ?? internalValue;

  useEffect(() => {
    const query = inputValue.trim();
    setItems([]);
    setActive(-1);
    setLoading(false);
    setFailed(false);
    if (disabled || !open || query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`${API}/api/v1/exam-source/suggestions?query=${encodeURIComponent(query)}`, { credentials: 'include', cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('suggestions unavailable');
        const result = await response.json() as { data?: Suggestion[] };
        if (controller.signal.aborted) return;
        setItems(result.data ?? []);
        setActive(-1);
        setFailed(false);
      } catch (error) {
        if (!controller.signal.aborted) { setItems([]); setFailed(true); }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [inputValue, open, disabled]);

  useEffect(() => {
    const close = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const update = (next: string) => {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  };
  const select = (item: Suggestion) => { update(item.sourceId); setOpen(false); };

  return <div className={`form-source-autocomplete${className ? ` ${className}` : ''}`} ref={root}>
    <input disabled={disabled} name={name} value={inputValue} onChange={(event) => { update(event.target.value); setOpen(event.target.value.trim().length >= 2); }} placeholder={placeholder} maxLength={64} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id} aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
      onBlur={() => setOpen(false)} onFocus={() => { if (inputValue.trim().length >= 2) setOpen(true); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { setOpen(false); return; }
        if (!open || !items.length) return;
        if (event.key === 'ArrowDown') { event.preventDefault(); setActive((current) => (current + 1) % items.length); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((current) => (current <= 0 ? items.length - 1 : current - 1)); }
        else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); select(items[active]); }
      }} />
    {!disabled && open && (items.length > 0 || loading || failed) ? <div className="form-source-suggestions" id={id} role="listbox">
      {loading ? <div className="form-source-suggestion-state">Đang tìm đề public…</div> : failed ? <div className="form-source-suggestion-state">Không tải được gợi ý. Bạn vẫn có thể nhập mã đề trực tiếp.</div> : items.length === 0 ? <div className="form-source-suggestion-state">Không tìm thấy đề public khớp.</div> : items.map((item, index) => <button type="button" role="option" tabIndex={-1} aria-selected={index === active} id={`${id}-${index}`} className="form-source-suggestion" key={`${item.sourceId}:${item.revision}`} onMouseDown={(event) => event.preventDefault()} onClick={() => select(item)}>
        <strong>{item.sourceId}</strong><span>{item.courseCode} · {item.formNo} · Rev {item.revision ?? '—'}</span><small>{item.title}</small>
      </button>)}
    </div> : null}
  </div>;
}
