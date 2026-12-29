'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';

const unavailable = 'Tạm thời không thể đăng nhập bằng Google. Vui lòng thử lại hoặc dùng mật khẩu.';
const googleError = new Map([
  ['GOOGLE_DOMAIN_NOT_ALLOWED', 'Email Google không thuộc tên miền được phép. Vui lòng dùng tài khoản do đơn vị cấp.'],
  ['GOOGLE_STAFF_ACCOUNT_REQUIRED', 'Email Google không khớp tài khoản nhân sự đang hoạt động hoặc tài khoản đã liên kết với Google khác.'],
  ['GOOGLE_CHALLENGE_EXPIRED', 'Yêu cầu đăng nhập Google đã hết hạn. Vui lòng bấm lại nút Google.'],
  ['INVALID_GOOGLE_CREDENTIAL', 'Không xác minh được tài khoản Google. Vui lòng thử lại.'],
]);

async function requestNonce(endpoint: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(endpoint + '/challenge', { method: 'POST', credentials: 'include', cache: 'no-store', signal });
  if (!response.ok) throw new Error(unavailable);
  const data = await response.json();
  if (typeof data?.nonce !== 'string') throw new Error(unavailable);
  return data.nonce;
}

export default function GoogleStaffSignIn({ endpoint, disabled, onBusy, onError }: {
  endpoint: string;
  disabled: boolean;
  onBusy: (value: boolean) => void;
  onError: (message: string) => void;
}) {
  const inFlight = useRef(false);
  const [clientId, setClientId] = useState('');
  const [allowedDomain, setAllowedDomain] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint + '/status', { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!controller.signal.aborted && typeof data?.clientId === 'string') {
          setClientId(data.clientId);
          setAllowedDomain(typeof data.allowedDomain === 'string' ? data.allowedDomain : '');
        }
      }).catch(() => {});
    return () => controller.abort();
  }, [endpoint, onError]);

  const signIn = useCallback(async (credential: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    onBusy(true);
    onError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(googleError.get(result?.error) ?? unavailable);
      }
      window.location.assign('/');
    } catch (error) {
      onError(error instanceof Error && !(error instanceof TypeError) ? error.message : unavailable);
      inFlight.current = false;
      onBusy(false);
    }
  }, [endpoint, onBusy, onError]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (!params.has('state') || (!params.has('id_token') && !params.has('error'))) return;
    const expected = sessionStorage.getItem('staff_google_state');
    sessionStorage.removeItem('staff_google_state');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (!expected || params.get('state') !== expected) {
      onError(unavailable);
      return;
    }
    const credential = params.get('id_token');
    if (credential) void signIn(credential);
    else onError(unavailable);
  }, [signIn, onError]);

  async function beginGoogleSignIn() {
    onBusy(true);
    onError('');
    try {
      const nonce = await requestNonce(endpoint);
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const state = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('staff_google_state', state);
      const params = new URLSearchParams({ client_id: clientId, redirect_uri: window.location.origin + '/login', response_type: 'id_token', scope: 'openid email', nonce, state });
      if (allowedDomain) params.set('hd', allowedDomain);
      window.location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + params.toString());
    } catch {
      onError(unavailable);
      onBusy(false);
    }
  }

  if (!clientId) return null;
  return (
    <div className="login-google">
      <span className="login-divider" aria-hidden="true">hoặc</span>
      <button className="button full login-google-button" type="button" disabled={disabled} onClick={() => void beginGoogleSignIn()}>
        <FcGoogle aria-hidden="true" size={18} />
        <span>Đăng nhập bằng Google</span>
      </button>
    </div>
  );
}
