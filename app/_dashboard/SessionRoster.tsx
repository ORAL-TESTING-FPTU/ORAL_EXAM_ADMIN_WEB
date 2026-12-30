import { LuUsers } from 'react-icons/lu';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';
import { ProctorMonitor } from './ProctorMonitor';
import { CandidateAttendance } from './CandidateAttendance';
import { SessionProctors } from './SessionProctors';

export function SessionRoster({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { detailTab, selected } = dashboard;
  const { isProctor, studentsTabActive } = details;
  return (
    <>
      {studentsTabActive || detailTab === 'proctors' ? (
        <div className="detail-participants detail-participants-single">
          {studentsTabActive ? (
            <section className="participant-section candidate-section">
              <div className="roster-head participant-head">
                <div className="participant-heading">
                  <span className="participant-icon">
                    <LuUsers aria-hidden="true" />
                  </span>
                  <div>
                    <h3>{isProctor ? 'Sinh viên & bài làm' : 'Điểm danh thí sinh'}</h3>
                    <span>{isProctor ? 'Điểm danh, tiến độ và bài làm của thí sinh' : 'Danh sách dự thi của ca'}</span>
                  </div>
                </div>
                <span className="participant-count">{selected.candidates.length} sinh viên</span>
              </div>
              {isProctor ? (
                <ProctorMonitor dashboard={dashboard} details={details} />
              ) : (
                <CandidateAttendance dashboard={dashboard} details={details} />
              )}
            </section>
          ) : null}
          {detailTab === 'proctors' ? <SessionProctors dashboard={dashboard} details={details} /> : null}
        </div>
      ) : null}
    </>
  );
}
