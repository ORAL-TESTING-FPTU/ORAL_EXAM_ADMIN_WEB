import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { canOperateExams, hasPermission } from '@/utils/permissions';
import { type CandidateProgress, type CandidateRecordings, type MonitorFilter } from './models';
import { statusLabel } from './format';
import { API, request } from './api';
import { type DashboardState } from './useDashboard';

export function useSessionDetails(dashboard: DashboardState) {
  const {
    activeTab,
    user,
    proctors,
    students,
    clientNow,
    sessionDetailOpen,
    detailTab,
    setBusy,
    terms,
    setError,
    setNotice,
    load,
    selected,
    perform,
  } = dashboard;
  const [answerCandidate, setAnswerCandidate] = useState<{
    sessionId: string;
    candidateId: string;
    name: string;
  } | null>(null);
  const [candidateProgress, setCandidateProgress] = useState<{
    sessionId: string;
    candidates: CandidateProgress[];
    refreshedAt: string;
  } | null>(null);
  const [progressError, setProgressError] = useState('');
  const [progressConnection, setProgressConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'disconnected'>(
    'connecting',
  );
  const [progressRefreshKey, setProgressRefreshKey] = useState(0);
  const [monitorSearch, setMonitorSearch] = useState('');
  const [monitorFilter, setMonitorFilter] = useState<MonitorFilter>('all');
  const [monitorSubmissionId, setMonitorSubmissionId] = useState('');
  const [candidateRecordings, setCandidateRecordings] = useState<{
    sessionId: string;
    byCandidate: Record<string, CandidateRecordings>;
  } | null>(null);
  const [, setRecordingsError] = useState('');
  const [recordingsRefreshKey, setRecordingsRefreshKey] = useState(0);
  const recordingsDebounceRef = useRef<number | undefined>(undefined);
  const [reentryCandidate, setReentryCandidate] = useState<CandidateProgress | null>(null);
  const [reentryReason, setReentryReason] = useState('Mất kết nối hoặc sự cố bất ngờ');
  const [reentrySubmitting, setReentrySubmitting] = useState(false);
  const [lockDialog, setLockDialog] = useState<{ candidate: CandidateProgress; mode: 'lock' | 'unlock' } | null>(null);
  const [progressPage, setProgressPage] = useState(1);
  const [progressPageSize, setProgressPageSize] = useState(10);
  const [candidateStudentId, setCandidateStudentId] = useState('');
  const [assignedProctorId, setAssignedProctorId] = useState('');
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidatePageSize, setCandidatePageSize] = useState(10);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateStatusFilter, setCandidateStatusFilter] = useState<'all' | 'PENDING' | 'PRESENT' | 'ABSENT'>('all');
  const [importingExam, setImportingExam] = useState(false);
  useEffect(() => {
    if (!reentryCandidate) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !reentrySubmitting) setReentryCandidate(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reentryCandidate, reentrySubmitting]);

  const selectedUsesExamBank = Boolean(selected?.slotId && selected.subjectId);
  const selectedTerm = selected ? terms.find((item) => item.id === selected.termId) : null;
  const selectedWave = selectedTerm?.waves.find((item) => item.id === selected?.waveId) ?? null;
  const selectedScheduleValid = Boolean(
    selected &&
      selectedTerm &&
      !selectedTerm.closedAt &&
      selectedWave &&
      new Date(selected.endsAt).getTime() - new Date(selected.startsAt).getTime() >= 15 * 60_000 &&
      new Date(selected.endsAt).getTime() - new Date(selected.startsAt).getTime() <= 8 * 60 * 60_000 &&
      new Date(selected.startsAt).getTime() >= new Date(selectedTerm.startsAt).getTime() &&
      new Date(selected.endsAt).getTime() <= new Date(selectedTerm.endsAt).getTime() &&
      new Date(selected.startsAt).getTime() >= new Date(selectedWave.startsAt).getTime() &&
      new Date(selected.endsAt).getTime() <= new Date(selectedWave.endsAt).getTime(),
  );
  const selectedStartAllowed = Boolean(
    selectedScheduleValid &&
      selected &&
      clientNow >= new Date(selected.startsAt).getTime() &&
      clientNow < new Date(selected.endsAt).getTime(),
  );
  useEffect(() => {
    setCandidateStudentId('');
    setAssignedProctorId('');
    setCandidatePage(1);
    setCandidateSearch('');
    setMonitorSearch('');
    setMonitorFilter('all');
    setProgressPage(1);
    setMonitorSubmissionId('');
    setCandidateRecordings(null);
  }, [selected?.id]);
  useEffect(() => {
    setProgressPage(1);
  }, [monitorSearch, monitorFilter]);
  useEffect(() => {
    if (
      !hasPermission(user?.role, 'monitorProgress') ||
      activeTab !== 'sessions' ||
      !sessionDetailOpen ||
      !selected ||
      selected.status !== 'IN_PROGRESS' ||
      !(detailTab === 'progress' || (user?.role === 'PROCTOR' && detailTab === 'students'))
    )
      return;
    setProgressConnection('connecting');
    setProgressError('');
    const stream = new EventSource(`${API}/api/v1/exam-sessions/${selected.id}/progress/stream`, {
      withCredentials: true,
    });
    stream.onopen = () => {
      setProgressConnection('live');
      setProgressError('');
    };
    stream.addEventListener('progress', (event) => {
      const result = JSON.parse((event as MessageEvent<string>).data) as {
        progress: { sessionId: string; sessionStatus: string; candidates: CandidateProgress[] };
      };
      setCandidateProgress({
        sessionId: result.progress.sessionId,
        candidates: result.progress.candidates,
        refreshedAt: new Date().toISOString(),
      });
      setProgressConnection('live');
      setProgressError('');
      if (canOperateExams(user?.role)) {
        window.clearTimeout(recordingsDebounceRef.current);
        recordingsDebounceRef.current = window.setTimeout(() => setRecordingsRefreshKey((value) => value + 1), 4000);
      }
    });
    stream.addEventListener('session_closed', () => {
      stream.close();
      void load();
    });
    stream.onerror = () => {
      if (stream.readyState === EventSource.CLOSED) {
        setProgressConnection('disconnected');
        void load();
        return;
      }
      setProgressConnection('reconnecting');
    };
    return () => {
      window.clearTimeout(recordingsDebounceRef.current);
      stream.close();
    };
  }, [activeTab, sessionDetailOpen, selected?.id, selected?.status, detailTab, progressRefreshKey, user?.role, load]);
  useEffect(() => {
    if (
      !hasPermission(user?.role, 'monitorProgress') ||
      activeTab !== 'sessions' ||
      !sessionDetailOpen ||
      !selected ||
      selected.status === 'IN_PROGRESS' ||
      !(detailTab === 'progress' || (user?.role === 'PROCTOR' && detailTab === 'students'))
    )
      return;
    const controller = new AbortController();
    setProgressConnection('connecting');
    setProgressError('');
    void fetch(`${API}/api/v1/exam-sessions/${selected.id}/progress`, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign('/login');
          throw new Error('Phiên đăng nhập đã hết hạn.');
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(result.error ?? `Không tải được trạng thái sinh viên (HTTP ${response.status}).`);
        setCandidateProgress({ ...result.progress, refreshedAt: new Date().toISOString() });
        setProgressConnection('live');
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setProgressConnection('disconnected');
        setProgressError(reason instanceof Error ? reason.message : 'Không tải được trạng thái sinh viên.');
      });
    return () => controller.abort();
  }, [activeTab, sessionDetailOpen, selected?.id, selected?.status, detailTab, progressRefreshKey, user?.role]);
  useEffect(() => {
    if (
      activeTab !== 'sessions' ||
      !sessionDetailOpen ||
      !selected ||
      detailTab !== 'progress' ||
      !hasPermission(user?.role, 'operateRecordings')
    )
      return;
    const controller = new AbortController();
    setRecordingsError('');
    void fetch(`${API}/api/v1/exam-sessions/${selected.id}/recordings`, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign('/login');
          throw new Error('Phiên đăng nhập đã hết hạn.');
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? `Không tải được dữ liệu bài làm (HTTP ${response.status}).`);
        const byCandidate: Record<string, CandidateRecordings> = {};
        for (const candidate of (result as { candidates: Array<CandidateRecordings & { id: string }> }).candidates) {
          byCandidate[candidate.id] = candidate;
        }
        setCandidateRecordings({ sessionId: selected.id, byCandidate });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setRecordingsError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu bài làm.');
      });
    return () => controller.abort();
  }, [activeTab, sessionDetailOpen, selected?.id, detailTab, recordingsRefreshKey, user?.role]);
  const filteredCandidates =
    selected?.candidates.filter((candidate) => {
      if (candidateStatusFilter !== 'all' && (candidate.attendanceStatus ?? 'PENDING') !== candidateStatusFilter)
        return false;
      const term = candidateSearch.trim().toLocaleLowerCase('vi-VN');
      return !term || `${candidate.fullName} ${candidate.candidateRef}`.toLocaleLowerCase('vi-VN').includes(term);
    }) ?? [];
  const detailCandidateCount = filteredCandidates.length;
  const candidatePageCount = Math.max(1, Math.ceil(detailCandidateCount / candidatePageSize));
  const currentCandidatePage = Math.min(candidatePage, candidatePageCount);
  const visibleCandidates = filteredCandidates.slice(
    (currentCandidatePage - 1) * candidatePageSize,
    currentCandidatePage * candidatePageSize,
  );
  const firstVisibleCandidate = detailCandidateCount ? (currentCandidatePage - 1) * candidatePageSize + 1 : 0;
  const lastVisibleCandidate = Math.min(currentCandidatePage * candidatePageSize, detailCandidateCount);
  const studentById = new Map(students.map((student) => [student.id, student]));
  const currentProgressCandidates =
    candidateProgress && candidateProgress.sessionId === selected?.id ? candidateProgress.candidates : [];
  const canViewSubmissions = hasPermission(user?.role, 'viewSubmissions');
  const isProctor = user?.role === 'PROCTOR';
  const studentsTabActive = detailTab === 'students' || (isProctor && detailTab === 'progress');
  const monitorAudioByCandidate =
    candidateRecordings && candidateRecordings.sessionId === selected?.id ? candidateRecordings.byCandidate : {};
  const monitorCandidates = currentProgressCandidates.filter((candidate) => {
    const term = monitorSearch.trim().toLocaleLowerCase('vi-VN');
    const username = candidate.studentId ? (studentById.get(candidate.studentId)?.username ?? '') : '';
    if (
      term &&
      !`${candidate.fullName} ${candidate.candidateRef} ${username}`.toLocaleLowerCase('vi-VN').includes(term)
    )
      return false;
    if (monitorFilter === 'all') return true;
    if (monitorFilter === 'late' || monitorFilter === 'missing') {
      const audio = monitorAudioByCandidate[candidate.id];
      if (!audio) return false;
      return monitorFilter === 'late'
        ? audio.recordings.some((recording) => recording.late)
        : audio.recordings.some((recording) => recording.status === 'MISSING');
    }
    return candidate.examStatus === monitorFilter;
  });
  const progressPageCount = Math.max(1, Math.ceil(monitorCandidates.length / progressPageSize));
  const currentProgressPage = Math.min(progressPage, progressPageCount);
  const visibleProgressCandidates = monitorCandidates.slice(
    (currentProgressPage - 1) * progressPageSize,
    currentProgressPage * progressPageSize,
  );
  const progressCounts = currentProgressCandidates.reduce(
    (counts, candidate) => {
      counts[candidate.examStatus] += 1;
      return counts;
    },
    { NOT_STARTED: 0, IN_PROGRESS: 0, SUBMITTED: 0, LOCKED: 0 },
  );
  const hasProgressSnapshot = candidateProgress?.sessionId === selected?.id;
  const progressErrorLabel =
    progressError === 'SESSION_NOT_IN_PROGRESS'
      ? 'Backend đang chạy phiên bản cũ. Khởi động lại backend để tải trạng thái của ca đã kết thúc.'
      : progressError;
  const firstVisibleProgress = monitorCandidates.length ? (currentProgressPage - 1) * progressPageSize + 1 : 0;
  const lastVisibleProgress = Math.min(currentProgressPage * progressPageSize, monitorCandidates.length);
  useEffect(() => {
    if (progressPage > progressPageCount) setProgressPage(progressPageCount);
  }, [progressPage, progressPageCount]);
  useEffect(() => {
    if (candidatePage > candidatePageCount) setCandidatePage(candidatePageCount);
  }, [candidatePage, candidatePageCount]);
  const assignedStudents = new Set(selected?.candidates.map((candidate) => candidate.studentId));
  const availableStudents = students.filter(
    (student) => student.isActive && student.username && !assignedStudents.has(student.id),
  );
  const availableProctors = proctors.filter(
    (proctor) => !selected?.proctors.some((assigned) => assigned.id === proctor.id),
  );
  const canEditRoster =
    canOperateExams(user?.role) && (selected?.status === 'DRAFT' || selected?.status === 'SCHEDULED');
  const canEditAttendance =
    hasPermission(user?.role, 'markAttendance') &&
    Boolean(selected && !['COMPLETED', 'CANCELLED'].includes(selected.status));
  const attendanceSummary = selected?.candidates.reduce(
    (counts, candidate) => {
      const key =
        candidate.attendanceStatus === 'PRESENT'
          ? 'present'
          : candidate.attendanceStatus === 'ABSENT'
            ? 'absent'
            : 'pending';
      counts[key] += 1;
      return counts;
    },
    { pending: 0, present: 0, absent: 0 },
  ) ?? { pending: 0, present: 0, absent: 0 };

  async function addCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const studentId = String(data.get('studentId') || '');
    const student = availableStudents.find((item) => item.id === studentId);
    if (!student?.username) {
      setNotice('');
      setError('Vui lòng chọn sinh viên từ danh sách.');
      return;
    }
    const added = await perform(
      () =>
        request(`/api/v1/exam-sessions/${selected.id}/candidates`, {
          method: 'POST',
          body: JSON.stringify({
            candidateRef: student.username,
            studentId,
            fullName: student.fullName,
          }),
        }),
      'Đã thêm thí sinh.',
    );
    if (added) {
      form.reset();
      setCandidateStudentId('');
      setCandidatePage(Math.ceil((selected.candidates.length + 1) / candidatePageSize));
    }
  }

  async function assignProctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const userId = String(data.get('userId') || '');
    if (!userId) {
      setError('Vui lòng chọn giám thị.');
      return;
    }
    const assigned = await perform(
      () =>
        request(`/api/v1/exam-sessions/${selected.id}/proctors`, { method: 'POST', body: JSON.stringify({ userId }) }),
      'Đã phân công giám thị.',
    );
    if (assigned) {
      form.reset();
      setAssignedProctorId('');
    }
  }

  async function updateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = {
      ...Object.fromEntries(data.entries()),
      ...(!selectedUsesExamBank && { formSourceId: String(data.get('formSourceId') ?? '').trim() || null }),
    };
    body.startsAt = new Date(String(body.startsAt)).toISOString();
    body.endsAt = new Date(String(body.endsAt)).toISOString();
    const term = terms.find((item) => item.id === selected.termId);
    const wave = term?.waves.find((item) => item.id === selected.waveId);
    const start = new Date(String(body.startsAt)).getTime();
    const end = new Date(String(body.endsAt)).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      setError('Thời gian kết thúc phải sau thời gian bắt đầu.');
      return;
    }
    if (end - start < 15 * 60_000 || end - start > 8 * 60 * 60_000) {
      setError('Thời lượng ca phải từ 15 phút đến 8 giờ.');
      return;
    }
    if (!term || !wave || start < new Date(term.startsAt).getTime() || end > new Date(term.endsAt).getTime()) {
      setError('Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.');
      return;
    }
    if (start < new Date(wave.startsAt).getTime() || end > new Date(wave.endsAt).getTime()) {
      setError('Toàn bộ ca thi phải nằm trong khung thời gian của đợt.');
      return;
    }
    body.lateUploadGraceSeconds = Number(body.lateUploadGraceSeconds ?? 0);
    await perform(
      () => request(`/api/v1/exam-sessions/${selected.id}`, { method: 'PATCH', body: JSON.stringify(body) }),
      'Đã lưu thông tin ca thi.',
    );
  }

  async function importExamPackage() {
    if (!selected?.formSourceId) {
      setError('Vui lòng nhập và lưu mã nguồn đề trước khi tải.');
      return;
    }
    setBusy(true);
    setImportingExam(true);
    setError('');
    setNotice('');
    try {
      const { importedExam } = await request<{ importedExam: { revisionNo: number; checksum: string } }>(
        `/api/v1/exam-sessions/${selected.id}/exam-package/import`,
        { method: 'POST' },
      );
      setNotice(`Đã tải và ghim đề revision ${importedExam.revisionNo} (${importedExam.checksum.slice(0, 12)}…).`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải đề từ kho đề.');
    } finally {
      setBusy(false);
      setImportingExam(false);
    }
  }

  async function removeProctor(userId: string) {
    if (!selected) return;
    await perform(
      () => request(`/api/v1/exam-sessions/${selected.id}/proctors/${userId}`, { method: 'DELETE' }),
      'Đã bỏ phân công giám thị.',
    );
  }

  async function updateStatus(status: string) {
    if (!selected || !hasPermission(user?.role, 'manageSessions')) return;
    const path =
      status === 'SCHEDULED' || status === 'CANCELLED'
        ? `/api/v1/exam-sessions/${selected.id}`
        : `/api/v1/exam-sessions/${selected.id}/status`;
    await perform(
      () => request(path, { method: 'PATCH', body: JSON.stringify({ status }) }),
      `Đã cập nhật: ${statusLabel[status]}.`,
    );
  }

  async function updateAttendance(candidateId: string, attendanceStatus: 'PRESENT' | 'ABSENT') {
    if (!selected || !canEditAttendance) return;
    const label = attendanceStatus === 'PRESENT' ? 'Có mặt' : 'Vắng mặt';
    await perform(
      () =>
        request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}/attendance`, {
          method: 'PATCH',
          body: JSON.stringify({
            attendanceStatus,
            expectedAttendanceStatus:
              selected.candidates.find((candidate) => candidate.id === candidateId)?.attendanceStatus ?? 'PENDING',
          }),
        }),
      `Đã ghi nhận: ${label}.`,
    );
  }

  function openReentryDialog(candidate: CandidateProgress) {
    if (!hasPermission(user?.role, 'moderateExam') || selected?.status !== 'IN_PROGRESS') return;
    setReentryCandidate(candidate);
    setReentryReason('Mất kết nối hoặc sự cố bất ngờ');
  }

  async function approveReentry() {
    if (
      !hasPermission(user?.role, 'moderateExam') ||
      !selected ||
      !reentryCandidate ||
      selected.status !== 'IN_PROGRESS' ||
      !reentryCandidate.studentId
    )
      return;
    const trimmedReason = reentryReason.trim();
    if (trimmedReason.length < 3) {
      setError('Lý do duyệt vào lại phải có ít nhất 3 ký tự.');
      return;
    }
    setReentrySubmitting(true);
    const approved = await perform(
      () =>
        request(`/api/v1/exam-sessions/${selected.id}/candidates/${reentryCandidate.id}/reentry-approval`, {
          method: 'POST',
          body: JSON.stringify({ reason: trimmedReason }),
        }),
      `Đã cho phép ${reentryCandidate.fullName} vào lại bài thi.`,
    );
    setReentrySubmitting(false);
    if (approved) {
      setReentryCandidate(null);
      setProgressRefreshKey((value) => value + 1);
    }
  }

  const closeLockDialog = useCallback(() => setLockDialog(null), []);

  function openLockDialog(candidate: CandidateProgress, mode: 'lock' | 'unlock') {
    if (!hasPermission(user?.role, 'moderateExam') || selected?.status !== 'IN_PROGRESS') return;
    setLockDialog({ candidate, mode });
  }

  const submitCandidateLock = useCallback(
    async (trimmedReason: string) => {
      if (!hasPermission(user?.role, 'moderateExam') || !selected || selected.status !== 'IN_PROGRESS' || !lockDialog)
        return;
      const { candidate, mode } = lockDialog;
      setNotice('');
      await request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidate.id}/${mode}`, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'lock' ? { reason: trimmedReason } : trimmedReason ? { reason: trimmedReason } : {},
        ),
      });
      setNotice(
        mode === 'lock'
          ? `Đã khóa máy thi của ${candidate.fullName}.`
          : `Đã mở khóa máy thi của ${candidate.fullName}.`,
      );
      setLockDialog(null);
      setProgressRefreshKey((value) => value + 1);
    },
    [selected, lockDialog, user?.role],
  );
  async function removeCandidate(candidateId: string) {
    if (!selected) return;
    await perform(
      () => request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}`, { method: 'DELETE' }),
      'Đã xóa thí sinh khỏi ca thi.',
    );
  }

  return {
    answerCandidate,
    setAnswerCandidate,
    candidateProgress,
    progressError,
    progressConnection,
    setProgressRefreshKey,
    monitorSearch,
    setMonitorSearch,
    monitorFilter,
    setMonitorFilter,
    monitorSubmissionId,
    setMonitorSubmissionId,
    reentryCandidate,
    setReentryCandidate,
    reentryReason,
    setReentryReason,
    reentrySubmitting,
    lockDialog,
    setProgressPage,
    progressPageSize,
    setProgressPageSize,
    candidateStudentId,
    setCandidateStudentId,
    assignedProctorId,
    setAssignedProctorId,
    setCandidatePage,
    candidatePageSize,
    setCandidatePageSize,
    candidateSearch,
    setCandidateSearch,
    candidateStatusFilter,
    setCandidateStatusFilter,
    importingExam,
    selectedUsesExamBank,
    selectedScheduleValid,
    selectedStartAllowed,
    detailCandidateCount,
    candidatePageCount,
    currentCandidatePage,
    visibleCandidates,
    firstVisibleCandidate,
    lastVisibleCandidate,
    studentById,
    currentProgressCandidates,
    canViewSubmissions,
    isProctor,
    studentsTabActive,
    monitorCandidates,
    progressPageCount,
    currentProgressPage,
    visibleProgressCandidates,
    progressCounts,
    hasProgressSnapshot,
    progressErrorLabel,
    firstVisibleProgress,
    lastVisibleProgress,
    availableStudents,
    availableProctors,
    canEditRoster,
    canEditAttendance,
    attendanceSummary,
    addCandidate,
    assignProctor,
    updateSession,
    importExamPackage,
    removeProctor,
    updateStatus,
    updateAttendance,
    openReentryDialog,
    approveReentry,
    closeLockDialog,
    openLockDialog,
    submitCandidateLock,
    removeCandidate,
  };
}
