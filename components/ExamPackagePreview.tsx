import { LuBookOpen, LuChevronDown, LuClock3, LuFileText, LuHash } from 'react-icons/lu';
import ExamAudioPlayer from './ExamAudioPlayer';
import { plainText } from '@/utils/plainText';

export type ExamPackagePreviewData = {
  schema: string;
  form: {
    sourceId: string;
    courseCode: string;
    formNo: string;
    title: string;
    totalMinutes: number;
    testingMinutes: number;
    totalPoints: number;
    rules: string[];
    parts: Array<{
      sourceId: string;
      partNo: number;
      title: string;
      skill: string;
      description: string | null;
      timeLimitSec: number;
      weightPct: number;
      rawPoints: number;
      sections: Array<{
        sourceId: string;
        code: string;
        orderNo: number;
        title: string;
        instructions: string;
        prepTimeSec: number | null;
        timeLimitSec: number;
        stimuli: Array<{
          sourceId: string;
          type: string;
          title: string | null;
          content: string | null;
          audioScript: string | null;
          audioUrl?: string | null;
          wordCount: number | null;
        }>;
        items: Array<{
          sourceId: string;
          itemNo: number;
          type: string;
          skillTag: string;
          questionType?: string | null;
          questionFormatCode?: string | null;
          questionFormatVersion?: number | null;
          questionFormatSnapshot?: Record<string, unknown> | null;
          componentData?: Record<string, string> | null;
          responseMode: string;
          promptText: string | null;
          imageUrl?: string | null;
          audioUrl?: string | null;
          blankPrefix: string | null;
          wordTarget: number | null;
          responseTimeSec: number | null;
          maxPoints: number;
        }>;
      }>;
    }>;
  };
};

export type ImportedExamMetadata = { revisionNo: number; checksum: string; importedAt: string };

function durationLabel(seconds: number) {
  if (seconds < 60) return `${seconds} giây`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds ? `${minutes} phút ${remainingSeconds} giây` : `${minutes} phút`;
}

function prettyLabel(value: string) {
  return value.replaceAll('_', ' ').toLocaleLowerCase('vi-VN').replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase('vi-VN'));
}

function safeMediaUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}

function uniqueStimuli(stimuli: ExamPackagePreviewData['form']['parts'][number]['sections'][number]['stimuli']) {
  const seen = new Set<string>();
  return stimuli.filter((stimulus) => {
    const content = plainText(stimulus.content || stimulus.audioScript);
    const key = [stimulus.title || '', content, stimulus.audioUrl || ''].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function ExamPackagePreview({ exam, importedExam }: {
  exam: ExamPackagePreviewData;
  importedExam: ImportedExamMetadata;
}) {
  const { form } = exam;

  return (
    <div className="exam-review">
      <header className="exam-review-header">
        <div className="exam-review-title-row">
          <span className="exam-review-icon"><LuBookOpen aria-hidden="true" /></span>
          <div className="exam-review-title">
            <p className="eyebrow">BẢN ĐỀ ĐÃ GHIM TRONG CA</p>
            <h1>{form.title}</h1>
            <p>{form.courseCode} <span>·</span> Form {form.formNo} <span>·</span> Revision {importedExam.revisionNo}</p>
          </div>
        </div>
        <div className="exam-review-summary" aria-label="Thông tin đề thi">
          <span><LuClock3 aria-hidden="true" /><strong>{form.totalMinutes} phút</strong></span>
          <span><LuFileText aria-hidden="true" /><strong>{form.parts.length} phần</strong></span>
          <span><LuHash aria-hidden="true" /><strong>{form.totalPoints} điểm</strong></span>
        </div>
      </header>

      <div className="exam-review-content">
        <div className="exam-review-toolbar">
          <div><strong>Nội dung đề</strong><span>{form.parts.length} phần thi · {form.testingMinutes} phút làm bài</span></div>
          <details className="exam-review-revision">
            <summary>Thông tin bản đề <LuChevronDown aria-hidden="true" /></summary>
            <div><span>Checksum</span><code title={importedExam.checksum}>{importedExam.checksum}</code><span>Đã nạp lúc</span><strong>{new Date(importedExam.importedAt).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })}</strong></div>
          </details>
        </div>

        {form.rules.length > 0 ? <details className="exam-review-rules">
          <summary><span>Lưu ý làm bài</span><small>{form.rules.length} lưu ý <LuChevronDown aria-hidden="true" /></small></summary>
          <ul>{form.rules.map((rule, index) => <li key={`${index}-${rule}`}>{plainText(rule)}</li>)}</ul>
        </details> : null}

        <div className="exam-review-parts">
          {form.parts.map((part, partIndex) => {
            const questionCount = part.sections.reduce((total, section) => total + section.items.length, 0);
            const partDescription = plainText(part.description);
            return <details className="exam-review-part" key={part.sourceId} open={partIndex === 0}>
              <summary>
                <span className="exam-review-part-number">{String(part.partNo).padStart(2, '0')}</span>
                <span className="exam-review-part-copy"><small>PHẦN {part.partNo} · {prettyLabel(part.skill)}</small><strong>{part.title}</strong><span>{part.sections.length} mục · {questionCount} câu{partDescription ? ` · ${partDescription}` : ''}</span></span>
                <span className="exam-review-part-stats"><strong>{durationLabel(part.timeLimitSec)}</strong><small>{part.weightPct}% · {part.rawPoints} điểm</small></span>
                <LuChevronDown className="exam-review-chevron" aria-hidden="true" />
              </summary>
              <div className="exam-review-sections">
                {part.sections.map((section) => {
                  const instructions = plainText(section.instructions);
                  return <details className="exam-review-section" key={section.sourceId}>
                  <summary>
                    <span className="exam-review-section-copy"><strong>{section.title}</strong><small>{section.code} · {section.items.length} câu</small></span>
                    <span className="exam-review-section-time">{durationLabel(section.timeLimitSec)}{section.prepTimeSec ? ` · Chuẩn bị ${durationLabel(section.prepTimeSec)}` : ''}</span>
                    <LuChevronDown className="exam-review-chevron" aria-hidden="true" />
                  </summary>
                  <div className="exam-review-section-body">
                    {instructions ? <p className="exam-review-instructions">{instructions}</p> : null}
                    {uniqueStimuli(section.stimuli).map((stimulus) => {
                      const content = plainText(stimulus.content || stimulus.audioScript);
                      const audioUrl = safeMediaUrl(stimulus.audioUrl);
                      return content || audioUrl ? <article className="exam-review-stimulus" key={stimulus.sourceId}>
                        <strong>{stimulus.title || prettyLabel(stimulus.type)}</strong>
                        {content ? <p>{content}</p> : null}
                        {audioUrl ? <ExamAudioPlayer src={audioUrl} label={stimulus.title || prettyLabel(stimulus.type)} /> : null}
                        {stimulus.wordCount ? <small>{stimulus.wordCount} từ</small> : null}
                      </article> : null;
                    })}
                    {section.items.length > 0 ? <ol className="exam-review-items">
                      {section.items.map((item) => <li key={item.sourceId}>
                        <span className="exam-review-item-number">{item.itemNo}</span>
                        <div>
                          <div className="exam-review-item-labels"><span>{prettyLabel(item.type)}</span><span>{prettyLabel(item.skillTag)}</span>{item.questionFormatCode ? <span>{prettyLabel(item.questionFormatCode)}</span> : null}</div>
                          {item.promptText || item.blankPrefix ? <p>{plainText(item.promptText || item.blankPrefix)}</p> : <p>Không có nội dung câu hỏi.</p>}
                          {safeMediaUrl(item.imageUrl) ? <img className="exam-review-item-image" src={safeMediaUrl(item.imageUrl)!} alt={`Hình minh họa câu ${item.itemNo}`} loading="lazy" /> : null}
                          {safeMediaUrl(item.audioUrl) ? <ExamAudioPlayer src={safeMediaUrl(item.audioUrl)!} label={`Câu ${item.itemNo}`} /> : null}
                          <small>{item.responseMode === 'SPEAK_ALOUD' ? 'Trả lời nói' : 'Trả lời viết'}{item.responseTimeSec ? ` · ${durationLabel(item.responseTimeSec)}` : ''} · {item.maxPoints} điểm{item.wordTarget ? ` · ${item.wordTarget} từ` : ''}</small>
                        </div>
                      </li>)}
                    </ol> : <p className="exam-review-empty">Mục này chưa có câu hỏi.</p>}
                  </div>
                </details>;
                })}
              </div>
            </details>;
          })}
        </div>
      </div>
    </div>
  );
}
