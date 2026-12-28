'use client';

import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { LuCalendarDays, LuChevronLeft, LuChevronRight, LuSearch, LuX } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import { Button } from './ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { calendarRequest, type ExamSlot, type ExamWave } from './exam-calendar';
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
  waves: ExamWave[];
  onCreate?: (slot: ExamSlot, wave: ExamWave) => void;
  onOpen: (sessionId: string) => void;
};

import styles from './SessionScheduleBoard.module.css';

const TZ = 'Asia/Ho_Chi_Minh';

const ROOM_PAGE_SIZE = 8;
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const dayShortFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const dayFullFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });

const STATUS_LABELS: Record<string, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', IN_PROGRESS: 'Đang thi', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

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

type PlacedSession = { session: ScheduleSession; day: string; minutes: number; startMs: number; endMs: number; startLabel: string; endLabel: string };

// Some legacy windows span multiple dates. Place the clock interval once
// on the start date, retaining a true overnight interval when it wraps.
function placeSession(session: ScheduleSession): PlacedSession {
  const startMs = Date.parse(session.startsAt);
  const duration = Date.parse(session.endsAt) - startMs;
  const clockDuration = duration % 86_400_000;
  return {
    session, startMs, endMs: startMs + clockDuration,
    day: dayKey(startMs), minutes: minutesOfDay(session.startsAt),
    startLabel: timeLabel(session.startsAt), endLabel: timeLabel(session.endsAt),
  };
}

function subjectLabel(session: ScheduleSession) {
  return [session.subjectCode || session.subject || session.name, session.examComponent].filter(Boolean).join(' · ');
}

function groupSessions(items: PlacedSession[]) {
  const groups = new Map<string, PlacedSession[]>();
  for (const item of items) {
    const key = item.startMs + ':' + item.endMs;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

type CalendarEvent = {
  entries: PlacedSession[];
  start: number;
  end: number;
  lane: number;
  columns: number;
};

// Split at midnight in Vietnam so overnight exams also appear on the following day.
function eventsForDay(groups: PlacedSession[][], day: string) {
  const midnight = Date.parse(day + 'T00:00:00+07:00');
  const events: CalendarEvent[] = [];
  let cluster: CalendarEvent[] = [];
  let laneEnds: number[] = [];

  function flush() {
    if (!cluster.length) return;
    for (const event of cluster) events.push({ ...event, columns: laneEnds.length });
    cluster = [];
    laneEnds = [];
  }

  for (const entries of groups) {
    const { startMs, endMs } = entries[0];
    if (startMs >= midnight + 86_400_000 || (startMs < midnight && endMs <= midnight)) continue;
    const start = Math.max(0, (startMs - midnight) / 60000);
    const end = Math.min(1440, (endMs - midnight) / 60000);
    if (end < start) continue;
    if (laneEnds.every(until => until <= start)) flush();
    const free = laneEnds.findIndex(until => until <= start);
    const lane = free < 0 ? laneEnds.length : free;
    laneEnds[lane] = end;
    cluster.push({ entries, start, end, lane, columns: 1 });
  }
  flush();
  return events;
}


const hourLabel = (hour: number) => String(hour).padStart(2, '0') + ':00';

type CalendarPick = { day: string; minute: number; x: number; y: number };
type SlotChoice = { slot: ExamSlot; wave: ExamWave };

function SlotPicker({ pick, waves, onClose, onCreate, onPreview }: {
  pick: CalendarPick;
  onPreview: (slot: ExamSlot | undefined) => void;
  waves: ExamWave[];
  onClose: () => void;
  onCreate: (slot: ExamSlot, wave: ExamWave) => void;
}) {
  const [choices, setChoices] = useState<SlotChoice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState('');
  const instant = Date.parse(pick.day + 'T00:00:00+07:00') + pick.minute * 60000;
  useEffect(() => {
    let active = true;
    const matching = waves.filter(wave => dayKey(wave.startsAt) <= pick.day && dayKey(wave.endsAt) >= pick.day);
    setFailed(false);
    setChoices(null);
    void Promise.allSettled(matching.map(async wave => {
      const result = await calendarRequest<{ slots: ExamSlot[] }>(`/api/v1/exam-waves/${wave.id}/slots`);
      return result.slots.filter(slot => dayKey(slot.startsAt) === pick.day).map(slot => ({ slot, wave }));
    })).then(results => {
      if (!active) return;
      const options = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
      const distance = ({ slot }: SlotChoice) => Date.parse(slot.startsAt) <= instant && instant < Date.parse(slot.endsAt)
        ? 0 : Math.abs(Date.parse(slot.startsAt) - instant);
      options.sort((a, b) => distance(a) - distance(b));
      setChoices(options);
      setSelected(options[0]?.slot.id ?? '');
      setFailed(results.some(result => result.status === 'rejected'));
    });
    return () => { active = false; };
  }, [waves, instant, pick.day, retry]);
  const choice = choices?.find(item => item.slot.id === selected);
  useEffect(() => { onPreview(choice?.slot); }, [choice, onPreview]);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className={styles.quick} style={{
        left: `clamp(12px, ${pick.x + 400 < window.innerWidth ? pick.x + 16 : pick.x - 396}px, 100vw - 392px)`,
        top: `clamp(12px, ${pick.y - 64}px, 100dvh - 414px)`,
      }}>
        <header>
          <DialogTitle>Tạo phiên thi</DialogTitle>
          <DialogClose asChild><Button variant="ghost" size="icon" aria-label="Đóng chọn ca"><LuX /></Button></DialogClose>
        </header>
        <DialogDescription><LuCalendarDays />{dayFullFmt.format(instant)} · {timeFmt.format(instant)} · Giờ Việt Nam</DialogDescription>
        <div className={styles.slotList}>
          {failed && <div role="alert">Không tải được một số đợt thi. <Button variant="outline" size="sm" onClick={() => setRetry(n => n + 1)}>Thử lại</Button></div>}
          {!choices ? <p role="status">Đang tải khung giờ…</p> : choices.length ? <>
            <p>Chọn ca đã cấu hình trong ngày</p>
            {choices.map(({ slot, wave }) => (
              <Button variant="ghost" key={slot.id} aria-pressed={selected === slot.id} onClick={() => setSelected(slot.id)}>
                <span>{wave.code} · Ca {slot.slotNo}</span>
                <strong>{timeLabel(slot.startsAt)} – {timeLabel(slot.endsAt)}</strong>
              </Button>
            ))}
          </> : !failed && <p role="status">Ngày này chưa có ca thi trong các đợt đang xem.</p>}
        </div>
        <footer>
          <DialogClose asChild><Button variant="ghost">Hủy</Button></DialogClose>
          <Button disabled={!choice} onClick={() => { if (choice) { onClose(); onCreate(choice.slot, choice.wave); } }}>Tiếp tục<LuChevronRight /></Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

export default function SessionScheduleBoard({ sessions, now, waves, onCreate, disabled = false, onOpen }: SessionScheduleBoardProps) {
  const [preview, setPreview] = useState<ExamSlot>();
  const [pick, setPick] = useState<CalendarPick | null>(null);
  const todayKey = dayKey(now);
  const [weekAnchor, setWeekAnchor] = useState('');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [singleDay, setSingleDay] = useState(false);
  const [openRooms, setOpenRooms] = useState<PlacedSession[] | null>(null);
  const [roomQuery, setRoomQuery] = useState('');
  const [roomPage, setRoomPage] = useState(1);
  const roomTrigger = useRef<HTMLButtonElement | null>(null);

  const placed = useMemo<PlacedSession[]>(() => sessions
    .map(placeSession)
    .sort((a, b) => a.day === b.day ? a.minutes - b.minutes : a.day < b.day ? -1 : 1), [sessions]);

  const weeks = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of placed) {
      const last = dayKey(Math.max(item.startMs, item.endMs - 1));
      for (let key = mondayOf(item.day); key <= last; key = addDays(key, 7)) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([key, count]) => ({ key, count }));
  }, [placed]);

  useEffect(() => {
    if (weekAnchor || !weeks.length) return;
    const todayWeek = mondayOf(todayKey);
    if (weeks.some((week) => week.key === todayWeek)) { setWeekAnchor(todayWeek); return; }
    const upcoming = weeks.find((week) => week.key >= todayWeek);
    setWeekAnchor((upcoming ?? weeks[weeks.length - 1]).key);
  }, [weekAnchor, placed.length, weeks, todayKey]);

  const anchor = weekAnchor || mondayOf(todayKey);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(anchor, index)), [anchor]);
  const weekSessions = useMemo(() => {
    const midnight = Date.parse(anchor + 'T00:00:00+07:00');
    return placed.filter(item => item.day <= days[6] && (item.startMs >= midnight || item.endMs > midnight));
  }, [placed, days, anchor]);
  const columns = useMemo(() => {
    const groups = groupSessions(weekSessions);
    return days.map(day => eventsForDay(groups, day));
  }, [days, weekSessions]);
  const todayIndex = days.indexOf(todayKey);
  const firstDay = columns.findIndex(events => events.length);
  const selectedIndex = selectedDay ?? (columns[todayIndex]?.length ? todayIndex : Math.max(0, firstDay));
  const nowMinutes = minutesOfDay(new Date(now).toISOString());
  const [fullDay, setFullDay] = useState(false);
  const { firstHour, lastHour } = useMemo(() => {
    let firstHour = fullDay ? 0 : 7;
    let lastHour = fullDay ? 24 : 18;
    for (const events of singleDay ? [columns[selectedIndex]] : columns) {
      for (const event of events) {
        firstHour = Math.min(firstHour, Math.floor(event.start / 60));
        lastHour = Math.max(lastHour, Math.ceil(event.end / 60));
      }
    }
    return { firstHour, lastHour };
  }, [columns, selectedIndex, singleDay, fullDay]);
  const rangeStart = firstHour * 60;
  const duration = (lastHour - firstHour) * 60;
  const offset = (minute: number) => (minute - rangeStart) * 100 / duration + '%';
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);

  const currentTime = useRef<HTMLDivElement>(null);

  function navigate(week: string, index: number | null = null) {
    setWeekAnchor(week);
    setSelectedDay(index);
  }

  function move(direction: number) {
    if (!singleDay) return navigate(addDays(anchor, direction * 7));
    const day = addDays(days[selectedIndex], direction);
    navigate(mondayOf(day), (selectedIndex + direction + 7) % 7);
  }

  const statusCounts = weekSessions.reduce<Record<string, number>>((acc, item) => {
    acc[item.session.status] = (acc[item.session.status] ?? 0) + 1;
    return acc;
  }, {});
  const nearestWeek = weeks.find((week) => week.key >= mondayOf(todayKey)) ?? weeks[weeks.length - 1];
  const weekLabel = (key: string) => `${(key.slice(0, 4) === addDays(key, 6).slice(0, 4) ? dayShortFmt : dayFullFmt).format(keyToDate(key))} – ${dayFullFmt.format(keyToDate(addDays(key, 6)))}`;

  function renderRoom({ session, startLabel, endLabel }: PlacedSession) {
    const statusText = STATUS_LABELS[session.status] ?? session.status;
    const description = [startLabel, endLabel, session.subject, session.subjectCode, session.examComponent,
      session.room, session.code, statusText, `${session.candidates.length} thí sinh`].filter(Boolean).join(', ');
    return <Button key={session.id} variant="ghost" size="sm" type="button" className="schedule-room-button"
      disabled={disabled} onClick={() => { roomTrigger.current = null; setOpenRooms(null); onOpen(session.id); }}
      aria-label={description} title={description}>
      <strong className="schedule-room-label">{session.room || '—'}</strong>
      <span className={styles.roomInfo}>
        <strong>{subjectLabel(session)}</strong>
        <span>{session.code}</span>
        <small>{[session.wave?.code, session.slotNo != null && 'Ca ' + session.slotNo, statusText].filter(Boolean).join(' · ')}</small>
      </span>
      <span className="schedule-card-count">{session.candidates.length.toLocaleString('vi-VN')}</span>
      <LuChevronRight className="schedule-room-row-arrow" aria-hidden="true" />
    </Button>;
  }

  function renderEvent(event: CalendarEvent) {
    const { entries, start, end, columns: width, lane } = event;
    const { session, startLabel, endLabel } = entries[0];
    const grouped = entries.length > 1;
    const subjects = [...new Set(entries.map(item => subjectLabel(item.session)))];
    const rooms = new Set(entries.map(item => item.session.room?.trim()).filter(Boolean));
    const title = subjects.length > 2
      ? subjects.length + ' phần thi'
      : subjects.map(label => label.replace(' · ', ' ')).join(' / ');
    const time = startLabel + ' – ' + endLabel;
    const location = grouped ? rooms.size === entries.length ? rooms.size + ' phòng' : [entries.length + ' phiên', rooms.size && rooms.size + ' phòng'].filter(Boolean).join(' · ')
      : session.room ? 'Phòng ' + session.room : session.code;
    const mixed = entries.some(item => item.session.status !== session.status);
    const status = mixed ? 'Nhiều trạng thái' : STATUS_LABELS[session.status] ?? session.status;
    const description = [subjects.join(', '), time, grouped && entries.length + ' phiên', rooms.size && rooms.size + ' phòng', !grouped && location, status,
      session.slotNo != null && !grouped && 'Ca ' + session.slotNo,
      !grouped && session.code].filter(Boolean).join(', ');
    return (
      <Button key={session.id} variant="ghost" type="button" disabled={disabled}
        className={styles.event} data-status={mixed ? 'MULTIPLE' : session.status}
        data-above={start - rangeStart > duration / 2} aria-label={description}
        aria-haspopup={entries.length > 1 ? 'dialog' : undefined}
        style={{ top: offset(start), height: end === start ? '18px' : (end - start) * 100 / duration + '%',
          left: 'calc(' + lane * 100 / width + '% + 3px)', width: 'calc(' + 100 / width + '% - 6px)' }}
        onClick={e => {
          if (entries.length === 1) return onOpen(session.id);
          roomTrigger.current = e.currentTarget;
          setRoomQuery('');
          setRoomPage(1);
          setOpenRooms(entries);
        }}>
        <span className={styles.summary}>
          <strong>{title}</strong>
          <span className={styles.time}>{startLabel}<span>–{endLabel}</span></span>
          <span className={styles.location}>{location}</span>
          <span className={styles.status}>{status}</span>
        </span>
        <span className={styles.popover} aria-hidden="true">
          <strong>{subjects.join(' / ')}</strong>
          <span>{time} · {location}</span>
          <span>{status}{grouped ? ' · ' + entries.length + ' phiên' : ' · ' + session.code}</span>
        </span>
      </Button>
    );
  }

  const roomGroup = openRooms?.[0];
  const normalizedRoomQuery = roomQuery.trim().toLowerCase();
  const matchingRooms = openRooms?.filter(({ session }) =>
    [session.room, session.code, session.subject, subjectLabel(session), session.wave?.code].some((value) => value?.toLowerCase().includes(normalizedRoomQuery))) ?? [];
  const pageCount = Math.max(1, Math.ceil(matchingRooms.length / ROOM_PAGE_SIZE));
  const currentRoomPage = Math.min(roomPage, pageCount);
  const roomOffset = (currentRoomPage - 1) * ROOM_PAGE_SIZE;
  const visibleRooms = matchingRooms.slice(roomOffset, roomOffset + ROOM_PAGE_SIZE);

  return (
    <div className="schedule-board">
      {pick && onCreate && <SlotPicker pick={pick} waves={waves} onPreview={setPreview} onClose={() => { setPick(null); setPreview(undefined); }} onCreate={onCreate} />}
      <Dialog open={openRooms !== null} onOpenChange={(open) => { if (!open) setOpenRooms(null); }}>
        <DialogContent className="schedule-room-dialog" onCloseAutoFocus={(event) => {
          event.preventDefault();
          roomTrigger.current?.focus();
        }}>
          {roomGroup ? <>
            <header className="create-modal-head">
              <div className="create-modal-heading">
                <DialogTitle>Phiên thi cùng khung giờ</DialogTitle>
                <DialogDescription className="schedule-room-dialog-summary">
                  {dayFullFmt.format(roomGroup.startMs)} · {roomGroup.startLabel} – {roomGroup.endLabel} · {openRooms?.length} phiên
                </DialogDescription>
              </div>
              <DialogClose asChild><Button variant="ghost" size="icon" type="button" aria-label="Đóng danh sách phòng"><LuX aria-hidden="true" /></Button></DialogClose>
            </header>
            <div className="schedule-room-dialog-filter">
              <LuSearch aria-hidden="true" />
              <Input type="search" aria-label="Tìm trong danh sách phòng" placeholder="Tìm phòng, môn, đợt hoặc mã phiên" value={roomQuery}
                onChange={(event) => { setRoomQuery(event.target.value); setRoomPage(1); }} />
            </div>
            <div className="schedule-room-dialog-table">
              <div className="schedule-room-dialog-columns" aria-hidden="true">
                <span>Phòng</span><span>Môn thi và phiên</span><span>Thí sinh</span>
              </div>
              <div className="schedule-room-dialog-list">
                {visibleRooms.length ? visibleRooms.map(renderRoom) : <p role="status">Không có phòng hoặc phiên phù hợp.</p>}
              </div>
            </div>
            <footer className="schedule-room-dialog-footer">
              <span aria-live="polite">{matchingRooms.length
                ? `${roomOffset + 1}–${roomOffset + visibleRooms.length} / ${matchingRooms.length} phiên` : 'Không có kết quả'}</span>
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
      <div className={styles.toolbar}>
        <Button variant="outline" onClick={() => {
          navigate(mondayOf(todayKey), (keyToDate(todayKey).getUTCDay() + 6) % 7);
          setFullDay(true);
          requestAnimationFrame(() => {
            currentTime.current?.scrollIntoView({ block: 'center' });
          });
        }}>Hôm nay</Button>
        <Button variant="ghost" size="icon" aria-label={singleDay ? 'Ngày trước' : 'Tuần trước'} onClick={() => move(-1)}><LuChevronLeft /></Button>
        <Button variant="ghost" size="icon" aria-label={singleDay ? 'Ngày sau' : 'Tuần sau'} onClick={() => move(1)}><LuChevronRight /></Button>
        <strong aria-live="polite">{singleDay ? DAY_NAMES[selectedIndex] + ', ' + dayFullFmt.format(keyToDate(days[selectedIndex])) : weekLabel(anchor)}</strong>
        {weeks.length > 1 && (
          <DropdownSelect portal className={styles.picker} ariaLabel="Nhảy tới tuần có ca thi"
            value={weeks.some(week => week.key === anchor) ? anchor : ''}
            onChange={value => navigate(value)}
            options={weeks.map(week => ({ value: week.key, label: weekLabel(week.key), secondaryLabel: week.count + ' phiên' }))}
            placeholder="Tuần có ca thi" />
        )}
        <Button variant="outline" aria-pressed={fullDay} onClick={() => setFullDay(!fullDay)}>
          {fullDay ? 'Giờ thi' : '24 giờ'}
        </Button>
        <Button className={styles.mode} variant="outline" onClick={() => setSingleDay(!singleDay)}>
          <LuCalendarDays />{singleDay ? 'Xem cả tuần' : 'Xem theo ngày'}
        </Button>
      </div>

      {weekSessions.length ? (
        <>
          <div className={styles.calendar} data-single={singleDay}>
            <div className={styles.dates}>
              <span>GMT+7</span>
              {days.map((day, index) => (
                <Button key={day} variant="ghost" type="button" aria-current={day === todayKey ? 'date' : undefined}
                  aria-label={DAY_NAMES[index] + ', ' + dayFullFmt.format(keyToDate(day))}
                  data-selected={selectedIndex === index} data-has-events={!!columns[index].length}
                  aria-pressed={selectedIndex === index}
                  onClick={() => setSelectedDay(index)}>
                  <span>{index === 6 ? 'CN' : 'TH ' + (index + 2)}</span>
                  <strong>{Number(day.slice(-2))}</strong>
                </Button>
              ))}
            </div>
            <div className={styles.timeline} role="region" aria-label={'Lịch thi tuần ' + weekLabel(anchor)}>
              <div className={styles.grid} style={{ '--hours': hours.length } as CSSProperties}>
                <div className={styles.hours} aria-hidden="true">
                  {hours.map(hour => <span key={hour}>{hourLabel(hour)}</span>)}
                </div>
                {days.map((day, index) => (
                  <section key={day} className={styles.day} data-selected={selectedIndex === index} data-highlight={selectedDay === index}
                    aria-label={DAY_NAMES[index] + ', ' + dayFullFmt.format(keyToDate(day))}>
                    {onCreate && !disabled && <Button variant="ghost" type="button" className={styles.addSlot}
                      aria-label={'Tạo phiên thi ngày ' + dayFullFmt.format(keyToDate(day))} aria-haspopup="dialog"
                      onClick={event => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        const fraction = (event.clientY - rect.top) / rect.height;
                        const minute = event.detail ? rangeStart + Math.min(duration - 15, Math.max(0, Math.floor(fraction * duration / 15) * 15)) : 480;
                        setPick({ day, minute, x: event.clientX || rect.left, y: event.clientY || window.innerHeight / 2 });
                      }} />}
                    <div className={styles.lines} aria-hidden="true">{hours.map(hour => <i key={hour} />)}</div>
                    {columns[index].map(renderEvent)}
                    {pick?.day === day && preview && <div className={styles.preview} style={{
                      top: offset(minutesOfDay(preview.startsAt)),
                      height: (Date.parse(preview.endsAt) - Date.parse(preview.startsAt)) / (duration * 600) + '%',
                    }}>Ca {preview.slotNo}<br />{timeLabel(preview.startsAt)} – {timeLabel(preview.endsAt)}</div>}
                    {day === todayKey && nowMinutes >= rangeStart && nowMinutes < rangeStart + duration && <div ref={currentTime} className={styles.now} style={{ top: offset(nowMinutes) }} />}
                    {!columns[index].length && <span className={styles.empty}>Không có phiên thi trong ngày</span>}
                  </section>
                ))}
              </div>
            </div>
          </div>
          <div className="schedule-foot">
            <span><strong>{weekSessions.length}</strong> phiên trong tuần · <strong>{sessions.length}</strong> phiên theo bộ lọc</span>
            <div className="schedule-legend" aria-label="Chú giải trạng thái">
              {Object.entries(STATUS_LABELS).map(([status, label]) => statusCounts[status] ?
                <span key={status} className={styles.legendItem} data-status={status}>{label}<strong>{statusCounts[status]}</strong></span> : null)}
            </div>
          </div>
        </>
      ) : (
        <div className="schedule-week-empty">
          <LuCalendarDays aria-hidden="true" />
          <strong>Tuần này không có ca thi nào</strong>
          <p>Lùi / tiến tuần để xem lịch khác{nearestWeek ? ', hoặc nhảy thẳng tới tuần gần nhất đang có ca.' : '.'}</p>
          {nearestWeek ? (
            <button type="button" className="button primary compact" onClick={() => navigate(nearestWeek.key)}>
              <LuCalendarDays aria-hidden="true" />Tới tuần {weekLabel(nearestWeek.key)} · {nearestWeek.count} ca
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
