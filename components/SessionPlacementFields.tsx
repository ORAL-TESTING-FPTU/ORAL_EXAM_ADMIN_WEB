'use client';

import { useEffect, useState } from 'react';
import { type ExamSlot, calendarRequest } from './exam-calendar';

type Option = { id: string; code: string; name: string };
type Roster = { waveSubjects: Option[]; waveRooms: Option[] };
type Selection = { slotId: string; subjectId: string; roomId: string; subject: string };

export default function SessionPlacementFields({ waveId, value, onChange, onSlot }: {
  waveId: string;
  value: Selection;
  onChange: (next: Selection) => void;
  onSlot: (slot: ExamSlot | null) => void;
}) {
  const [slots, setSlots] = useState<ExamSlot[]>([]);
  const [roster, setRoster] = useState<Roster>({ waveSubjects: [], waveRooms: [] });
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setSlots([]); setRoster({ waveSubjects: [], waveRooms: [] }); setError('');
    onChange({ slotId: '', subjectId: '', roomId: '', subject: '' }); onSlot(null);
    if (!waveId) return () => { live = false; };
    void Promise.all([
      calendarRequest<{ slots: ExamSlot[] }>(`/api/v1/exam-waves/${waveId}/slots`),
      calendarRequest<Roster>(`/api/v1/exam-waves/${waveId}/roster`),
    ]).then(([slotResult, rosterResult]) => {
      if (live) { setSlots(slotResult.slots); setRoster(rosterResult); }
    }).catch((cause) => { if (live) setError(cause instanceof Error ? cause.message : 'Không tải được ca và danh sách của đợt.'); });
    return () => { live = false; };
  }, [waveId]);
  const selectedSlot = slots.find((slot) => slot.id === value.slotId) ?? null;
  return <div className="session-resource-fields">
    <label>Ca trong đợt<select name="slotId" required value={value.slotId} onChange={(event) => { const slot = slots.find((item) => item.id === event.target.value) ?? null; onChange({ ...value, slotId: slot?.id ?? '' }); onSlot(slot); }}><option value="">Chọn khung giờ ca</option>{slots.map((slot) => <option key={slot.id} value={slot.id}>{slot.examDate} · Ca {slot.slotNo} · {new Date(slot.startsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}–{new Date(slot.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}</option>)}</select></label>
    <label>Môn trong đợt<select name="subjectId" required value={value.subjectId} onChange={(event) => { const subject = roster.waveSubjects.find((item) => item.id === event.target.value); onChange({ ...value, subjectId: subject?.id ?? '', subject: subject?.name ?? '' }); }}><option value="">Chọn môn</option>{roster.waveSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>)}</select></label>
    <label>Phòng trong đợt<select name="roomId" required value={value.roomId} onChange={(event) => onChange({ ...value, roomId: event.target.value })}><option value="">Chọn phòng</option>{roster.waveRooms.map((room) => <option key={room.id} value={room.id}>{room.code} · {room.name}</option>)}</select></label>
    <input type="hidden" name="subject" value={value.subject} />
    {error ? <p className="session-resource-error" role="alert">{error}</p> : !slots.length || !roster.waveSubjects.length || !roster.waveRooms.length ? <p className="session-resource-error">{selectedSlot ? '' : 'Chọn ca, môn và phòng đã đăng ký trong đợt. Nếu danh sách trống, hãy thêm dữ liệu ở màn hình Kỳ thi & đợt thi.'}</p> : null}
  </div>;
}
