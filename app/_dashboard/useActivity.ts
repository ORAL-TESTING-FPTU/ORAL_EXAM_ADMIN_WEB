import { useCallback, useEffect, useRef, useState } from 'react';
import { hasPermission } from '@/utils/permissions';
import { type StudentActivityEntry } from './models';
import { securityWarningActions, ACTIVITY_FEED_PAGE_SIZE } from './activity';
import { API, request } from './api';
import { type DashboardState } from './useDashboard';

export function useActivity(dashboard: DashboardState) {
  const { activeTab, user } = dashboard;
  const [activityLogs, setActivityLogs] = useState<StudentActivityEntry[]>([]);
  const [activityNextCursor, setActivityNextCursor] = useState<string | null>(null);
  const [activityTotal, setActivityTotal] = useState<number | null>(null);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityAction, setActivityAction] = useState('');
  const [activitySessionId, setActivitySessionId] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityLoadingMore, setActivityLoadingMore] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityNewIds, setActivityNewIds] = useState<Set<string>>(new Set());
  const [activityStream, setActivityStream] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const activityLogsRef = useRef<StudentActivityEntry[]>([]);
  const activityRequestRef = useRef(0);
  const activityFlashTimeoutRef = useRef<number | undefined>(undefined);
  const activityLiveRefreshRef = useRef<() => void>(() => {});
  const activityQuery = useCallback(
    (cursor?: string | null) => {
      const params = new URLSearchParams({ pageSize: String(ACTIVITY_FEED_PAGE_SIZE) });
      if (cursor) params.set('cursor', cursor);
      if (activitySearch.trim()) params.set('search', activitySearch.trim());
      if (activityAction) params.set('action', activityAction);
      if (activitySessionId) params.set('sessionId', activitySessionId);
      return params.toString();
    },
    [activitySearch, activityAction, activitySessionId],
  );

  const loadActivity = useCallback(async () => {
    if (!hasPermission(user?.role, 'viewStudentActivity')) return;
    const requestId = ++activityRequestRef.current;
    setActivityLoading(true);
    setActivityError('');
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(
        `/api/v1/student-activity?${activityQuery()}`,
      );
      if (requestId !== activityRequestRef.current) return;
      activityLogsRef.current = result.logs;
      setActivityLogs(result.logs);
      setActivityNextCursor(result.nextCursor);
      setActivityTotal(result.total);
      setActivityNewIds(new Set());
    } catch (cause) {
      if (requestId !== activityRequestRef.current) return;
      setActivityError(cause instanceof Error ? cause.message : 'Không tải được nhật ký thi.');
    } finally {
      if (requestId === activityRequestRef.current) setActivityLoading(false);
    }
  }, [user?.role, activityQuery]);

  const loadMoreActivity = useCallback(async () => {
    if (!hasPermission(user?.role, 'viewStudentActivity') || !activityNextCursor) return;
    const requestId = activityRequestRef.current;
    setActivityLoadingMore(true);
    setActivityError('');
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(
        `/api/v1/student-activity?${activityQuery(activityNextCursor)}`,
      );
      if (requestId !== activityRequestRef.current) return;
      const existingIds = new Set(activityLogsRef.current.map((log) => log.id));
      const older = result.logs.filter((log) => !existingIds.has(log.id));
      const merged = [...activityLogsRef.current, ...older];
      activityLogsRef.current = merged;
      setActivityLogs(merged);
      setActivityNextCursor(result.nextCursor);
      if (result.total != null) setActivityTotal(result.total);
    } catch (cause) {
      if (requestId !== activityRequestRef.current) return;
      setActivityError(cause instanceof Error ? cause.message : 'Không tải được nhật ký thi.');
    } finally {
      setActivityLoadingMore(false);
    }
  }, [user?.role, activityNextCursor, activityQuery]);

  const refreshActivityLive = useCallback(async () => {
    if (!hasPermission(user?.role, 'viewStudentActivity')) return;
    const requestId = activityRequestRef.current;
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(
        `/api/v1/student-activity?${activityQuery()}`,
      );
      if (requestId !== activityRequestRef.current) return;
      const existingIds = new Set(activityLogsRef.current.map((log) => log.id));
      const incoming = result.logs.filter((log) => !existingIds.has(log.id));
      if (incoming.length) {
        const merged = [...incoming, ...activityLogsRef.current];
        activityLogsRef.current = merged;
        setActivityLogs(merged);
        setActivityNewIds(new Set(incoming.map((log) => log.id)));
        window.clearTimeout(activityFlashTimeoutRef.current);
        activityFlashTimeoutRef.current = window.setTimeout(() => setActivityNewIds(new Set()), 2500);
      }
      if (result.total != null) setActivityTotal(result.total);
      setActivityError('');
    } catch {
      // Giữ nguyên dữ liệu đã tải; tín hiệu trực tiếp sẽ kích hoạt lại lần thử sau.
    }
  }, [user?.role, activityQuery]);

  useEffect(() => {
    activityLiveRefreshRef.current = () => void refreshActivityLive();
  }, [refreshActivityLive]);

  useEffect(() => {
    if (activeTab !== 'activity' || !hasPermission(user?.role, 'viewStudentActivity')) return;
    const timeout = window.setTimeout(() => void loadActivity(), activitySearch ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [activeTab, user?.role, loadActivity, activitySearch]);

  useEffect(() => {
    if (activeTab !== 'activity' || !hasPermission(user?.role, 'viewStudentActivity')) return;
    setActivityStream('connecting');
    const stream = new EventSource(`${API}/api/v1/student-activity/stream`, { withCredentials: true });
    let debounce = 0;
    let opened = false;
    const scheduleRefresh = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => activityLiveRefreshRef.current(), 500);
    };
    stream.addEventListener('ready', () => {
      setActivityStream('live');
      if (opened) scheduleRefresh();
      opened = true;
    });
    stream.addEventListener('activity', () => {
      setActivityStream('live');
      scheduleRefresh();
    });
    stream.onerror = () => setActivityStream('reconnecting');
    return () => {
      window.clearTimeout(debounce);
      stream.close();
    };
  }, [activeTab, user?.role]);

  useEffect(() => () => window.clearTimeout(activityFlashTimeoutRef.current), []);
  const activitySecurityCount = activityLogs.reduce(
    (count, log) => count + (securityWarningActions.has(log.action) ? 1 : 0),
    0,
  );

  return {
    activityLogs,
    activityNextCursor,
    activityTotal,
    activitySearch,
    setActivitySearch,
    activityAction,
    setActivityAction,
    activitySessionId,
    setActivitySessionId,
    activityLoading,
    activityLoadingMore,
    activityError,
    activityNewIds,
    activityStream,
    loadActivity,
    loadMoreActivity,
    activitySecurityCount,
  };
}
