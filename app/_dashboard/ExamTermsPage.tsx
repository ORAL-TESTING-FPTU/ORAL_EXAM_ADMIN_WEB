import { LuCalendarDays } from 'react-icons/lu';
import { SemesterSessions } from '@/components/SemesterOverview';
import { Button } from '@/components/ui/button';
import ExamTermsManager from '@/components/ExamTermsManager';
import { TermSessionBrowser } from './SessionBrowser';
import { type useCreateSession } from './useCreateSession';
import { type Dashboard } from './useDashboard';

export function ExamTermsPage({
  dashboard,
  creation,
}: {
  dashboard: Dashboard;
  creation: ReturnType<typeof useCreateSession>;
}) {
  const {
    route,
    openTerm,
    leaveTerm,
    sessions,
    termsFailed,
    sessionsFailed,
    clientNow,
    loading,
    busy,
    terms,
    setNotice,
    load,
    selected,
    openSession,
    workspace,
    view,
  } = dashboard;
  const { createFromCalendar } = creation;
  return loading ? (
    <p role="status">Đang tải kỳ thi…</p>
  ) : termsFailed ? (
    <div className="flash error" role="alert">
      Không tải được kỳ thi.{' '}
      <Button variant="outline" onClick={() => void load()}>
        Thử lại
      </Button>
    </div>
  ) : (
    <ExamTermsManager
      key={[workspace?.id, view, route?.waveId].join(':')}
      terms={terms}
      activeTerm={workspace}
      view={view}
      waveId={route?.waveId}
      busy={busy}
      onChanged={load}
      onNavigate={openTerm}
      onCatalog={leaveTerm}
      now={clientNow}
      onTermArchived={(code) => {
        setNotice(`Đã lưu trữ kỳ ${code}.`);
        openTerm();
      }}
      sessionPanel={
        workspace &&
        view === 'overview' &&
        (sessionsFailed ? (
          <div className="flash error" role="alert">
            Không tải được phiên thi.{' '}
            <Button variant="outline" onClick={() => void load()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <SemesterSessions
            sessions={sessions}
            termId={workspace.id}
            now={clientNow}
            onOpen={(id) => {
              leaveTerm('sessions');
              openSession(id);
            }}
            onAll={() => openTerm(workspace.id, 'sessions')}
          />
        ))
      }
      sessionBrowser={
        workspace &&
        view === 'sessions' &&
        (sessionsFailed ? (
          <div className="flash error" role="alert">
            Không tải được phiên thi.{' '}
            <Button variant="outline" onClick={() => void load()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <TermSessionBrowser
            onCalendarCreate={busy || workspace.closedAt ? undefined : createFromCalendar}
            scope={workspace}
            sessions={sessions}
            terms={terms}
            selectedId={selected?.id}
            clientNow={clientNow}
            openSession={(id) => {
              leaveTerm('sessions');
              openSession(id);
            }}
            emptyState={
              <div className="empty-state" role="status">
                <LuCalendarDays aria-hidden="true" />
                <strong>Kỳ này chưa có phiên thi.</strong>
              </div>
            }
          />
        ))
      }
    />
  );
}
