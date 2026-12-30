import { useCallback, useEffect, useState } from 'react';
import { useTermNavigation } from '@/components/term-navigation';
import { type WorkspaceTab } from '@/components/WorkspaceSidebar';
import { type Student } from '@/components/StudentDirectory';
import { type ExamTerm } from '@/components/exam-calendar';
import { canOperateExams, hasPermission } from '@/utils/permissions';
import { type User, type Session, type Proctor } from './models';
import { request } from './api';
import { useSessionBrowser } from './SessionBrowser';

export function useDashboard() {
  const sessionControls = useSessionBrowser();
  const { setSessionPage } = sessionControls;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const { route, openTerm, leaveTerm } = useTermNavigation(setActiveTab);
  const [mockMode, setMockMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [proctors, setProctors] = useState<Proctor[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<User[]>([]);
  const [staffCreateOpen, setStaffCreateOpen] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [termsFailed, setTermsFailed] = useState(false);
  const [sessionsFailed, setSessionsFailed] = useState(false);
  const [clientNow, setClientNow] = useState(() => Date.now());
  const [sessionDetailOpen, setSessionDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'config' | 'students' | 'proctors' | 'progress' | 'recordings' | 'logs'>(
    'config',
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState<ExamTerm[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mock') === '1') {
      setMockMode(true);
      setActiveTab('sessions');
    }
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const tab = params.get('tab');
    if (tab === 'subjects' || tab === 'rooms') {
      setActiveTab(tab);
      return;
    }
    if (navigation?.type === 'reload') return;

    const sessionIdFromUrl = params.get('sessionId');
    if (sessionIdFromUrl) {
      setActiveTab('sessions');
      setSelectedId(sessionIdFromUrl);
      setSessionDetailOpen(true);
    } else if (tab === 'create-session') {
      setActiveTab('sessions');
      setCreateOpen(true);
    } else if (
      tab &&
      [
        'overview',
        'sessions',
        'exam-terms',
        'proctors',
        'students',
        'activity',
        'api-tokens',
        'system-logs',
        'submissions',
        'recording-ops',
      ].includes(tab)
    ) {
      setActiveTab(tab as WorkspaceTab);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const { user: current } = await request<{ user: User | { role: 'STUDENT' } }>('/api/v1/auth/me');
      if (current.role === 'STUDENT') {
        window.location.replace('/login');
        return;
      }
      setUser(current);
      setError('');
      const canOperate = canOperateExams(current.role);
      if (!canOperate) setActiveTab((tab) => (['exam-terms', 'subjects', 'rooms'].includes(tab) ? 'overview' : tab));
      const [sessionResult, proctorResult, studentResult, accountResult, termResult] = await Promise.allSettled([
        request<{ sessions: Session[] }>('/api/v1/exam-sessions'),
        canOperate ? request<{ users: Proctor[] }>('/api/v1/users') : Promise.resolve({ users: [] }),
        canOperate ? request<{ students: Student[] }>('/api/v1/students') : Promise.resolve({ students: [] }),
        hasPermission(current.role, 'manageAccounts')
          ? request<{ accounts: User[] }>('/api/v1/admin/accounts')
          : Promise.resolve({ accounts: [] }),
        canOperate ? request<{ terms: ExamTerm[] }>('/api/v1/exam-terms') : Promise.resolve({ terms: [] }),
      ]);
      setTermsFailed(termResult.status === 'rejected');
      setSessionsFailed(sessionResult.status === 'rejected');
      if (sessionResult.status === 'fulfilled') setSessions(sessionResult.value.sessions);
      if (proctorResult.status === 'fulfilled') setProctors(proctorResult.value.users);
      if (studentResult.status === 'fulfilled') setStudents(studentResult.value.students);
      if (accountResult.status === 'fulfilled') setStaffAccounts(accountResult.value.accounts);
      if (termResult.status === 'fulfilled') setTerms(termResult.value.terms);
      for (const result of [sessionResult, proctorResult, studentResult, accountResult, termResult]) {
        if (result.status === 'rejected') throw result.reason;
      }
    } catch (cause) {
      if (!(cause instanceof Error && cause.message === 'Phiên đăng nhập đã hết hạn.'))
        setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!createOpen && !staffCreateOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        setCreateOpen(false);
        setStaffCreateOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [createOpen, staffCreateOpen, busy]);

  useEffect(() => {
    if (!user || hasPermission(user.role, 'manageAccounts') || activeTab !== 'students') return;
    setActiveTab(canOperateExams(user.role) ? 'sessions' : 'overview');
    setSessionDetailOpen(false);
  }, [activeTab, user]);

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
  useEffect(() => {
    const timer = window.setInterval(() => setClientNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  async function perform(action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      await load();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await request('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      window.location.assign('/login');
    }
  }

  function openSession(
    sessionId: string,
    nextTab: 'config' | 'students' | 'proctors' | 'progress' | 'logs' = user?.role === 'PROCTOR'
      ? 'students'
      : 'config',
  ) {
    setSelectedId(sessionId);
    setSessionDetailOpen(true);
    setActiveTab('sessions');
    setDetailTab(nextTab);
  }

  const workspace =
    activeTab === 'exam-terms' && canOperateExams(user?.role) && route
      ? terms.find((term) => term.id === route.termId)
      : undefined;
  const view = workspace && route ? route.view : null;

  return {
    sessionControls,
    setSessionPage,
    activeTab,
    setActiveTab,
    route,
    openTerm,
    leaveTerm,
    mockMode,
    user,
    sessions,
    proctors,
    staffAccounts,
    setStaffAccounts,
    staffCreateOpen,
    setStaffCreateOpen,
    students,
    termsFailed,
    sessionsFailed,
    clientNow,
    sessionDetailOpen,
    setSessionDetailOpen,
    detailTab,
    setDetailTab,
    loading,
    busy,
    setBusy,
    terms,
    createOpen,
    setCreateOpen,
    error,
    setError,
    notice,
    setNotice,
    load,
    selected,
    perform,
    logout,
    openSession,
    workspace,
    view,
  };
}

export type DashboardState = ReturnType<typeof useDashboard>;
export type Dashboard = DashboardState & { user: User };
