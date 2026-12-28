'use client';

import { useEffect, useState } from 'react';
import { examChoices } from './exam-parts';
import DropdownSelect from './DropdownSelect';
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
    const initialSlot = value.slotId;
    onChange({ slotId: '', subjectId: '', roomId: '', subject: '' }); onSlot(null);
    if (!waveId) return () => { live = false; };
    void Promise.all([
      calendarRequest<{ slots: ExamSlot[] }>(`/api/v1/exam-waves/${waveId}/slots`),
      calendarRequest<Roster>(`/api/v1/exam-waves/${waveId}/roster`),
    ]).then(([slotResult, rosterResult]) => {
      if (!live) return;
      setSlots(slotResult.slots);
      setRoster(rosterResult);
      const slot = slotResult.slots.find(item => item.id === initialSlot);
      if (slot) {
        onChange({ slotId: slot.id, subjectId: '', roomId: '', subject: '' });
        onSlot(slot);
      }
    }).catch((cause) => { if (live) setError(cause instanceof Error ? cause.message : 'Không tải được ca và danh sách của đợt.'); });
    return () => { live = false; };
  }, [waveId]);
  const choices = examChoices(roster.waveSubjects);
  const selectedSlot = slots.find((slot) => slot.id === value.slotId) ?? null;
  return <div className="session-resource-fields">
    <label>Ca trong đợt<DropdownSelect portal className="session-resource-select" name="slotId" required ariaLabel="Chọn khung giờ ca" placeholder="Chọn khung giờ ca" value={value.slotId} onChange={(slotId) => { const slot = slots.find((item) => item.id === slotId) ?? null; onChange({ ...value, slotId: slot?.id ?? '' }); onSlot(slot); }} options={slots.map((slot) => ({ value: slot.id, label: `${slot.examDate} · Ca ${slot.slotNo}`, secondaryLabel: `${new Date(slot.startsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}–${new Date(slot.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}` }))} /></label>
    <label>Môn trong đợt<DropdownSelect portal className="session-resource-select" required ariaLabel="Chọn môn thi" placeholder="Chọn môn" value={value.subjectId} onChange={(subjectId) => { const subject = choices.find((item) => item.value === subjectId)?.subject; onChange({ ...value, subjectId, subject: subject?.name ?? '' }); }} options={choices} /></label>
    <label>Phòng trong đợt<DropdownSelect portal className="session-resource-select" name="roomId" required ariaLabel="Chọn phòng thi" placeholder="Chọn phòng" value={value.roomId} onChange={(roomId) => onChange({ ...value, roomId })} options={roster.waveRooms.map((room) => ({ value: room.id, label: room.name, secondaryLabel: room.name.trim().toUpperCase() === room.code.trim().toUpperCase() ? undefined : room.code }))} /></label>
    <input type="hidden" name="subjectId" value={value.subjectId.split(':')[0]} />
    <input type="hidden" name="examComponent" value={value.subjectId.split(':')[1] ?? ''} />
    <input type="hidden" name="subject" value={value.subject} />
    {error ? <p className="session-resource-error" role="alert">{error}</p> : !slots.length || !roster.waveSubjects.length || !roster.waveRooms.length ? <p className="session-resource-error">{selectedSlot ? '' : 'Chọn ca, môn và phòng đã đăng ký trong đợt. Nếu danh sách trống, hãy thêm dữ liệu ở màn hình Kỳ thi.'}</p> : null}
  </div>;
}
