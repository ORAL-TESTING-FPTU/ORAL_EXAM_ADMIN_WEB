'use client';

import { useEffect } from 'react';
import { LuCheck, LuLogOut } from 'react-icons/lu';
import type { WorkspaceSidebarSection, NavigationTab } from './WorkspaceSidebar';

type MobileNavProps = {
  open: boolean;
  sections: WorkspaceSidebarSection[];
  activeTab: NavigationTab;
  user: { fullName: string; role: string };
  onNavigate: (tab: NavigationTab) => void;
  onClose: () => void;
  onLogout: () => void;
};

export default function MobileNav({ open, sections, activeTab, user, onNavigate, onClose, onLogout }: MobileNavProps) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    const desktop = window.matchMedia('(min-width: 761px)');
    function onViewportChange(event: MediaQueryListEvent) {
      if (event.matches) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onViewportChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onViewportChange);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className="mobile-menu-scrim" aria-hidden="true" onClick={onClose} />
      <nav className="mobile-menu" aria-label="Điều hướng chính">
        {sections.map((section) => (
          <div className="mobile-menu-group" key={section.label}>
            <span className="mobile-menu-label">{section.label}</span>
            {section.items.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                className={`mobile-menu-item${activeTab === id ? ' active' : ''}`}
                key={id}
                aria-current={activeTab === id ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <Icon aria-hidden="true" /><span>{label}</span>{activeTab === id ? <LuCheck className="mobile-menu-check" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        ))}
        <div className="mobile-menu-foot">
          <span className="avatar small" aria-hidden="true">{user.fullName.slice(0, 1).toUpperCase()}</span>
          <strong>{user.fullName}</strong>
          <button className="icon-button" type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={onLogout}><LuLogOut aria-hidden="true" /></button>
        </div>
      </nav>
    </>
  );
}