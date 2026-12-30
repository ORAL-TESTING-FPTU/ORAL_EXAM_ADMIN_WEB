import SubmissionLibrary from '@/components/SubmissionLibrary';
import { canOperateExams } from '@/utils/permissions';
import { type Dashboard } from './useDashboard';

export function SubmissionsPage({ dashboard }: { dashboard: Dashboard }) {
  const { user, sessions } = dashboard;
  return (
    <SubmissionLibrary
      sessions={sessions.map(({ id, code, name }) => ({ id, code, name }))}
      canManageParticipation={canOperateExams(user.role)}
    />
  );
}
