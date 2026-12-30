import OverviewBoard from '@/components/OverviewBoard';
import { canOperateExams } from '@/utils/permissions';
import { type useCreateSession } from './useCreateSession';
import { type Dashboard } from './useDashboard';

export function OverviewPage({
  dashboard,
  creation,
}: {
  dashboard: Dashboard;
  creation: ReturnType<typeof useCreateSession>;
}) {
  const { setActiveTab, openTerm, user, sessions, terms, setCreateOpen, setError, openSession } = dashboard;
  const { setCreateStep, setCreateStepDirection, setCreateMode, openCreateSession, applyDraftPlacement } = creation;
  return (
    <OverviewBoard
      sessions={sessions}
      terms={terms}
      canOperate={canOperateExams(user.role)}
      isProctor={user.role === 'PROCTOR'}
      onOpenSession={openSession}
      onCreateSession={() => openCreateSession()}
      onManageTerms={(termId) => openTerm(termId, 'waves')}
      onCreateInWave={(termId, waveId) => {
        applyDraftPlacement(termId, waveId);
        setCreateMode('allocate');
        setCreateStep(0);
        setCreateStepDirection('forward');
        setError('');
        setCreateOpen(true);
      }}
      onViewSessions={() => setActiveTab('sessions')}
    />
  );
}
