'use client';

import { useEffect, useState } from 'react';
import { LuCheck, LuKeyRound, LuCopy, LuPlus, LuRefreshCw } from 'react-icons/lu';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Table } from './ui/table';
import styles from './TokenManager.module.css';

type Token = {
  id: string; name: string; prefix: string; created_at: string; expires_at: string;
  revoked_at: string | null; last_used_at: string | null;
};
type Api = <T>(path: string, init?: RequestInit) => Promise<T>;
const path = '/api/v1/system-admin/tokens';
const date = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN', {
  dateStyle: 'short', timeStyle: 'short',
}) : 'Chưa sử dụng';
const expired = (item: Token) => Date.parse(item.expires_at) <= Date.now();

function CopyToken({ value }: { value: string }) {
  const [status, setStatus] = useState('');
  const label = 'Sao chép token';
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  return <>
    <Button type="button" variant="ghost" size="icon" title={status || label} aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setStatus('Đã sao chép');
        } catch { setStatus('Không thể sao chép'); }
      }}>
      {status.startsWith('Đã') ? <LuCheck /> : <LuCopy />}
    </Button>
    <small role="status">{status}</small>
  </>;
}

export default function TokenManager({ api }: { api: Api }) {
  const [items, setItems] = useState<Token[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [rotating, setRotating] = useState(false);
  const [modal, setModal] = useState<'new' | Token | null>(null);
  const [secret, setSecret] = useState('');

  const [name, setName] = useState('');
  const [days, setDays] = useState('30');

  async function load() {
    setBusy(true);
    setError('');
    try { setItems(await api<Token[]>(path)); }
    catch { setError('Không tải được danh sách token. Hãy thử lại.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, [api]);

  function close() {
    setModal(null);
    setRotating(false);
    setSecret('');

    setName('');
    setDays('30');
    setError('');
  }

  async function submit() {
    if (!modal || busy) return;
    setBusy(true);
    setError('');
    try {
      if (modal === 'new') {
        const result = await api<{ token: string; item: Token }>(path, {
          method: 'POST', body: JSON.stringify({ name: name.trim(), days: Number(days) }),
        });
        setItems(prev => [result.item, ...prev]);
        setSecret(result.token);
      } else if (rotating) {
        const result = await api<{ token: string; item: Token }>(path + '/' + modal.id + '/rotate', {
          method: 'POST', body: JSON.stringify({ prefix: modal.prefix }),
        });
        setItems(prev => prev.map(item => item.id === result.item.id ? result.item : item));
        setSecret(result.token);
      } else {
        const updated = await api<Token>(path + '/' + modal.id, { method: 'DELETE' });
        setItems(prev => prev.map(item => item.id === updated.id ? updated : item));
        close();
      }
    } catch { setError('Thao tác thất bại. Hãy làm mới danh sách và thử lại.'); }
    finally { setBusy(false); }
  }

  return <section className={styles.page}>
    <header className={styles.heading}>
      <div>
        <h1>Quản lý token API</h1>
        <p>Cho phép hệ thống khác đọc danh sách kỳ thi.</p>
      </div>
      <div className={styles.actions}>
        <Button variant="outline" size="icon" title="Làm mới danh sách" disabled={busy} onClick={load} aria-label="Làm mới danh sách"><LuRefreshCw /></Button>
        <Button disabled={busy} onClick={() => { setError(''); setModal('new'); }}><LuPlus /> Tạo token</Button>
      </div>
    </header>
    <div className={styles.panel}>
      {error && !modal ? <p className={styles.notice} role="alert">{error}</p> :
        busy && !items.length ? <p className={styles.notice} role="status">Đang tải…</p> :
        !items.length ? <div className={styles.empty}>
          <span><LuKeyRound aria-hidden="true" /></span>
          <div><strong>Chưa có token API</strong></div>
        </div> :
        <Table label="token API" items={items} columns={[
          { label: 'Hệ thống', render: t => <><strong>{t.name}</strong><div className={styles.token}><code>{t.prefix}…</code></div></> },
          { label: 'Trạng thái', render: t => t.revoked_at
            ? <Badge variant="destructive">Đã thu hồi</Badge>
            : expired(t) ? <Badge variant="secondary">Hết hạn</Badge>
            : <Badge>Đang hoạt động</Badge> },
          { label: 'Ngày tạo', render: t => date(t.created_at) },
          { label: 'Hết hạn', render: t => date(t.expires_at) },
          { label: 'Dùng gần nhất', render: t => date(t.last_used_at) },
          { label: 'Thao tác', render: t => t.revoked_at || expired(t) ? '—' :
            <div className={styles.actions}>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => { setRotating(true); setModal(t); }}>Cấp lại</Button>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setModal(t)}>Thu hồi</Button>
            </div> },
        ]} />}
    </div>
    <Dialog open={!!modal} onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className={styles.dialog}>
        <DialogTitle>{secret ? (rotating ? 'Đã cấp lại token' : 'Đã tạo token') : rotating ? 'Cấp lại token?' : modal === 'new' ? 'Tạo token API' : 'Thu hồi token?'}</DialogTitle>
        <DialogDescription>{secret ? 'Sao chép và lưu token ngay. Bạn sẽ không thể xem lại sau khi đóng.' :
          modal === 'new' ? 'Token chỉ có quyền đọc danh sách kỳ thi.' :
          rotating && modal ? <>Token cũ của <strong>{modal.name}</strong> sẽ ngừng hoạt động ngay. Hạn dùng vẫn là {date(modal.expires_at)}. Hãy cập nhật token mới trên hệ thống kết nối.</> :
          modal && <>Hệ thống <strong>{modal.name}</strong> sẽ mất quyền truy cập bằng token {modal.prefix}… ngay lập tức.</>}</DialogDescription>
        {secret ? <>
          <div className={styles.token}>
            <Input readOnly aria-label="Token mới" value={secret} onFocus={e => e.target.select()} />
            <CopyToken value={secret} />
          </div>
          <div className={styles.actions}>
            <Button onClick={close}>Đóng</Button>
          </div>
        </> : <form onSubmit={event => { event.preventDefault(); void submit(); }}>
          {modal === 'new' && <>
            <label htmlFor="integration-name">Tên hệ thống</label>
            <Input id="integration-name" required maxLength={80} value={name} placeholder="Ví dụ: Hệ thống chấm thi" onChange={e => setName(e.target.value)} />
            <strong>Thời hạn</strong>
            <RadioGroup aria-label="Thời hạn" value={days} onValueChange={setDays}>
              {['7','30','90','365'].map(d => <label key={d}><RadioGroupItem value={d} /> {d} ngày</label>)}
            </RadioGroup>
          </>}
          <div className={styles.actions}>
            <Button type="button" variant="outline" disabled={busy} onClick={close}>Hủy</Button>
            <Button type="submit" variant={rotating || modal === 'new' ? 'default' : 'destructive'} disabled={busy || (modal === 'new' && !name.trim())}>
              {modal === 'new' ? 'Tạo token' : rotating ? 'Cấp lại' : 'Thu hồi'}
            </Button>
          </div>
        </form>}
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  </section>;
}
