'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { LuCalendarDays, LuChevronLeft, LuChevronRight, LuClock, LuSearch, LuUsers, LuX } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import { Button } from './ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';

export type ScheduleSession = {
  id: string; code: string; name: string; subject: string;
  subjectCode?: string | null; slotId?: string | null; slotNo?: number | null; examComponent?: 'FE' | 'PE' | null; room?: string | null;
  startsAt: string; endsAt: string; examCode: string | null; status: string;
  candidates: unknown[];
  term: { code: string } | null;
  wave: { code: string } | null;
};

type SessionScheduleBoardProps = {
  sessions: ScheduleSession[];
  now: number;
  disabled?: boolean;
  onOpen: (sessionId: string) => void;
};

const TZ = 'Asia/Ho_Chi_Minh';
const ROOM_PREVIEW_LIMIT = 3;
const ROOM_PAGE_SIZE = 8;
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const dayShortFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const dayFullFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });

const STATUS_LABELS: Record<string, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', IN_PROGRESS: 'Đang thi', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

const BANDS = [
  { key: 'early', label: 'Sáng sớm', range: '00:00 – 07:00', from: 0, to: 420 },
  { key: 'morning', label: 'Buổi sáng', range: '07:00 – 11:00', from: 420, to: 660 },
  { key: 'noon', label: 'Buổi trưa', range: '11:00 – 13:00', from: 660, to: 780 },
  { key: 'afternoon', label: 'Buổi chiều', range: '13:00 – 17:00', from: 780, to: 1020 },
  { key: 'evening', label: 'Buổi tối', range: '17:00 – 24:00', from: 1020, to: 1440 },
];

function dayKey(value: string | number | Date) {
  return dayKeyFmt.format(new Date(value));
}
function keyToDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}
function addDays(key: string, amount: number) {
  const date = keyToDate(key);
  date.setUTCDate(date.getUTCDate() + amount);
  return dayKey(date);
}
function mondayOf(key: string) {
  const date = keyToDate(key);
  return addDays(key, -((date.getUTCDay() + 6) % 7));
}
function minutesOfDay(value: string) {
  const [hour, minute] = timeFmt.format(new Date(value)).split(':').map(Number);
  return hour * 60 + minute;
}
function timeLabel(value: string) {
  return timeFmt.format(new Date(value));
}

type PlacedSession = { session: ScheduleSession; day: string; minutes: number; startLabel: string; endLabel: string };

function groupSessions(items: PlacedSession[]) {
  const groups = new Map<string, PlacedSession[]>();
  for (const item of items) {
    const { session } = item;
    const key = session.slotId && session.subjectCode
      ? JSON.stringify([session.slotId, session.subjectCode, session.examComponent, session.status, session.startsAt, session.endsAt])
      : session.id;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

export default function SessionScheduleBoard({ sessions, now, disabled = false, onOpen }: SessionScheduleBoardProps) {
  const todayKey = dayKey(now);
  const [weekAnchor, setWeekAnchor] = useState('');
  const [expandedCells, setExpandedCells] = useState<Set<string>>(new Set());
  const [openRooms, setOpenRooms] = useState<PlacedSession[] | null>(null);
  const [roomQuery, setRoomQuery] = useState('');
  const [roomPage, setRoomPage] = useState(1);
  const roomTrigger = useRef<HTMLButtonElement | null>(null);

  const placed = useMemo<PlacedSession[]>(() => sessions
    .map((session) => ({
      session,
      day: dayKey(session.startsAt),
      minutes: minutesOfDay(session.startsAt),
      startLabel: timeLabel(session.startsAt),
      endLabel: timeLabel(session.endsAt),
    }))
    .sort((a, b) => a.day === b.day ? a.minutes - b.minutes : a.day < b.day ? -1 : 1), [sessions]);

  const weeks = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of placed) {
      const key = mondayOf(item.day);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([key, count]) => ({ key, count }));
  }, [placed]);

  useEffect(() => {
    if (weekAnchor || !placed.length) return;
    const todayWeek = mondayOf(todayKey);
    if (weeks.some((week) => week.key === todayWeek)) { setWeekAnchor(todayWeek); return; }
    const upcoming = weeks.find((week) => week.key >= todayWeek);
    setWeekAnchor((upcoming ?? weeks[weeks.length - 1]).key);
  }, [weekAnchor, placed.length, weeks, todayKey]);

  const anchor = weekAnchor || mondayOf(todayKey);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(anchor, index)), [anchor]);
  const weekSessions = placed.filter((item) => item.day >= days[0] && item.day <= days[6]);

  const activeBands = BANDS.filter((band) => weekSessions.some((item) => item.minutes >= band.from && item.minutes < band.to));

  const cellSessions = (bandKey: string, day: string) => {
    const band = BANDS.find((item) => item.key === bandKey);
    if (!band) return [];
    return weekSessions.filter((item) => item.day === day && item.minutes >= band.from && item.minutes < band.to);
  };

  const dayCounts = days.map((day) => weekSessions.filter((item) => item.day === day).length);
  const statusCounts = weekSessions.reduce<Record<string, number>>((acc, item) => {
    acc[item.session.status] = (acc[item.session.status] ?? 0) + 1;
    return acc;
  }, {});
  const nearestWeek = weeks.find((week) => week.key >= mondayOf(todayKey)) ?? weeks[weeks.length - 1];
  const weekLabel = (key: string) => `${dayShortFmt.format(keyToDate(key))} – ${dayFullFmt.format(keyToDate(addDays(key, 6)))}`;

  function toggleCell(key: string) {
    setExpandedCells((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function renderRoom({ session }: PlacedSession, inDialog = false) {
    const statusText = STATUS_LABELS[session.status] ?? session.status;
    const description = [session.subject, session.subjectCode, session.examComponent,
      session.room, session.code, statusText, `${session.candidates.length} thí sinh`].filter(Boolean).join(', ');
    return <Button key={session.id} variant="ghost" size="sm" type="button" className="schedule-room-button"
      disabled={disabled} onClick={() => { roomTrigger.current = null; setOpenRooms(null); onOpen(session.id); }}
      aria-label={description} title={description}>
      <strong className="schedule-room-label">{session.room || session.code}</strong>
      {session.room || inDialog ? <span className="schedule-card-code">{session.code}</span> : null}
      <span className="schedule-card-count">{!inDialog && <LuUsers aria-hidden="true" />}{session.candidates.length.toLocaleString('vi-VN')}</span>
      {inDialog && <LuChevronRight className="schedule-room-row-arrow" aria-hidden="true" />}
    </Button>;
  }

  function renderCard(group: PlacedSession[]) {
    const [item] = group;
    const { session } = item;
    const status = session.status.toLowerCase();
    const statusText = STATUS_LABELS[session.status] ?? session.status;
    const subjectName = session.subject.trim() || session.name;
    const slotLabel = session.slotNo != null ? `Ca ${String(session.slotNo).padStart(2, '0')}` : null;
    const timeRange = `${item.startLabel} – ${item.endLabel}`;
    const subjectCode = session.subjectCode ? `Mã môn ${session.subjectCode}` : null;
    const part = session.examComponent ? `Phần ${session.examComponent}` : null;
    return (
      <article key={session.id} className={`schedule-card status-${status}`}>
        <span className="schedule-card-head">
          <i className="schedule-card-dot" aria-hidden="true" title={statusText} />
          <span className="schedule-card-time">{slotLabel ? <strong>{slotLabel}</strong> : <LuClock aria-hidden="true" />}{timeRange}</span>
        </span>
        <strong className="schedule-card-name">{subjectName}</strong>
        {subjectCode || part ? <span className="schedule-card-tags">
          {subjectCode ? <span className="schedule-card-subject-code" title={subjectCode}>{session.subjectCode}</span> : null}
          {part ? <span className="schedule-card-part" title={part}>{session.examComponent}</span> : null}
        </span> : null}
        <div className="schedule-card-rooms">
          {group.slice(0, ROOM_PREVIEW_LIMIT).map((entry) => renderRoom(entry))}
          {group.length > ROOM_PREVIEW_LIMIT ? <Button variant="ghost" size="sm" type="button" className="schedule-room-more"
            aria-haspopup="dialog" onClick={(event) => {
              roomTrigger.current = event.currentTarget;
              setRoomQuery('');
              setRoomPage(1);
              setOpenRooms(group);
            }}>Xem tất cả {group.length} phòng</Button> : null}
        </div>
      </article>
    );
  }

  const roomGroup = openRooms?.[0];
  const normalizedRoomQuery = roomQuery.trim().toLowerCase();
  const matchingRooms = openRooms?.filter(({ session }) =>
    [session.room, session.code].some((value) => value?.toLowerCase().includes(normalizedRoomQuery))) ?? [];
  const pageCount = Math.max(1, Math.ceil(matchingRooms.length / ROOM_PAGE_SIZE));
  const currentRoomPage = Math.min(roomPage, pageCount);
  const roomOffset = (currentRoomPage - 1) * ROOM_PAGE_SIZE;
  const visibleRooms = matchingRooms.slice(roomOffset, roomOffset + ROOM_PAGE_SIZE);

  return (
    <div className="schedule-board">
      <Dialog open={openRooms !== null} onOpenChange={(open) => { if (!open) setOpenRooms(null); }}>
        <DialogContent className="schedule-room-dialog" onCloseAutoFocus={(event) => {
          event.preventDefault();
          roomTrigger.current?.focus();
        }}>
          {roomGroup ? <>
            <header className="create-modal-head">
              <div className="create-modal-heading">
                <DialogTitle>{roomGroup.session.subject || roomGroup.session.name}</DialogTitle>
                <DialogDescription className="schedule-room-dialog-summary">
                  {[roomGroup.session.subjectCode, roomGroup.session.examComponent,
                    roomGroup.session.slotNo != null && `Ca ${String(roomGroup.session.slotNo).padStart(2, '0')}`,
                    `${roomGroup.startLabel}–${roomGroup.endLabel}`, dayFullFmt.format(new Date(roomGroup.session.startsAt)),
                    `${openRooms?.length} phòng`].filter(Boolean).join(' · ')}
                </DialogDescription>
              </div>
              <DialogClose asChild><Button variant="ghost" size="icon" type="button" aria-label="Đóng danh sách phòng"><LuX aria-hidden="true" /></Button></DialogClose>
            </header>
            <div className="schedule-room-dialog-filter">
              <LuSearch aria-hidden="true" />
              <Input type="search" aria-label="Tìm trong danh sách phòng" placeholder="Tìm mã phòng hoặc mã phiên" value={roomQuery}
                onChange={(event) => { setRoomQuery(event.target.value); setRoomPage(1); }} />
            </div>
            <div className="schedule-room-dialog-table">
              <div className="schedule-room-dialog-columns" aria-hidden="true">
                <span>Phòng</span><span>Mã phiên</span><span>Thí sinh</span>
              </div>
              <div className="schedule-room-dialog-list">
                {visibleRooms.length ? visibleRooms.map((entry) => renderRoom(entry, true)) : <p role="status">Không có phòng hoặc phiên phù hợp.</p>}
              </div>
            </div>
            <footer className="schedule-room-dialog-footer">
              <span aria-live="polite">{matchingRooms.length
                ? `${roomOffset + 1}–${roomOffset + visibleRooms.length} / ${matchingRooms.length} phòng` : '0 phòng phù hợp'}</span>
              {pageCount > 1 && <nav aria-label="Phân trang phòng thi">
                <Button variant="outline" size="icon" type="button" aria-label="Trang phòng trước"
                  disabled={currentRoomPage === 1} onClick={() => setRoomPage(currentRoomPage - 1)}><LuChevronLeft aria-hidden="true" /></Button>
                <span>{currentRoomPage} / {pageCount}</span>
                <Button variant="outline" size="icon" type="button" aria-label="Trang phòng sau"
                  disabled={currentRoomPage === pageCount} onClick={() => setRoomPage(currentRoomPage + 1)}><LuChevronRight aria-hidden="true" /></Button>
              </nav>}
            </footer>
          </> : null}
        </DialogContent>
      </Dialog>
      <div className="schedule-toolbar">
        <div className="schedule-week-nav">
          <button type="button" className="schedule-nav-button" aria-label="Tuần trước" onClick={() => setWeekAnchor(addDays(anchor, -7))}><LuChevronLeft aria-hidden="true" /></button>
          <div className="schedule-week-label"><LuCalendarDays aria-hidden="true" /><strong>Tuần ({weekLabel(anchor)})</strong></div>
          <button type="button" className="schedule-nav-button" aria-label="Tuần sau" onClick={() => setWeekAnchor(addDays(anchor, 7))}><LuChevronRight aria-hidden="true" /></button>
          <button type="button" className="button secondary compact" onClick={() => setWeekAnchor(mondayOf(todayKey))} disabled={anchor === mondayOf(todayKey)}>Tuần này</button>
        </div>
        {weeks.length > 1 ? (
          <DropdownSelect
            className="schedule-week-picker"
            ariaLabel="Nhảy tới tuần có ca thi"
            value={weeks.some((week) => week.key === anchor) ? anchor : ''}
            onChange={(value) => setWeekAnchor(value)}
            options={weeks.map((week) => ({ value: week.key, label: `Tuần ${weekLabel(week.key)}`, secondaryLabel: `${week.count} ca` }))}
            placeholder="Tuần có ca thi"
          />
        ) : null}
        <div className="schedule-legend" aria-label="Chú giải trạng thái">
          {(['IN_PROGRESS', 'SCHEDULED', 'DRAFT', 'COMPLETED', 'CANCELLED'] as const).map((status) => (
            <span key={status} className={`badge ${status.toLowerCase()}`}>{STATUS_LABELS[status]}{statusCounts[status] ? <strong>{statusCounts[status]}</strong> : null}</span>
          ))}
        </div>
      </div>

      {weekSessions.length ? (
        <>
          <div className="schedule-grid-scroll">
            <div className="schedule-grid" role="grid" aria-label={`Lịch ca thi tuần ${weekLabel(anchor)}`}>
              <div className="schedule-corner" role="columnheader">Khung giờ</div>
              {days.map((day, index) => (
                <div key={day} role="columnheader" className={`schedule-day-head${day === todayKey ? ' today' : ''}`}>
                  <strong>{DAY_NAMES[index]}</strong>
                  <span>({dayShortFmt.format(keyToDate(day))})</span>
                  {day === todayKey ? <em>Hôm nay</em> : dayCounts[index] ? <small>{dayCounts[index]} ca</small> : null}
                </div>
              ))}
              {activeBands.map((band) => (
                <Fragment key={band.key}>
                  <div className="schedule-band" role="rowheader"><strong>{band.label}</strong><small>{band.range}</small></div>
                  {days.map((day) => {
                    const items = groupSessions(cellSessions(band.key, day));
                    const cellKey = `${band.key}-${day}`;
                    const expanded = expandedCells.has(cellKey);
                    const shown = expanded ? items : items.slice(0, 3);
                    return (
                      <div key={cellKey} role="gridcell" className={`schedule-cell${day === todayKey ? ' today' : ''}${items.length ? '' : ' empty'}`}>
                        {items.length ? (
                          <>
                            <div className="schedule-cell-list">{shown.map(renderCard)}</div>
                            {items.length > 3 ? (
                              <button type="button" className="schedule-cell-more" aria-expanded={expanded} onClick={() => toggleCell(cellKey)}>
                                {expanded ? 'Thu gọn' : `+${items.length - 3} mục khác`}
                              </button>
                            ) : null}
                          </>
                        ) : <span className="schedule-empty-dash" aria-hidden="true">–</span>}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>
          <div className="schedule-agenda">
            {days.map((day, index) => {
              const items = weekSessions.filter((item) => item.day === day);
              if (!items.length) return null;
              return (
                <section key={day} className={`schedule-agenda-day${day === todayKey ? ' today' : ''}`}>
                  <header><strong>{DAY_NAMES[index]} · {dayShortFmt.format(keyToDate(day))}</strong>{day === todayKey ? <em>Hôm nay</em> : null}<small>{items.length} ca</small></header>
                  <div className="schedule-agenda-cards">{groupSessions(items).map(renderCard)}</div>
                </section>
              );
            })}
          </div>
          <div className="schedule-foot">
            <span><strong>{weekSessions.length.toLocaleString('vi-VN')}</strong> ca trong tuần · <strong>{sessions.length.toLocaleString('vi-VN')}</strong> ca theo bộ lọc</span>
            <span className="schedule-foot-hint">Chọn một phòng để mở chi tiết phiên thi.</span>
          </div>
        </>
      ) : (
        <div className="schedule-week-empty">
          <LuCalendarDays aria-hidden="true" />
          <strong>Tuần này không có ca thi nào</strong>
          <p>Lùi / tiến tuần để xem lịch khác{nearestWeek ? ', hoặc nhảy thẳng tới tuần gần nhất đang có ca.' : '.'}</p>
          {nearestWeek ? (
            <button type="button" className="button primary compact" onClick={() => setWeekAnchor(nearestWeek.key)}>
              <LuCalendarDays aria-hidden="true" />Tới tuần {weekLabel(nearestWeek.key)} · {nearestWeek.count} ca
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
