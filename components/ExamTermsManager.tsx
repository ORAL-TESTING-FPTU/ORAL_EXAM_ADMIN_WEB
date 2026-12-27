'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuCalendarRange, LuPlus } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import ExamSlotsManager from './ExamSlotsManager';
import ExamWaveRosterManager from './ExamWaveRosterManager';
import { type ExamTerm, type ExamWave, calendarRequest, currentTerm, defaultTermDates, SEASON_LABELS, termState, waveState, WAVE_KIND_LABELS, WAVE_KIND_OPTIONS, WAVE_STATE_LABELS, windowLabel } from './exam-calendar';

const pad2 = (value: number) => String(value).padStart(2, '0');
const localInput = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
const dateInput = (iso: string) => localInput(iso).slice(0, 10);
const isoFromDate = (date: string, endOfDay = false) => new Date(`${date}T${endOfDay ? '23:59:00' : '00:00:00'}+07:00`).toISOString();
const isoFromLocal = (value: string) => new Date(value).toISOString();
const defaultSeason = () => {
  const month = new Date().getMonth();
  return month <= 3 ? 'SP' : month <= 7 ? 'SU' : 'FA';
};

type ExamTermsManagerProps = {
  terms: ExamTerm[];
  busy: boolean;
  onChanged: () => Promise<void>;
};

export default function ExamTermsManager({ terms, busy, onChanged }: ExamTermsManagerProps) {
  const [season, setSeason] = useState(defaultSeason);
  const [year, setYear] = useState(new Date().getFullYear());
  const [termName, setTermName] = useState('');
  const [termStart, setTermStart] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).startsAt);
  const [termEnd, setTermEnd] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).endsAt);
  const [withWaves, setWithWaves] = useState(true);
  const datesTouched = useRef(false);
  const [activeTermId, setActiveTermId] = useState('');
  const [editTermId, setEditTermId] = useState('');
  const [editTerm, setEditTerm] = useState({ name: '', startsAt: '', endsAt: '' });
  const [editWaveId, setEditWaveId] = useState('');
  const [editWave, setEditWave] = useState({ name: '', kind: 'CUSTOM', startsAt: '', endsAt: '' });
  const [addWaveTermId, setAddWaveTermId] = useState('');
  const [newWave, setNewWave] = useState({ code: '', name: '', kind: 'CUSTOM', startsAt: '', endsAt: '' });
  const [confirm, setConfirm] = useState<{ kind: 'term' | 'wave'; id: string; label: string } | null>(null);
  const [slotsWaveId, setSlotsWaveId] = useState('');
  const [rosterWaveId, setRosterWaveId] = useState('');
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (datesTouched.current) return;
    const dates = defaultTermDates(season, year);
    setTermStart(dates.startsAt);
    setTermEnd(dates.endsAt);
  }, [season, year]);

  const locked = busy || Boolean(pending);
  const activeTerm = terms.find((term) => term.id === activeTermId) ?? currentTerm(terms) ?? terms[0];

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
    }), `Đã tạo kỳ ${season}${String(year).slice(2)}${withWaves ? ' với 3 đợt PE / FE / RE' : ''}.`);
    if (ok) { setTermName(''); datesTouched.current = false; }
  }

  function openTermEdit(term: ExamTerm) {
    setEditWaveId(''); setAddWaveTermId(''); setConfirm(null);
    setEditTermId(term.id);
    setEditTerm({ name: term.name, startsAt: dateInput(term.startsAt), endsAt: dateInput(term.endsAt) });
  }

  function openWaveEdit(wave: ExamWave) {
    setEditTermId(''); setAddWaveTermId(''); setConfirm(null);
    setEditWaveId(wave.id);
    setEditWave({ name: wave.name, kind: wave.kind, startsAt: localInput(wave.startsAt), endsAt: localInput(wave.endsAt) });
  }

  function openAddWave(term: ExamTerm) {
    setEditTermId(''); setEditWaveId(''); setConfirm(null);
    setAddWaveTermId(term.id);
    setNewWave({ code: '', name: '', kind: 'CUSTOM', startsAt: localInput(term.startsAt), endsAt: localInput(term.endsAt) });
  }

  return (
    <>
      <section className="page-heading">
        <div><p className="eyebrow">QUẢN TRỊ KỲ THI</p><h1>Kỳ thi & đợt thi</h1><p className="muted">Lịch năm học FPTU: ba kỳ SP / SU / FA, mỗi kỳ gồm các đợt PE, FE, RE hoặc đợt tùy chỉnh.</p></div>
        <div className="heading-count"><strong>{terms.length}</strong><span>kỳ học</span></div>
      </section>

      <section className="panel term-board" aria-label="Kỳ thi và đợt thi">
        <div className="term-create-block">
          <div className="panel-title"><h2>Thêm kỳ học</h2><p className="muted">Khung ngày gợi ý theo lịch FPTU; có thể chỉnh lại trước khi tạo.</p><label className="term-waves-toggle"><input type="checkbox" checked={withWaves} onChange={(event) => setWithWaves(event.target.checked)} /><span>Tạo sẵn 3 đợt PE / FE / RE</span></label></div>
          <form className="form-grid term-create-form" onSubmit={(event) => void createTerm(event)}>
            <label>Kỳ<DropdownSelect ariaLabel="Chọn mùa kỳ" value={season} onChange={setSeason} options={['SP', 'SU', 'FA'].map((value) => ({ value, label: `${value} · ${SEASON_LABELS[value]}` }))} placeholder="Chọn kỳ" /></label>
            <label>Năm<input type="number" min={2020} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value) || new Date().getFullYear())} /></label>
            <label>Tên kỳ (tùy chọn)<input value={termName} onChange={(event) => setTermName(event.target.value)} placeholder={`Kỳ ${SEASON_LABELS[season]} ${year}`} maxLength={120} autoComplete="off" /></label>
            <label>Bắt đầu<input type="date" value={termStart} onChange={(event) => { datesTouched.current = true; setTermStart(event.target.value); }} /></label>
            <label>Kết thúc<input type="date" value={termEnd} onChange={(event) => { datesTouched.current = true; setTermEnd(event.target.value); }} /></label>
            <div className="form-end"><button className="button primary" type="submit" disabled={locked || !termStart || !termEnd}>{pending === 'create-term' ? 'Đang tạo…' : <><LuPlus aria-hidden="true" />Tạo kỳ</>}</button></div>
          </form>
        </div>

        {error ? <div className="flash error" role="alert">{error}</div> : null}
        {notice ? <div className="flash success" role="status">{notice}</div> : null}

        {activeTerm ? (
          <>
            <div className="term-tabs" role="tablist" aria-label="Chọn kỳ học">
              {terms.map((term) => (
                <button key={term.id} type="button" role="tab" aria-selected={term.id === activeTerm.id} className={term.id === activeTerm.id ? 'active' : ''} title={`${windowLabel(term.startsAt, term.endsAt)} · ${term.sessionCount.toLocaleString('vi-VN')} ca thi`} onClick={() => { setActiveTermId(term.id); setEditTermId(''); setEditWaveId(''); setAddWaveTermId(''); setSlotsWaveId(''); setRosterWaveId(''); setConfirm(null); }}>
                  <strong>{term.code}</strong>{term.name}<span className={`wave-state-pill ${termState(term)}`}>{WAVE_STATE_LABELS[termState(term)]}</span>
                </button>
              ))}
            </div>
            <div className="term-board-toolbar">
              <span className="term-board-meta">{windowLabel(activeTerm.startsAt, activeTerm.endsAt)} · {activeTerm.waves.length} đợt · {activeTerm.sessionCount.toLocaleString('vi-VN')} ca thi</span>
              <div className="term-actions">
                <button className="button secondary compact" type="button" title="Sửa kỳ học" disabled={locked} onClick={() => (editTermId === activeTerm.id ? setEditTermId('') : openTermEdit(activeTerm))}>Sửa kỳ</button>
                <button className="button danger-quiet compact" type="button" title="Xóa kỳ học" disabled={locked} onClick={() => setConfirm(confirm?.kind === 'term' && confirm.id === activeTerm.id ? null : { kind: 'term', id: activeTerm.id, label: activeTerm.code })}>Xóa kỳ</button>
                <button className="button secondary compact" type="button" title="Thêm đợt thi vào kỳ" disabled={locked} onClick={() => (addWaveTermId === activeTerm.id ? setAddWaveTermId('') : openAddWave(activeTerm))}>Thêm đợt</button>
              </div>
            </div>

            {confirm?.kind === 'term' && confirm.id === activeTerm.id ? (
              <div className="confirm-strip" role="alert">
                <span>Xóa kỳ <strong>{activeTerm.code}</strong> và toàn bộ đợt bên trong? Kỳ đang có ca thi sẽ bị chặn xóa.</span>
                <div>
                  <button className="button danger-quiet compact" type="button" disabled={locked} onClick={() => void run(`del-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}`, { method: 'DELETE' }), `Đã xóa kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setConfirm(null); })}>Xóa vĩnh viễn</button>
                  <button className="button secondary compact" type="button" onClick={() => setConfirm(null)}>Hủy</button>
                </div>
              </div>
            ) : null}

            {editTermId === activeTerm.id ? (
              <div className="term-inline-form">
                <label>Tên kỳ<input value={editTerm.name} onChange={(event) => setEditTerm({ ...editTerm, name: event.target.value })} maxLength={120} /></label>
                <label>Bắt đầu<input type="date" value={editTerm.startsAt} onChange={(event) => setEditTerm({ ...editTerm, startsAt: event.target.value })} /></label>
                <label>Kết thúc<input type="date" value={editTerm.endsAt} onChange={(event) => setEditTerm({ ...editTerm, endsAt: event.target.value })} /></label>
                <div className="term-inline-actions">
                  <button className="button primary compact" type="button" disabled={locked || editTerm.name.trim().length < 2} onClick={() => void run(`edit-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}`, {
                    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: editTerm.name.trim(), startsAt: isoFromDate(editTerm.startsAt), endsAt: isoFromDate(editTerm.endsAt, true) }),
                  }), `Đã cập nhật kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setEditTermId(''); })}>Lưu</button>
                  <button className="button secondary compact" type="button" onClick={() => setEditTermId('')}>Hủy</button>
                </div>
              </div>
            ) : null}

            <div className="term-wave-wrap">
              <table className="term-wave-table">
                <thead><tr><th>Mã đợt</th><th>Tên đợt</th><th>Khung thời gian</th><th>Trạng thái</th><th>Số ca</th><th aria-label="Thao tác" /></tr></thead>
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
                      onEdit={() => (editWaveId === wave.id ? setEditWaveId('') : openWaveEdit(wave))}
                      onConfirm={() => setConfirm(confirm?.kind === 'wave' && confirm.id === wave.id ? null : { kind: 'wave', id: wave.id, label: `${activeTerm.code} · ${wave.code}` })}
                      onCancelConfirm={() => setConfirm(null)}
                      onCancelEdit={() => setEditWaveId('')}
                      onSaveEdit={() => void run(`edit-wave-${wave.id}`, () => calendarRequest(`/api/v1/exam-waves/${wave.id}`, {
                        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: editWave.name.trim(), kind: editWave.kind, startsAt: isoFromLocal(editWave.startsAt), endsAt: isoFromLocal(editWave.endsAt) }),
                      }), `Đã cập nhật đợt ${wave.code}.`).then((ok) => { if (ok) setEditWaveId(''); })}
                      onDelete={() => void run(`del-wave-${wave.id}`, () => calendarRequest(`/api/v1/exam-waves/${wave.id}`, { method: 'DELETE' }), `Đã xóa đợt ${wave.code}.`).then((ok) => { if (ok) setConfirm(null); })}
                      onSlots={() => setSlotsWaveId(slotsWaveId === wave.id ? '' : wave.id)}
                      onRoster={() => setRosterWaveId(rosterWaveId === wave.id ? '' : wave.id)}
                    />
                  ))}
                  {addWaveTermId === activeTerm.id ? (
                    <tr className="term-add-row">
                      <td colSpan={6}>
                        <div className="term-inline-form">
                          <label>Mã đợt<input value={newWave.code} onChange={(event) => setNewWave({ ...newWave, code: event.target.value.toUpperCase() })} placeholder="VD: PE, FE, RE, MOCK" maxLength={8} /></label>
                          <label>Tên đợt<input value={newWave.name} onChange={(event) => setNewWave({ ...newWave, name: event.target.value })} placeholder="Đợt thi thử" maxLength={120} /></label>
                          <label>Loại<select value={newWave.kind} onChange={(event) => setNewWave({ ...newWave, kind: event.target.value })}>{WAVE_KIND_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                          <label>Bắt đầu<input type="datetime-local" value={newWave.startsAt} onChange={(event) => setNewWave({ ...newWave, startsAt: event.target.value })} /></label>
                          <label>Kết thúc<input type="datetime-local" value={newWave.endsAt} onChange={(event) => setNewWave({ ...newWave, endsAt: event.target.value })} /></label>
                          <div className="term-inline-actions">
                            <button className="button primary compact" type="button" disabled={locked || !/^[A-Z][A-Z0-9]{1,7}$/.test(newWave.code.trim()) || newWave.name.trim().length < 2 || !newWave.startsAt || !newWave.endsAt} onClick={() => void run(`add-wave-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}/waves`, {
                              method: 'POST', headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ code: newWave.code.trim(), name: newWave.name.trim(), kind: newWave.kind, startsAt: isoFromLocal(newWave.startsAt), endsAt: isoFromLocal(newWave.endsAt) }),
                            }), `Đã thêm đợt ${newWave.code.trim()} vào kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setAddWaveTermId(''); })}>Thêm đợt</button>
                            <button className="button secondary compact" type="button" onClick={() => setAddWaveTermId('')}>Hủy</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                  {!activeTerm.waves.length && addWaveTermId !== activeTerm.id ? (
                    <tr><td colSpan={6} className="term-wave-empty">Kỳ này chưa có đợt thi nào.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            {activeTerm.waves.find((wave) => wave.id === slotsWaveId) ? <ExamSlotsManager wave={activeTerm.waves.find((wave) => wave.id === slotsWaveId)!} onClose={() => setSlotsWaveId('')} /> : null}
            {activeTerm.waves.find((wave) => wave.id === rosterWaveId) ? <ExamWaveRosterManager wave={activeTerm.waves.find((wave) => wave.id === rosterWaveId)!} onClose={() => setRosterWaveId('')} /> : null}
          </>
        ) : (
          <div className="empty-state directory-empty">
            <LuCalendarRange aria-hidden="true" />
            <strong>Chưa có kỳ học</strong>
            <p>Tạo kỳ SP / SU / FA đầu tiên ở khung phía trên để tổ chức ca thi theo đợt.</p>
          </div>
        )}
      </section>
    </>
  );
}

type FragmentWaveProps = {
  wave: ExamWave;
  locked: boolean;
  pending: string;
  editing: boolean;
  editWave: { name: string; kind: string; startsAt: string; endsAt: string };
  setEditWave: (value: { name: string; kind: string; startsAt: string; endsAt: string }) => void;
  confirming: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  onSlots: () => void;
  onRoster: () => void;
};

function FragmentWave({ wave, locked, pending, editing, editWave, setEditWave, confirming, onEdit, onConfirm, onCancelConfirm, onCancelEdit, onSaveEdit, onDelete, onSlots, onRoster }: FragmentWaveProps) {
  const state = waveState(wave);
  return (
    <>
      <tr>
        <td><span className={`wave-code-chip kind-${wave.kind.toLowerCase()}`}>{wave.code}</span></td>
        <td className="term-wave-name">{wave.name}{wave.kind === 'CUSTOM' ? <small>{WAVE_KIND_LABELS.CUSTOM}</small> : null}</td>
        <td>{windowLabel(wave.startsAt, wave.endsAt)}</td>
        <td><span className={`wave-state-pill ${state}`}>{WAVE_STATE_LABELS[state]}</span></td>
        <td>{wave.sessionCount.toLocaleString('vi-VN')}</td>
        <td className="term-wave-actions">
          <button className="button secondary compact" type="button" title="Quản lý danh sách đợt" disabled={locked} onClick={onRoster}>Danh sách</button>
          <button className="button secondary compact" type="button" title="Quản lý khung giờ ca" disabled={locked} onClick={onSlots}>Ca thi</button>
          <button className="button secondary compact" type="button" title="Sửa đợt thi" disabled={locked} onClick={onEdit}>Sửa</button>
          <button className="button danger-quiet compact" type="button" title="Xóa đợt thi" disabled={locked} onClick={onConfirm}>Xóa</button>
        </td>
      </tr>
      {confirming ? (
        <tr className="term-confirm-row">
          <td colSpan={6}>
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
          <td colSpan={6}>
            <div className="term-inline-form">
              <label>Tên đợt<input value={editWave.name} onChange={(event) => setEditWave({ ...editWave, name: event.target.value })} maxLength={120} /></label>
              <label>Loại<select value={editWave.kind} onChange={(event) => setEditWave({ ...editWave, kind: event.target.value })}>{WAVE_KIND_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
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
