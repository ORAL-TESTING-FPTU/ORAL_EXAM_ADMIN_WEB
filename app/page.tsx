'use client';

import { useCallback, useEffect, useState } from 'react';

type Submission = {
  id: string;
  examId: string;
  candidateRef: string;
  status: string;
  receiptId: string | null;
  recordingCount: number;
  verifiedCount: number;
};

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const statusLabels: Record<string, string> = {
  OPEN: 'Mở',
  FINALIZING: 'Đang hoàn tất',
  RECEIPTED: 'Đã nhận bài',
  LOCKED: 'Đã khóa',
};

export default function AdminDashboard() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/v1/submissions`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`API trả về ${response.status}`);
      const data = (await response.json()) as Submission[];
      setSubmissions(data);
      setError('');
      setUpdatedAt(new Date().toLocaleTimeString('vi-VN'));
    } catch (cause) {
      setError(`Không kết nối được API tại ${API}. Hãy khởi động backend. (${cause instanceof Error ? cause.message : 'Lỗi mạng'})`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const pendingCount = submissions.reduce((sum, item) => sum + item.recordingCount - item.verifiedCount, 0);
  const receiptedCount = submissions.filter((item) => item.receiptId).length;

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">O</span><div><strong>ORAL</strong><small>EXAM OPERATIONS</small></div></div>
        <div className="connection"><i /> Prototype · local environment</div>
      </header>

      <section className="intro">
        <div><p className="eyebrow">TRUNG TÂM ĐIỀU HÀNH</p><h1>Giám sát kỳ thi</h1><p className="muted">Theo dõi tiến trình nộp và xác minh bài nói.</p></div>
        <button className="button secondary" onClick={() => void load()}>Làm mới</button>
      </section>

      <section className="metrics">
        <article><span>Tổng bài nộp</span><strong>{submissions.length}</strong></article>
        <article><span>Đang chờ xác minh</span><strong>{pendingCount}</strong></article>
        <article><span>Đã có biên nhận</span><strong>{receiptedCount}</strong></article>
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Bài nộp gần đây</h2><p className="muted">Cập nhật tự động mỗi 8 giây</p></div><span className="muted">{updatedAt ? `Cập nhật ${updatedAt}` : ''}</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Ứng viên</th><th>Ca thi</th><th>Ghi âm</th><th>Trạng thái</th><th>Biên nhận</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={5} className="empty">Đang tải dữ liệu…</td></tr> : submissions.length ? submissions.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.candidateRef}</strong><small>{item.id.slice(0, 8)}</small></td>
                  <td>{item.examId}</td>
                  <td>{item.verifiedCount}/{item.recordingCount} xác minh</td>
                  <td><span className={`badge ${item.status.toLowerCase()}`}>{statusLabels[item.status] ?? item.status}</span></td>
                  <td>{item.receiptId ? <code>{item.receiptId.slice(0, 12)}…</code> : <span className="muted">Chưa có</span>}</td>
                </tr>
              )) : <tr><td colSpan={5} className="empty">Chưa có bài nộp. Tạo bài từ ứng dụng Desktop prototype.</td></tr>}
            </tbody>
          </table>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </section>

      <footer>Hệ thống thi nói · Prototype theo C4 / ADR-0001—0018</footer>
    </main>
  );
}
