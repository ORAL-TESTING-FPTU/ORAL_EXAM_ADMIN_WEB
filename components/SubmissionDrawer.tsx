'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FocusScope } from '@radix-ui/react-focus-scope';
import { LuCheck, LuCopy, LuDownload, LuHeadphones, LuMic, LuMinus, LuPenLine, LuX } from 'react-icons/lu';
import { plainText } from '@/utils/plainText';
import CandidateAttemptMonitor from './CandidateAttemptMonitor';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

export const submissionLabels: Record<string, string> = {
  OPEN: 'Đang làm', FINALIZING: 'Đang hoàn tất', RECEIPTED: 'Đã nộp',
};

type Recording = {
  id: string;
  questionId: string;
  status: string;
  contentType: string;
  byteSize: number;
  durationMs: number | null;
  recordedAt: string;
  uploadedAt: string | null;
  selected: boolean;
};
type Question = {
  sourceId: string;
  itemNo: number;
  type: string;
  skillTag: string;
  responseMode: string;
  promptText: string | null;
  answer: { written: { text: string; updatedAt: string } | null; recordings: Recording[] };
};
export type SubmissionDetail = {
  submission: {
    id: string; status: string | null; receiptId: string | null; startedAt: string; submittedAt: string | null;
    candidate: { id: string; candidateRef: string; fullName: string; studentUsername: string | null };
    session: { id: string; code: string; name: string; subject: string; examCode: string | null; status: string };
  };
  exam: { parts: Array<{ title: string; sections: Array<{ title: string; instructions: string; items: Question[] }> }> };
  answerSummary: { answeredCount: number; questionCount: number };
};

function formatDate(value: string) {
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
}

function formatDuration(milliseconds: number | null) {
  const seconds = Math.max(0, Math.round((milliseconds ?? 0) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '–';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] ?? '' : '';
  return (first + last).toLocaleUpperCase('vi');
}

export default function SubmissionDrawer({ submissionId, canManageParticipation, onClose }: { submissionId: string; canManageParticipation?: boolean; onClose: () => void }) {
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const audioUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => () => Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url)), []);

  useEffect(() => {
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    void fetch(`${API}/api/v1/submissions/${encodeURIComponent(submissionId)}`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign('/login');
          throw new Error('Phiên đăng nhập đã hết hạn.');
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 404) throw new Error('Không tìm thấy bài làm.');
          throw new Error(body.error ?? `Không tải được bài làm (HTTP ${response.status}).`);
        }
        setDetail(body as SubmissionDetail);
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setDetailError(reason instanceof Error ? reason.message : 'Không tải được bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [submissionId, refreshKey]);

  useEffect(() => {
    if (detail?.submission.status !== 'OPEN') return;
    const timer = window.setInterval(() => setRefreshKey((value) => value + 1), 5000);
    return () => window.clearInterval(timer);
  }, [detail?.submission.status, submissionId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function getAudioUrl(recording: Recording) {
    const cached = audioUrlsRef.current[recording.id];
    if (cached) return cached;
    if (!detail) throw new Error('Không tìm thấy bài làm.');
    const response = await fetch(`${API}/api/v1/exam-sessions/${encodeURIComponent(detail.submission.session.id)}/recordings/${encodeURIComponent(recording.id)}/content`, {
      credentials: 'include', cache: 'no-store',
    });
    if (response.status === 401) { window.location.assign('/login'); throw new Error('Phiên đăng nhập đã hết hạn.'); }
    if (!response.ok) throw new Error(`Không tải được audio (HTTP ${response.status}).`);
    const url = URL.createObjectURL(await response.blob());
    audioUrlsRef.current[recording.id] = url;
    setAudioUrls((current) => ({ ...current, [recording.id]: url }));
    return url;
  }

  async function downloadAudio(recording: Recording) {
    try {
      const url = await getAudioUrl(recording);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${detail?.submission.candidate.candidateRef}-${recording.id}.${recording.contentType === 'audio/ogg' ? 'ogg' : 'webm'}`;
      document.body.append(anchor); anchor.click(); anchor.remove();
    } catch (reason) { setDetailError(reason instanceof Error ? reason.message : 'Không tải được audio.'); }
  }

  async function copyReceipt(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setDetailError('Không sao chép được mã biên nhận.');
    }
  }

  if (typeof document === 'undefined') return null;
  return createPortal(<div className="submission-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <FocusScope asChild trapped loop>
    <section className="submission-drawer" role="dialog" aria-modal="true" aria-label="Chi tiết bài làm">
      <header className="submission-drawer-head">
        <div className="submission-drawer-id">
          <span className="submission-avatar" aria-hidden="true">{initials(detail?.submission.candidate.fullName ?? '…')}</span>
          <div><h2>{detail?.submission.candidate.fullName ?? (detailLoading ? 'Đang tải bài làm…' : 'Bài làm')}</h2>{detail ? <p>{detail.submission.candidate.studentUsername ?? detail.submission.candidate.candidateRef} · {detail.submission.session.code} · {detail.submission.session.name}</p> : null}</div>
        </div>
        <div className="submission-drawer-side">
          {detail ? <Badge variant={detail.submission.receiptId ? 'default' : 'secondary'}>{detail.submission.receiptId ? 'Đã nộp' : detail.submission.status ? submissionLabels[detail.submission.status] ?? detail.submission.status : 'Lưu trữ · Chưa có biên nhận'}</Badge> : null}
          <Button variant="ghost" size="icon" type="button" aria-label="Đóng chi tiết" onClick={onClose}><LuX aria-hidden="true" /></Button>
        </div>
      </header>
      {detailError ? <div className="activity-error submission-detail-error" role="alert">{detailError}</div> : null}
      {detailLoading && !detail ? <div className="activity-empty">Đang tải câu trả lời…</div> : detail ? <>
        <div className="submission-detail-summary">
          <div className="submission-meta-cell">
            <span>Đã trả lời</span>
            <strong>{detail.answerSummary.answeredCount} / {detail.answerSummary.questionCount}</strong>
            <span className="submission-progress" role="img" aria-label={`${detail.answerSummary.answeredCount} trên ${detail.answerSummary.questionCount} câu đã trả lời`}><i style={{ width: `${detail.answerSummary.questionCount ? Math.round(detail.answerSummary.answeredCount / detail.answerSummary.questionCount * 100) : 0}%` }} /></span>
          </div>
          {detail.submission.receiptId ? <div className="submission-meta-cell submission-receipt">
            <span>Biên nhận</span>
            <strong title={detail.submission.receiptId}>{detail.submission.receiptId}</strong>
            <button className="submission-copy" type="button" aria-label="Sao chép mã biên nhận" onClick={() => void copyReceipt(detail.submission.receiptId as string)}>{copied ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}</button>
          </div> : null}
          {detail.submission.status === 'OPEN' ? <small className="submission-live-note"><i aria-hidden="true" />Tự cập nhật mỗi 5 giây</small> : null}
        </div>
        <CandidateAttemptMonitor sessionId={detail.submission.session.id} sessionCandidateId={detail.submission.candidate.id}
          answerDetail={detail.submission} canManageParticipation={canManageParticipation} />
        <div className="submission-question-list">
          {detail.exam.parts.map((part, partIndex) => {
          const partQuestions = part.sections.reduce((count, section) => count + section.items.length, 0);
          return <section className="submission-part" key={`${part.title}-${partIndex}`}>
            <header><span className="submission-part-no">{String(partIndex + 1).padStart(2, '0')}</span><h3>{part.title}</h3><span className="submission-part-count">{partQuestions} câu</span></header>
            {part.sections.map((section, sectionIndex) => <div className="submission-section" key={`${section.title}-${sectionIndex}`}><div className="submission-section-head"><strong>{section.title}</strong>{section.instructions ? <span>{plainText(section.instructions)}</span> : null}</div>
              {section.items.map((question) => <article className="submission-question" key={question.sourceId}>
                <div className="submission-question-head"><span className="submission-question-no">Câu {question.itemNo}</span><span className={`submission-mode ${question.responseMode === 'SPEAK_ALOUD' ? 'speak' : 'write'}`}>{question.responseMode === 'SPEAK_ALOUD' ? <LuMic aria-hidden="true" /> : <LuPenLine aria-hidden="true" />}{question.responseMode === 'SPEAK_ALOUD' ? 'Nói' : 'Viết'}</span></div>
                {question.promptText ? <p className="submission-prompt">{plainText(question.promptText)}</p> : null}
                {question.answer.written ? <div className="submission-written-answer"><small>CÂU TRẢ LỜI VIẾT · {formatDate(question.answer.written.updatedAt)}</small><pre>{question.answer.written.text || 'Sinh viên để trống câu trả lời.'}</pre></div> : null}
                {question.answer.recordings.length ? <div className="submission-audio-answers"><small>BẢN GHI ÂM</small>{question.answer.recordings.map((recording) => <div className="submission-audio-row" key={recording.id}><span className={`recording-status ${recording.status.toLowerCase()}`}>{recording.selected ? 'Đã chọn' : recording.status}</span><span>{formatDate(recording.recordedAt)} · {formatDuration(recording.durationMs)} · {formatSize(recording.byteSize)}</span><button className="button secondary" type="button" disabled={recording.status !== 'VERIFIED'} onClick={() => void getAudioUrl(recording).catch((reason: unknown) => setDetailError(reason instanceof Error ? reason.message : 'Không tải được audio.'))}><LuHeadphones aria-hidden="true" />Nghe</button><button className="button secondary icon-button" type="button" aria-label="Tải audio" disabled={recording.status !== 'VERIFIED'} onClick={() => void downloadAudio(recording)}><LuDownload aria-hidden="true" /></button>{audioUrls[recording.id] ? <audio controls preload="metadata" src={audioUrls[recording.id]}>Trình duyệt không hỗ trợ audio.</audio> : null}</div>)}</div> : null}
                {!question.answer.written && !question.answer.recordings.length ? <div className="submission-no-answer"><LuMinus aria-hidden="true" />Chưa có câu trả lời được lưu cho câu này.</div> : null}
              </article>)}
            </div>)}
          </section>;
        })}</div>
      </> : null}
    </section>
    </FocusScope>
  </div>, document.body);
}
