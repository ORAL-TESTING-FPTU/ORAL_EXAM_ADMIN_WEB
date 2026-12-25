'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { LuArrowLeft, LuBookOpen, LuCalendarCheck2, LuCalendarDays, LuLayoutDashboard, LuRefreshCw, LuUserRoundPlus, LuUsers } from 'react-icons/lu';
import ExamPackagePreview, { type ExamPackagePreviewData, type ImportedExamMetadata } from '@/components/ExamPackagePreview';
import WorkspaceSidebar, { type WorkspaceSidebarSection, type WorkspaceTab } from '@/components/WorkspaceSidebar';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
type PackageResponse = { exam: ExamPackagePreviewData; importedExam: ImportedExamMetadata };
type User = { id: string; email: string; fullName: string; role: 'ADMIN' | 'COUNCIL' | 'PROCTOR' };

export default function ExamPackagePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<PackageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadPackage() {
      try {
        const authResponse = await fetch(`${API}/api/v1/auth/me`, {
          credentials: 'include', cache: 'no-store', signal: controller.signal,
        });
        if (authResponse.status === 401) {
          window.location.assign('/login');
          return;
        }
        const authBody = await authResponse.json().catch(() => ({}));
        if (!authResponse.ok || !authBody.user) throw new Error('Không xác định được tài khoản đăng nhập.');
        if (authBody.user.role === 'STUDENT') {
          window.location.assign('/login');
          return;
        }
        if (authBody.user.role === 'PROCTOR') {
          setError('Chỉ Hội đồng thi hoặc Quản trị viên được xem đề đã nạp của ca thi.');
          return;
        }
        setUser(authBody.user as User);

        const response = await fetch(`${API}/api/v1/exam-sessions/${encodeURIComponent(sessionId)}/exam-package`, {
          credentials: 'include', cache: 'no-store', signal: controller.signal,
        });
        if (response.status === 401) {
          window.location.assign('/login');
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || 'Không tải được đề đã ghim trong ca thi.');
        setData(body as PackageResponse);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được đề đã ghim trong ca thi.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadPackage();
    return () => controller.abort();
  }, [sessionId]);

  const navSections: WorkspaceSidebarSection[] = [
    { label: 'ĐIỀU HÀNH', items: [
      { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
      { id: 'sessions', label: 'Ca thi', icon: LuCalendarDays },
    ] },
  ];
  if (user?.role === 'COUNCIL' || user?.role === 'ADMIN') navSections.push({ label: 'HỘI ĐỒNG', items: [
    { id: 'create-session', label: 'Tạo ca thi', icon: LuCalendarCheck2 },
    { id: 'students', label: 'Sinh viên', icon: LuUsers },
  ] });
  if (user?.role === 'ADMIN') navSections.push({ label: 'QUẢN TRỊ HỆ THỐNG', items: [
    { id: 'proctors', label: 'Tài khoản nhân sự', icon: LuUserRoundPlus },
  ] });

  async function logout() {
    try {
      await fetch(`${API}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' });
    } finally {
      window.location.assign('/login');
    }
  }

  function returnToSession() {
    router.push(`/?tab=sessions&sessionId=${encodeURIComponent(sessionId)}`);
  }

  return (
    <main className="app-shell">
      {user ? <WorkspaceSidebar
        activeTab="sessions"
        sections={navSections}
        user={user}
        onNavigate={(tab: WorkspaceTab) => { if (tab === 'sessions') returnToSession(); else router.push(`/?tab=${tab}`); }}
        onLogout={() => void logout()}
      /> : null}
      <section className="workspace">
        <header className="topbar">
          <div><span className="crumb">Điều hành</span><span className="crumb-sep">/</span><strong>Ca thi</strong><span className="crumb-sep">/</span><strong>Xem đề</strong></div>
          <div className="top-actions">
            <button className="button secondary compact icon-action" type="button" aria-label="Làm mới" title="Làm mới" onClick={() => window.location.reload()}><LuRefreshCw aria-hidden="true" /><span>Làm mới</span></button>
          </div>
        </header>
        <div className="content">
          <button className="exam-review-back button secondary" type="button" onClick={returnToSession}><LuArrowLeft aria-hidden="true" />Quay lại ca thi</button>
          {loading ? <div className="exam-review-state"><span className="exam-review-icon"><LuBookOpen aria-hidden="true" /></span><strong>Đang tải đề thi…</strong><p>Đang lấy bản đề đã ghim trong ca.</p></div> : null}
          {!loading && error ? <div className="exam-review-state is-error"><strong>Không mở được đề thi</strong><p>{error}</p><button className="button secondary" type="button" onClick={() => window.location.reload()}>Tải lại</button></div> : null}
          {!loading && !error && data ? <ExamPackagePreview exam={data.exam} importedExam={data.importedExam} /> : null}
        </div>
      </section>
    </main>
  );
}
