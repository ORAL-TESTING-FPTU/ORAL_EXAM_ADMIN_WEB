'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LuX } from 'react-icons/lu';
import { type ExamWave, calendarRequest } from './exam-calendar';

type Subject = { id: string; code: string; name: string };
type Room = { id: string; code: string; name: string; capacity: number | null };
type Student = { id: string; username: string | null; email: string | null; fullName: string; addedAt?: string };
type Roster = { subjects: Subject[]; rooms: Room[]; students: Student[]; waveSubjects: Subject[]; waveRooms: Room[]; waveStudents: Student[] };

export default function ExamWaveRosterManager({ wave, onClose }: { wave: ExamWave; onClose: () => void }) {
  const [roster, setRoster] = useState<Roster | null>(null);
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [existingSubjectId, setExistingSubjectId] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [existingRoomId, setExistingRoomId] = useState('');
  const [roomCapacity, setRoomCapacity] = useState('');
  const [studentId, setStudentId] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function load() { setRoster(await calendarRequest<Roster>(`/api/v1/exam-waves/${wave.id}/roster`)); }
  useEffect(() => { void load().catch((cause) => setError(cause instanceof Error ? cause.message : 'Không tải được danh sách đợt.')); }, [wave.id]);

  async function mutate(action: () => Promise<unknown>) {
    setPending(true); setError('');
    try { await action(); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.'); }
    finally { setPending(false); }
  }
  async function addSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutate(async () => {
      const result = await calendarRequest<{ subject: Subject }>('/api/v1/subjects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: subjectCode.trim().toUpperCase(), name: subjectName.trim() }) });
      await calendarRequest(`/api/v1/exam-waves/${wave.id}/subjects`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subjectId: result.subject.id }) });
      setSubjectCode(''); setSubjectName('');
    });
  }
  async function addRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutate(async () => {
      const result = await calendarRequest<{ room: Room }>('/api/v1/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: roomCode.trim().toUpperCase(), name: roomName.trim(), ...(roomCapacity ? { capacity: Number(roomCapacity) } : {}) }) });
      await calendarRequest(`/api/v1/exam-waves/${wave.id}/rooms`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId: result.room.id }) });
      setRoomCode(''); setRoomName(''); setRoomCapacity('');
    });
  }
  async function addStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentId) return;
    await mutate(() => calendarRequest(`/api/v1/exam-waves/${wave.id}/students`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId }) }));
    setStudentId('');
  }
  async function linkExisting(event: FormEvent<HTMLFormElement>, kind: 'subjects' | 'rooms') {
    event.preventDefault();
    const id = kind === 'subjects' ? existingSubjectId : existingRoomId;
    if (!id) return;
    await mutate(() => calendarRequest(`/api/v1/exam-waves/${wave.id}/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kind === 'subjects' ? { subjectId: id } : { roomId: id }) }));
    if (kind === 'subjects') setExistingSubjectId(''); else setExistingRoomId('');
  }
  if (!roster) return <section className="exam-roster-panel"><p>{error || 'Đang tải danh sách đợt…'}</p><button className="icon-button" type="button" aria-label="Đóng" onClick={onClose}><LuX /></button></section>;
  const subjectIds = new Set(roster.waveSubjects.map((item) => item.id));
  const roomIds = new Set(roster.waveRooms.map((item) => item.id));
  const studentIds = new Set(roster.waveStudents.map((item) => item.id));
  const availableStudents = roster.students.filter((student) => !studentIds.has(student.id));

  return <section className="exam-roster-panel" aria-label={`Danh sách đợt ${wave.code}`}>
    <header><div><span className="eyebrow">ĐỢT {wave.code}</span><h3>Danh sách được phép xếp phiên</h3><p>Chỉ sinh viên đang hoạt động và tài khoản vai trò Student được thêm vào đợt.</p></div><button className="icon-button" type="button" aria-label="Đóng danh sách đợt" onClick={onClose}><LuX /></button></header>
    {error ? <div className="flash error" role="alert">{error}</div> : null}
    <div className="exam-roster-grid">
      <section><h4>Môn thi</h4><form onSubmit={(event) => void linkExisting(event, 'subjects')}><select aria-label="Chọn môn đã có" value={existingSubjectId} onChange={(event) => setExistingSubjectId(event.target.value)}><option value="">Chọn môn đã có</option>{roster.subjects.filter((item) => !subjectIds.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select><button className="button secondary compact" disabled={pending || !existingSubjectId}>Gắn môn</button></form><form onSubmit={(event) => void addSubject(event)}><input aria-label="Mã môn mới" value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} placeholder="Mã môn mới" required /><input aria-label="Tên môn mới" value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Tên môn mới" required /><button className="button primary compact" disabled={pending}>Tạo môn</button></form><ul>{roster.waveSubjects.map((item) => <li key={item.id}><span><strong>{item.code}</strong> · {item.name}</span><button className="button danger-quiet compact" type="button" disabled={pending} onClick={() => void mutate(() => calendarRequest(`/api/v1/exam-waves/${wave.id}/subjects/${item.id}`, { method: 'DELETE' }))}>Gỡ</button></li>)}</ul>{!subjectIds.size ? <p className="muted">Chưa có môn nào.</p> : null}</section>
      <section><h4>Phòng thi</h4><form onSubmit={(event) => void linkExisting(event, 'rooms')}><select aria-label="Chọn phòng đã có" value={existingRoomId} onChange={(event) => setExistingRoomId(event.target.value)}><option value="">Chọn phòng đã có</option>{roster.rooms.filter((item) => !roomIds.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select><button className="button secondary compact" disabled={pending || !existingRoomId}>Gắn phòng</button></form><form onSubmit={(event) => void addRoom(event)}><input aria-label="Mã phòng mới" value={roomCode} onChange={(event) => setRoomCode(event.target.value)} placeholder="Mã phòng mới" required /><input aria-label="Tên phòng mới" value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="Tên phòng mới" required /><input aria-label="Sức chứa" type="number" min="1" value={roomCapacity} onChange={(event) => setRoomCapacity(event.target.value)} placeholder="Sức chứa" /><button className="button primary compact" disabled={pending}>Tạo phòng</button></form><ul>{roster.waveRooms.map((item) => <li key={item.id}><span><strong>{item.code}</strong> · {item.name}{item.capacity ? ` · ${item.capacity} chỗ` : ''}</span><button className="button danger-quiet compact" type="button" disabled={pending} onClick={() => void mutate(() => calendarRequest(`/api/v1/exam-waves/${wave.id}/rooms/${item.id}`, { method: 'DELETE' }))}>Gỡ</button></li>)}</ul>{!roomIds.size ? <p className="muted">Chưa có phòng nào.</p> : null}</section>
      <section className="exam-roster-students"><h4>Sinh viên trong đợt · {roster.waveStudents.length}</h4><form onSubmit={(event) => void addStudent(event)}><select aria-label="Chọn sinh viên" value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Chọn sinh viên đang hoạt động</option>{availableStudents.map((student) => <option key={student.id} value={student.id}>{student.fullName} · {student.username || student.email || student.id}</option>)}</select><button className="button primary compact" disabled={pending || !studentId}>Thêm sinh viên</button></form><ul>{roster.waveStudents.map((item) => <li key={item.id}><span><strong>{item.fullName}</strong> · {item.username || item.email || 'Không có tài khoản đăng nhập'}</span><button className="button danger-quiet compact" type="button" disabled={pending} onClick={() => void mutate(() => calendarRequest(`/api/v1/exam-waves/${wave.id}/students/${item.id}`, { method: 'DELETE' }))}>Xóa</button></li>)}</ul>{!studentIds.size ? <p className="muted">Chưa có sinh viên nào.</p> : null}</section>
    </div>
  </section>;
}
