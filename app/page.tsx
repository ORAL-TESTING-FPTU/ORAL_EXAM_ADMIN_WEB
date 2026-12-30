'use client';

import { useCallback, useState } from 'react';
import {
  LuArrowLeft,
  LuActivity,
  LuKeyRound,
  LuBookOpen,
  LuCalendarDays,
  LuCalendarRange,
  LuCheck,
  LuCircleX,
  LuDoorOpen,
  LuHistory,
  LuLayers,
  LuClipboardList,
  LuLayoutDashboard,
  LuMenu,
  LuScrollText,
  LuUserRoundPlus,
  LuUsers,
  LuX,
} from 'react-icons/lu';
import Image from 'next/image';
import { termViews } from '@/components/term-navigation';
import WorkspaceSidebar, { type NavigationTab, type WorkspaceSidebarSection } from '@/components/WorkspaceSidebar';
import MobileNav from '@/components/MobileNav';
import SubmissionLibrary from '@/components/SubmissionLibrary';
import RecordingOperations from '@/components/RecordingOperations';
import SystemAuditLog from '@/components/SystemAuditLog';
import TokenManager from '@/components/TokenManager';
import SystemAdminConsole from '@/components/SystemAdminConsole';
import { canOperateExams, hasPermission } from '@/utils/permissions';
import { request } from './_dashboard/api';
import { tabMeta } from './_dashboard/navigation';
import { OverviewPage } from './_dashboard/OverviewPage';
import { SessionsPage } from './_dashboard/SessionsPage';
import { ResourcesPage } from './_dashboard/ResourcesPage';
import { ExamTermsPage } from './_dashboard/ExamTermsPage';
import { StudentsPage } from './_dashboard/StudentsPage';
import { SubmissionsPage } from './_dashboard/SubmissionsPage';
import { ActivityPage } from './_dashboard/ActivityPage';
import { StaffPage } from './_dashboard/StaffPage';
import { CreateSessionDialog } from './_dashboard/CreateSessionDialog';
import { CreateStaffDialog } from './_dashboard/CreateStaffDialog';
import { CandidateDialogs } from './_dashboard/CandidateDialogs';
import { useSessionDetails } from './_dashboard/useSessionDetails';
import { useCreateSession } from './_dashboard/useCreateSession';
import { useActivity } from './_dashboard/useActivity';
import { useStaff } from './_dashboard/useStaff';
import { useDashboard } from './_dashboard/useDashboard';

export default function AdminDashboard() {
  const state = useDashboard();
  const details = useSessionDetails(state);
  const creation = useCreateSession(state);
  const staff = useStaff(state);
  const activity = useActivity(state);
  const {
    activeTab,
    route,
    openTerm,
    leaveTerm,
    user,
    staffCreateOpen,
    setSessionDetailOpen,
    loading,
    createOpen,
    error,
    setError,
    notice,
    setNotice,
    logout,
    workspace,
    view,
  } = state;
  const { answerCandidate, setAnswerCandidate, canViewSubmissions } = details;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  if (loading && !user) return <main className="center-state">Đang kiểm tra phiên đăng nhập…</main>;
  if (!user) return <main className="center-state">Đang chuyển đến trang đăng nhập…</main>;
  const dashboard = { ...state, user };

  const dashboardSections: WorkspaceSidebarSection[] = canOperateExams(user.role)
    ? [
        {
          label: 'ĐIỀU HÀNH',
          items: [
            { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
            { id: 'sessions', label: 'Phiên thi', icon: LuCalendarDays },
            { id: 'exam-terms', label: 'Kỳ thi', icon: LuCalendarRange },
            { id: 'subjects', label: 'Môn thi', icon: LuBookOpen },
            { id: 'rooms', label: 'Phòng thi', icon: LuDoorOpen },
            { id: 'submissions', label: 'Bài làm', icon: LuClipboardList },
          ],
        },
        {
          label: 'HỆ THỐNG',
          items: [
            { id: 'activity', label: 'Nhật ký sinh viên', icon: LuHistory },
            { id: 'recording-ops', label: 'Vận hành audio', icon: LuActivity },
          ],
        },
        ...(hasPermission(user.role, 'manageAccounts')
          ? [
              {
                label: 'QUẢN TRỊ HỆ THỐNG',
                items: [
                  { id: 'students' as const, label: 'Tài khoản sinh viên', icon: LuUsers },
                  { id: 'proctors' as const, label: 'Tài khoản nhân sự', icon: LuUserRoundPlus },
                  { id: 'api-tokens' as const, label: 'Quản lý token API', icon: LuKeyRound },
                  { id: 'system-admin' as const, label: 'Sức khỏe hệ thống', icon: LuActivity },
                  { id: 'system-logs' as const, label: 'Nhật ký hệ thống', icon: LuScrollText },
                ],
              },
            ]
          : []),
      ]
    : [
        {
          label: 'GIÁM THỊ',
          items: [
            { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
            { id: 'sessions', label: 'Phiên thi', icon: LuCalendarDays },
          ],
        },
      ];

  const navSections: WorkspaceSidebarSection[] = workspace
    ? [
        {
          label: workspace.code + ' · ' + workspace.name,
          items: [
            { id: 'overview', label: termViews.overview, icon: LuLayoutDashboard },
            { id: 'waves', label: termViews.waves, icon: LuLayers },
            { id: 'subjects', label: termViews.subjects, icon: LuBookOpen },
            { id: 'sessions', label: termViews.sessions, icon: LuCalendarDays },
          ],
        },
        { label: 'Điều hướng', items: [{ id: 'exam-terms', label: 'Tất cả kỳ thi', icon: LuArrowLeft }] },
      ]
    : dashboardSections;

  function navigate(tab: NavigationTab) {
    setMobileNavOpen(false);
    if (tab === 'exam-terms') return openTerm();
    if (workspace && (tab === 'overview' || tab === 'waves' || tab === 'subjects' || tab === 'sessions')) {
      return openTerm(workspace.id, tab);
    }
    if (tab === 'waves') return;
    leaveTerm(tab);
    if (tab === 'sessions') setSessionDetailOpen(false);
  }

  const activeTabMeta = createOpen ? tabMeta['create-session'] : tabMeta[activeTab];
  const workspaceLabel =
    view === 'waves' && workspace?.waves.some((wave) => wave.id === route?.waveId)
      ? 'Cấu hình đợt thi'
      : view
        ? termViews[view]
        : activeTabMeta.label;
  const activeGroup = createOpen
    ? 'Hội đồng'
    : activeTab === 'overview' || activeTab === 'sessions'
      ? 'Điều hành'
      : ['students', 'proctors', 'system-admin', 'api-tokens', 'system-logs'].includes(activeTab)
        ? 'Quản trị hệ thống'
        : 'Quản trị';

  return (
    <main className={view === 'overview' ? 'app-shell semester-overview' : 'app-shell'}>
      <WorkspaceSidebar
        activeTab={view ?? activeTab}
        sections={navSections}
        user={user}
        onNavigate={navigate}
        onLogout={() => void logout()}
      />
      <section className="workspace">
        <header className={`topbar${mobileNavOpen ? ' menu-open' : ''}`}>
          <div className="topbar-row">
            <Image
              src="/logo-dai-hoc-fpt.webp"
              width={1200}
              height={468}
              alt="FPT Education and FPT University"
              className="topbar-logo"
            />
            <div className="topbar-crumbs">
              <span className="crumb">{workspace?.code ?? activeGroup}</span>
              <span className="crumb-sep">/</span>
              <strong>{workspaceLabel}</strong>
            </div>
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label={mobileNavOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((value) => !value)}
            >
              {mobileNavOpen ? <LuX aria-hidden="true" /> : <LuMenu aria-hidden="true" />}
            </button>
          </div>
          <MobileNav
            open={mobileNavOpen}
            sections={navSections}
            activeTab={view ?? activeTab}
            user={user}
            onNavigate={navigate}
            onClose={closeMobileNav}
            onLogout={() => void logout()}
          />
        </header>
        {error || notice ? (
          <div className="toast-stack">
            {error ? (
              <div className="toast error" role="alert">
                <span className="toast-icon">
                  <LuCircleX aria-hidden="true" />
                </span>
                <span className="toast-content">
                  <strong>Có lỗi xảy ra</strong>
                  <span>{error}</span>
                </span>
                <button
                  className="toast-close"
                  type="button"
                  aria-label="Đóng thông báo lỗi"
                  onClick={() => setError('')}
                >
                  <LuX aria-hidden="true" />
                </button>
              </div>
            ) : null}
            {notice ? (
              <div className="toast success" role="status">
                <span className="toast-icon">
                  <LuCheck aria-hidden="true" />
                </span>
                <span className="toast-content">
                  <strong>Thao tác thành công</strong>
                  <span>{notice}</span>
                </span>
                <button className="toast-close" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}>
                  <LuX aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="content">
          <div key={activeTab} className="workspace-tab-content">
            {activeTab === 'overview' ? <OverviewPage dashboard={dashboard} creation={creation} /> : null}

            {activeTab === 'sessions' ? (
              <SessionsPage dashboard={dashboard} creation={creation} details={details} />
            ) : null}

            {(activeTab === 'subjects' || activeTab === 'rooms') && canOperateExams(user.role) && (
              <ResourcesPage dashboard={dashboard} />
            )}

            {activeTab === 'exam-terms' && canOperateExams(user.role) ? (
              <ExamTermsPage dashboard={dashboard} creation={creation} />
            ) : null}

            {activeTab === 'students' && hasPermission(user.role, 'manageAccounts') ? (
              <StudentsPage dashboard={dashboard} />
            ) : null}

            {activeTab === 'submissions' && canOperateExams(user.role) ? (
              <SubmissionsPage dashboard={dashboard} />
            ) : null}

            {activeTab === 'activity' && canOperateExams(user.role) ? (
              <ActivityPage dashboard={dashboard} activity={activity} />
            ) : null}

            {activeTab === 'system-logs' && hasPermission(user.role, 'viewAuditLog') ? <SystemAuditLog /> : null}

            {activeTab === 'recording-ops' && hasPermission(user.role, 'operateRecordings') ? (
              <RecordingOperations />
            ) : null}

            {activeTab === 'api-tokens' && user.role === 'ADMIN' ? <TokenManager api={request} /> : null}
            {activeTab === 'system-admin' && hasPermission(user.role, 'viewSystemHealth') ? (
              <SystemAdminConsole />
            ) : null}

            {activeTab === 'proctors' && hasPermission(user.role, 'manageAccounts') ? (
              <StaffPage dashboard={dashboard} staff={staff} />
            ) : null}
          </div>
        </div>
        <CandidateDialogs dashboard={dashboard} details={details} />
        {createOpen && canOperateExams(user.role) ? (
          <CreateSessionDialog dashboard={dashboard} creation={creation} />
        ) : null}
        {staffCreateOpen && hasPermission(user.role, 'manageAccounts') ? (
          <CreateStaffDialog dashboard={dashboard} staff={staff} />
        ) : null}
      </section>
      {answerCandidate && canViewSubmissions ? (
        <SubmissionLibrary
          sessions={[]}
          candidateView={answerCandidate}
          canManageParticipation={canOperateExams(user?.role)}
          onClose={() => setAnswerCandidate(null)}
        />
      ) : null}
    </main>
  );
}
