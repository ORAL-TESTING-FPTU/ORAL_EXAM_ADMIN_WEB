'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LuCheck, LuPencil, LuPlus, LuX } from 'react-icons/lu';
import { type ExamSlot, type ExamWave, calendarRequest } from './exam-calendar';
type Proctor = { id: string; fullName: string; email: string | null; registeredAt?: string };

const pad = (value: number) => String(value).padStart(2, '0');
const localInput = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
const dateInput = (value: string) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const iso = (value: string) => new Date(value).toISOString();

export default function ExamSlotsManager({ wave, onClose }: { wave: ExamWave; onClose: () => void }) {
  const [slots, setSlots] = useState<ExamSlot[]>([]);
  const [examDate, setExamDate] = useState(() => dateInput(wave.startsAt));
  const [slotNo, setSlotNo] = useState(1);
  const [startsAt, setStartsAt] = useState(() => `${dateInput(wave.startsAt)}T09:00`);
  const [endsAt, setEndsAt] = useState(() => `${dateInput(wave.startsAt)}T11:00`);
  const [editingSlotId, setEditingSlotId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSlotNo, setEditSlotNo] = useState(1);
  const [editStartsAt, setEditStartsAt] = useState('');
  const [editEndsAt, setEditEndsAt] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [proctorSlotId, setProctorSlotId] = useState('');
  const [proctors, setProctors] = useState<Proctor[]>([]);
  const [registered, setRegistered] = useState<Proctor[]>([]);
  const [proctorId, setProctorId] = useState('');

  async function load() {
    const response = await calendarRequest<{ slots: ExamSlot[] }>(`/api/v1/exam-waves/${wave.id}/slots`);
    setSlots(response.slots);
  }
  useEffect(() => { void load().catch((cause) => setError(cause instanceof Error ? cause.message : 'Không tải được danh sách ca.')); }, [wave.id]);

  function setStart(value: string) {
    setStartsAt(value);
    const date = new Date(value);
    if (Number.isFinite(date.valueOf())) setEndsAt(localInput(new Date(date.getTime() + 2 * 60 * 60 * 1000)));
  }

  function beginEdit(slot: ExamSlot) {
    setError('');
    setEditingSlotId(slot.id);
    setEditDate(slot.examDate);
    setEditSlotNo(slot.slotNo);
    setEditStartsAt(localInput(new Date(slot.startsAt)));
    setEditEndsAt(localInput(new Date(slot.endsAt)));
  }

  function setEditStart(value: string) {
    setEditStartsAt(value);
    const date = new Date(value);
    if (Number.isFinite(date.valueOf())) setEditEndsAt(localInput(new Date(date.getTime() + 2 * 60 * 60 * 1000)));
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingSlotId) return;
    setPending(true); setError('');
    try {
      await calendarRequest(`/api/v1/exam-slots/${editingSlotId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examDate: editDate, slotNo: editSlotNo, startsAt: iso(editStartsAt), endsAt: iso(editEndsAt) }),
      });
      await load();
      setEditingSlotId('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không cập nhật được ca thi.'); }
    finally { setPending(false); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setError('');
    try {
      await calendarRequest(`/api/v1/exam-waves/${wave.id}/slots`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examDate, slotNo, startsAt: iso(startsAt), endsAt: iso(endsAt) }),
      });
      await load();
      setSlotNo((value) => value + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tạo được ca thi.'); }
    finally { setPending(false); }
  }

  async function remove(slot: ExamSlot) {
    setPending(true); setError('');
    try {
      await calendarRequest(`/api/v1/exam-slots/${slot.id}`, { method: 'DELETE' });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không xóa được ca thi.'); }
    finally { setPending(false); }
  }

  async function toggleProctors(slot: ExamSlot) {
    if (proctorSlotId === slot.id) { setProctorSlotId(''); return; }
    setProctorSlotId(slot.id); setError('');
    try {
      const result = await calendarRequest<{ proctors: Proctor[]; registered: Proctor[] }>(`/api/v1/exam-slots/${slot.id}/proctors`);
      setProctors(result.proctors); setRegistered(result.registered); setProctorId('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tải được giám thị.'); }
  }
  async function addProctor() {
    if (!proctorSlotId || !proctorId) return;
    setPending(true); setError('');
    try {
      await calendarRequest(`/api/v1/exam-slots/${proctorSlotId}/proctors`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: proctorId }) });
      const result = await calendarRequest<{ proctors: Proctor[]; registered: Proctor[] }>(`/api/v1/exam-slots/${proctorSlotId}/proctors`);
      setProctors(result.proctors); setRegistered(result.registered); setProctorId('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không đăng ký được giám thị.'); }
    finally { setPending(false); }
  }
  async function removeProctor(userId: string) {
    if (!proctorSlotId) return;
    setPending(true); setError('');
    try {
      await calendarRequest(`/api/v1/exam-slots/${proctorSlotId}/proctors/${userId}`, { method: 'DELETE' });
      setRegistered((current) => current.filter((item) => item.id !== userId));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không gỡ được giám thị.'); }
    finally { setPending(false); }
  }

  return (
    <section className="exam-slots-panel" aria-label={`Ca thi đợt ${wave.code}`}>
      <header><div><span className="eyebrow">ĐỢT {wave.code}</span><h3>Khung giờ ca thi</h3><p>Mặc định 2 giờ. Số ca được dùng lại ở từng ngày.</p></div><button className="icon-button" type="button" aria-label="Đóng quản lý ca" onClick={onClose}><LuX /></button></header>
      {error ? <div className="flash error" role="alert">{error}</div> : null}
      <form className="exam-slot-form" onSubmit={(event) => void create(event)}>
        <label>Ngày thi<input type="date" value={examDate} min={dateInput(wave.startsAt)} max={dateInput(wave.endsAt)} onChange={(event) => { setExamDate(event.target.value); setStartsAt(`${event.target.value}T09:00`); setEndsAt(`${event.target.value}T11:00`); }} required /></label>
        <label>Số ca<input type="number" min={1} max={99} value={slotNo} onChange={(event) => setSlotNo(Number(event.target.value))} required /></label>
        <label>Bắt đầu<input type="datetime-local" value={startsAt} onChange={(event) => setStart(event.target.value)} required /></label>
        <label>Kết thúc<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required /></label>
        <button className="button primary compact" type="submit" disabled={pending || !examDate || !startsAt || !endsAt}><LuPlus aria-hidden="true" />Thêm ca</button>
      </form>
      <div className="exam-slot-list">
        {slots.length ? slots.map((slot) => <div className="exam-slot-card" key={slot.id}>
          <div className="exam-slot-row"><strong>{slot.examDate}</strong><span>Ca {slot.slotNo}</span><span>{new Date(slot.startsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}–{new Date(slot.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}</span><button className="button secondary compact" type="button" disabled={pending} onClick={() => void toggleProctors(slot)}>Giám thị</button><button className="button secondary compact" type="button" disabled={pending} onClick={() => editingSlotId === slot.id ? setEditingSlotId('') : beginEdit(slot)}><LuPencil aria-hidden="true" />Sửa</button><button className="button danger-quiet compact" type="button" disabled={pending} onClick={() => void remove(slot)}>Xóa</button></div>
          {editingSlotId === slot.id ? <form className="exam-slot-edit-form" onSubmit={(event) => void saveEdit(event)}>
            <label>Ngày thi<input type="date" value={editDate} min={dateInput(wave.startsAt)} max={dateInput(wave.endsAt)} onChange={(event) => { const nextDate = event.target.value; setEditDate(nextDate); setEditStartsAt((value) => `${nextDate}T${value.slice(11, 16)}`); setEditEndsAt((value) => `${nextDate}T${value.slice(11, 16)}`); }} required /></label>
            <label>Số ca<input type="number" min={1} max={99} value={editSlotNo} onChange={(event) => setEditSlotNo(Number(event.target.value))} required /></label>
            <label>Bắt đầu<input type="datetime-local" value={editStartsAt} onChange={(event) => setEditStart(event.target.value)} required /></label>
            <label>Kết thúc<input type="datetime-local" value={editEndsAt} onChange={(event) => setEditEndsAt(event.target.value)} required /></label>
            <div className="exam-slot-edit-actions"><button className="button primary compact" type="submit" disabled={pending || !editDate || !editStartsAt || !editEndsAt}><LuCheck aria-hidden="true" />Lưu</button><button className="button secondary compact" type="button" disabled={pending} onClick={() => setEditingSlotId('')}>Hủy</button></div>
          </form> : null}
          {proctorSlotId === slot.id ? <div className="slot-proctor-editor"><form onSubmit={(event) => { event.preventDefault(); void addProctor(); }}><select aria-label="Chọn giám thị đăng ký ca" value={proctorId} onChange={(event) => setProctorId(event.target.value)}><option value="">Chọn giám thị</option>{proctors.filter((item) => !registered.some((assigned) => assigned.id === item.id)).map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.email || item.id}</option>)}</select><button className="button primary compact" type="submit" disabled={pending || !proctorId}>Đăng ký ca</button></form><div>{registered.length ? registered.map((item) => <span key={item.id}>{item.fullName}<button type="button" aria-label={`Gỡ ${item.fullName}`} disabled={pending} onClick={() => void removeProctor(item.id)}>×</button></span>) : <small>Chưa có giám thị đăng ký.</small>}</div></div> : null}
        </div>) : <p className="muted">Chưa tạo khung giờ ca nào cho đợt này.</p>}
      </div>
    </section>
  );
}
