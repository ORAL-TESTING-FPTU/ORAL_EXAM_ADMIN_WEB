import { type ReactNode, useMemo, useState } from 'react';
import { LuCalendarDays, LuList, LuSearch, LuX } from 'react-icons/lu';
import { Table } from '@/components/ui/table';
import DropdownSelect from '@/components/DropdownSelect';
import SessionScheduleBoard from '@/components/SessionScheduleBoard';
import { type ExamSlot, type ExamWave, type ExamTerm, windowLabel } from '@/components/exam-calendar';
import { type Session } from './models';
import { statusLabel, dateLabel } from './format';

const MOCK_SESSIONS: Session[] = Array.from({ length: 10 }, (_, index) => {
  const day = 27 + index;
  const startsAt = new Date(Date.UTC(2026, 11, day, 2 + (index % 6), (index % 2) * 30)).toISOString();
  const status = ['SCHEDULED', 'IN_PROGRESS', 'DRAFT', 'COMPLETED', 'SCHEDULED'][index % 5];
  return {
    id: `mock-session-${String(index + 1).padStart(2, '0')}`,
    code: `DEMO-${String(index + 1).padStart(3, '0')}`,
    name: ['English Speaking Final', 'PEN401 Oral Assessment', 'Kiểm tra nói học phần 4', 'English B1 Retake'][
      index % 4
    ],
    subject: ['English', 'PEN401', 'English Speaking'][index % 3],
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 90 * 60_000).toISOString(),
    examCode: index % 3 === 0 ? null : `ORAL-${String.fromCharCode(65 + (index % 4))}`,
    previousExamCode: null,
    formSourceId: null,
    examRevisionNo: null,
    examChecksum: null,
    examImportedAt: null,
    status,
    proctors: [],
    candidates: Array.from({ length: [8, 16, 24, 32, 12][index % 5] }, (_, candidateIndex) => ({
      id: `mock-candidate-${index + 1}-${candidateIndex + 1}`,
      candidateRef: `SE${String(2026000 + index * 40 + candidateIndex + 1)}`,
      fullName: `Thí sinh ${String(candidateIndex + 1).padStart(2, '0')}`,
      studentId: null,
      attendanceStatus: 'PENDING',
    })),
    termId: `mock-term-${(index % 2) + 1}`,
    waveId: `mock-wave-${(index % 3) + 1}`,
    term: {
      id: `mock-term-${(index % 2) + 1}`,
      code: index % 2 ? 'SP26' : 'FA26',
      name: index % 2 ? 'Spring 2026' : 'Fall 2026',
    },
    wave: {
      id: `mock-wave-${(index % 3) + 1}`,
      code: ['PE', 'FE', 'RE'][index % 3],
      name: ['Thi thực hành', 'Thi kết thúc học phần', 'Thi lại'][index % 3],
      startsAt,
      endsAt: new Date(new Date(startsAt).getTime() + 7 * 24 * 60 * 60_000).toISOString(),
    },
  };
});
export function useSessionBrowser() {
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPageSize, setSessionPageSize] = useState(10);
  const [sessionTermFilter, setSessionTermFilter] = useState('');
  const [sessionWaveFilter, setSessionWaveFilter] = useState('');
  const [sessionStatusFilter, setSessionStatusFilter] = useState('');
  const [sessionView, setSessionView] = useState<'schedule' | 'list'>('schedule');
  return {
    sessionPage,
    setSessionPage,
    sessionPageSize,
    setSessionPageSize,
    sessionTermFilter,
    setSessionTermFilter,
    sessionWaveFilter,
    setSessionWaveFilter,
    sessionStatusFilter,
    setSessionStatusFilter,
    sessionView,
    setSessionView,
  };
}

type SessionBrowserProps = {
  sessions: Session[];
  terms: ExamTerm[];
  scope?: ExamTerm;
  clientNow: number;
  selectedId?: string;
  mockMode?: boolean;
  openSession: (id: string) => void;
  emptyState: ReactNode;
  onCalendarCreate?: (slot: ExamSlot, wave: ExamWave) => void;
  controls: ReturnType<typeof useSessionBrowser>;
};

export function TermSessionBrowser(props: Omit<SessionBrowserProps, 'controls'>) {
  const controls = useSessionBrowser();
  return <SessionBrowser {...props} controls={controls} />;
}

export function SessionBrowser({
  sessions,
  terms,
  scope,
  clientNow,
  selectedId,
  mockMode = false,
  openSession,
  emptyState,
  controls,
  onCalendarCreate,
}: SessionBrowserProps) {
  const {
    sessionPage,
    setSessionPage,
    sessionPageSize,
    setSessionPageSize,
    sessionTermFilter,
    setSessionTermFilter,
    sessionWaveFilter,
    setSessionWaveFilter,
    sessionStatusFilter,
    setSessionStatusFilter,
    sessionView,
    setSessionView,
  } = controls;
  const sessionStatusRank: Record<string, number> = {
    IN_PROGRESS: 0,
    DRAFT: 1,
    SCHEDULED: 2,
    COMPLETED: 3,
    CANCELLED: 4,
  };
  const calendarWaves = useMemo(() => {
    const visibleTerms = scope ? [scope] : terms.filter((term) => !sessionTermFilter || term.id === sessionTermFilter);
    return visibleTerms
      .flatMap((term) => term.waves)
      .filter((wave) => !sessionWaveFilter || wave.id === sessionWaveFilter);
  }, [terms, scope, sessionTermFilter, sessionWaveFilter]);
  const sessionSource = useMemo(
    () => (scope ? sessions.filter((item) => item.termId === scope.id) : mockMode ? MOCK_SESSIONS : sessions),
    [scope, sessions, mockMode],
  );
  const filteredSessions = useMemo(
    () =>
      sessionSource.filter(
        (item) =>
          (!sessionTermFilter || item.termId === sessionTermFilter) &&
          (!sessionWaveFilter || item.waveId === sessionWaveFilter) &&
          (!sessionStatusFilter || item.status === sessionStatusFilter),
      ),
    [sessionSource, sessionTermFilter, sessionWaveFilter, sessionStatusFilter],
  );
  const orderedSessions =
    sessionView === 'schedule'
      ? filteredSessions
      : [...filteredSessions].sort((a, b) => {
          const rank = (sessionStatusRank[a.status] ?? 5) - (sessionStatusRank[b.status] ?? 5);
          if (rank !== 0) return rank;
          const delta = new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
          return a.status === 'COMPLETED' || a.status === 'CANCELLED' ? -delta : delta;
        });
  const sessionPageCount = Math.max(1, Math.ceil(orderedSessions.length / sessionPageSize));
  const currentSessionPage = Math.min(sessionPage, sessionPageCount);
  const visibleSessions = orderedSessions.slice(
    (currentSessionPage - 1) * sessionPageSize,
    currentSessionPage * sessionPageSize,
  );
  const firstVisibleSession = filteredSessions.length ? (currentSessionPage - 1) * sessionPageSize + 1 : 0;
  const lastVisibleSession = Math.min(currentSessionPage * sessionPageSize, filteredSessions.length);

  function sessionTable(items: Session[]) {
    return (
      <Table
        label="Phiên thi"
        items={items}
        selectedId={selectedId}
        columns={[
          {
            label: 'Mã phiên',
            render: (item) => (
              <button
                className="session-table-select"
                type="button"
                disabled={!scope && mockMode}
                aria-pressed={selectedId === item.id}
                onClick={() => openSession(item.id)}
              >
                {item.code}
              </button>
            ),
          },
          { label: 'Tên phiên', render: (item) => <span className="session-table-name">{item.name}</span> },
          {
            label: scope ? 'Đợt thi' : 'Kỳ · Đợt',
            render: (item) => {
              if (!item.term || (scope && !item.wave)) return '—';
              return (
                <span className="session-term-chip">
                  {!scope && <strong>{item.term.code}</strong>}
                  {!scope && item.wave && <i aria-hidden="true">·</i>}
                  {item.wave?.code}
                </span>
              );
            },
          },
          { label: 'Môn thi', render: (item) => item.subject },
          { label: 'Mã đề', render: (item) => item.examCode || <span className="table-muted">Chưa có mã đề</span> },
          { label: 'Bắt đầu', render: (item) => dateLabel(item.startsAt) },
          { label: 'Thí sinh', render: (item) => item.candidates.length.toLocaleString('vi-VN') },
          {
            label: 'Trạng thái',
            render: (item) => (
              <span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span>
            ),
          },
        ]}
      />
    );
  }

  return (
    <div className="session-layout list-only table-view">
      <section className="panel session-list" aria-label="Danh sách phiên thi">
        {mockMode ? (
          <div className="session-preview-banner" role="status">
            <strong>Đang xem 10 ca thi mẫu</strong>
            <span>Dữ liệu chỉ để xem giao diện; thao tác mở ca đã tắt.</span>
            <a href="/?tab=sessions">Quay lại dữ liệu thật</a>
          </div>
        ) : null}
        {terms.length || sessionSource.length ? (
          <div
            className="session-filter-bar"
            aria-label={scope ? 'Lọc theo đợt và trạng thái' : 'Lọc ca thi theo kỳ và đợt'}
          >
            {!scope && (
              <DropdownSelect
                ariaLabel="Lọc theo kỳ"
                value={sessionTermFilter}
                onChange={(value) => {
                  setSessionTermFilter(value);
                  setSessionWaveFilter('');
                  setSessionPage(1);
                }}
                options={[
                  { value: '', label: 'Tất cả kỳ' },
                  ...terms.map((item) => ({
                    value: item.id,
                    label: item.name,
                    secondaryLabel: windowLabel(item.startsAt, item.endsAt),
                    leading: <span className="term-code-chip">{item.code}</span>,
                  })),
                ]}
                placeholder="Tất cả kỳ"
              />
            )}
            <DropdownSelect
              ariaLabel="Lọc theo đợt"
              value={sessionWaveFilter}
              onChange={(value) => {
                setSessionWaveFilter(value);
                setSessionPage(1);
              }}
              options={[
                { value: '', label: 'Tất cả đợt' },
                ...(scope || sessionTermFilter
                  ? (scope?.waves ?? terms.find((item) => item.id === sessionTermFilter)?.waves ?? []).map((wave) => ({
                      value: wave.id,
                      label: wave.name,
                      leading: <span className={`wave-code-chip code-${wave.code.toLowerCase()}`}>{wave.code}</span>,
                    }))
                  : terms.flatMap((item) =>
                      item.waves.map((wave) => ({
                        value: wave.id,
                        label: `${item.code} · ${wave.name}`,
                        leading: <span className={`wave-code-chip code-${wave.code.toLowerCase()}`}>{wave.code}</span>,
                      })),
                    )),
              ]}
              placeholder="Tất cả đợt"
            />
            {sessionTermFilter || sessionWaveFilter || sessionStatusFilter ? (
              <button
                className="button secondary compact"
                type="button"
                onClick={() => {
                  setSessionTermFilter('');
                  setSessionWaveFilter('');
                  setSessionStatusFilter('');
                  setSessionPage(1);
                }}
              >
                <LuX aria-hidden="true" />
                Xóa lọc
              </button>
            ) : null}
            <DropdownSelect
              ariaLabel="Lọc theo trạng thái"
              value={sessionStatusFilter}
              onChange={(value) => {
                setSessionStatusFilter(value);
                setSessionPage(1);
              }}
              options={[
                { value: '', label: 'Tất cả trạng thái' },
                ...(['IN_PROGRESS', 'SCHEDULED', 'DRAFT', 'COMPLETED', 'CANCELLED'] as const).map((status) => ({
                  value: status,
                  label: statusLabel[status],
                  leading: <span className={`badge ${status.toLowerCase()}`} aria-hidden="true" />,
                })),
              ]}
              placeholder="Tất cả trạng thái"
            />
            <div className="session-view-toggle" role="group" aria-label="Kiểu xem ca thi">
              <button
                type="button"
                aria-pressed={sessionView === 'schedule'}
                onClick={() => setSessionView('schedule')}
              >
                <LuCalendarDays aria-hidden="true" />
                Lịch tuần
              </button>
              <button type="button" aria-pressed={sessionView === 'list'} onClick={() => setSessionView('list')}>
                <LuList aria-hidden="true" />
                Danh sách
              </button>
            </div>
            <span className="session-filter-count">{filteredSessions.length.toLocaleString('vi-VN')} ca phù hợp</span>
          </div>
        ) : null}
        {filteredSessions.length ? (
          sessionView === 'schedule' ? (
            <SessionScheduleBoard
              waves={calendarWaves}
              onCreate={onCalendarCreate}
              key={JSON.stringify([sessionTermFilter, sessionWaveFilter, sessionStatusFilter])}
              sessions={filteredSessions}
              now={clientNow}
              disabled={mockMode}
              onOpen={(id) => openSession(id)}
            />
          ) : (
            <>
              <div className="session-table-scroll">{sessionTable(visibleSessions)}</div>
              <div className="session-cards">
                {visibleSessions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={mockMode}
                    className="session-card"
                    onClick={() => openSession(item.id)}
                  >
                    <span className="session-card-top">
                      <strong>{item.code}</strong>
                      <span className={`badge ${item.status.toLowerCase()}`}>
                        {statusLabel[item.status] ?? item.status}
                      </span>
                    </span>
                    <span className="session-card-name">{item.name}</span>
                    <span className="session-card-chips">
                      {item.term ? (
                        <span className="session-term-chip">
                          <strong>{item.term.code}</strong>
                          {item.wave ? (
                            <>
                              <i aria-hidden="true">·</i>
                              {item.wave.code}
                            </>
                          ) : null}
                        </span>
                      ) : null}
                      <span className="session-card-subject">{item.subject}</span>
                    </span>
                    <span className="session-card-meta">
                      <span>
                        <small>Bắt đầu</small>
                        <strong>{dateLabel(item.startsAt)}</strong>
                      </span>
                      <span>
                        <small>Thí sinh</small>
                        <strong>{item.candidates.length.toLocaleString('vi-VN')}</strong>
                      </span>
                      <span>
                        <small>Mã đề</small>
                        <strong>{item.examCode || '—'}</strong>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="session-table-pagination">
                <span className="session-pagination-summary">
                  Hiển thị{' '}
                  <strong>
                    {firstVisibleSession}–{lastVisibleSession}
                  </strong>{' '}
                  trong <strong>{filteredSessions.length}</strong> ca
                </span>
                <div className="session-pagination-controls">
                  <button
                    type="button"
                    disabled={currentSessionPage <= 1}
                    aria-label="Trang trước"
                    onClick={() => setSessionPage(currentSessionPage - 1)}
                  >
                    Trước
                  </button>
                  <span>
                    Trang <strong>{currentSessionPage}</strong> / {sessionPageCount}
                  </span>
                  <button
                    type="button"
                    disabled={currentSessionPage >= sessionPageCount}
                    aria-label="Trang sau"
                    onClick={() => setSessionPage(currentSessionPage + 1)}
                  >
                    Sau
                  </button>
                </div>
                <label className="session-page-size">
                  Số dòng
                  <DropdownSelect
                    className="dropdown-select-compact"
                    ariaLabel="Số ca mỗi trang"
                    value={String(sessionPageSize)}
                    onChange={(value) => {
                      setSessionPageSize(Number(value));
                      setSessionPage(1);
                    }}
                    options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))}
                    placeholder="10"
                  />
                </label>
              </div>
            </>
          )
        ) : sessionSource.length ? (
          <div className="empty-state">
            <LuSearch aria-hidden="true" />
            <strong>Không có ca phù hợp bộ lọc</strong>
            <p>Thử đổi đợt thi, trạng thái hoặc xóa bộ lọc.</p>
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setSessionTermFilter('');
                setSessionWaveFilter('');
                setSessionStatusFilter('');
                setSessionPage(1);
              }}
            >
              <LuX aria-hidden="true" />
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          emptyState
        )}
      </section>
    </div>
  );
}
