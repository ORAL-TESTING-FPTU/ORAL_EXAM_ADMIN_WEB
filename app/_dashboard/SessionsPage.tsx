import { LuArrowLeft, LuPlus, LuRefreshCw } from 'react-icons/lu';
import SessionsEmptyState from '@/components/SessionsEmptyState';
import { canOperateExams } from '@/utils/permissions';
import { statusLabel } from './format';
import { SessionLiveLog } from './SessionLiveLog';
import { SessionBrowser } from './SessionBrowser';
import { tabMeta } from './navigation';
import { SessionConfig } from './SessionConfig';
import { SessionRoster } from './SessionRoster';
import { SessionProgress } from './SessionProgress';
import { type useSessionDetails } from './useSessionDetails';
import { type useCreateSession } from './useCreateSession';
import { type Dashboard } from './useDashboard';

export function SessionsPage({
  dashboard,
  creation,
  details,
}: {
  dashboard: Dashboard;
  creation: ReturnType<typeof useCreateSession>;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const {
    sessionControls,
    openTerm,
    mockMode,
    user,
    sessions,
    clientNow,
    sessionDetailOpen,
    setSessionDetailOpen,
    detailTab,
    setDetailTab,
    busy,
    terms,
    load,
    selected,
    openSession,
  } = dashboard;
  const { openCreateSession, createFromCalendar } = creation;
  const { isProctor, studentsTabActive } = details;
  return (
    <>
      <section className="page-heading session-page-heading">
        <div>
          <p className="eyebrow">ĐIỀU HÀNH KỲ THI</p>
          <h1>{sessionDetailOpen ? 'Chi tiết phiên thi' : 'Phiên thi'}</h1>
          <p className="muted">
            {sessionDetailOpen && selected
              ? `${selected.name} · ${selected.code} · ${selected.subject}`
              : tabMeta.sessions.description}
          </p>
        </div>
        <div className="heading-actions">
          {sessionDetailOpen ? (
            <button className="button secondary" type="button" onClick={() => setSessionDetailOpen(false)}>
              <LuArrowLeft aria-hidden="true" />
              Quay lại danh sách
            </button>
          ) : (
            <>
              <div className="heading-count session-total">
                <strong>{sessions.length}</strong>
                <span>phiên thi</span>
              </div>
              {canOperateExams(user.role) ? (
                <button className="button primary" type="button" onClick={() => openCreateSession()}>
                  <LuPlus aria-hidden="true" />
                  Tạo phiên thi
                </button>
              ) : (
                <button className="button secondary" type="button" disabled={busy} onClick={() => void load()}>
                  <LuRefreshCw aria-hidden="true" />
                  Làm mới
                </button>
              )}
            </>
          )}
        </div>
      </section>
      {!sessionDetailOpen && (
        <SessionBrowser
          onCalendarCreate={canOperateExams(user.role) && !busy ? createFromCalendar : undefined}
          controls={sessionControls}
          sessions={sessions}
          terms={terms}
          selectedId={selected?.id}
          clientNow={clientNow}
          mockMode={mockMode}
          openSession={openSession}
          emptyState={
            <SessionsEmptyState
              canOperate={canOperateExams(user.role)}
              busy={busy}
              onCreate={() => openCreateSession()}
              onManageTerms={() => openTerm()}
              onRefresh={() => void load()}
            />
          }
        />
      )}
      {sessionDetailOpen && selected ? (
        <section
          key={`session-detail-${selected.id}`}
          className="panel detail-panel"
          aria-label={`Chi tiết ca ${selected.code}`}
        >
          <div className="detail-head">
            <div>
              <h2>{selected.name}</h2>
              <p className="muted">
                {selected.code} · {selected.subject}
              </p>
            </div>
            <div className="detail-head-side">
              <div
                className={`detail-status-card ${selected.status.toLowerCase()}`}
                aria-label={`Trạng thái: ${statusLabel[selected.status] ?? selected.status}`}
              >
                <span className="detail-status-indicator" />
                <strong>{statusLabel[selected.status] ?? selected.status}</strong>
              </div>
            </div>
          </div>
          <div className="detail-tabs" role="tablist" aria-label="Thông tin ca thi">
            <button
              id="detail-tab-config"
              className={detailTab === 'config' ? 'active' : ''}
              type="button"
              role="tab"
              aria-selected={detailTab === 'config'}
              aria-controls="detail-panel-config"
              onClick={() => setDetailTab('config')}
            >
              Cấu hình ca thi
            </button>
            <button
              id="detail-tab-students"
              className={studentsTabActive ? 'active' : ''}
              type="button"
              role="tab"
              aria-selected={studentsTabActive}
              aria-controls="detail-panel-students"
              onClick={() => setDetailTab('students')}
            >
              Sinh viên<span className="detail-tab-count">{selected.candidates.length}</span>
            </button>
            <button
              id="detail-tab-proctors"
              className={detailTab === 'proctors' ? 'active' : ''}
              type="button"
              role="tab"
              aria-selected={detailTab === 'proctors'}
              aria-controls="detail-panel-proctors"
              onClick={() => setDetailTab('proctors')}
            >
              Giám thị<span className="detail-tab-count">{selected.proctors.length}</span>
            </button>
            {!isProctor ? (
              <button
                id="detail-tab-progress"
                className={detailTab === 'progress' ? 'active' : ''}
                type="button"
                role="tab"
                aria-selected={detailTab === 'progress'}
                aria-controls="detail-panel-progress"
                onClick={() => setDetailTab('progress')}
              >
                Theo dõi bài làm
              </button>
            ) : null}
            <button
              id="detail-tab-logs"
              className={detailTab === 'logs' ? 'active' : ''}
              type="button"
              role="tab"
              aria-selected={detailTab === 'logs'}
              aria-controls="detail-panel-logs"
              onClick={() => setDetailTab('logs')}
            >
              Nhật ký trực tiếp
            </button>
          </div>
          <div key={detailTab} className="detail-tab-content">
            <SessionConfig dashboard={dashboard} details={details} />
            <SessionRoster dashboard={dashboard} details={details} />
            <SessionProgress dashboard={dashboard} details={details} />
            {detailTab === 'logs' ? (
              <div
                id="detail-panel-logs"
                className="detail-tab-panel"
                role="tabpanel"
                aria-labelledby="detail-tab-logs"
              >
                <SessionLiveLog key={selected.id} sessionId={selected.id} sessionStatus={selected.status} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
