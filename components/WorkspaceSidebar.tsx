'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { LuChevronDown, LuLogOut } from 'react-icons/lu';
import type { IconType } from 'react-icons';

export type WorkspaceTab = 'overview' | 'sessions' | 'create-session' | 'proctors' | 'students' | 'activity' | 'submissions' | 'recording-ops' | 'system-admin';

export type WorkspaceSidebarItem = {
  id: WorkspaceTab;
  label: string;
  icon: IconType;
};

export type WorkspaceSidebarSection = {
  label: string;
  items: WorkspaceSidebarItem[];
};

type WorkspaceSidebarProps = {
  activeTab: WorkspaceTab;
  sections: WorkspaceSidebarSection[];
  user: { fullName: string; role: string };
  onNavigate: (tab: WorkspaceTab) => void;
  onLogout: () => void;
};

export default function WorkspaceSidebar({
  activeTab,
  sections,
  user,
  onNavigate,
  onLogout,
}: WorkspaceSidebarProps) {
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeSection = sections.find((section) => section.items.some((item) => item.id === activeTab))?.label;
  useEffect(() => {
    if (activeSection) setCollapsedSections((current) => current[activeSection] ? { ...current, [activeSection]: false } : current);
    setMobileOpen(false);
  }, [activeTab, activeSection]);
  const roleLabel = user.role === 'ADMIN'
    ? 'Quản trị viên'
    : user.role === 'COUNCIL'
      ? 'Hội đồng'
      : user.role === 'PROCTOR'
        ? 'Giám thị'
        : user.role;

  function navigate(tab: WorkspaceTab) {
    setMobileOpen(false);
    onNavigate(tab);
  }

  return (
    <>
      <button
        type="button"
        className="mobile-menu-button"
        aria-label="Mở điều hướng"
        aria-expanded={mobileOpen}
        aria-controls="workspace-navigation"
        onClick={() => setMobileOpen(true)}
      >
        <span /><span /><span />
      </button>
      {mobileOpen ? <button type="button" className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMobileOpen(false)} /> : null}
    <aside id="workspace-navigation" className={`sidebar${mobileOpen ? ' mobile-open' : ''}`}>
      <div className="sidebar-mobile-head">
        <span>Điều hướng</span>
        <button type="button" className="sidebar-mobile-close" aria-label="Đóng điều hướng" onClick={() => setMobileOpen(false)}>×</button>
      </div>
      <Image
        src="/logo-dai-hoc-fpt.webp"
        width={1200}
        height={468}
        alt="FPT Education and FPT University"
        className="fpt-logo sidebar-logo"
        priority
      />

      <nav className="sidebar-navigation" aria-label="Điều hướng chính">
        {sections.map((section, index) => {
          const isCollapsed = Boolean(collapsedSections[section.label]);
          const itemsId = `sidebar-section-items-${index}`;
          return (
          <div className="sidebar-nav-section" key={section.label}>
            <button
              type="button"
              className="nav-section-toggle"
              aria-expanded={!isCollapsed}
              aria-controls={itemsId}
              aria-label={`${isCollapsed ? 'Mở' : 'Thu gọn'} nhóm ${section.label.toLocaleLowerCase()}`}
              onClick={() => setCollapsedSections((current) => ({ ...current, [section.label]: !current[section.label] }))}
            >
              <span className="nav-label">{section.label}</span>
              <LuChevronDown className={`nav-section-chevron${isCollapsed ? ' collapsed' : ''}`} aria-hidden="true" />
            </button>
            <div className="sidebar-nav-section-items" id={itemsId} hidden={isCollapsed}>
            {section.items.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  type="button"
                  className={`nav-item${isActive ? ' active' : ''}`}
                  key={id}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={label}
                  title={label}
                  onClick={() => navigate(id)}
                >
                  <Icon className="nav-item-icon" aria-hidden="true" focusable="false" />
                  <span className="nav-item-text">{label}</span>
                </button>
              );
            })}
            </div>
          </div>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="avatar" aria-hidden="true">{user.fullName.slice(0, 1).toUpperCase()}</div>
        <div className="identity">
          <strong>{user.fullName}</strong>
          <small>{roleLabel}</small>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="Đăng xuất"
          title="Đăng xuất"
          onClick={onLogout}
        >
          <LuLogOut aria-hidden="true" focusable="false" />
        </button>
      </div>
    </aside>
    </>
  );
}
