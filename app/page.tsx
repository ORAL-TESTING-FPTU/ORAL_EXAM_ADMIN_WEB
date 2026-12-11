'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LuArrowRight,
  LuArrowLeft,
  LuCalendarCheck2,
  LuCalendarClock,
  LuCalendarDays,
  LuCheck,
  LuCircleX,
  LuDownload,
  LuEye,
  LuHash,
  LuLayoutDashboard,
  LuPlay,
  LuPlus,
  LuRefreshCw,
  LuUserCheck,
  LuUserRoundPlus,
  LuUsers,
  LuX,
  LuTrash2,
} from 'react-icons/lu';
import WorkspaceSidebar, { type WorkspaceSidebarSection, type WorkspaceTab } from '@/components/WorkspaceSidebar';
import StudentDirectory, { type Student, type StudentChanges } from '@/components/StudentDirectory';
import StudentCombobox from '@/components/StudentCombobox';
import DropdownSelect from '@/components/DropdownSelect';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
type User = { id: string; email: string; fullName: string; role: 'COUNCIL' | 'PROCTOR' };
type Candidate = { id: string; candidateRef: string; fullName: string; studentId: string | null };
type Session = {
  id: string; code: string; name: string; subject: string; startsAt: string; endsAt: string;
  examCode: string | null; formSourceId: string | null; examRevisionNo: number | null;
  examChecksum: string | null; examImportedAt: string | null; status: string; proctors: User[]; candidates: Candidate[];
};
type Proctor = User;

const statusLabel: Record<string, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', IN_PROGRESS: 'Đang thi', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const dateLabel = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
const localDateTime = (value: Date) => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init, credentials: 'include', cache: 'no-store',
    headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
  });
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const errors: Record<string, string> = {
      EMAIL_ALREADY_EXISTS: 'Email này đã có tài khoản.', SESSION_CODE_ALREADY_EXISTS: 'Mã ca thi đã tồn tại.',
      CANDIDATE_ALREADY_IN_SESSION: 'Mã thí sinh đã có trong ca.', INVALID_STATUS_TRANSITION: 'Không thể chuyển trạng thái theo bước này.',
      SESSION_IS_LOCKED: 'Ca thi đã bắt đầu hoặc kết thúc, không thể sửa thông tin.',
      STUDENT_IDENTIFIER_ALREADY_EXISTS: 'Tài khoản trường hoặc email liên hệ đã tồn tại.',
      STUDENT_NOT_FOUND: 'Không tìm thấy tài khoản sinh viên phù hợp.',
      STUDENT_ALREADY_IN_SESSION: 'Tài khoản sinh viên đã được gắn với ca này.',
      CANDIDATE_ALREADY_LINKED: 'Thí sinh đã có tài khoản được gắn.',
      INVALID_FULL_NAME: 'Họ và tên phải có ít nhất 2 ký tự.',
      INVALID_TIME_RANGE: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      SESSION_CHANGED: 'Trạng thái ca thi vừa thay đổi. Hãy làm mới dữ liệu.',
      FORBIDDEN: 'Tài khoản không có quyền thực hiện thao tác này.',
    };
    throw new Error(errors[body.error] ?? body.error ?? `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [proctors, setProctors] = useState<Proctor[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [sessionDetailOpen, setSessionDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'config' | 'students' | 'proctors'>('config');
  const [candidateStudentId, setCandidateStudentId] = useState('');
  const [assignedProctorId, setAssignedProctorId] = useState('');
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPageSize, setSessionPageSize] = useState(10);
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidatePageSize, setCandidatePageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const sessionIdFromUrl = params.get('sessionId');
    if (sessionIdFromUrl) {
      setActiveTab('sessions');
      setSelectedId(sessionIdFromUrl);
      setSessionDetailOpen(true);
    } else if (tab && ['overview', 'sessions', 'create-session', 'proctors', 'students'].includes(tab)) {
      setActiveTab(tab as WorkspaceTab);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const { user: current } = await request<{ user: User | { role: 'STUDENT' } }>('/api/v1/auth/me');
      if (current.role === 'STUDENT') {
        setUser(null);
        setError('Web quản lý dành cho tài khoản hội đồng và giám thị.');
        return;
      }
      setUser(current);
      setError('');
      const [sessionResult, proctorResult, studentResult] = await Promise.allSettled([
        request<{ sessions: Session[] }>('/api/v1/exam-sessions'),
        current.role === 'COUNCIL' ? request<{ users: Proctor[] }>('/api/v1/users') : Promise.resolve({ users: [] }),
        current.role === 'COUNCIL' ? request<{ students: Student[] }>('/api/v1/students') : Promise.resolve({ students: [] }),
      ]);
      if (sessionResult.status === 'fulfilled') setSessions(sessionResult.value.sessions);
      if (proctorResult.status === 'fulfilled') setProctors(proctorResult.value.users);
      if (studentResult.status === 'fulfilled') setStudents(studentResult.value.students);
      for (const result of [sessionResult, proctorResult, studentResult]) {
        if (result.status === 'rejected') throw result.reason;
      }
    } catch (cause) {
      if (!(cause instanceof Error && cause.message === 'Phiên đăng nhập đã hết hạn.')) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!error) return;
    const timeout = window.setTimeout(() => setError(''), 8000);
    return () => window.clearTimeout(timeout);
  }, [error]);

  const selected = sessions.find((item) => item.id === selectedId) ?? sessions[0] ?? null;
  useEffect(() => { setCandidateStudentId(''); setAssignedProctorId(''); setDetailTab('config'); setCandidatePage(1); }, [selected?.id]);
  const sessionPageCount = Math.max(1, Math.ceil(sessions.length / sessionPageSize));
  const currentSessionPage = Math.min(sessionPage, sessionPageCount);
  const visibleSessions = sessions.slice((currentSessionPage - 1) * sessionPageSize, currentSessionPage * sessionPageSize);
  const firstVisibleSession = sessions.length ? (currentSessionPage - 1) * sessionPageSize + 1 : 0;
  const lastVisibleSession = Math.min(currentSessionPage * sessionPageSize, sessions.length);
  const detailCandidateCount = selected?.candidates.length ?? 0;
  const candidatePageCount = Math.max(1, Math.ceil(detailCandidateCount / candidatePageSize));
  const currentCandidatePage = Math.min(candidatePage, candidatePageCount);
  const visibleCandidates = selected?.candidates.slice((currentCandidatePage - 1) * candidatePageSize, currentCandidatePage * candidatePageSize) ?? [];
  const firstVisibleCandidate = detailCandidateCount ? (currentCandidatePage - 1) * candidatePageSize + 1 : 0;
  const lastVisibleCandidate = Math.min(currentCandidatePage * candidatePageSize, detailCandidateCount);
  useEffect(() => { if (candidatePage > candidatePageCount) setCandidatePage(candidatePageCount); }, [candidatePage, candidatePageCount]);
  const studentById = new Map(students.map((student) => [student.id, student]));
  const assignedStudents = new Set(selected?.candidates.map((candidate) => candidate.studentId));
  const availableStudents = students.filter((student) => student.isActive && student.username && !assignedStudents.has(student.id));
  const availableProctors = proctors.filter((proctor) => !selected?.proctors.some((assigned) => assigned.id === proctor.id));
  const canEditRoster = user?.role === 'COUNCIL' && (selected?.status === 'DRAFT' || selected?.status === 'SCHEDULED');

  async function perform(action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(message); await load(); return true; }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.'); return false; }
    finally { setBusy(false); }
  }

  async function logout() {
    try { await request('/api/v1/auth/logout', { method: 'POST' }); } finally { window.location.assign('/login'); }
  }

  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const startsAt = new Date(String(data.get('startsAt'))).toISOString();
    const endsAt = new Date(String(data.get('endsAt'))).toISOString();
    const formSourceId = String(data.get('formSourceId') ?? '').trim();
    const created = await perform(() => request('/api/v1/exam-sessions', { method: 'POST', body: JSON.stringify({
      code: data.get('code'), name: data.get('name'), subject: data.get('subject'), startsAt, endsAt, examCode: data.get('examCode'),
      ...(formSourceId ? { formSourceId } : {}),
    }) }), 'Đã tạo ca thi ở trạng thái Nháp.');
    if (created) { form.reset(); setActiveTab('sessions'); }
  }

  async function createProctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const created = await perform(() => request('/api/v1/users', { method: 'POST', body: JSON.stringify({
      fullName: data.get('fullName'), email: data.get('email'), password: data.get('password'),
    }) }), 'Đã tạo tài khoản giám thị.');
    if (created) form.reset();
  }

  function saveStudent(id: string | null, changes: StudentChanges) {
    return perform(
      () => request(id ? `/api/v1/students/${id}` : '/api/v1/students', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(changes),
      }),
      id ? 'Đã lưu tài khoản sinh viên.' : 'Đã tạo tài khoản sinh viên.',
    );
  }

  function setStudentActive(student: Student, isActive: boolean) {
    return perform(
      () => request(`/api/v1/students/${student.id}`, isActive
        ? { method: 'PATCH', body: JSON.stringify({ isActive }) }
        : { method: 'DELETE' }),
      isActive ? 'Đã kích hoạt lại tài khoản sinh viên.' : 'Đã vô hiệu hóa tài khoản sinh viên.',
    );
  }

  async function addCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const studentId = String(data.get('studentId') || '');
    const student = availableStudents.find((item) => item.id === studentId);
    if (!student?.username) {
      setNotice('');
      setError('Vui lòng chọn sinh viên từ danh sách.');
      return;
    }
    const added = await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates`, { method: 'POST', body: JSON.stringify({
      candidateRef: student.username, studentId, fullName: student.fullName,
    }) }), 'Đã thêm thí sinh.');
    if (added) {
      form.reset();
      setCandidateStudentId('');
      setCandidatePage(Math.ceil((selected.candidates.length + 1) / candidatePageSize));
    }
  }

  async function assignProctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const userId = String(data.get('userId') || '');
    if (!userId) {
      setError('Vui lòng chọn giám thị.');
      return;
    }
    const assigned = await perform(() => request(`/api/v1/exam-sessions/${selected.id}/proctors`, { method: 'POST', body: JSON.stringify({ userId }) }), 'Đã phân công giám thị.');
    if (assigned) {
      form.reset();
      setAssignedProctorId('');
    }
  }

  async function updateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, FormDataEntryValue | null> = {
      ...Object.fromEntries(data.entries()),
      formSourceId: String(data.get('formSourceId') ?? '').trim() || null,
    };
    body.startsAt = new Date(String(body.startsAt)).toISOString();
    body.endsAt = new Date(String(body.endsAt)).toISOString();
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}`, { method: 'PATCH', body: JSON.stringify(body) }), 'Đã lưu thông tin ca thi.');
  }

  async function importExamPackage() {
    if (!selected?.formSourceId) {
      setError('Vui lòng nhập và lưu formSourceId trước khi tải đề.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const { importedExam } = await request<{ importedExam: { revisionNo: number; checksum: string } }>(
        `/api/v1/exam-sessions/${selected.id}/exam-package/import`, { method: 'POST' },
      );
      setNotice(`Đã tải và ghim đề revision ${importedExam.revisionNo} (${importedExam.checksum.slice(0, 12)}…).`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải đề từ kho đề.');
    } finally { setBusy(false); }
  }

  async function removeProctor(userId: string) {
    if (!selected) return;
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/proctors/${userId}`, { method: 'DELETE' }), 'Đã bỏ phân công giám thị.');
  }

  async function updateStatus(status: string) {
    if (!selected) return;
    const path = status === 'SCHEDULED' || status === 'CANCELLED'
      ? `/api/v1/exam-sessions/${selected.id}`
      : `/api/v1/exam-sessions/${selected.id}/status`;
    await perform(() => request(path, { method: 'PATCH', body: JSON.stringify({ status }) }), `Đã cập nhật: ${statusLabel[status]}.`);
  }

  async function removeCandidate(candidateId: string) {
    if (!selected) return;
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}`, { method: 'DELETE' }), 'Đã xóa thí sinh khỏi ca thi.');
  }

  if (loading && !user) return <main className="center-state">Đang kiểm tra phiên đăng nhập…</main>;
  if (!user) return <main className="center-state"><p>{error || 'Đang chuyển đến trang đăng nhập…'}</p><a href="/login">Mở đăng nhập</a></main>;

  const tabMeta: Record<WorkspaceTab, { label: string; description: string }> = {
    overview: { label: 'Tổng quan', description: 'Tóm tắt tình hình các ca thi.' },
    sessions: { label: 'Ca thi', description: 'Theo dõi lịch, roster và tiến độ từng ca.' },
    'create-session': { label: 'Tạo ca thi', description: 'Lập ca thi mới và chuẩn bị thông tin ban đầu.' },
    proctors: { label: 'Giám thị', description: 'Cấp tài khoản và xem danh sách giám thị.' },
    students: { label: 'Sinh viên', description: 'Quản lý tài khoản sinh viên.' },
  };
  const navSections: WorkspaceSidebarSection[] = [
    { label: 'ĐIỀU HÀNH', items: [
      { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
      { id: 'sessions', label: 'Ca thi', icon: LuCalendarDays },
    ] },
  ];
  if (user.role === 'COUNCIL') {
    navSections.push({ label: 'QUẢN TRỊ', items: [
      { id: 'create-session', label: 'Tạo ca thi', icon: LuCalendarCheck2 },
      { id: 'proctors', label: 'Giám thị', icon: LuUserRoundPlus },
      { id: 'students', label: 'Sinh viên', icon: LuUsers },
    ] });
  }
  const scheduledSessions = sessions
    .filter((item) => item.status === 'SCHEDULED')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 5);
  const inProgressCount = sessions.filter((item) => item.status === 'IN_PROGRESS').length;
  const candidateCount = sessions.reduce((count, item) => count + item.candidates.length, 0);
  const activeTabMeta = tabMeta[activeTab];
  const activeGroup = activeTab === 'overview' || activeTab === 'sessions' ? 'Điều hành' : 'Quản trị';

  return (
    <main className="app-shell">
      <WorkspaceSidebar
        activeTab={activeTab}
        sections={navSections}
        user={user}
        onNavigate={(tab) => { setActiveTab(tab); if (tab === 'sessions') setSessionDetailOpen(false); }}
        onLogout={() => void logout()}
      />
      <section className="workspace">
        <header className="topbar">
          <div><span className="crumb">{activeGroup}</span><span className="crumb-sep">/</span><strong>{activeTabMeta.label}</strong></div>
          <div className="top-actions">
            <span className="role-chip">{user.role === 'COUNCIL' ? 'HỘI ĐỒNG' : 'GIÁM THỊ'}</span>
            <button className="button secondary compact icon-action" type="button" aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu" onClick={() => void load()}>
              <LuRefreshCw aria-hidden="true" focusable="false" /><span>Làm mới</span>
            </button>
          </div>
        </header>
        {error || notice ? <div className="toast-stack">
          {error ? <div className="toast error" role="alert">
            <span className="toast-icon"><LuCircleX aria-hidden="true" /></span>
            <span className="toast-content"><strong>Có lỗi xảy ra</strong><span>{error}</span></span>
            <button className="toast-close" type="button" aria-label="Đóng thông báo lỗi" onClick={() => setError('')}><LuX aria-hidden="true" /></button>
          </div> : null}
          {notice ? <div className="toast success" role="status">
            <span className="toast-icon"><LuCheck aria-hidden="true" /></span>
            <span className="toast-content"><strong>Thao tác thành công</strong><span>{notice}</span></span>
            <button className="toast-close" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}><LuX aria-hidden="true" /></button>
          </div> : null}
        </div> : null}
        <div className="content">
          {activeTab === 'overview' ? (
            <>
              <section className="page-heading">
                <div><p className="eyebrow">TRUNG TÂM ĐIỀU HÀNH</p><h1>Tổng quan</h1><p className="muted">{tabMeta.overview.description}</p></div>
              </section>
              <section className="stat-grid" aria-label="Tổng hợp ca thi">
                <article className="stat-card"><span className="stat-icon"><LuCalendarDays aria-hidden="true" /></span><div className="stat-copy"><span>Tổng số ca</span><strong>{sessions.length}</strong></div></article>
                <article className="stat-card"><span className="stat-icon"><LuCalendarClock aria-hidden="true" /></span><div className="stat-copy"><span>Đã lên lịch</span><strong>{sessions.filter((item) => item.status === 'SCHEDULED').length}</strong></div></article>
                <article className="stat-card"><span className="stat-icon"><LuPlay aria-hidden="true" /></span><div className="stat-copy"><span>Đang diễn ra</span><strong>{inProgressCount}</strong></div></article>
                <article className="stat-card"><span className="stat-icon"><LuUsers aria-hidden="true" /></span><div className="stat-copy"><span>Thí sinh</span><strong>{candidateCount}</strong></div></article>
              </section>
              <section className="panel overview-panel">
                <div className="section-heading overview-heading">
                  <div><h2>Ca thi sắp tới</h2><p className="muted">Các ca đã được lên lịch gần nhất.</p></div>
                  <button className="button secondary inline-action" type="button" onClick={() => setActiveTab('sessions')}>Tất cả ca <LuArrowRight aria-hidden="true" /></button>
                </div>
                {scheduledSessions.length ? <div className="overview-session-list">{scheduledSessions.map((item) => (
                  <button className="overview-session-row" key={item.id} type="button" onClick={() => { setSelectedId(item.id); setSessionDetailOpen(true); setActiveTab('sessions'); }}>
                    <span className="overview-session-icon"><LuCalendarDays aria-hidden="true" /></span>
                    <span className="overview-session-copy"><strong>{item.name}</strong><small>{item.code} · {item.subject} · {dateLabel(item.startsAt)}</small></span>
                    <span className="overview-session-exam-code"><LuHash aria-hidden="true" />{item.examCode || 'Chưa có mã đề'}</span>
                    <span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span>
                    <LuArrowRight className="overview-session-arrow" aria-hidden="true" />
                  </button>
                ))}</div> : <div className="empty-state overview-empty"><LuCalendarDays aria-hidden="true" /><strong>Chưa có ca thi sắp tới</strong><p>{user.role === 'COUNCIL' ? 'Tạo ca thi mới để bắt đầu xếp lịch.' : 'Các ca được phân công sẽ hiển thị tại đây.'}</p>{user.role === 'COUNCIL' ? <button className="button primary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</div>}
              </section>
            </>
          ) : null}

          {activeTab === 'sessions' ? (
            <>
              <section className="page-heading session-page-heading">
                <div><p className="eyebrow">ĐIỀU HÀNH KỲ THI</p><h1>{sessionDetailOpen ? 'Chi tiết ca thi' : 'Ca thi'}</h1><p className="muted">{sessionDetailOpen && selected ? `${selected.name} · ${selected.code} · ${selected.subject}` : tabMeta.sessions.description}</p></div>
                <div className="heading-actions">{sessionDetailOpen ? <button className="button secondary" type="button" onClick={() => setSessionDetailOpen(false)}><LuArrowLeft aria-hidden="true" />Quay lại danh sách</button> : <><div className="heading-count"><strong>{sessions.length}</strong><span>ca thi</span></div>{user.role === 'COUNCIL' ? <button className="button primary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</>}</div>
              </section>
              {!sessionDetailOpen ? <>
              <div className="section-heading session-section-heading"><div><h2>Danh sách ca</h2><p className="muted">Chọn mã ca để mở chi tiết và thao tác.</p></div><div className="session-heading-tools"><div className="status-legend"><span><i className="dot green" /> Đã lên lịch</span><span><i className="dot amber" /> Đang thi</span></div></div></div>
              <div className="session-layout list-only table-view">
                <section className="panel session-list" aria-label="Danh sách ca thi">
                  {sessions.length ? <><div className="session-table-scroll"><table className="session-table"><thead><tr><th>Mã ca</th><th>Tên kỳ thi</th><th>Môn thi</th><th>Mã đề</th><th>Bắt đầu</th><th>Thí sinh</th><th>Trạng thái</th></tr></thead><tbody>{visibleSessions.map((item) => <tr key={item.id} className={selected?.id === item.id ? 'selected' : ''}>
                    <td><button className="session-table-select" type="button" aria-pressed={selected?.id === item.id} onClick={() => { setSelectedId(item.id); setSessionDetailOpen(true); }}>{item.code}</button></td>
                    <td className="session-table-name">{item.name}</td><td>{item.subject}</td><td>{item.examCode || <span className="table-muted">Chưa có mã đề</span>}</td><td>{dateLabel(item.startsAt)}</td><td>{item.candidates.length}</td><td><span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span></td>
                  </tr>)}</tbody></table></div><div className="session-table-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleSession}–{lastVisibleSession}</strong> trong <strong>{sessions.length}</strong> ca</span>
                    <div className="session-pagination-controls"><button type="button" disabled={currentSessionPage <= 1} aria-label="Trang trước" onClick={() => setSessionPage(currentSessionPage - 1)}>Trước</button><span>Trang <strong>{currentSessionPage}</strong> / {sessionPageCount}</span><button type="button" disabled={currentSessionPage >= sessionPageCount} aria-label="Trang sau" onClick={() => setSessionPage(currentSessionPage + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số ca mỗi trang" value={String(sessionPageSize)} onChange={(value) => { setSessionPageSize(Number(value)); setSessionPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                  </div></> : <div className="empty-state"><LuCalendarDays aria-hidden="true" /><strong>Chưa có ca thi</strong><p>{user.role === 'COUNCIL' ? 'Tạo ca thi đầu tiên để bắt đầu quản lý.' : 'Hội đồng chưa phân công ca cho bạn.'}</p>{user.role === 'COUNCIL' ? <button className="button primary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</div>}
                </section>
              </div>
              </> : null}
                {sessionDetailOpen && selected ? <section key={`session-detail-${selected.id}`} className="panel detail-panel" aria-label={`Chi tiết ca ${selected.code}`}>
                  <div className="detail-head"><div><span className="eyebrow">CHI TIẾT CA THI</span><h2>{selected.name}</h2><p className="muted">{selected.code} · {selected.subject}</p></div><div className="detail-head-side">
                    <div className={`detail-status-card ${selected.status.toLowerCase()}`} aria-label={`Trạng thái: ${statusLabel[selected.status] ?? selected.status}`}><span className="detail-status-indicator" /><span><small>TRẠNG THÁI</small><strong>{statusLabel[selected.status] ?? selected.status}</strong></span></div>
                  </div></div>
                  <div className="detail-tabs" role="tablist" aria-label="Thông tin ca thi">
                    <button id="detail-tab-config" className={detailTab === 'config' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'config'} aria-controls="detail-panel-config" onClick={() => setDetailTab('config')}>Cấu hình ca thi</button>
                    <button id="detail-tab-students" className={detailTab === 'students' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'students'} aria-controls="detail-panel-students" onClick={() => setDetailTab('students')}>Sinh viên<span className="detail-tab-count">{selected.candidates.length}</span></button>
                    <button id="detail-tab-proctors" className={detailTab === 'proctors' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'proctors'} aria-controls="detail-panel-proctors" onClick={() => setDetailTab('proctors')}>Giám thị<span className="detail-tab-count">{selected.proctors.length}</span></button>
                  </div>
                  {detailTab === 'config' ? <div id="detail-panel-config" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-config">
                  <div className="detail-facts"><div><small>THỜI GIAN</small><strong>{dateLabel(selected.startsAt)}</strong><span>đến {new Date(selected.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div><div><small>MÃ ĐỀ</small><strong><LuHash aria-hidden="true" />{selected.examCode || 'Chưa có mã đề'}</strong></div><div className="detail-facts-actions">
                    {user.role === 'COUNCIL' && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <>
                      {selected.status === 'DRAFT' ? <button className="button primary" disabled={busy} onClick={() => void updateStatus('SCHEDULED')}>Đưa lên lịch</button> : <button className="button primary" disabled={busy} onClick={() => void updateStatus('IN_PROGRESS')}><LuPlay aria-hidden="true" />Bắt đầu ca</button>}
                      <button className="button danger-quiet" disabled={busy} onClick={() => void updateStatus('CANCELLED')}><LuCircleX aria-hidden="true" />Hủy ca</button>
                    </> : null}
                    {selected.status === 'IN_PROGRESS' ? <button className="button primary" disabled={busy} onClick={() => void updateStatus('COMPLETED')}><LuCheck aria-hidden="true" />Kết thúc ca</button> : null}
                  </div></div>
                  {user.role === 'COUNCIL' ? <div className="exam-import-panel">
                    <div className="exam-import-copy"><strong>Đề thi đã nạp</strong>{selected.examRevisionNo ? <span>Revision {selected.examRevisionNo} · {selected.examChecksum?.slice(0, 12)}… · {selected.examImportedAt ? dateLabel(selected.examImportedAt) : ''}</span> : <span>{selected.formSourceId ? 'Chưa tải đề từ kho.' : 'Nhập ID nguồn đề rồi lưu để bắt đầu nạp.'}</span>}</div>
                    <div className="exam-import-actions">
                      {selected.examRevisionNo ? <Link className="button secondary" href={`/sessions/${selected.id}/exam`}><LuEye aria-hidden="true" />Xem đề đã nạp</Link> : null}
                      {selected.status === 'DRAFT' || selected.status === 'SCHEDULED' ? <button className="button secondary" type="button" disabled={busy || !selected.formSourceId} onClick={() => void importExamPackage()}><LuDownload aria-hidden="true" />{selected.examRevisionNo ? 'Tải bản duyệt mới' : 'Tải đề từ kho'}</button> : <span className="exam-import-locked">Ca đã bắt đầu</span>}
                    </div>
                  </div> : null}
                  {user.role === 'COUNCIL' && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <form key={selected.id} className="form-grid edit-form" onSubmit={(event) => void updateSession(event)}>
                    <div className="edit-form-heading"><span><LuCalendarCheck2 aria-hidden="true" /></span><div><strong>Thông tin cấu hình</strong><small>Cập nhật thông tin và thời gian của ca thi.</small></div></div>
                    <div className="edit-form-fields">
                      <label>Mã ca<input name="code" required defaultValue={selected.code} /></label><label>Tên kỳ thi<input name="name" required defaultValue={selected.name} /></label>
                      <label>Môn thi<input name="subject" required defaultValue={selected.subject} /></label><label>Mã đề<input name="examCode" required defaultValue={selected.examCode ?? ''} placeholder="VD: SPEAKING-A" /></label><label>ID nguồn đề (UUID)<input name="formSourceId" defaultValue={selected.formSourceId ?? ''} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" maxLength={36} /></label>
                      <label>Bắt đầu<input name="startsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.startsAt))} /></label><label>Kết thúc<input name="endsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.endsAt))} /></label>
                    </div>
                    <div className="form-end"><button className="button secondary" disabled={busy}>Lưu thay đổi</button></div>
                  </form> : null}

                  </div> : null}
                  {detailTab === 'students' || detailTab === 'proctors' ? <div className="detail-participants detail-participants-single">
                  {detailTab === 'students' ? <section className="participant-section candidate-section">
                  <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon"><LuUsers aria-hidden="true" /></span><div><h3>Thí sinh</h3><span>Danh sách dự thi của ca</span></div></div><span className="participant-count">{selected.candidates.length} sinh viên</span></div>
                  <div className="candidate-management-card">
                  {canEditRoster ? (
                    <form key={`roster-add-${selected.id}`} className="form-grid roster-form" onSubmit={(event) => void addCandidate(event)}>
                      <div className="roster-student-field"><StudentCombobox students={availableStudents} value={candidateStudentId} onChange={setCandidateStudentId} /></div>
                      <div className="form-end"><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Thêm thí sinh</button></div>
                    </form>
                  ) : null}
                  {selected.candidates.length ? <><div className="candidate-table-wrap"><table className="candidate-table"><thead><tr><th>STT</th><th>Sinh viên</th>{canEditRoster ? <th className="candidate-table-actions-heading">Thao tác</th> : null}</tr></thead><tbody>{visibleCandidates.map((candidate, index) => {
                    const linkedStudent = candidate.studentId ? studentById.get(candidate.studentId) : undefined;
                    return <tr key={candidate.id}>
                      <td className="candidate-table-index">{String((currentCandidatePage - 1) * candidatePageSize + index + 1).padStart(2, '0')}</td>
                      <td><div className="candidate-table-student"><span className="candidate-table-avatar">{candidate.fullName.trim().slice(0, 1).toUpperCase()}</span><span className="candidate-table-identity"><strong>{candidate.fullName}</strong><small>{candidate.studentId ? linkedStudent?.username ?? candidate.candidateRef : candidate.candidateRef}</small></span></div></td>
                      {canEditRoster ? <td className="candidate-table-actions"><button className="candidate-remove" type="button" disabled={busy} aria-label={`Xóa ${candidate.fullName} khỏi ca thi`} title="Xóa khỏi ca thi" onClick={() => void removeCandidate(candidate.id)}><LuTrash2 aria-hidden="true" /></button></td> : null}
                    </tr>;
                  })}</tbody></table></div><div className="session-table-pagination candidate-table-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleCandidate}–{lastVisibleCandidate}</strong> trong <strong>{detailCandidateCount}</strong> sinh viên</span>
                    <div className="session-pagination-controls"><button type="button" disabled={currentCandidatePage <= 1} aria-label="Trang trước" onClick={() => setCandidatePage(currentCandidatePage - 1)}>Trước</button><span>Trang <strong>{currentCandidatePage}</strong> / {candidatePageCount}</span><button type="button" disabled={currentCandidatePage >= candidatePageCount} aria-label="Trang sau" onClick={() => setCandidatePage(currentCandidatePage + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(candidatePageSize)} onChange={(value) => { setCandidatePageSize(Number(value)); setCandidatePage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                  </div></> : <div className="participant-empty"><LuUsers aria-hidden="true" /><span>Chưa có thí sinh trong ca này</span><small>Chọn sinh viên ở phía trên để bắt đầu thêm vào danh sách.</small></div>}
                  </div>
                  </section> : null}
                  {detailTab === 'proctors' ? <section className="participant-section proctor-section">
                    <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon proctor"><LuUserCheck aria-hidden="true" /></span><div><h3>Giám thị</h3><span>Nhân sự được phân công vào ca</span></div></div><span className="participant-count">{selected.proctors.length} giám thị</span></div>
                    {user.role === 'COUNCIL' && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') && availableProctors.length ? <form className="inline-form assign-form" onSubmit={(event) => void assignProctor(event)}><DropdownSelect className="assign-form-dropdown" name="userId" required value={assignedProctorId} onChange={setAssignedProctorId} options={availableProctors.map((proctor) => ({ value: proctor.id, label: proctor.fullName, secondaryLabel: proctor.email, searchText: `${proctor.fullName} ${proctor.email}` }))} placeholder="Chọn giám thị" ariaLabel="Chọn giám thị" searchable searchPlaceholder="Tìm giám thị..." /><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Phân công</button></form> : null}
                    {selected.proctors.length ? <div className="proctor-list">{selected.proctors.map((proctor) => <div className="proctor-chip" key={proctor.id}><span className="avatar small">{proctor.fullName.slice(0, 1)}</span><span><strong>{proctor.fullName}</strong><small>{proctor.email}</small></span>{user.role === 'COUNCIL' && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <button className="remove-assignment" type="button" aria-label={`Bỏ phân công ${proctor.fullName}`} onClick={() => void removeProctor(proctor.id)}><LuX aria-hidden="true" /></button> : null}</div>)}</div> : <div className="participant-empty"><LuUserCheck aria-hidden="true" /><span>Chưa phân công giám thị</span><small>Giám thị được phân công sẽ hiển thị tại đây.</small></div>}
                  </section> : null}
                  </div> : null}
                </section> : null}
            </>
          ) : null}

          {activeTab === 'create-session' && user.role === 'COUNCIL' ? (
            <>
              <section className="page-heading"><div><p className="eyebrow">QUẢN TRỊ KỲ THI</p><h1>Tạo ca thi</h1><p className="muted">{tabMeta['create-session'].description}</p></div></section>
              <section className="panel create-panel">
                <div className="panel-title"><div className="section-icon"><LuCalendarCheck2 aria-hidden="true" /></div><div><h2>Thông tin ca thi</h2><p className="muted">Ca mới được lưu ở trạng thái Nháp.</p></div></div>
                <form className="form-grid session-form" onSubmit={(event) => void createSession(event)}>
                  <label>Mã ca<input name="code" required minLength={2} placeholder="VD: speaking-01" /></label>
                  <label>Tên kỳ thi<input name="name" required minLength={2} placeholder="Kỳ thi học kỳ 1" /></label>
                  <label>Môn thi<input name="subject" required placeholder="Tiếng Anh" /></label>
                  <label>Mã đề<input name="examCode" required placeholder="VD: SPEAKING-A" /></label><label>ID nguồn đề (UUID)<input name="formSourceId" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" maxLength={36} /></label>
                  <label>Bắt đầu<input name="startsAt" type="datetime-local" required defaultValue={localDateTime(new Date(Date.now() + 86400000))} /></label>
                  <label>Kết thúc<input name="endsAt" type="datetime-local" required defaultValue={localDateTime(new Date(Date.now() + 90000000))} /></label>
                  <div className="form-end"><button className="button primary" disabled={busy}><LuPlus aria-hidden="true" />Tạo ca thi</button></div>
                </form>
              </section>
            </>
          ) : null}

          {activeTab === 'students' && user.role === 'COUNCIL' ? (
            <StudentDirectory students={students} busy={busy} onSave={saveStudent} onSetActive={setStudentActive} />
          ) : null}

          {activeTab === 'proctors' && user.role === 'COUNCIL' ? (
            <>
              <section className="page-heading"><div><p className="eyebrow">QUẢN TRỊ TÀI KHOẢN</p><h1>Giám thị</h1><p className="muted">{tabMeta.proctors.description}</p></div><div className="heading-count"><strong>{proctors.length}</strong><span>giám thị</span></div></section>
              <section className="panel create-panel proctor-create">
                <div className="panel-title"><div className="section-icon blue"><LuUserRoundPlus aria-hidden="true" /></div><div><h2>Cấp tài khoản giám thị</h2><p className="muted">Mật khẩu tối thiểu 12 ký tự; không bắt buộc đổi khi đăng nhập.</p></div></div>
                <form className="form-grid user-form" onSubmit={(event) => void createProctor(event)}>
                  <label>Họ và tên<input name="fullName" required minLength={2} placeholder="Nguyễn Văn A" /></label>
                  <label>Email<input name="email" type="email" required placeholder="giamthi@donvi.edu.vn" /></label>
                  <label>Mật khẩu tạm<input name="password" type="password" required minLength={12} autoComplete="new-password" placeholder="Ít nhất 12 ký tự" /></label>
                  <div className="form-end"><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Tạo tài khoản</button></div>
                </form>
              </section>
              <section className="panel directory-panel">
                <div className="section-heading directory-heading"><div><h2>Danh sách giám thị</h2><p className="muted">Tài khoản hiện có để phân công vào ca thi.</p></div><span className="directory-count">{proctors.length} tài khoản</span></div>
                {proctors.length ? <div className="directory-list">{proctors.map((proctor) => (
                  <div className="directory-row" key={proctor.id}><span className="avatar" aria-hidden="true">{proctor.fullName.slice(0, 1)}</span><span className="directory-person"><strong>{proctor.fullName}</strong></span><small className="directory-email">{proctor.email}</small><span className="directory-role">Giám thị</span></div>
                ))}</div> : <div className="empty-state directory-empty"><LuUsers aria-hidden="true" /><strong>Chưa có tài khoản giám thị</strong><p>Tạo tài khoản ở biểu mẫu phía trên để bắt đầu phân công.</p></div>}
              </section>
            </>
          ) : null}
        </div>
      </section>
    </main>
  );
}
