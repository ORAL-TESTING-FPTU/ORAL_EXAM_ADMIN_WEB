'use client';

import { useMemo, useState } from 'react';
import { LuCalendarClock, LuChevronDown, LuDoorOpen, LuSparkles } from 'react-icons/lu';
import { calendarRequest } from './exam-calendar';
import type { WaveRoster } from './ExamSessionAllocation';

type Action = { examComponent?: 'FE' | 'PE'; subjectId: string; roomId: string; slotId: string; studentIds: string[] };
type WavePlan = {
  fingerprint: string;
  status: 'OPTIMAL' | 'FEASIBLE';
  actions: Action[];
  slots: { id: string; startsAt: string; endsAt: string; slotNo: number; proposed: boolean }[];
  registrationCount: number;
  placedCount: number;
  configuredPlacedCount: number;
  studentCount: number;
  completeStudentCount: number;
  bySubject: { examComponent?: 'FE' | 'PE'; subjectId: string; total: number; placed: number }[];
  unassigned: { examComponent?: 'FE' | 'PE'; subjectId: string; studentId: string }[];
};
type Props = {
  waveId: string;
  subjectId: string;
  roster: WaveRoster;
  suggestSlots: boolean;
  onSaving: (saving: boolean) => void;
  onCreated: (sessionCount: number, studentCount: number, waveMode: boolean) => void;
};

const zone = 'Asia/Ho_Chi_Minh';
const day = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: zone });
const time = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short', timeZone: zone });

export default function WaveAllocation({ waveId, subjectId, roster, suggestSlots, onSaving, onCreated }: Props) {
  const [minutes, setMinutes] = useState(120);
  const [plan, setPlan] = useState<WavePlan | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [acceptPartial, setAcceptPartial] = useState(false);
  const { subjects, rooms, people, registrations } = useMemo(() => {
    const subjects = new Map(roster.waveSubjects.map((s) => [s.id, s.code]));
    const rooms = new Map(roster.waveRooms.map((r) => [r.id, r.code]));
    const registrations = roster.waveSubjectStudents.filter((row) => row.student.isActive &&
      subjects.has(row.subjectId) && (!subjectId || row.subjectId === subjectId));
    const people = new Map(registrations.map((row) => [row.studentId, row.student]));
    return { subjects, rooms, people, registrations };
  }, [roster, subjectId]);
  const selected = roster.waveSubjects.filter((s) => !subjectId || s.id === subjectId);
  const both = new Set(selected.filter((s) => s.feMinutes && s.peMinutes).map((s) => s.id));
  const needsDefault = selected.some((s) => !s.feMinutes && !s.peMinutes);
  const total = registrations.length + registrations.filter((r) => both.has(r.subjectId)).length;
  const added = plan?.slots.filter((slot) => slot.proposed).length ?? 0;
  const assigned = plan?.actions.reduce((total, action) => total + action.studentIds.length, 0) ?? 0;
  const path = `/api/v1/exam-waves/${waveId}`;

  async function submit(confirm: boolean) {
    if (pending || (confirm && !plan)) return;
    setError('');
    setPending(true);
    onSaving(true);
    const scope = { suggestSlots, ...(suggestSlots && { slotMinutes: minutes }), ...(subjectId && { subjectIds: [subjectId] }) };
    const post = <T,>(route: string, body: object) => calendarRequest<T>(path + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    try {
      if (confirm && plan) {
        const saved = await post<{ createdSessionIds: string[] }>('/allocate', {
          ...scope, actions: plan.actions, fingerprint: plan.fingerprint,
        });
        onCreated(saved.createdSessionIds.length, assigned, true);
      } else {
        setPlan(null);
        setAcceptPartial(false);
        const result = await post<{ plan: WavePlan }>('/allocation-plan', scope);
        setPlan(result.plan);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xếp phiên. Hãy tính lại.');
    } finally {
      setPending(false);
      onSaving(false);
    }
  }

  return <>
    {suggestSlots && <div className="wave-suggestion-settings">
      {needsDefault && <label>Ca mới cho môn chưa cấu hình (phút)
        <input type="number" min="15" max="240" value={minutes || ''} disabled={pending}
          onChange={(event) => { setMinutes(Number(event.target.value)); setPlan(null); }} />
      </label>}
      <span>08:00–12:30 và 13:30–18:00 · Cách các ca trong đợt ít nhất 15 phút</span>
    </div>}
    <div className="wave-subject-counts">
      {selected.filter((s) => s.feMinutes || s.peMinutes).map((s) => <span key={s.id}>
        {s.code} · {[s.feMinutes && `FE ${s.feMinutes} phút`, s.peMinutes && `PE ${s.peMinutes} phút`].filter(Boolean).join(' / ')}
        {s.feMinutes && s.peMinutes ? (s.partSchedule === 'PE_THEN_FE' ? ' · Cùng ngày' : ` · Khác ngày (≥ ${s.partGapDays ?? 1} ngày)`) : null}
      </span>)}
    </div>
    <div className="session-allocation-actions">
      <p><strong>{subjectId ? subjects.get(subjectId) : `${subjects.size} môn`}</strong> · {people.size} sinh viên · {total} lượt thi · {rooms.size} phòng</p>
      <button type="button" className="button primary compact" disabled={pending || !registrations.length || !rooms.size ||
        (suggestSlots && (!Number.isInteger(minutes) || minutes < 15 || minutes > 240))} onClick={() => void submit(false)}>
        <LuSparkles />{pending && !plan ? 'Đang tính…' : plan ? 'Tính lại' : 'Tính phương án'}
      </button>
    </div>
    {!registrations.length || !rooms.size ? <p className="session-allocation-empty">Cần gán sinh viên cho môn và đăng ký phòng trong đợt thi.</p> : null}
    {error && <p className="flash error session-allocation-error" role="alert">{error}</p>}
    {plan && <section className="session-allocation-result" aria-live="polite">
      <div className="session-allocation-summary">
        <div><strong>{plan.placedCount} / {plan.registrationCount}</strong><span>lượt thi có lịch sau khi xếp</span></div>
        {plan.studentCount !== undefined
          ? <div><strong>{plan.completeStudentCount} / {plan.studentCount}</strong><span>sinh viên đủ lịch các môn đã chọn</span></div>
          : <div><strong>{plan.actions.length}</strong><span>phiên nháp mới</span></div>}
        <div><strong>{added}</strong><span>ca bổ sung</span></div>
      </div>
      {plan.bySubject?.length > 1 && <div className="wave-subject-counts">
        {plan.bySubject.map((item) => <span key={item.subjectId + item.examComponent}>{subjects.get(item.subjectId)} {item.examComponent} · {item.placed}/{item.total}</span>)}
      </div>}
      {plan.status === 'OPTIMAL' && <p className="session-allocation-ready">Phương án tối ưu trong các ca đã xét.</p>}
      {plan.status === 'FEASIBLE' && <ul className="session-allocation-warnings">
        <li>Phương án khả thi. Solver chưa chứng minh được đây là phương án tối ưu.</li>
      </ul>}
      {added > 0 && <p className="session-allocation-ready">Phương án tìm được với ca hiện có xếp {plan.configuredPlacedCount} lượt. Phương án này dùng thêm {added} ca và xếp {plan.placedCount} lượt.</p>}
      {!plan.actions.length && !plan.unassigned.length && <p className="session-allocation-ready">Tất cả lượt đăng ký đã có lịch.</p>}
      <div className="session-allocation-slots">
        {plan.slots.map((slot) => {
          const actions = plan.actions.filter((a) => a.slotId === slot.id);
          return <article key={slot.id} className="session-allocation-slot">
            <header><div><strong>{day.format(new Date(slot.startsAt))}</strong>
              <span><LuCalendarClock />Ca {slot.slotNo} · {time.format(new Date(slot.startsAt))}–{time.format(new Date(slot.endsAt))}</span></div>
              <b>{slot.proposed && 'Đề xuất mới · '}{actions.length} phiên · {actions.reduce((n, a) => n + a.studentIds.length, 0)} sinh viên</b></header>
            <div className="session-allocation-rooms">
              {actions.map((action) => <details key={action.roomId} className="session-allocation-room">
                <summary><span><LuDoorOpen /><strong>{subjects.get(action.subjectId)} {action.examComponent}</strong><small>Phòng {rooms.get(action.roomId)}</small></span>
                  <b>{action.studentIds.length} SV</b><LuChevronDown /></summary>
                <div className="session-allocation-students">{action.studentIds.map((id) =>
                  <span key={id}><strong>{people.get(id)?.fullName ?? id}</strong><small>{people.get(id)?.username}</small></span>)}</div>
              </details>)}
            </div>
          </article>;
        })}
      </div>
      {plan.unassigned.length > 0 && <>
        <details className="session-allocation-unassigned">
          <summary>Còn {plan.unassigned.length} lượt chưa xếp. Kiểm tra lịch bận, phòng hoặc bổ sung khung giờ.</summary>
          <ul>{plan.unassigned.map(({ subjectId: id, studentId, examComponent }) => <li key={id + studentId + examComponent}>
            <span>{people.get(studentId)?.fullName ?? studentId} · {people.get(studentId)?.username}</span><strong>{subjects.get(id)} {examComponent}</strong>
          </li>)}</ul>
        </details>
        {assigned > 0 && <label className="wave-suggestion-toggle"><input type="checkbox" checked={acceptPartial}
          onChange={(event) => setAcceptPartial(event.target.checked)} />Tôi đồng ý lưu nháp phương án còn thiếu lượt thi.</label>}
      </>}
      {assigned > 0 && <footer className="session-allocation-footer">
        <span>Giám thị được phân công sau khi tạo phiên nháp.</span>
        <button type="button" className="button primary" disabled={pending || (!!plan.unassigned.length && !acceptPartial)}
          onClick={() => void submit(true)}>{pending ? 'Đang lưu…' : `Tạo ${added ? added + ' ca và ' : ''}${plan.actions.length} phiên nháp`}</button>
      </footer>}
    </section>}
  </>;
}
