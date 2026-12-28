'use client';

import { useState } from 'react';
import { LuArrowRight, LuCalendarClock, LuCalendarDays, LuCircleCheck, LuPlus, LuUsers } from 'react-icons/lu';
import ExamWaveBoard from './ExamWaveBoard';
import { type ExamTerm } from './exam-calendar';

export type OverviewSession = {
  id: string;
  code: string;
  name: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  status: string;
  candidates: unknown[];
  termId?: string | null;
  waveId?: string | null;
};

type OverviewBoardProps = {
  sessions: OverviewSession[];
  terms: ExamTerm[];
  canOperate: boolean;
  isProctor: boolean;
  onOpenSession: (sessionId: string, nextTab?: 'config' | 'students' | 'proctors' | 'progress' | 'logs') => void;
  onCreateSession: () => void;
  onManageTerms: (termId?: string) => void;
  onCreateInWave: (termId: string, waveId: string) => void;
  onViewSessions: () => void;
};

const viNumber = (value: number) => value.toLocaleString('vi-VN');
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export default function OverviewBoard({ sessions, terms, canOperate, isProctor, onOpenSession, onCreateSession, onManageTerms, onCreateInWave, onViewSessions }: OverviewBoardProps) {
  const [livePage, setLivePage] = useState(1);
  const livePageSize = 4;
  const scheduledSessions = sessions
    .filter((item) => item.status === 'SCHEDULED')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 5);
  const ongoingSessions = sessions
    .filter((item) => item.status === 'IN_PROGRESS')
    .sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
  const inProgressCount = ongoingSessions.length;
  const livePageCount = Math.max(1, Math.ceil(inProgressCount / livePageSize));
  const safeLivePage = Math.min(livePage, livePageCount);
  const visibleOngoingSessions = ongoingSessions.slice((safeLivePage - 1) * livePageSize, safeLivePage * livePageSize);
  const liveCandidates = ongoingSessions.reduce((sum, item) => sum + item.candidates.length, 0);
  const candidateCount = sessions.reduce((count, item) => count + item.candidates.length, 0);
  const statusSummary = [
    { key: 'SCHEDULED', label: 'Lên lịch', count: sessions.filter((item) => item.status === 'SCHEDULED').length, tone: 'scheduled' },
    { key: 'IN_PROGRESS', label: 'Đang thi', count: inProgressCount, tone: 'in-progress' },
    { key: 'DRAFT', label: 'Nháp', count: sessions.filter((item) => item.status === 'DRAFT').length, tone: 'draft' },
    { key: 'COMPLETED', label: 'Hoàn tất', count: sessions.filter((item) => item.status === 'COMPLETED').length, tone: 'completed' },
    { key: 'CANCELLED', label: 'Hủy', count: sessions.filter((item) => item.status === 'CANCELLED').length, tone: 'cancelled' },
  ];
  const statusTotal = Math.max(1, sessions.length);
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  const weekSchedule = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);
    return {
      date,
      count: sessions.filter((item) => item.status === 'SCHEDULED' && new Date(item.startsAt) >= date && new Date(item.startsAt) < nextDate).length,
    };
  });
  const weekPeak = Math.max(1, ...weekSchedule.map((day) => day.count));
  const weekTotal = weekSchedule.reduce((sum, day) => sum + day.count, 0);
  const scheduledCount = statusSummary[0].count;
  const avgCandidates = sessions.length ? Math.round(candidateCount / sessions.length) : 0;

  const livePanel = (
    <article className="panel overview-panel overview-live-panel">
      <div className="overview-panel-heading">
        <div className="overview-title-wrap"><div><h2>Ca đang diễn ra</h2><p className="muted">Mở theo dõi tiến độ thí sinh của từng ca.</p></div></div>
        <span className="overview-count-pill live">{inProgressCount} đang thi</span>
      </div>
      {ongoingSessions.length ? <><div className="overview-session-list">{visibleOngoingSessions.map((item) => (
        <button className="overview-session-row overview-live-row" key={item.id} type="button" onClick={() => onOpenSession(item.id, isProctor ? 'students' : 'progress')}>
          <span className="overview-session-copy"><strong>{item.name}</strong><small>{item.code} · {item.subject} · Kết thúc {timeLabel(item.endsAt)}</small></span>
          <span className="overview-live-candidates"><LuUsers aria-hidden="true" />{viNumber(item.candidates.length)} thí sinh</span>
          <span className="overview-live-cta">Theo dõi <LuArrowRight aria-hidden="true" /></span>
        </button>
      ))}</div>{livePageCount > 1 ? <div className="session-table-pagination overview-live-pagination">
        <span className="session-pagination-summary">Hiển thị <strong>{(safeLivePage - 1) * livePageSize + 1}–{Math.min(safeLivePage * livePageSize, inProgressCount)}</strong> trong <strong>{inProgressCount}</strong> ca</span>
        <div className="session-pagination-controls"><button type="button" disabled={safeLivePage <= 1} aria-label="Trang ca trước" onClick={() => setLivePage(safeLivePage - 1)}>Trước</button><span>Trang <strong>{safeLivePage}</strong> / {livePageCount}</span><button type="button" disabled={safeLivePage >= livePageCount} aria-label="Trang ca sau" onClick={() => setLivePage(safeLivePage + 1)}>Sau</button></div>
      </div> : null}</> : <div className="overview-compact-empty"><LuCircleCheck aria-hidden="true" /><div><strong>Hiện không có ca thi đang diễn ra</strong><span>Ca được bắt đầu sẽ xuất hiện tại đây.</span></div></div>}
    </article>
  );

  return (
    <>
      <section className="page-heading">
        <div><p className="eyebrow">TRUNG TÂM ĐIỀU HÀNH</p><h1>Tổng quan</h1><p className="muted">Tóm tắt tình hình các ca thi.</p></div>
        <div className="heading-actions">
          <button className="button secondary" type="button" onClick={onViewSessions}><LuCalendarDays aria-hidden="true" />Danh sách ca</button>
          {canOperate ? <button className="button primary" type="button" onClick={onCreateSession}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}
        </div>
      </section>

      <section className="kpi-strip" aria-label="Tổng hợp ca thi">
        <div className="kpi-cell kpi-cell-distribution">
          <span className="kpi-label">Tổng ca thi</span>
          <strong className="kpi-value">{viNumber(sessions.length)}</strong>
          {sessions.length ? <>
            <div className="kpi-bar" role="img" aria-label={statusSummary.map((item) => `${item.label}: ${item.count}`).join(', ')}>
              {statusSummary.filter((item) => item.count > 0).map((item) => <span key={item.key} className={`status-segment ${item.tone}`} style={{ width: `${item.count / statusTotal * 100}%` }} />)}
            </div>
            <div className="kpi-legend">{statusSummary.filter((item) => item.count > 0).map((item) => (
              <span className="kpi-legend-item" key={item.key}><i className={`status-dot ${item.tone}`} aria-hidden="true" />{item.label}<strong>{viNumber(item.count)}</strong></span>
            ))}</div>
          </> : <span className="kpi-context">Chưa có ca thi trong hệ thống</span>}
        </div>
        <div className={`kpi-cell${inProgressCount ? ' live' : ''}`}>
          <span className="kpi-label">{inProgressCount ? <i className="kpi-live-dot" aria-hidden="true" /> : null}Đang diễn ra</span>
          <strong className="kpi-value">{viNumber(inProgressCount)}</strong>
          <span className="kpi-context">{viNumber(liveCandidates)} thí sinh trong ca</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Đã lên lịch</span>
          <strong className="kpi-value">{viNumber(scheduledCount)}</strong>
          <span className="kpi-context">{viNumber(weekTotal)} ca trong 7 ngày tới</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Lượt thí sinh</span>
          <strong className="kpi-value">{viNumber(candidateCount)}</strong>
          <span className="kpi-context">{sessions.length ? `Trung bình ${viNumber(avgCandidates)} thí sinh / ca` : 'Chưa có thí sinh dự thi'}</span>
        </div>
      </section>

      {canOperate ? (
        <div className="overview-duo">
          <ExamWaveBoard terms={terms} sessions={sessions} onCreate={onCreateInWave} onManage={onManageTerms} />
          {livePanel}
        </div>
      ) : livePanel}

      <section className="overview-bottom-grid" aria-label="Lịch thi">
        <article className="panel overview-panel overview-week-panel">
          <div className="overview-panel-heading">
            <div className="overview-title-wrap"><div><h2>Lịch trong 7 ngày</h2><p className="muted">Số ca đã lên lịch theo ngày bắt đầu.</p></div></div>
            <span className="overview-small-total">{viNumber(weekTotal)} ca trong tuần</span>
          </div>
          <div className="overview-week-chart" role="img" aria-label={weekSchedule.map((day) => `${day.date.toLocaleDateString('vi-VN', { weekday: 'long' })}: ${day.count} ca`).join(', ')}>
            {weekSchedule.map((day, index) => (
              <div
                className={`overview-week-day${index === 0 ? ' is-today' : ''}${day.date.getDay() === 0 || day.date.getDay() === 6 ? ' is-weekend' : ''}`}
                key={day.date.toISOString()}
                title={`${day.date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}: ${day.count} ca`}
              >
                <div className="overview-week-track">
                  <strong className={day.count ? '' : 'zero'}>{day.count}</strong>
                  <span className={day.count ? '' : 'empty'} style={{ height: `${day.count ? Math.max(18, day.count / weekPeak * 78) : 4}%` }} />
                </div>
                <small>{index === 0 ? <><span className="overview-week-full">Hôm nay</span><span className="overview-week-short">Nay</span></> : day.date.toLocaleDateString('vi-VN', { weekday: 'short' })}</small>
                <time>{day.date.getDate()}/{day.date.getMonth() + 1}</time>
              </div>
            ))}
          </div>
        </article>
        <article className="panel overview-panel overview-upcoming-panel">
          <div className="overview-panel-heading">
            <div className="overview-title-wrap"><div><h2>Ca thi sắp tới</h2><p className="muted">Các lịch gần nhất đang chờ tổ chức.</p></div></div>
            <button className="overview-text-action" type="button" onClick={onViewSessions}>Tất cả ca <LuArrowRight aria-hidden="true" /></button>
          </div>
          {scheduledSessions.length ? <div className="overview-upcoming-list">{scheduledSessions.map((item) => (
            <button className="overview-upcoming-row" key={item.id} type="button" onClick={() => onOpenSession(item.id)}>
              <span className="overview-upcoming-date"><strong>{new Date(item.startsAt).getDate()}</strong><small>{new Date(item.startsAt).toLocaleDateString('vi-VN', { month: 'short' })}</small></span>
              <span className="overview-session-copy"><strong>{item.name}</strong><small>{item.code} · {item.subject}</small></span>
              <span className="overview-upcoming-time">{timeLabel(item.startsAt)}</span>
            </button>
          ))}</div> : <div className="overview-compact-empty"><LuCalendarClock aria-hidden="true" /><div><strong>Chưa có ca thi sắp tới</strong><span>{canOperate ? 'Tạo ca thi để bắt đầu xếp lịch.' : 'Ca được phân công sẽ hiển thị tại đây.'}</span></div>{canOperate ? <button className="button secondary compact" type="button" onClick={onCreateSession}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</div>}
        </article>
      </section>
    </>
  );
}
