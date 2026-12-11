'use client';

import Image from 'next/image';
import { FormEvent, useState } from 'react';
import { LuLockKeyhole, LuMail, LuZap } from 'react-icons/lu';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function quickLogin() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(API + '/api/v1/auth/dev-login', { method: 'POST', credentials: 'include' });
      if (!response.ok) throw new Error('Đăng nhập nhanh chỉ bật khi backend cho phép trong môi trường dev.');
      window.location.assign('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không kết nối được máy chủ.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(API + '/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        throw new Error(response.status === 401 ? 'Email hoặc mật khẩu chưa chính xác.' : `Không thể đăng nhập (HTTP ${response.status}).`);
      }
      window.location.assign('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không kết nối được máy chủ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-layout">
        <section className="login-story" aria-label="Giới thiệu hệ thống">
          <div className="brand-lockup">
            <Image src="/logo-dai-hoc-fpt.webp" width={1200} height={468} alt="FPT Education and FPT University" className="fpt-logo login-logo" priority />
          </div>
          <p className="story-kicker">ORAL EXAM WORKSPACE</p>
          <h1>Điều hành kỳ thi nói<span>rõ ràng từng ca.</span></h1>
          <p className="story-copy">Không gian dành cho hội đồng và giám thị để quản lý lịch thi, phân công và điểm danh tập trung.</p>
          <div className="workflow-strip" aria-label="Các công việc chính">
            <div className="workflow-step"><span>01</span><strong>Lịch thi</strong></div>
            <div className="workflow-step"><span>02</span><strong>Phân công</strong></div>
            <div className="workflow-step"><span>03</span><strong>Điểm danh</strong></div>
          </div>
          <p className="story-caption">HỘI ĐỒNG <i /> GIÁM THỊ <i /> FPT UNIVERSITY</p>
        </section>

        <section className="login-card" aria-labelledby="login-title">
          <div className="auth-heading">
            <p className="auth-eyebrow">CỔNG NHÂN SỰ</p>
            <h2 id="login-title">Đăng nhập</h2>
            <p className="auth-description">Dùng tài khoản được cấp để tiếp tục.</p>
          </div>
          <form className="form-stack login-form" onSubmit={submit}>
            <label>Email
              <span className="login-input">
                <LuMail aria-hidden="true" size={15} />
                <input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ten@donvi.edu.vn" />
              </span>
            </label>
            <label>Mật khẩu
              <span className="login-input">
                <LuLockKeyhole aria-hidden="true" size={15} />
                <input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Nhập mật khẩu" />
              </span>
            </label>
            {error ? <p className="error" role="alert">{error}</p> : null}
            <button className="button primary full" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
            {process.env.NODE_ENV === 'development' ? <button className="button dev-login full" type="button" disabled={busy} onClick={() => void quickLogin()}><LuZap aria-hidden="true" size={14} /> Đăng nhập nhanh (Dev)</button> : null}
          </form>
          <div className="login-footer"><span>Tài khoản do Hội đồng cấp</span></div>
        </section>
      </div>
    </main>
  );
}
