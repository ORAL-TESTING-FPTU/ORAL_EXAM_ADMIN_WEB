'use client';

import Image from 'next/image';
import { FormEvent, useState } from 'react';
import { LuCircleAlert, LuLockKeyhole, LuMail, LuZap } from 'react-icons/lu';
import GoogleStaffSignIn from '@/components/GoogleStaffSignIn';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const showDevLogin = process.env.NODE_ENV === 'development'
  && (!API || API.includes('localhost') || API.includes('127.0.0.1') || API.includes('[::1]'));
const googleAuth = API + '/api/v1/auth/google';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function quickLogin(role: 'ADMIN' | 'COUNCIL' | 'PROCTOR') {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(API + '/api/v1/auth/dev-login', {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error === 'DEV_ROLE_ACCOUNT_NOT_CONFIGURED'
          ? `Chưa có tài khoản ${role} đang hoạt động trong database local.`
          : 'Đăng nhập nhanh chỉ bật khi backend cho phép trong môi trường dev.');
      }
      window.location.assign('/');
    } catch (cause) {
      setError(cause instanceof TypeError
        ? 'Không kết nối được máy chủ. Hãy kiểm tra backend đang chạy rồi thử lại.'
        : cause instanceof Error ? cause.message : 'Không kết nối được máy chủ.');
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
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!response.ok) {
        throw new Error(response.status === 401 ? 'Email hoặc mật khẩu chưa chính xác.' : `Không thể đăng nhập (HTTP ${response.status}).`);
      }
      window.location.assign('/');
    } catch (cause) {
      setError(cause instanceof TypeError
        ? 'Không kết nối được máy chủ. Hãy kiểm tra backend đang chạy rồi thử lại.'
        : cause instanceof Error ? cause.message : 'Không kết nối được máy chủ.');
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
          <p className="story-copy">Cổng nhân sự phân quyền cho quản trị viên, hội đồng và giám thị theo nhiệm vụ.</p>
          <div className="workflow-strip" aria-label="Các công việc chính">
            <div className="workflow-step"><span>01</span><strong>Lịch thi</strong></div>
            <div className="workflow-step"><span>02</span><strong>Phân công</strong></div>
            <div className="workflow-step"><span>03</span><strong>Điểm danh</strong></div>
          </div>
          <p className="story-caption">QUẢN TRỊ <i /> HỘI ĐỒNG <i /> GIÁM THỊ <i /> FPT UNIVERSITY</p>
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
                <input name="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ten@donvi.edu.vn" />
              </span>
            </label>
            <label>Mật khẩu
              <span className="login-input">
                <LuLockKeyhole aria-hidden="true" size={15} />
                <input name="password" autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Nhập mật khẩu" />
              </span>
            </label>
            {error ? <div className="login-error" role="alert"><LuCircleAlert aria-hidden="true" size={17} /><p>{error}</p></div> : null}
            <button className="button primary full" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
            <GoogleStaffSignIn endpoint={googleAuth} disabled={busy} onBusy={setBusy} onError={setError} />
            {showDevLogin ? <div className="dev-login-group" aria-label="Đăng nhập nhanh theo vai trò">
              <p>Đăng nhập nhanh (Dev)</p>
              {(['ADMIN', 'COUNCIL', 'PROCTOR'] as const).map((role) => (
                <button className="button dev-login full" key={role} type="button" disabled={busy} onClick={() => void quickLogin(role)}>
                  <LuZap aria-hidden="true" size={14} /> {role === 'ADMIN' ? 'Vào với quyền Quản trị viên' : role === 'COUNCIL' ? 'Vào với quyền Hội đồng' : 'Vào với quyền Giám thị'}
                </button>
              ))}
            </div> : null}
          </form>
          <div className="login-footer"><span>Tài khoản do Quản trị hệ thống cấp</span></div>
        </section>
      </div>
    </main>
  );
}
