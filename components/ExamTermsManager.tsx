'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuCalendarClock, LuCalendarRange, LuCircleX, LuList, LuPencil, LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { createPortal } from 'react-dom';
import DropdownSelect from './DropdownSelect';
import type { ExamCatalogKind } from './ExamResourceCatalog';
import ExamSlotsManager from './ExamSlotsManager';
import ExamWaveRosterManager from './ExamWaveRosterManager';
import { type ExamTerm, type ExamWave, calendarRequest, currentTerm, defaultTermDates, SEASON_LABELS, termState, waveState, WAVE_STATE_LABELS, windowLabel } from './exam-calendar';

const pad2 = (value: number) => String(value).padStart(2, '0');
const localInput = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
const dateInput = (iso: string) => localInput(iso).slice(0, 10);
const isoFromDate = (date: string, endOfDay = false) => new Date(`${date}T${endOfDay ? '23:59:00' : '00:00:00'}+07:00`).toISOString();
const isoFromLocal = (value: string) => new Date(value).toISOString();
const FIXED_WAVE_WEEKS: Record<string, number> = { B3W: 3, B5W: 5, B10W: 10 };
function defaultWaveWindow(term: ExamTerm, code: string) {
  const weeks = FIXED_WAVE_WEEKS[code];
  if (!weeks) return null;
  const start = new Date(`${dateInput(term.endsAt)}T00:00:00+07:00`);
  start.setUTCDate(start.getUTCDate() - (weeks * 7 - 1));
  return { startsAt: localInput(start.toISOString()), endsAt: localInput(term.endsAt) };
}
const defaultSeason = () => {
  const month = new Date().getMonth();
  return month <= 3 ? 'SP' : month <= 7 ? 'SU' : 'FA';
};

type ExamTermsManagerProps = {
  terms: ExamTerm[];
  busy: boolean;
  onChanged: () => Promise<void>;
  onOpenCatalog: (kind: ExamCatalogKind) => void;
};

export default function ExamTermsManager({ terms, busy, onChanged, onOpenCatalog }: ExamTermsManagerProps) {
  const [season, setSeason] = useState(defaultSeason);
  const [year, setYear] = useState(new Date().getFullYear());
  const [termName, setTermName] = useState('');
  const [termStart, setTermStart] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).startsAt);
  const [termEnd, setTermEnd] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).endsAt);
  const [withWaves, setWithWaves] = useState(true);
  const [creatingTerm, setCreatingTerm] = useState(false);
  const datesTouched = useRef(false);
  const [activeTermId, setActiveTermId] = useState('');
  const [editTermId, setEditTermId] = useState('');
  const [editTerm, setEditTerm] = useState({ name: '', startsAt: '', endsAt: '' });
  const [editWaveId, setEditWaveId] = useState('');
  const [editWave, setEditWave] = useState({ name: '', startsAt: '', endsAt: '' });
  const [addWaveTermId, setAddWaveTermId] = useState('');
  const [newWave, setNewWave] = useState({ code: '', name: '', startsAt: '', endsAt: '' });
  const [confirm, setConfirm] = useState<{ kind: 'term' | 'wave'; id: string; label: string } | null>(null);
  const [slotsWaveId, setSlotsWaveId] = useState('');
  const [rosterWaveId, setRosterWaveId] = useState('');
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [closedWaveToast, setClosedWaveToast] = useState('');
  const closedWaveToastTimer = useRef<number | null>(null);

  useEffect(() => {
    if (datesTouched.current) return;
    const dates = defaultTermDates(season, year);
    setTermStart(dates.startsAt);
    setTermEnd(dates.endsAt);
  }, [season, year]);

  useEffect(() => () => {
    if (closedWaveToastTimer.current !== null) window.clearTimeout(closedWaveToastTimer.current);
  }, []);

  const locked = busy || Boolean(pending);
  const activeTerm = terms.find((term) => term.id === activeTermId) ?? currentTerm(terms) ?? terms[0];
  const addingWaveTerm = activeTerm?.id === addWaveTermId ? activeTerm : null;
  const rosterWave = activeTerm?.waves.find((wave) => wave.id === rosterWaveId);
  const slotsWave = activeTerm?.waves.find((wave) => wave.id === slotsWaveId);

  async function run(key: string, action: () => Promise<unknown>, message: string) {
    setPending(key); setError(''); setNotice('');
    try {
      await action();
      await onChanged();
      setNotice(message);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
      return false;
    } finally { setPending(''); }
  }

  async function createTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const ok = await run('create-term', () => calendarRequest('/api/v1/exam-terms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        season, year,
        ...(termName.trim() ? { name: termName.trim() } : {}),
        startsAt: isoFromDate(termStart),
        endsAt: isoFromDate(termEnd, true),
        withDefaultWaves: withWaves,
      }),
    }), `Đã tạo kỳ ${season}${String(year).slice(2)}${withWaves ? ' với 3 đợt B3W / B5W / B10W' : ''}.`);
    if (ok) { setTermName(''); datesTouched.current = false; setCreatingTerm(false); }
  }

  function openTermEdit(term: ExamTerm) {
    setEditWaveId(''); setAddWaveTermId(''); setConfirm(null);
    setEditTermId(term.id);
    setEditTerm({ name: term.name, startsAt: dateInput(term.startsAt), endsAt: dateInput(term.endsAt) });
  }

  function openWaveEdit(wave: ExamWave) {
    setEditTermId(''); setAddWaveTermId(''); setConfirm(null);
    setEditWaveId(wave.id);
    setEditWave({ name: wave.name, startsAt: localInput(wave.startsAt), endsAt: localInput(wave.endsAt) });
  }

  function rejectClosedWave(wave: ExamWave) {
    if (waveState(wave) !== 'closed') return false;
    setError(''); setNotice('');
    setClosedWaveToast(`Đợt ${wave.code} đã đóng, không thể chỉnh sửa nữa.`);
    if (closedWaveToastTimer.current !== null) window.clearTimeout(closedWaveToastTimer.current);
    closedWaveToastTimer.current = window.setTimeout(() => {
      setClosedWaveToast('');
      closedWaveToastTimer.current = null;
    }, 3500);
    return true;
  }

  function openAddWave(term: ExamTerm) {
    setEditTermId(''); setEditWaveId(''); setConfirm(null);
    setAddWaveTermId(term.id);
    setNewWave({ code: '', name: '', startsAt: localInput(term.startsAt), endsAt: localInput(term.endsAt) });
  }

  function setNewWaveCode(term: ExamTerm, rawCode: string) {
    const code = rawCode.toUpperCase();
    const weeks = FIXED_WAVE_WEEKS[code];
    const window = defaultWaveWindow(term, code);
    setNewWave((current) => ({
      ...current,
      code,
      ...(weeks && window ? {
        name: !current.name || Object.values(FIXED_WAVE_WEEKS).some((value) => current.name === `Đợt ${value} tuần`) ? `Đợt ${weeks} tuần` : current.name,
        ...window,
      } : {}),
    }));
  }

  return (
    <>
      <section className="page-heading exam-organization-heading">
        <h1>Kỳ thi &amp; đợt thi</h1>
        <button className="button primary" type="button" disabled={locked} aria-expanded={creatingTerm} aria-haspopup="dialog"
          onClick={() => { setError(''); setNotice(''); setCreatingTerm(!creatingTerm); }}>
          <LuPlus aria-hidden="true" />Tạo kỳ học
        </button>
      </section>
      {creatingTerm && typeof document !== 'undefined' ? createPortal(
        <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !locked) setCreatingTerm(false); }} onKeyDown={(event) => { if (event.key === 'Escape' && !locked) setCreatingTerm(false); }}>
          <section className="create-modal is-term-creator" role="dialog" aria-modal="true" aria-labelledby="term-create-modal-title">
            <header className="create-modal-head">
              <div className="create-modal-heading"><p className="eyebrow">QUẢN LÝ KỲ THI</p><h2 id="term-create-modal-title">Tạo kỳ học</h2></div>
              <button className="icon-button" type="button" aria-label="Đóng tạo kỳ học" disabled={locked} onClick={() => setCreatingTerm(false)}><LuX aria-hidden="true" /></button>
            </header>
            <form className="create-modal-body term-create-modal-form" onSubmit={(event) => void createTerm(event)}>
              <label className="term-create-waves-toggle"><input type="checkbox" checked={withWaves} disabled={locked} onChange={(event) => setWithWaves(event.target.checked)} /><span>Tạo sẵn B3W (3 tuần), B5W (5 tuần), B10W (10 tuần)</span></label>
              <div className="term-create-modal-fields">
                <label>Kỳ<DropdownSelect portal ariaLabel="Chọn mùa kỳ" value={season} onChange={setSeason} options={['SP', 'SU', 'FA'].map((value) => ({ value, label: `${value} · ${SEASON_LABELS[value]}` }))} placeholder="Chọn kỳ" /></label>
                <label>Năm<input type="number" min={2020} max={2100} value={year} disabled={locked} onChange={(event) => setYear(Number(event.target.value) || new Date().getFullYear())} /></label>
                <label className="is-wide">Tên kỳ (tùy chọn)<input value={termName} disabled={locked} onChange={(event) => setTermName(event.target.value)} placeholder={`Kỳ ${SEASON_LABELS[season]} ${year}`} maxLength={120} autoComplete="off" /></label>
                <label>Bắt đầu<input type="date" value={termStart} disabled={locked} onChange={(event) => { datesTouched.current = true; setTermStart(event.target.value); }} required /></label>
                <label>Kết thúc<input type="date" value={termEnd} disabled={locked} onChange={(event) => { datesTouched.current = true; setTermEnd(event.target.value); }} required /></label>
              </div>
              {error ? <p className="flash error" role="alert">{error}</p> : null}
              <footer className="term-modal-actions">
                <button className="button secondary" type="button" disabled={locked} onClick={() => setCreatingTerm(false)}>Hủy</button>
                <button className="button primary" type="submit" disabled={locked || !termStart || !termEnd}>{pending === 'create-term' ? 'Đang tạo…' : 'Tạo kỳ học'}</button>
              </footer>
            </form>
          </section>
        </div>, document.body,
      ) : null}
      <section className="panel term-board" aria-label="Kỳ thi và đợt thi">
        {error ? <div className="flash error" role="alert">{error}</div> : null}
        {notice ? <div className="flash success" role="status">{notice}</div> : null}

        {activeTerm ? (
          <>
            <div className="term-tabs" role="group" aria-label="Chọn kỳ học">
              {terms.map((term) => (
                <button key={term.id} type="button" aria-pressed={term.id === activeTerm.id} className={term.id === activeTerm.id ? 'active' : ''} title={term.name} onClick={() => { setActiveTermId(term.id); setEditTermId(''); setEditWaveId(''); setAddWaveTermId(''); setSlotsWaveId(''); setRosterWaveId(''); setConfirm(null); }}>
                  <strong>{term.code}</strong><span className={`wave-state-pill ${termState(term)}`}>{WAVE_STATE_LABELS[termState(term)]}</span>
                </button>
              ))}
            </div>
            <div className="term-board-toolbar">
              <div className="term-board-summary">
                <h2>{activeTerm.name}</h2>
                <span className="term-board-meta">{windowLabel(activeTerm.startsAt, activeTerm.endsAt)} · {activeTerm.waves.length} đợt · {activeTerm.sessionCount.toLocaleString('vi-VN')} ca thi</span>
              </div>
              <div className="term-actions" role="group" aria-label={`Thao tác kỳ ${activeTerm.code}`}>
                <button className="button secondary compact term-action-icon" type="button" title="Sửa kỳ học" aria-label="Sửa kỳ học" aria-expanded={editTermId === activeTerm.id} disabled={locked}
                  onClick={() => (editTermId === activeTerm.id ? setEditTermId('') : openTermEdit(activeTerm))}><LuPencil aria-hidden="true" /></button>
                <button className="button danger-quiet compact term-action-icon" type="button" title="Xóa kỳ học" aria-label="Xóa kỳ học" disabled={locked}
                  onClick={() => setConfirm(confirm?.kind === 'term' && confirm.id === activeTerm.id ? null : { kind: 'term', id: activeTerm.id, label: activeTerm.code })}><LuTrash2 aria-hidden="true" /></button>
                <button className="button primary compact term-add-wave" type="button" aria-expanded={addWaveTermId === activeTerm.id} aria-haspopup="dialog" disabled={locked}
                  onClick={() => (addWaveTermId === activeTerm.id ? setAddWaveTermId('') : openAddWave(activeTerm))}><LuPlus aria-hidden="true" />Thêm đợt</button>
              </div>
            </div>

            {editTermId === activeTerm.id ? (
              <div className="term-inline-form">
                <label>Tên kỳ<input autoFocus value={editTerm.name} onChange={(event) => setEditTerm({ ...editTerm, name: event.target.value })} maxLength={120} required minLength={2} /></label>
                <label>Bắt đầu<input type="date" value={editTerm.startsAt} onChange={(event) => setEditTerm({ ...editTerm, startsAt: event.target.value })} required /></label>
                <label>Kết thúc<input type="date" value={editTerm.endsAt} onChange={(event) => setEditTerm({ ...editTerm, endsAt: event.target.value })} required /></label>
                <div className="term-inline-actions">
                  <button className="button primary compact" type="button" disabled={locked || editTerm.name.trim().length < 2 || !editTerm.startsAt || !editTerm.endsAt} onClick={() => void run(`edit-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}`, {
                    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: editTerm.name.trim(), startsAt: isoFromDate(editTerm.startsAt), endsAt: isoFromDate(editTerm.endsAt, true) }),
                  }), `Đã cập nhật kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setEditTermId(''); })}>Lưu</button>
                  <button className="button secondary compact" type="button" disabled={locked} onClick={() => setEditTermId('')}>Hủy</button>
                </div>
              </div>
            ) : null}

            <div className="term-wave-wrap">
              <table className="term-wave-table">
                <thead><tr><th scope="col">Mã đợt</th><th scope="col">Tên đợt</th><th scope="col">Thời gian</th><th scope="col">Trạng thái</th><th scope="col">Khung ca</th><th scope="col">SV</th><th scope="col">Phòng</th><th scope="col">Môn</th><th scope="col">Thao tác</th></tr></thead>
                <tbody>
                  {activeTerm.waves.map((wave) => (
                    <FragmentWave
                      key={wave.id}
                      wave={wave}
                      locked={locked}
                      pending={pending}
                      editing={editWaveId === wave.id}
                      editWave={editWave}
                      setEditWave={setEditWave}
                      confirming={confirm?.kind === 'wave' && confirm.id === wave.id}
                      onEdit={() => { if (editWaveId === wave.id) setEditWaveId(''); else if (!rejectClosedWave(wave)) openWaveEdit(wave); }}
                      onConfirm={() => { if (confirm?.kind === 'wave' && confirm.id === wave.id) setConfirm(null); else if (!rejectClosedWave(wave)) setConfirm({ kind: 'wave', id: wave.id, label: `${activeTerm.code} · ${wave.code}` }); }}
                      onCancelConfirm={() => setConfirm(null)}
                      onCancelEdit={() => setEditWaveId('')}
                      onSaveEdit={() => { if (rejectClosedWave(wave)) return; void run(`edit-wave-${wave.id}`, () => calendarRequest(`/api/v1/exam-waves/${wave.id}`, {
                        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: editWave.name.trim(), startsAt: isoFromLocal(editWave.startsAt), endsAt: isoFromLocal(editWave.endsAt) }),
                      }), `Đã cập nhật đợt ${wave.code}.`).then((ok) => { if (ok) setEditWaveId(''); }); }}
                      onDelete={() => { if (rejectClosedWave(wave)) return; void run(`del-wave-${wave.id}`, () => calendarRequest(`/api/v1/exam-waves/${wave.id}`, { method: 'DELETE' }), `Đã xóa đợt ${wave.code}.`).then((ok) => { if (ok) setConfirm(null); }); }}
                      slotsOpen={slotsWaveId === wave.id}
                      rosterOpen={rosterWaveId === wave.id}
                      onSlots={() => { if (slotsWaveId === wave.id) { setSlotsWaveId(''); return; } if (rejectClosedWave(wave)) return; setRosterWaveId(''); setSlotsWaveId(wave.id); }}
                      onRoster={() => { if (rosterWaveId === wave.id) { setRosterWaveId(''); return; } if (rejectClosedWave(wave)) return; setSlotsWaveId(''); setRosterWaveId(wave.id); }}
                    />
                  ))}
                  {!activeTerm.waves.length && addWaveTermId !== activeTerm.id ? (
                    <tr><td colSpan={9} className="term-wave-empty">Kỳ này chưa có đợt thi nào.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="empty-state directory-empty">
            <LuCalendarRange aria-hidden="true" />
            <strong>Chưa có kỳ học</strong>
            <p>Chọn “Tạo kỳ học” để bắt đầu tổ chức đợt thi.</p>
          </div>
        )}
      </section>
      {confirm?.kind === 'term' && activeTerm && confirm.id === activeTerm.id && typeof document !== 'undefined' ? createPortal(
        <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !locked) setConfirm(null); }} onKeyDown={(event) => { if (event.key === 'Escape' && !locked) setConfirm(null); }}>
          <section className="term-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="term-delete-title" aria-describedby="term-delete-description">
            <div className="term-delete-icon"><LuTrash2 aria-hidden="true" /></div>
            <h2 id="term-delete-title">Xóa kỳ {activeTerm.code}?</h2>
            <p id="term-delete-description">Toàn bộ đợt trong kỳ cũng sẽ bị xóa. Kỳ đang có ca thi sẽ không thể xóa.</p>
            {error ? <p className="flash error" role="alert">{error}</p> : null}
            <footer className="term-delete-actions">
              <button className="button secondary" type="button" disabled={locked} onClick={() => setConfirm(null)}>Hủy</button>
              <button className="button danger-quiet" type="button" disabled={locked} onClick={() => void run(`del-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}`, { method: 'DELETE' }), `Đã xóa kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setConfirm(null); })}>{pending === `del-term-${activeTerm.id}` ? 'Đang xóa…' : 'Xóa kỳ'}</button>
            </footer>
          </section>
        </div>, document.body,
      ) : null}
      {addingWaveTerm && typeof document !== 'undefined' ? createPortal(
        <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !locked) setAddWaveTermId(''); }} onKeyDown={(event) => { if (event.key === 'Escape' && !locked) setAddWaveTermId(''); }}>
          <section className="create-modal is-wave-creator" role="dialog" aria-modal="true" aria-labelledby="wave-create-modal-title">
            <header className="create-modal-head">
              <div className="create-modal-heading"><p className="eyebrow">{`KỲ ${addingWaveTerm.code}`}</p><h2 id="wave-create-modal-title">Thêm đợt thi</h2></div>
              <button className="icon-button" type="button" aria-label="Đóng thêm đợt thi" disabled={locked} onClick={() => setAddWaveTermId('')}><LuX aria-hidden="true" /></button>
            </header>
            <form className="create-modal-body term-wave-create-form" onSubmit={(event) => {
              event.preventDefault();
              void run(`add-wave-${addingWaveTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${addingWaveTerm.id}/waves`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: newWave.code.trim(), name: newWave.name.trim(), startsAt: isoFromLocal(newWave.startsAt), endsAt: isoFromLocal(newWave.endsAt) }),
              }), `Đã thêm đợt ${newWave.code.trim()} vào kỳ ${addingWaveTerm.code}.`).then((ok) => { if (ok) setAddWaveTermId(''); });
            }}>
              <div className="term-wave-create-fields">
                <label>Mã đợt<input autoFocus value={newWave.code} onChange={(event) => setNewWaveCode(addingWaveTerm, event.target.value)} placeholder="VD: B3W" maxLength={8} required pattern="[A-Z][A-Z0-9]{1,7}" /></label>
                <label>Tên đợt<input value={newWave.name} onChange={(event) => setNewWave({ ...newWave, name: event.target.value })} placeholder="Đợt thi 3 tuần" maxLength={120} required minLength={2} /></label>
                <label>Bắt đầu<input type="datetime-local" value={newWave.startsAt} onChange={(event) => setNewWave({ ...newWave, startsAt: event.target.value })} required /></label>
                <label>Kết thúc<input type="datetime-local" value={newWave.endsAt} onChange={(event) => setNewWave({ ...newWave, endsAt: event.target.value })} required /></label>
              </div>
              {error ? <p className="flash error" role="alert">{error}</p> : null}
              <footer className="term-modal-actions">
                <button className="button secondary" type="button" disabled={locked} onClick={() => setAddWaveTermId('')}>Hủy</button>
                <button className="button primary" type="submit" disabled={locked || !/^[A-Z][A-Z0-9]{1,7}$/.test(newWave.code.trim()) || newWave.name.trim().length < 2 || !newWave.startsAt || !newWave.endsAt}>{pending === `add-wave-${addingWaveTerm.id}` ? 'Đang thêm…' : 'Thêm đợt'}</button>
              </footer>
            </form>
          </section>
        </div>, document.body,
      ) : null}
      {slotsWave ? <ExamSlotsManager key={slotsWave.id} wave={slotsWave} onClose={() => setSlotsWaveId('')} /> : null}
      {rosterWave ? <ExamWaveRosterManager key={rosterWave.id} wave={rosterWave} onOpenCatalog={onOpenCatalog} onChanged={onChanged} onClose={() => setRosterWaveId('')} /> : null}
      {closedWaveToast && typeof document !== 'undefined' ? createPortal(<div className="toast-stack">
        <div className="toast error" role="alert">
          <span className="toast-icon"><LuCircleX aria-hidden="true" /></span>
          <span className="toast-content"><strong>Không thể chỉnh sửa</strong><span>{closedWaveToast}</span></span>
          <button className="toast-close" type="button" aria-label="Đóng thông báo" onClick={() => setClosedWaveToast('')}><LuX aria-hidden="true" /></button>
        </div>
      </div>, document.body) : null}
    </>
  );
}

type FragmentWaveProps = {
  wave: ExamWave;
  locked: boolean;
  pending: string;
  editing: boolean;
  editWave: { name: string; startsAt: string; endsAt: string };
  setEditWave: (value: { name: string; startsAt: string; endsAt: string }) => void;
  confirming: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  slotsOpen: boolean;
  rosterOpen: boolean;
  onSlots: () => void;
  onRoster: () => void;
};

function FragmentWave({ wave, locked, pending, editing, editWave, setEditWave, confirming, onEdit, onConfirm, onCancelConfirm, onCancelEdit, onSaveEdit, onDelete, slotsOpen, rosterOpen, onSlots, onRoster }: FragmentWaveProps) {
  const state = waveState(wave);
  return (
    <>
      <tr>
        <td><span className={`wave-code-chip code-${wave.code.toLowerCase()}`}>{wave.code}</span></td>
        <td className="term-wave-name">
          {wave.name}
          <div className="term-wave-mobile-meta">
            <span>{windowLabel(wave.startsAt, wave.endsAt)}</span>
            <span className={`wave-state-pill ${state}`}>{WAVE_STATE_LABELS[state]}</span>
            <span>{(wave.slotCount ?? 0).toLocaleString('vi-VN')} khung ca</span>
            <span>{(wave.studentCount ?? 0).toLocaleString('vi-VN')} SV</span>
            <span>{(wave.roomCount ?? 0).toLocaleString('vi-VN')} phòng</span>
            <span>{(wave.subjectCount ?? 0).toLocaleString('vi-VN')} môn</span>
          </div>
        </td>
        <td>{windowLabel(wave.startsAt, wave.endsAt)}</td>
        <td><span className={`wave-state-pill ${state}`}>{WAVE_STATE_LABELS[state]}</span></td>
        <td>{(wave.slotCount ?? 0).toLocaleString('vi-VN')}</td>
        <td>{(wave.studentCount ?? 0).toLocaleString('vi-VN')}</td>
        <td>{(wave.roomCount ?? 0).toLocaleString('vi-VN')}</td>
        <td>{(wave.subjectCount ?? 0).toLocaleString('vi-VN')}</td>
        <td className="term-wave-actions">
          <div className="term-wave-action-group" role="group" aria-label={`Thao tác đợt ${wave.code}`}>
            <button className={`button secondary compact term-wave-tool${rosterOpen ? ' active' : ''}`} type="button" id={`wave-roster-toggle-${wave.id}`}
              title="Danh sách đợt" aria-haspopup="dialog" aria-controls={rosterOpen ? `wave-roster-${wave.id}` : undefined}
              aria-label={`Danh sách đợt ${wave.code}`} disabled={locked} onClick={onRoster}><LuList aria-hidden="true" /><span>Danh sách</span></button>
            <button className={`button secondary compact term-wave-tool${slotsOpen ? ' active' : ''}`} type="button" aria-haspopup="dialog" aria-controls={slotsOpen ? `wave-slots-${wave.id}` : undefined}
              title="Khung giờ ca" aria-label={`Khung giờ ca đợt ${wave.code}`} disabled={locked} onClick={onSlots}><LuCalendarClock aria-hidden="true" /><span>Khung giờ ca</span></button>
            <button className="button secondary compact term-action-icon" type="button" title="Sửa đợt thi" aria-label={`Sửa đợt ${wave.code}`}
              aria-expanded={editing} disabled={locked} onClick={onEdit}><LuPencil aria-hidden="true" /></button>
            <button className="button danger-quiet compact term-action-icon" type="button" title="Xóa đợt thi" aria-label={`Xóa đợt ${wave.code}`}
              disabled={locked} onClick={onConfirm}><LuTrash2 aria-hidden="true" /></button>
          </div>
        </td>
      </tr>
      {confirming ? (
        <tr className="term-confirm-row">
          <td colSpan={9}>
            <div className="confirm-strip" role="alert">
              <span>Xóa đợt <strong>{wave.code}</strong>? Đợt đang có ca thi sẽ bị chặn xóa.</span>
              <div>
                <button className="button danger-quiet compact" type="button" disabled={locked || pending === `del-wave-${wave.id}`} onClick={onDelete}>Xóa vĩnh viễn</button>
                <button className="button secondary compact" type="button" onClick={onCancelConfirm}>Hủy</button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
      {editing ? (
        <tr className="term-edit-row">
          <td colSpan={10}>
            <div className="term-inline-form">
              <label>Tên đợt<input value={editWave.name} onChange={(event) => setEditWave({ ...editWave, name: event.target.value })} maxLength={120} /></label>
              <label>Bắt đầu<input type="datetime-local" value={editWave.startsAt} onChange={(event) => setEditWave({ ...editWave, startsAt: event.target.value })} /></label>
              <label>Kết thúc<input type="datetime-local" value={editWave.endsAt} onChange={(event) => setEditWave({ ...editWave, endsAt: event.target.value })} /></label>
              <div className="term-inline-actions">
                <button className="button primary compact" type="button" disabled={locked || editWave.name.trim().length < 2 || !editWave.startsAt || !editWave.endsAt} onClick={onSaveEdit}>Lưu</button>
                <button className="button secondary compact" type="button" onClick={onCancelEdit}>Hủy</button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
