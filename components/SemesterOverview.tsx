'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  LuArrowDownUp, LuArrowRight, LuCalendarDays, LuChevronLeft, LuChevronRight,
  LuArchive, LuEllipsis, LuLock, LuPencil, LuPlus, LuSearch, LuX,
} from 'react-icons/lu';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Table } from './ui/table';
import DropdownSelect from './DropdownSelect';
import { type ExamTerm, type ExamWave, type WaveState, waveState, WAVE_STATE_LABELS } from './exam-calendar';
import type { TermView } from './term-navigation';
import styles from './SemesterOverview.module.css';

const zone = 'Asia/Ho_Chi_Minh';
const day = new Intl.DateTimeFormat('vi-VN', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric' });
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const date = (value: string) => day.format(new Date(value));
const count = (value?: number) => value?.toLocaleString('vi-VN') ?? '—';

function StateBadge({ state }: { state: WaveState }) {
  return <Badge className={styles.status} data-state={state}>{WAVE_STATE_LABELS[state]}</Badge>;
}

type OverviewProps = {
  term: ExamTerm;
  now: number;
  locked: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onCloseTerm: () => void;
  onCreate: () => void;
  onNavigate: (id: string, view: TermView, waveId?: string) => void;
  children: ReactNode;
};

export function SemesterOverview({ term, now, locked, onEdit, onDelete, onRestore, onCloseTerm, onCreate, onNavigate, children }: OverviewProps) {
  const [more, setMore] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [sort, setSort] = useState('order');
  const [datesOpen, setDatesOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const invalidRange = Boolean(start && end && start > end);

  function reset(nextStatus = '') {
    setSearch('');
    setStart('');
    setEnd('');
    setStatus(nextStatus);
    setPage(1);
    setDatesOpen(false);
  }

  function showWaves(filter: string) {
    reset(filter);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }

  const { results, open, closed } = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('vi');
    const from = start ? Date.parse(start + 'T00:00:00+07:00') : -Infinity;
    const until = end ? Date.parse(end + 'T23:59:59.999+07:00') : Infinity;
    let open = 0;
    let closed = 0;
    const results = term.waves.filter(wave => {
      const state = waveState(wave, now);
      if (state === 'open') open++;
      if (state === 'closed') closed++;
      return (!status || state === status) && Date.parse(wave.endsAt) >= from && Date.parse(wave.startsAt) <= until
        && (wave.code + ' ' + wave.name).toLocaleLowerCase('vi').includes(needle);
    });
    if (sort === 'code') results.sort((a, b) => a.code.localeCompare(b.code, 'vi', { numeric: true }));
    if (sort === 'latest') results.sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
    if (sort === 'earliest') results.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    return { results, open, closed };
  }, [term.waves, search, status, start, end, sort, now]);

  const pages = Math.max(1, Math.ceil(results.length / size));
  const current = Math.min(page, pages);
  const offset = (current - 1) * size;
  const filtered = Boolean(status || start || end || search);
  const openWave = (wave: ExamWave) => onNavigate(term.id, 'waves', wave.id);
  const openSessions = () => onNavigate(term.id, 'sessions');

  return <div className={styles.overview}>
    <header className={styles.header}>
      <div>
        <div className={styles.title}><h1>{term.name}</h1><StateBadge state={waveState(term, now)} /></div>
        <p>{term.code} <span>·</span> {date(term.startsAt)} – {date(term.endsAt)}</p>
      </div>
      <div className={styles.actions}>
        <Button variant="outline" disabled={locked || Boolean(term.closedAt || term.archivedAt)} onClick={onEdit}><LuPencil />Sửa kỳ thi</Button>
        <div className={styles.menu} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setMore(false);
        }} onKeyDown={event => {
          if (event.key === 'Escape') { setMore(false); menuButton.current?.focus(); }
        }}>
          <Button ref={menuButton} variant="outline" size="icon" aria-label="Thao tác khác" aria-expanded={more} disabled={locked} onClick={() => setMore(!more)}><LuEllipsis /></Button>
          {more && <div className={styles.options}>
            {!term.archivedAt && waveState(term, now) !== 'closed' && <Button variant="ghost" onClick={() => { setMore(false); onCloseTerm(); }}><LuLock />Đóng kỳ sớm</Button>}
            {term.archivedAt
              ? <Button variant="ghost" onClick={() => { setMore(false); onRestore(); }}>Khôi phục kỳ</Button>
              : <Button variant="ghost" onClick={() => { setMore(false); onDelete(); }}><LuArchive />Lưu trữ kỳ</Button>}
          </div>}
        </div>
      </div>
    </header>
    {children}
    <div className={styles.metrics} role="group" aria-label="Thống kê kỳ thi">
      <Button variant="ghost" onClick={() => showWaves('')}><span>Tổng đợt thi</span><strong>{count(term.waves.length)}</strong></Button>
      <Button variant="ghost" onClick={openSessions}><span>Tổng phiên thi</span><strong>{count(term.sessionCount)}</strong></Button>
      <Button variant="ghost" aria-pressed={status === 'open'} onClick={() => showWaves('open')}><span>Đợt đang mở</span><strong>{count(open)}</strong></Button>
      <Button variant="ghost" aria-pressed={status === 'closed'} onClick={() => showWaves('closed')}><span>Đợt đã đóng</span><strong>{count(closed)}</strong></Button>
    </div>

    <section className={styles.surface} aria-labelledby="semester-batches">
      <div className={styles.sectionHead}>
        <h2 id="semester-batches" ref={heading} tabIndex={-1}>Đợt thi trong kỳ <Badge variant="secondary" aria-live="polite">{invalidRange ? '—' : results.length}</Badge></h2>
        <Button disabled={locked || Boolean(term.closedAt || term.archivedAt)} onClick={onCreate} aria-haspopup="dialog"><LuPlus />Tạo đợt thi</Button>
      </div>
      <div className={styles.filters}>
        <label><LuSearch aria-hidden="true" /><Input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }}
          placeholder="Tìm mã hoặc tên đợt thi" aria-label="Tìm mã hoặc tên đợt thi" /></label>
        <DropdownSelect portal ariaLabel="Trạng thái đợt thi" placeholder="Tất cả trạng thái" value={status}
          onChange={value => { setStatus(value); setPage(1); }}
          options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(WAVE_STATE_LABELS).map(([value, label]) => ({ value, label }))]} />
        <Button variant={start || end || datesOpen ? 'secondary' : 'outline'} aria-expanded={datesOpen} onClick={() => setDatesOpen(!datesOpen)}>
          <LuCalendarDays />{start || end ? 'Đang lọc ngày' : 'Khoảng ngày'}
        </Button>
        <DropdownSelect portal ariaLabel="Sắp xếp đợt thi" value={sort} placeholder="Thứ tự đợt"
          onChange={value => { setSort(value); setPage(1); }}
          options={[
            { value: 'order', label: 'Thứ tự đợt' }, { value: 'latest', label: 'Bắt đầu muộn nhất' },
            { value: 'earliest', label: 'Bắt đầu sớm nhất' }, { value: 'code', label: 'Mã đợt A–Z' },
          ].map(option => ({ ...option, leading: <LuArrowDownUp className="wave-sort-icon" aria-hidden="true" /> }))} />
        {filtered && <Button variant="ghost" onClick={() => reset()}><LuX />Xóa lọc</Button>}
      </div>
      {datesOpen && <div className={styles.dates}>
        <label>Từ ngày<Input type="date" value={start} max={end} onChange={event => { setStart(event.target.value); setPage(1); }} /></label>
        <label>Đến ngày<Input type="date" value={end} min={start} onChange={event => { setEnd(event.target.value); setPage(1); }} /></label>
        <span>Hiển thị các đợt có thời gian giao với khoảng đã chọn.</span>
      </div>}
      {invalidRange ? <p className={styles.empty} role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>
        : !results.length ? <p className={styles.empty} role="status">{term.waves.length ? 'Không có đợt thi phù hợp với bộ lọc.' : 'Kỳ này chưa có đợt thi.'}</p>
        : <Table label="Đợt thi trong kỳ" items={results.slice(offset, offset + size)} onRowClick={openWave} columns={[
          { label: 'Mã đợt', render: wave => wave.code },
          { label: 'Tên đợt', render: wave => wave.name },
          { label: 'Thời gian', render: wave => <span className={styles.range}>{date(wave.startsAt)} – {date(wave.endsAt)}</span> },
          { label: 'Môn thi', render: wave => count(wave.subjectCount) },
          { label: 'Phòng thi', render: wave => count(wave.roomCount) },
          { label: 'Phiên thi', render: wave => count(wave.sessionCount) },
          { label: 'Trạng thái', render: wave => <StateBadge state={waveState(wave, now)} /> },
          { label: 'Thao tác', render: wave => <Button variant="ghost" size="sm" aria-label={`Cấu hình ${wave.code}`} onClick={() => openWave(wave)}>Cấu hình<LuChevronRight /></Button> },
        ]} />}
      {!invalidRange && results.length > 0 && <footer className={styles.pages}>
        <span>{offset + 1}–{Math.min(offset + size, results.length)} / {results.length} đợt thi</span>
        <DropdownSelect portal ariaLabel="Số dòng mỗi trang" value={String(size)} placeholder="Số dòng"
          options={[5, 10, 20, 50].map(n => ({ value: String(n), label: n + ' dòng' }))}
          onChange={value => { setSize(Number(value)); setPage(1); }} />
        <Button size="icon" variant="outline" aria-label="Trang trước" disabled={current === 1} onClick={() => setPage(current - 1)}><LuChevronLeft /></Button>
        <span>{current} / {pages}</span>
        <Button size="icon" variant="outline" aria-label="Trang sau" disabled={current === pages} onClick={() => setPage(current + 1)}><LuChevronRight /></Button>
      </footer>}
    </section>
  </div>;
}

export type SemesterSession = {
  id: string;
  termId: string | null;
  name: string;
  code: string;
  status: string;
  startsAt: string;
  endsAt: string;
  room?: string | null;
  slotNo?: number | null;
  wave: { code: string } | null;
  createdAt?: string;
  updatedAt?: string;
};

type SessionPanelProps = {
  sessions: SemesterSession[];
  termId: string;
  now: number;
  onOpen: (id: string) => void;
  onAll: () => void;
};

export function SemesterSessions({ sessions, termId, now, onOpen, onAll }: SessionPanelProps) {
  const inTerm = useMemo(() => sessions.filter(session => session.termId === termId), [sessions, termId]);
  const upcoming = useMemo(() => inTerm
    .filter(session => session.status === 'SCHEDULED' && Date.parse(session.startsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).slice(0, 5), [inTerm, now]);
  const latest = useMemo(() => inTerm.flatMap(session => {
    const created = Date.parse(session.createdAt ?? '');
    const updated = Date.parse(session.updatedAt ?? '');
    if (Number.isFinite(updated) && (!Number.isFinite(created) || updated > created)) {
      return [{ session, timestamp: updated, action: 'Cập nhật phiên' }];
    }
    return Number.isFinite(created) ? [{ session, timestamp: created, action: 'Tạo phiên' }] : [];
  }).sort((a, b) => b.timestamp - a.timestamp).slice(0, 5), [inTerm]);

  return (
    <div className={styles.secondary}>
      <section className={styles.surface}>
        <div className={styles.sectionHead}>
          <h2>Phiên thi sắp tới</h2>
          <Button variant="ghost" size="sm" onClick={onAll}>Xem tất cả<LuArrowRight /></Button>
        </div>
        {!upcoming.length && <p className={styles.empty}>Chưa có phiên thi sắp tới được lên lịch.</p>}
        {upcoming.map(session => (
          <Button variant="ghost" key={session.id} className={styles.session} onClick={() => onOpen(session.id)}>
            <span>{date(session.startsAt)}<small>{time.format(new Date(session.startsAt))} – {time.format(new Date(session.endsAt))}</small></span>
            <span>{session.name || session.code}<small>{[
              session.wave?.code, session.slotNo != null ? 'Ca ' + session.slotNo : null,
              session.room ? 'Phòng ' + session.room : 'Chưa có thông tin phòng',
            ].filter(Boolean).join(' · ')}</small></span>
            <Badge>Đã lên lịch</Badge>
          </Button>
        ))}
      </section>
      {latest.length > 0 && <section className={styles.surface}>
        <div className={styles.sectionHead}><h2>Phiên thi cập nhật gần đây</h2></div>
        {latest.map(({ session, timestamp, action }) => (
          <Button variant="ghost" className={styles.update} key={session.id} onClick={() => onOpen(session.id)}>
            <span>{action} <strong>{session.code}</strong></span>
            <time dateTime={new Date(timestamp).toISOString()}>{time.format(timestamp)} · {day.format(timestamp)}</time>
          </Button>
        ))}
      </section>}
    </div>
  );
}
