'use client';

import { useEffect, useMemo, useState } from 'react';
import { LuCalendarClock, LuCheck, LuChevronDown, LuCircleAlert, LuDoorOpen, LuSparkles, LuUsers } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import WaveAllocation from './WaveAllocation';
import { type ExamTerm, type ExamWave, calendarRequest, windowLabel } from './exam-calendar';

type Subject = { partGapDays?: number; partSchedule?: string; feMinutes?: number | null; peMinutes?: number | null; id: string; code: string; name: string };
export type WaveRoster = {
  waveSubjects: Subject[];
  waveRooms: Array<{ id: string; code: string }>;
  waveSubjectStudents: Array<{ subjectId: string; studentId: string; student: PlannedStudent & { isActive: boolean } }>;
};
type PlannedStudent = { id: string; username: string | null; fullName: string };
type PlannedRoom = { id: string; code: string; name: string; capacity: number; students: PlannedStudent[] };
type PlannedSlot = { slot: { id: string; examDate: string; slotNo: number; startsAt: string; endsAt: string }; rooms: PlannedRoom[] };
type AllocationWarning = { code: string; count?: number; message: string };
type AllocationPlan = {
  fingerprint: string;
  allocation: Array<{ slotId: string; roomId: string; studentIds: string[] }>;
  solverStatus: 'OPTIMAL' | 'FEASIBLE';
  term: { id: string; code: string; name: string };
  wave: { id: string; code: string; name: string };
  subject: Subject;
  rosterCount: number;
  scheduledCount: number;
  unassignedStudents: Array<PlannedStudent & { reason: 'SCHEDULE_CONFLICT' | 'CAPACITY_LIMIT' | 'SOLVER_LIMIT' }>;
  availableCapacity: number;
  slots: PlannedSlot[];
  warnings: AllocationWarning[];
  existingSessions: Array<{ id: string; code: string; status: string }>;
};

const time = (value: string) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const date = (value: string) => new Date(value).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

export default function ExamSessionAllocation({ terms, initialTermId, initialWaveId, onCreated }: {
  terms: ExamTerm[];
  initialTermId: string;
  initialWaveId: string;
  onCreated: (sessionCount: number, studentCount: number, waveMode?: boolean) => void;
}) {
  const [termId, setTermId] = useState(initialTermId);
  const [waveId, setWaveId] = useState(initialWaveId);
  const [subjectId, setSubjectId] = useState('');
  const [roster, setRoster] = useState<WaveRoster | null>(null);
  const [plan, setPlan] = useState<AllocationPlan | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [showUnassigned, setShowUnassigned] = useState(false);
  const [suggestSlots, setSuggestSlots] = useState(true);
  const [savingWave, setSavingWave] = useState(false);

  useEffect(() => {
    setTermId(initialTermId);
    setWaveId(initialWaveId);
  }, [initialTermId, initialWaveId]);

  const term = terms.find((item) => item.id === termId) ?? null;
  const wave: ExamWave | null = term?.waves.find((item) => item.id === waveId) ?? null;
  const subjects = roster?.waveSubjects ?? [];
  const subject = subjects.find((item) => item.id === subjectId) ?? null;
  const subjectStudentCount = useMemo(() => roster?.waveSubjectStudents.filter((item) => item.subjectId === subjectId).length ?? 0, [roster, subjectId]);

  useEffect(() => {
    let live = true;
    setRoster(null);
    setSubjectId('');
    setPlan(null);
    setError('');
    if (!wave) return () => { live = false; };
    setLoadingRoster(true);
    void calendarRequest<WaveRoster>(`/api/v1/exam-waves/${wave.id}/roster`).then((result) => {
      if (live) setRoster(result);
    }).catch((cause) => {
      if (live) setError(cause instanceof Error ? cause.message : 'Không tải được cấu hình đợt thi.');
    }).finally(() => {
      if (live) setLoadingRoster(false);
    });
    return () => { live = false; };
  }, [wave?.id]);

  function chooseTerm(nextTermId: string) {
    const nextTerm = terms.find((item) => item.id === nextTermId);
    const nextWave = nextTerm?.waves[0];
    setTermId(nextTermId);
    setWaveId(nextWave?.id ?? '');
    setSubjectId('');
    setPlan(null);
  }

  async function buildPlan() {
    if (!term || !wave || !subjectId || planning) return;
    setPlanning(true);
    setError('');
    setPlan(null);
    try {
      const result = await calendarRequest<{ plan: AllocationPlan }>('/api/v1/exam-sessions/allocation-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: term.id, waveId: wave.id, subjectId }),
      });
      setPlan(result.plan);
      setShowUnassigned(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tính được phương án xếp phiên.');
    } finally {
      setPlanning(false);
    }
  }

  async function createSessions() {
    if (!plan || creating) return;
    setCreating(true);
    setError('');
    try {
      const result = await calendarRequest<{ sessions: unknown[]; createdCount: number }>('/api/v1/exam-sessions/allocate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: plan.term.id, waveId: plan.wave.id, subjectId: plan.subject.id, fingerprint: plan.fingerprint, placements: plan.allocation }),
      });
      onCreated(result.createdCount, plan.scheduledCount);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được các phiên đã xếp.');
    } finally {
      setCreating(false);
    }
  }

  const plannedSessionCount = plan?.slots.reduce((sum, slot) => sum + slot.rooms.length, 0) ?? 0;
  const canCreate = Boolean(plan?.slots.length && !plan.existingSessions.length && !creating);

  return <div className="session-allocation">
    <div className="session-allocation-heading">
      <span><LuSparkles aria-hidden="true" /></span>
      <div><h3>Tự xếp phòng và sinh viên</h3><p>Xếp các môn trong đợt theo lịch trống của từng sinh viên và phòng thi.</p></div>
    </div>

    <div className="session-allocation-selectors" inert={creating || planning || savingWave}>
      <label>Kỳ học<DropdownSelect portal searchable ariaLabel="Chọn kỳ học để xếp phiên" value={termId} onChange={chooseTerm} options={terms.map((item) => ({ value: item.id, label: item.name, leading: <span className="term-code-chip">{item.code}</span>, secondaryLabel: windowLabel(item.startsAt, item.endsAt) }))} placeholder="Chọn kỳ học" /></label>
      <label>Đợt thi<DropdownSelect portal searchable ariaLabel="Chọn đợt thi để xếp phiên" value={waveId} onChange={(value) => { setWaveId(value); setSubjectId(''); setPlan(null); }} options={(term?.waves ?? []).map((item) => ({ value: item.id, label: item.name, leading: <span className="wave-code-chip">{item.code}</span>, secondaryLabel: windowLabel(item.startsAt, item.endsAt) }))} placeholder="Chọn đợt thi" disabled={!term} /></label>
      <label>Phạm vi xếp thi<DropdownSelect portal searchable ariaLabel="Chọn môn thi để xếp phiên" value={subjectId || 'all'} onChange={(value) => { setSubjectId(value === 'all' ? '' : value); setPlan(null); setError(''); }} options={[{ value: 'all', label: 'Toàn đợt', secondaryLabel: `${subjects.length} môn` }, ...subjects.map((item) => ({ value: item.id, label: item.name, secondaryLabel: item.code }))]} placeholder="Toàn đợt" disabled={loadingRoster || !wave || !subjects.length} /></label>
    </div>

    <label className="wave-suggestion-toggle">
      <input type="checkbox" checked={suggestSlots} disabled={savingWave || creating || planning}
        onChange={(event) => { setSuggestSlots(event.target.checked); setPlan(null); setError(''); }} />
      Đề xuất ca bổ sung khi còn lượt thi chưa xếp
    </label>
    {error ? <p className="flash error session-allocation-error" role="alert">{error}</p> : null}
    {!subjectId || subject?.feMinutes || subject?.peMinutes || suggestSlots ? wave && roster && !loadingRoster ?
      <WaveAllocation key={`${wave.id}:${subjectId}:${suggestSlots}`} waveId={wave.id} subjectId={subjectId}
        roster={roster} suggestSlots={suggestSlots} onSaving={setSavingWave} onCreated={onCreated} />
      : <p className="session-allocation-empty">{loadingRoster ? 'Đang tải danh sách…' : 'Chọn đợt thi để xem danh sách.'}</p>
    : <><div className="session-allocation-actions">
      <p>{subject ? <><strong>{subject.code}</strong> · {subjectStudentCount} sinh viên được gán</> : 'Chọn kỳ, đợt và môn để xem phương án xếp.'}</p>
      <button className="button primary compact" type="button" disabled={!subjectId || planning || loadingRoster} onClick={() => void buildPlan()}><LuSparkles aria-hidden="true" />{planning ? 'Đang tính…' : plan ? 'Tính lại' : 'Tính phương án'}</button>
    </div>

    {plan ? <section className="session-allocation-result" aria-live="polite">
      <div className="session-allocation-summary">
        <div><strong>{plan.scheduledCount} / {plan.rosterCount}</strong><span>sinh viên được xếp</span></div>
        <div><strong>{plannedSessionCount}</strong><span>phiên tạo mới</span></div>
        <div><strong>{plan.availableCapacity}</strong><span>sức chứa khả dụng</span></div>
      </div>
      {plan.warnings.length ? <ul className="session-allocation-warnings">{plan.warnings.map((warning) => <li key={warning.code}><LuCircleAlert aria-hidden="true" /><span>{warning.message}</span></li>)}</ul> : <p className="session-allocation-ready"><LuCheck aria-hidden="true" />Đủ sức chứa để xếp toàn bộ sinh viên.</p>}
      <div className="session-allocation-proctor-note"><LuUsers aria-hidden="true" />Giám thị sẽ đăng ký slot và được phân công sau.</div>
      {plan.slots.length ? <div className="session-allocation-slots">
        {plan.slots.map((slot) => <article className="session-allocation-slot" key={slot.slot.id}>
          <header><div><strong>{date(slot.slot.startsAt)}</strong><span><LuCalendarClock aria-hidden="true" />Ca {slot.slot.slotNo} · {time(slot.slot.startsAt)}–{time(slot.slot.endsAt)}</span></div><b>{slot.rooms.reduce((sum, room) => sum + room.students.length, 0)} sinh viên</b></header>
          <div className="session-allocation-rooms">{slot.rooms.map((room) => <details className="session-allocation-room" key={`${slot.slot.id}-${room.id}`}>
            <summary><span><LuDoorOpen aria-hidden="true" /><strong>{room.code}</strong><small>{room.name}</small></span><b>{room.students.length} / {room.capacity}</b><LuChevronDown aria-hidden="true" /></summary>
            <div className="session-allocation-students">{room.students.map((student) => <span key={student.id}><strong>{student.fullName}</strong><small>{student.username ?? student.id}</small></span>)}</div>
          </details>)}</div>
        </article>)}
      </div> : <p className="session-allocation-empty">Chưa có phiên nào có thể tạo với cấu hình hiện tại.</p>}
      {plan.unassignedStudents.length ? <div className="session-allocation-unassigned">
        <button type="button" aria-expanded={showUnassigned} onClick={() => setShowUnassigned((open) => !open)}><span>{plan.unassignedStudents.length} sinh viên chưa xếp</span><LuChevronDown aria-hidden="true" /></button>
        {showUnassigned ? <ul>{plan.unassignedStudents.map((student) => <li key={student.id}><span><strong>{student.fullName}</strong><small>{student.username ?? student.id}</small></span><em>{student.reason === 'SCHEDULE_CONFLICT' ? 'Trùng lịch' : student.reason === 'SOLVER_LIMIT' ? 'Chưa tối ưu xong' : 'Thiếu chỗ'}</em></li>)}</ul> : null}
      </div> : null}
      <footer className="session-allocation-footer"><span>Phiên tạo ở trạng thái Nháp; chưa cần giám thị.</span><button className="button primary" type="button" disabled={!canCreate} onClick={() => void createSessions()}>{creating ? 'Đang tạo…' : `Tạo ${plannedSessionCount} phiên`}</button></footer>
    </section> : null}</>}
  </div>;
}
