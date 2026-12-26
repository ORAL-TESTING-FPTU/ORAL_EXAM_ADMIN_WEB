'use client';

import { useState } from 'react';
import { LuRotateCcw, LuShieldAlert, LuShieldCheck } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import { findingLabel, isBlockingFinding, protectionModeLabel, protectionModes, type GuardStatus, type ProtectionMode } from '@/utils/protection';

type RoomCandidate = {
  studentId: string | null; submissionStatus: string | null; connectionStatus: string;
  reentryPending: boolean; lock?: unknown; guard?: GuardStatus | null;
};

/** The same rule the API applies when it approves a whole room. */
const canReenter = (candidate: RoomCandidate) => candidate.submissionStatus === 'OPEN' && Boolean(candidate.studentId) && !candidate.lock
  && !candidate.reentryPending && ['OFFLINE', 'UNKNOWN'].includes(candidate.connectionStatus);

export function ProtectionModeField({ name, defaultValue = 'OFF', onChange }: { name?: string; defaultValue?: ProtectionMode; onChange?: (mode: ProtectionMode) => void }) {
  const [mode, setMode] = useState<ProtectionMode>(defaultValue);
  return <label>Chống gian lận<DropdownSelect portal name={name} ariaLabel="Mức chống gian lận" placeholder="Chọn mức" value={mode}
    onChange={(value) => { setMode(value as ProtectionMode); onChange?.(value as ProtectionMode); }}
    options={protectionModes.map(({ value, label }) => ({ value, label }))} /><small>{protectionModes.find((item) => item.value === mode)?.description}</small></label>;
}

export function GuardBadge({ guard }: { guard?: GuardStatus | null }) {
  if (!guard) return null;
  const blocking = guard.findings.filter(isBlockingFinding);
  if (guard.status !== 'ONLINE') {
    return <small className="guard-badge is-off" title="Máy này không gửi tín hiệu của phần bảo vệ."><LuShieldAlert aria-hidden="true" />{guard.status === 'NOT_SEEN' ? 'Chưa bật bảo vệ' : guard.status === 'OFFLINE' ? 'Bảo vệ đã tắt' : 'Chưa rõ bảo vệ'}</small>;
  }
  if (!guard.findings.length) return <small className="guard-badge is-ok"><LuShieldCheck aria-hidden="true" />Máy sạch</small>;
  return <small className={`guard-badge ${blocking.length ? 'is-off' : 'is-note'}`}><LuShieldAlert aria-hidden="true" />{[...blocking, ...guard.findings.filter((finding) => !isBlockingFinding(finding))].map(findingLabel).join(' · ')}</small>;
}

export function SessionProtectionBar({ mode, candidates, busy, onRelax, onReenterRoom }: {
  mode: ProtectionMode; candidates: RoomCandidate[]; busy: boolean;
  /** Absent when this account may not change the session. */
  onRelax?: () => void;
  onReenterRoom?: (count: number) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const guards = candidates.flatMap((candidate) => candidate.guard ? [candidate.guard] : []);
  const off = guards.filter((guard) => guard.status !== 'ONLINE').length;
  const flagged = guards.filter((guard) => guard.status === 'ONLINE' && guard.findings.some(isBlockingFinding)).length;
  const waiting = candidates.filter(canReenter).length;
  // One disconnected student already has a button in the table.
  const offerRoom = onReenterRoom && waiting > 1;
  if (mode === 'OFF' && !offerRoom) return null;

  return <div className="session-protection">
    <span className={`session-protection-mode ${mode.toLowerCase()}`}><LuShieldCheck aria-hidden="true" />Chống gian lận: <strong>{protectionModeLabel(mode)}</strong></span>
    {mode !== 'OFF' ? <span>{off} máy chưa chạy phần bảo vệ</span> : null}
    {mode !== 'OFF' ? <span>{flagged} máy có dấu hiệu cần xử lý</span> : null}
    <span className="session-protection-actions">
      {offerRoom ? <button className="button secondary" type="button" disabled={busy} onClick={() => onReenterRoom(waiting)}><LuRotateCcw aria-hidden="true" />Cho {waiting} máy vào lại</button> : null}
      {mode === 'ENFORCE' && onRelax ? confirming
        ? <><span role="alert">Từ giờ máy vi phạm vẫn mở được câu tiếp theo, và không bật chặn lại được trong ca này.</span><button className="button secondary" type="button" onClick={() => setConfirming(false)}>Hủy</button><button className="button primary" type="button" disabled={busy} onClick={() => { setConfirming(false); onRelax(); }}>Ngừng chặn</button></>
        : <button className="button secondary" type="button" disabled={busy} title="Dùng khi phần bảo vệ gặp sự cố trên nhiều máy" onClick={() => setConfirming(true)}><LuShieldAlert aria-hidden="true" />Ngừng chặn…</button> : null}
    </span>
  </div>;
}
