import ExamResourceCatalog from '@/components/ExamResourceCatalog';
import { tabMeta } from './navigation';
import { type Dashboard } from './useDashboard';

export function ResourcesPage({ dashboard }: { dashboard: Dashboard }) {
  const { activeTab } = dashboard;
  if (activeTab !== 'subjects' && activeTab !== 'rooms') return null;
  return (
    <ExamResourceCatalog
      key={activeTab}
      kind={activeTab}
      pageTitle={tabMeta[activeTab].label}
      scope={<h2>Danh mục {activeTab === 'rooms' ? 'phòng thi' : 'môn thi'}</h2>}
    />
  );
}
