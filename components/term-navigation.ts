import { useEffect, useState } from 'react';
import type { WorkspaceTab } from './WorkspaceSidebar';

export const termViews = {
  overview: 'Tổng quan',
  waves: 'Đợt thi',
  subjects: 'Môn trong kỳ',
  sessions: 'Phiên thi',
};

export type TermView = keyof typeof termViews;
type TermRoute = { termId: string; view: TermView; waveId: string };

export function useTermNavigation(setTab: (tab: WorkspaceTab) => void) {
  const [route, setRoute] = useState<TermRoute | null>(null);

  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      if (params.get('tab') !== 'exam-terms') {
        setRoute(null);
        const tab = params.get('tab');
        setTab(tab === 'subjects' || tab === 'rooms' ? tab : history.state?.dashboardTab ?? 'overview');
        return;
      }
      const termId = params.get('term');
      const view = params.get('view') ?? '';
      if (view === 'rooms') {
        history.replaceState({ dashboardTab: 'rooms' }, '', '?tab=rooms');
        setRoute(null);
        setTab('rooms');
        return;
      }
      setTab('exam-terms');
      setRoute(termId ? {
        termId,
        view: Object.hasOwn(termViews, view) ? view as TermView : 'overview',
        waveId: params.get('wave') ?? '',
      } : null);
    }
    if (new URLSearchParams(location.search).get('tab') === 'exam-terms') restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [setTab]);

  function openTerm(termId = '', view: TermView = 'overview', waveId = '') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const params = new URLSearchParams({ tab: 'exam-terms' });
    if (termId) {
      params.set('term', termId);
      params.set('view', view);
      if (waveId) params.set('wave', waveId);
    }
    const url = '?' + params;
    if (location.search !== url) history.pushState(null, '', url);
    setRoute(termId ? { termId, view, waveId } : null);
    setTab('exam-terms');
  }

  function leaveTerm(tab: WorkspaceTab) {
    const current = new URLSearchParams(location.search).get('tab');
    if (current !== tab && (current === 'exam-terms' || current === 'subjects' || current === 'rooms' || tab === 'subjects' || tab === 'rooms')) {
      history.pushState({ dashboardTab: tab }, '', '?tab=' + tab);
    }
    setRoute(null);
    setTab(tab);
  }

  return { route, openTerm, leaveTerm };
}
