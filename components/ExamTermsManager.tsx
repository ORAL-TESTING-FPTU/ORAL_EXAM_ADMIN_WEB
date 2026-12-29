'use client';

import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { LuCalendarClock, LuCalendarRange, LuCircleX, LuArrowLeft, LuArrowRight, LuDoorOpen, LuBookOpen, LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { createPortal } from 'react-dom';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { SemesterOverview } from './SemesterOverview';
import TermSubjects from './TermSubjects';
import { TermDirectory, WaveList } from './TermWorkspace';
import { termViews, type TermView } from './term-navigation';
import styles from './TermWorkspace.module.css';
import type { ExamCatalogKind } from './ExamResourceCatalog';
import ExamSlotsManager from './ExamSlotsManager';
import ExamWaveRosterManager from './ExamWaveRosterManager';
import { type ExamTerm, type ExamWave, calendarRequest, defaultTermDates, TERM_CODE_MAX_LENGTH, TERM_CODE_PATTERN, waveState, WAVE_STATE_LABELS } from './exam-calendar';

const pad2 = (value: number) => String(value).padStart(2, '0');
const localInput = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
const dateInput = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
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
const defaultTermCode = () => defaultSeason() + String(new Date().getFullYear()).slice(-2);

type ExamTermsManagerProps = {
  terms: ExamTerm[];
  activeTerm?: ExamTerm;
  view: TermView | null;
  waveId?: string;
  onNavigate: (termId?: string, view?: TermView, waveId?: string) => void;
  onCatalog: (kind: ExamCatalogKind) => void;
  onTermArchived: (code: string) => void;
  sessionPanel: ReactNode;
  now: number;
  sessionBrowser: ReactNode;
  busy: boolean;
  onChanged: () => Promise<void>;
};

export default function ExamTermsManager({ terms, activeTerm, view, waveId, onNavigate, onCatalog, onTermArchived, now, sessionPanel, sessionBrowser, busy, onChanged }: ExamTermsManagerProps) {
  const [termCode, setTermCode] = useState(defaultTermCode);
  const [termName, setTermName] = useState('');
  const [termStart, setTermStart] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).startsAt);
  const [termEnd, setTermEnd] = useState(() => defaultTermDates(defaultSeason(), new Date().getFullYear()).endsAt);
  const [creatingTerm, setCreatingTerm] = useState(false);
  const [closingTerm, setClosingTerm] = useState<ExamTerm | null>(null);
  const datesTouched = useRef(false);
  const selectedWave = activeTerm?.waves.find(wave => wave.id === waveId);
  const configuredWave = view === 'waves' ? selectedWave : undefined;
  const title = configuredWave ? 'Cấu hình đợt thi' : activeTerm && view
    ? view === 'overview' ? activeTerm.name : termViews[view] + ' · ' + activeTerm.code
    : 'Kỳ thi';
  const closed = configuredWave && waveState(configuredWave) === 'closed';
  const [editTermId, setEditTermId] = useState('');
  const [editTerm, setEditTerm] = useState({ name: '', startsAt: '', endsAt: '' });
  const [editWave, setEditWave] = useState(() => ({
    name: configuredWave?.name ?? '',
    startsAt: configuredWave ? localInput(configuredWave.startsAt) : '',
    endsAt: configuredWave ? localInput(configuredWave.endsAt) : '',
  }));
  const [addWaveTermId, setAddWaveTermId] = useState('');
  const [newWave, setNewWave] = useState({ code: '', name: '', startsAt: '', endsAt: '' });
  const [confirm, setConfirm] = useState<{ kind: 'term' | 'wave'; id: string; label: string } | null>(null);
  const [slotsWaveId, setSlotsWaveId] = useState('');
  const [rosterTab, setRosterTab] = useState<ExamCatalogKind | null>(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [closedWaveToast, setClosedWaveToast] = useState('');
  const closedWaveToastTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (closedWaveToastTimer.current !== null) window.clearTimeout(closedWaveToastTimer.current);
  }, []);

  const locked = busy || Boolean(pending);
  const addingWaveTerm = activeTerm?.id === addWaveTermId ? activeTerm : null;
  const rosterWave = rosterTab ? selectedWave : null;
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
    if (locked || (termStart && termEnd && termStart > termEnd)) return;
    const ok = await run('create-term', () => calendarRequest('/api/v1/exam-terms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: termCode,
        ...(termName.trim() ? { name: termName.trim() } : {}),
        startsAt: isoFromDate(termStart),
        endsAt: isoFromDate(termEnd, true),
        withDefaultWaves: false,
      }),
    }), `Đã tạo kỳ ${termCode}.`);
    if (ok) { setTermName(''); datesTouched.current = false; setCreatingTerm(false); }
  }

  function changeTermCode(code: string) {
    const upper = code.toUpperCase();
    setTermCode(upper);
    const standardCode = /^(SP|SU|FA)(\d{2})$/.exec(upper);
    if (!datesTouched.current && standardCode) {
      const dates = defaultTermDates(standardCode[1], 2000 + Number(standardCode[2]));
      setTermStart(dates.startsAt);
      setTermEnd(dates.endsAt);
    }
  }

  function openTermEdit(term: ExamTerm) {
    setAddWaveTermId(''); setConfirm(null);
    setEditTermId(term.id);
    setEditTerm({ name: term.name, startsAt: dateInput(term.startsAt), endsAt: dateInput(term.endsAt) });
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
    setEditTermId(''); setConfirm(null);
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
      {(!activeTerm || view !== 'overview') && <section className="page-heading exam-organization-heading">
        <div>
          {activeTerm ? <Button className={styles.back} variant="ghost" onClick={() => configuredWave ? onNavigate(activeTerm.id, 'waves') : onNavigate()}>
            <LuArrowLeft />{configuredWave ? 'Đợt thi · ' + activeTerm.code : 'Tất cả kỳ thi'}
          </Button> : <p className="eyebrow">Tổ chức thi</p>}
          <h1>{title}</h1>
        </div>
        {!activeTerm && <Button disabled={locked} aria-haspopup="dialog" onClick={() => { setError(''); setNotice(''); setCreatingTerm(true); }}>
          <LuPlus />Tạo kỳ thi
        </Button>}
        {activeTerm && view === 'waves' && !configuredWave && <Button disabled={locked || Boolean(activeTerm.closedAt || activeTerm.archivedAt)} aria-haspopup="dialog" onClick={() => openAddWave(activeTerm)}><LuPlus />Thêm đợt thi</Button>}
      </section>}
      <Dialog open={creatingTerm} onOpenChange={(open) => { if (!locked) setCreatingTerm(open); }}>
          <DialogContent className="is-term-creator" aria-describedby={undefined}>
            <header className="create-modal-head">
              <div className="create-modal-heading"><DialogTitle>Tạo kỳ thi</DialogTitle></div>
              <Button variant="ghost" size="icon" type="button" aria-label="Đóng hộp thoại" disabled={locked} onClick={() => setCreatingTerm(false)}><LuX aria-hidden="true" /></Button>
            </header>
            <form className="create-modal-body term-create-modal-form" onSubmit={(event) => void createTerm(event)}>
              <div className="term-create-modal-fields">
                <label className="is-wide">Mã kỳ<Input value={termCode} disabled={locked} onChange={(event) => changeTermCode(event.target.value)} pattern={TERM_CODE_PATTERN} minLength={2} maxLength={TERM_CODE_MAX_LENGTH} autoComplete="off" required /></label>
                <label className="is-wide">Tên kỳ (tùy chọn)<Input value={termName} disabled={locked} onChange={(event) => setTermName(event.target.value)} placeholder={termCode ? `Kỳ ${termCode}` : undefined} maxLength={120} autoComplete="off" /></label>
                <label>Bắt đầu<Input type="date" value={termStart} max={termEnd || undefined} disabled={locked} onChange={(event) => { datesTouched.current = true; setTermStart(event.target.value); }} required /></label>
                <label>Kết thúc<Input type="date" value={termEnd} min={termStart || undefined} disabled={locked} onChange={(event) => { datesTouched.current = true; setTermEnd(event.target.value); }} required /></label>
              </div>
              {termStart && termEnd && termStart > termEnd ? <p className="flash error" role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p> : null}
              {error ? <p className="flash error" role="alert">{error}</p> : null}
              <footer className="term-modal-actions">
                <Button variant="secondary" type="button" disabled={locked} onClick={() => setCreatingTerm(false)}>Hủy</Button>
                <Button type="submit" disabled={locked || Boolean(termStart && termEnd && termStart > termEnd) || !termStart || !termEnd}>{pending === 'create-term' ? 'Đang tạo…' : 'Tạo kỳ thi'}</Button>
              </footer>
            </form>
          </DialogContent>
      </Dialog>
      <Dialog open={Boolean(closingTerm)} onOpenChange={(open) => { if (!open && !locked) setClosingTerm(null); }}>
        {closingTerm && <DialogContent className="is-term-creator">
          <header className="create-modal-head"><div className="create-modal-heading"><DialogTitle>Đóng kỳ {closingTerm.code}?</DialogTitle></div></header>
          <div className="create-modal-body term-create-modal-form">
            <DialogDescription>Tất cả đợt trong kỳ sẽ đóng. Phiên nháp và phiên đã lên lịch sẽ bị hủy. Phiên đang thi sẽ kết thúc ngay. Bài đã nộp và lịch sử lượt thi vẫn tra cứu được.</DialogDescription>
            {error ? <p className="flash error" role="alert">{error}</p> : null}
            <footer className="term-modal-actions">
              <Button type="button" variant="secondary" disabled={locked} onClick={() => setClosingTerm(null)}>Quay lại</Button>
              <Button type="button" variant="destructive" disabled={locked} onClick={() => void run('close-term', () => calendarRequest(`/api/v1/exam-terms/${closingTerm.id}/close`, { method: 'POST' }), `Đã đóng kỳ ${closingTerm.code}.`).then((ok) => { if (ok) setClosingTerm(null); })}>{pending === 'close-term' ? 'Đang đóng…' : 'Đóng kỳ thi'}</Button>
            </footer>
          </div>
        </DialogContent>}
      </Dialog>
      <section className={!activeTerm ? styles.directory : view === 'overview' || view === 'sessions' ? undefined : 'panel term-board'} aria-label={activeTerm?.name ?? 'Danh sách kỳ thi'}>
        {error && !creatingTerm && !closingTerm && !addingWaveTerm && confirm?.kind !== 'term' ? <div className="flash error" role="alert">{error}</div> : null}
        {notice ? <div className="flash success" role="status">{notice}</div> : null}
        {!activeTerm && (terms.length ? <TermDirectory terms={terms} onOpen={onNavigate} /> : (
          <div className="empty-state directory-empty">
            <LuCalendarRange aria-hidden="true" /><strong>Chưa có kỳ thi</strong>
            <p>Chọn “Tạo kỳ thi” để bắt đầu.</p>
          </div>
        ))}
        {activeTerm && view === 'overview' && <>
          <SemesterOverview term={activeTerm} now={now} locked={locked}
            onEdit={() => openTermEdit(activeTerm)} onCreate={() => openAddWave(activeTerm)}
            onCloseTerm={() => { setError(''); setNotice(''); setClosingTerm(activeTerm); }}
            onDelete={() => setConfirm({ kind: 'term', id: activeTerm.id, label: activeTerm.code })}
            onRestore={() => void run(`restore-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}/unarchive`, { method: 'POST' }), `Đã khôi phục kỳ ${activeTerm.code}.`)}
            onNavigate={onNavigate}>
            {editTermId === activeTerm.id ? (
              <div className="term-inline-form">
                <label>Tên kỳ<Input autoFocus value={editTerm.name} onChange={(event) => setEditTerm({ ...editTerm, name: event.target.value })} maxLength={120} required minLength={2} /></label>
                <label>Bắt đầu<Input type="date" value={editTerm.startsAt} max={editTerm.endsAt || undefined} onChange={(event) => setEditTerm({ ...editTerm, startsAt: event.target.value })} required /></label>
                <label>Kết thúc<Input type="date" value={editTerm.endsAt} min={editTerm.startsAt || undefined} onChange={(event) => setEditTerm({ ...editTerm, endsAt: event.target.value })} required /></label>
                <div className="term-inline-actions">
                  <button className="button primary compact" type="button" disabled={locked || editTerm.name.trim().length < 2 || !editTerm.startsAt || !editTerm.endsAt || editTerm.startsAt > editTerm.endsAt} onClick={() => void run(`edit-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}`, {
                    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: editTerm.name.trim(), startsAt: isoFromDate(editTerm.startsAt), endsAt: isoFromDate(editTerm.endsAt, true) }),
                  }), `Đã cập nhật kỳ ${activeTerm.code}.`).then((ok) => { if (ok) setEditTermId(''); })}>Lưu</button>
                  <button className="button secondary compact" type="button" disabled={locked} onClick={() => setEditTermId('')}>Hủy</button>
                </div>
              </div>
            ) : null}
          </SemesterOverview>
          {sessionPanel}
        </>}
        {activeTerm && view === 'waves' && !configuredWave &&
          <WaveList term={activeTerm} onOpen={id => onNavigate(activeTerm.id, 'waves', id)} />}
        {activeTerm && configuredWave && (
          <div className={styles.config}>
            <div className={styles.toolbar}>
              <h2>{configuredWave.code} · {configuredWave.name}</h2>
              <span className={`wave-state-pill ${waveState(configuredWave)}`}>{WAVE_STATE_LABELS[waveState(configuredWave)]}</span>
            </div>
            <form className={styles.settings} onSubmit={event => {
              event.preventDefault();
              if (locked || rejectClosedWave(configuredWave)) return;
              void run('edit-wave', () => calendarRequest(`/api/v1/exam-waves/${configuredWave.id}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editWave.name.trim(), startsAt: isoFromLocal(editWave.startsAt), endsAt: isoFromLocal(editWave.endsAt) }),
              }), `Đã cập nhật đợt ${configuredWave.code}.`);
            }}>
              <label>Tên đợt<Input required minLength={2} maxLength={120} disabled={locked || closed} value={editWave.name} onChange={event => setEditWave({ ...editWave, name: event.target.value })} /></label>
              <label>Bắt đầu<Input required type="datetime-local" disabled={locked || closed} value={editWave.startsAt} onChange={event => setEditWave({ ...editWave, startsAt: event.target.value })} /></label>
              <label>Kết thúc<Input required type="datetime-local" disabled={locked || closed} value={editWave.endsAt} onChange={event => setEditWave({ ...editWave, endsAt: event.target.value })} /></label>
              {!closed && <Button type="submit" disabled={locked || editWave.name.trim().length < 2}>Lưu thay đổi</Button>}
            </form>
            <div className={styles.tools}>
              <Button variant="outline" disabled={locked || closed} onClick={() => setRosterTab('subjects')}>
                <LuBookOpen /><span>Môn thi và sinh viên<small>{configuredWave.subjectCount ?? 0} môn · {configuredWave.studentCount ?? 0} sinh viên · Ngân hàng đề</small></span><LuArrowRight />
              </Button>
              <Button variant="outline" disabled={locked || closed} onClick={() => setRosterTab('rooms')}>
                <LuDoorOpen /><span>Phòng thi<small>{configuredWave.roomCount ?? 0} phòng đã gán</small></span><LuArrowRight />
              </Button>
              <Button variant="outline" disabled={locked || closed} onClick={() => setSlotsWaveId(configuredWave.id)}>
                <LuCalendarClock /><span>Khung giờ và giám thị<small>{configuredWave.slotCount ?? 0} khung giờ · {configuredWave.sessionCount} phiên thi</small></span><LuArrowRight />
              </Button>
            </div>
            {closed ? <p className={styles.readonly}>Đợt thi đã đóng. Bạn có thể xem môn và phòng trong menu của kỳ.</p> : confirm?.kind === 'wave' ?
              <div className="confirm-strip" role="alert">
                <span>Xóa đợt {configuredWave.code}? Đợt đang có phiên thi sẽ không thể xóa.</span>
                <div><Button variant="secondary" disabled={locked} onClick={() => setConfirm(null)}>Hủy</Button>
                  <Button variant="destructive" disabled={locked} onClick={async () => {
                    if (rejectClosedWave(configuredWave)) return;
                    const ok = await run('delete-wave', () => calendarRequest(`/api/v1/exam-waves/${configuredWave.id}`, { method: 'DELETE' }), 'Đã xóa đợt.');
                    if (ok) onNavigate(activeTerm.id, 'waves');
                  }}>Xóa vĩnh viễn</Button></div>
              </div> : <Button variant="destructive" disabled={locked} onClick={() => setConfirm({ kind: 'wave', id: configuredWave.id, label: configuredWave.code })}><LuTrash2 />Xóa đợt thi</Button>}
          </div>
        )}
        {activeTerm && view === 'subjects' && <TermSubjects term={activeTerm}
          onCatalog={() => onCatalog('subjects')} onWave={id => onNavigate(activeTerm.id, 'waves', id)} />}
        {sessionBrowser}
      </section>
      {confirm?.kind === 'term' && activeTerm && confirm.id === activeTerm.id && (
        <Dialog open onOpenChange={open => { if (!open && !locked) setConfirm(null); }}>
          <DialogContent className="term-delete-modal" role="alertdialog">
            <div className="term-delete-icon"><LuCalendarRange aria-hidden="true" /></div>
            <DialogTitle>Lưu trữ kỳ {activeTerm.code}?</DialogTitle>
            <DialogDescription>Kỳ thi sẽ được ẩn khỏi danh sách chính. Phiên thi, đợt thi và lịch sử vẫn được giữ.</DialogDescription>
            {error ? <p className="flash error" role="alert">{error}</p> : null}
            <footer className="term-delete-actions">
              <button className="button secondary" type="button" disabled={locked} onClick={() => setConfirm(null)}>Hủy</button>
              <Button variant="secondary" type="button" disabled={locked} onClick={() => setConfirm(null)}>Hủy</Button>
              <Button variant="default" type="button" disabled={locked} onClick={() => void run(`archive-term-${activeTerm.id}`, () => calendarRequest(`/api/v1/exam-terms/${activeTerm.id}/archive`, { method: 'POST' }), `Đã lưu trữ kỳ ${activeTerm.code}.`).then((ok) => { if (ok) onTermArchived(activeTerm.code); })}>{pending === `archive-term-${activeTerm.id}` ? 'Đang lưu trữ…' : 'Lưu trữ kỳ'}</Button>
            </footer>
          </DialogContent>
        </Dialog>
      )}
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
      {slotsWave ? <ExamSlotsManager key={slotsWave.id} wave={slotsWave} onClose={() => { setSlotsWaveId(''); void onChanged(); }} /> : null}
      {rosterWave && rosterTab ? <ExamWaveRosterManager initialTab={rosterTab} key={rosterWave.id} wave={rosterWave} onOpenCatalog={kind => { setRosterTab(null); if (kind === 'rooms') onCatalog('rooms'); else onNavigate(activeTerm?.id, 'subjects'); }} onChanged={onChanged} onClose={() => setRosterTab(null)} /> : null}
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
