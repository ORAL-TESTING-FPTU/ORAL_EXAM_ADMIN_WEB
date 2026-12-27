'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuCircleAlert, LuCircleCheck, LuDownload, LuFileSpreadsheet, LuUpload, LuX } from 'react-icons/lu';
import * as XLSX from '@e965/xlsx';
import writeExcelFile from 'write-excel-file/browser';

export type StudentImportPayload = {
  username: string;
  fullName: string;
  email: string | null;
  password: string;
};

export type StaffImportPayload = {
  fullName: string;
  email: string;
  role: 'ADMIN' | 'COUNCIL' | 'PROCTOR';
  password: string;
};

type AccountImportPayload = StudentImportPayload | StaffImportPayload;
type ImportStatus = 'ready' | 'skipped' | 'created' | 'failed';
type ImportRow = {
  rowNumber: number;
  displayName: string;
  identifier: string;
  email?: string;
  role?: string;
  payload?: AccountImportPayload;
  status: ImportStatus;
  message: string;
};
type ExistingAccount = { username?: string | null; email: string | null };

export default function AccountExcelImport({ kind, existing, disabled, onCreate, onComplete }: {
  kind: 'students' | 'staff';
  existing: ExistingAccount[];
  disabled: boolean;
  onCreate: (payload: AccountImportPayload) => Promise<unknown>;
  onComplete: () => Promise<unknown>;
}) {
  const isStudent = kind === 'students';
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [finished, setFinished] = useState(false);

  function resetFile() {
    setFileName('');
    setRows([]);
    setError('');
    setFinished(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  function closeDialog() {
    if (importing) return;
    setOpen(false);
    setRows((current) => current.map((row) => ({ ...row, payload: undefined })));
  }

  async function downloadStudentTemplate() {
    setError('');
    try {
      const headers = ['username', 'fullName', 'email', 'password'];
      const guideStyle = { fontFamily: 'Aptos', fontSize: 10, textColor: '#455B54', backgroundColor: '#F4F8F6', wrap: true, alignVertical: 'center' as const, indent: 1 };
      const headerStyle = { ...guideStyle, fontWeight: 'bold' as const, textColor: '#FFFFFF', backgroundColor: '#126D5D' };
      const sheetData = [
        [{ value: 'TEMPLATE NHẬP TÀI KHOẢN SINH VIÊN', ...headerStyle, columnSpan: 4, fontFamily: 'Aptos Display', fontSize: 16, height: 36 }],
        [{ value: 'ORAL EXAM  |  QUẢN TRỊ TÀI KHOẢN', ...headerStyle, columnSpan: 4, textColor: '#126D5D', backgroundColor: '#EAF4F1', height: 24 }],
        [{ value: 'Nhập dữ liệu từ hàng 6 và giữ nguyên tên cột. Tên đăng nhập phải duy nhất. Có thể để trống email.', ...guideStyle, columnSpan: 4, height: 32 }],
        [
          'BẮT BUỘC – 1–100 ký tự, không có khoảng trắng',
          'BẮT BUỘC – 2–160 ký tự',
          'TÙY CHỌN – email duy nhất nếu có',
          'BẮT BUỘC – 12–256 ký tự',
        ].map((value) => ({ value, ...guideStyle, height: 30, fontSize: 9, fontWeight: 'bold' as const })),
        headers.map((value) => ({ value, ...headerStyle, height: 28 })),
      ];
      const result = await writeExcelFile(sheetData, {
        sheet: 'Students',
        showGridLines: false,
        stickyRowsCount: 5,
        columns: [34, 30, 34, 28].map((width) => ({ width })),
      }, { worker: false });
      const url = URL.createObjectURL(await result.toBlob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'student-account-template.xlsx';
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? `Không tạo được template Excel: ${cause.message}` : 'Không tạo được template Excel. Vui lòng thử lại.');
    }
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setFileName(file.name);
    setRows([]);
    setFinished(false);
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError('File vượt quá 5 MB. Hãy tách file nhỏ hơn rồi thử lại.');
      return;
    }

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) throw new Error('File Excel không có sheet dữ liệu.');
      const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1, defval: '', raw: false }) as unknown[][];
      const headerAliases: Record<string, string[]> = isStudent
        ? { username: ['username', 'studentusername', 'mssv', 'tendangnhap'], fullName: ['fullname', 'hoten', 'ten'], email: ['email'], password: ['password', 'matkhau'] }
        : { fullName: ['fullname', 'hoten', 'ten'], email: ['email'], role: ['role', 'vaitro'], password: ['password', 'matkhau'] };
      const requiredHeaderKeys = isStudent ? ['username', 'fullName', 'password'] : ['fullName', 'email', 'role', 'password'];
      const headerRowIndex = matrix.slice(0, 12).findIndex((cells) => {
        const normalized = cells.map((cell) => normalizeHeader(String(cell ?? '')));
        return requiredHeaderKeys.every((key) => findColumn(normalized, headerAliases[key]) !== undefined);
      });
      const headerRow = headerRowIndex >= 0 ? matrix[headerRowIndex].map((cell) => normalizeHeader(String(cell ?? ''))) : [];
      const columns = isStudent
        ? { username: findColumn(headerRow, headerAliases.username), fullName: findColumn(headerRow, headerAliases.fullName), email: findColumn(headerRow, headerAliases.email), password: findColumn(headerRow, headerAliases.password) }
        : { fullName: findColumn(headerRow, headerAliases.fullName), email: findColumn(headerRow, headerAliases.email), role: findColumn(headerRow, headerAliases.role), password: findColumn(headerRow, headerAliases.password) };
      const missing = requiredHeaderKeys.filter((key) => columns[key as keyof typeof columns] === undefined);
      if (missing.length || headerRowIndex < 0) throw new Error(`Không tìm thấy đủ tiêu đề cột: ${missing.join(', ') || 'hãy kiểm tra tên cột'}. Hãy tải template đúng loại tài khoản.`);

      const dataRows = matrix.slice(headerRowIndex + 1).map((cells, index) => ({ cells, rowNumber: index + headerRowIndex + 2 }))
        .filter(({ cells }) => cells.some((cell) => String(cell ?? '').trim() !== ''));
      if (!dataRows.length) throw new Error('Sheet chưa có dòng tài khoản nào để nhập.');
      if (dataRows.length > 1000) throw new Error('Mỗi lần nhập tối đa 1.000 tài khoản. Hãy tách file thành nhiều phần.');

      const usernames = new Set(existing.map((item) => normalizeValue(item.username)).filter(Boolean));
      const emails = new Set(existing.map((item) => normalizeValue(item.email)).filter(Boolean));
      const parsed = dataRows.map(({ cells, rowNumber }): ImportRow => {
        const valueAt = (column: number | undefined) => column === undefined ? '' : String(cells[column] ?? '').trim();
        const passwordAt = (column: number | undefined) => column === undefined ? '' : String(cells[column] ?? '');
        const fullName = valueAt(columns.fullName);
        const email = valueAt(columns.email).toLowerCase();
        const password = passwordAt(columns.password);
        const issues: string[] = [];
        let payload: AccountImportPayload | undefined;
        let identifier = email;
        let role: string | undefined;

        if (fullName.length < 2 || fullName.length > 160) issues.push('Họ tên phải có 2–160 ký tự.');
        if (!email && !isStudent) issues.push('Thiếu email.');
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push('Email không hợp lệ.');
        if (email.length > 254) issues.push('Email vượt quá 254 ký tự.');
        if (password.length < 12 || password.length > 256) issues.push('Mật khẩu phải có 12–256 ký tự.');

        if (isStudent) {
          const username = valueAt(columns.username).toLowerCase();
          identifier = username;
          if (!username || username.length > 100 || /\s/.test(username)) issues.push('Username phải có 1–100 ký tự và không chứa khoảng trắng.');
          if (usernames.has(normalizeValue(username))) issues.push('Username đã tồn tại hoặc bị lặp trong file.');
          if (email && emails.has(normalizeValue(email))) issues.push('Email đã tồn tại hoặc bị lặp trong file.');
          if (!issues.length) {
            payload = { username, fullName, email: email || null, password };
            usernames.add(normalizeValue(username));
            if (email) emails.add(normalizeValue(email));
          }
        } else {
          role = valueAt(columns.role).toUpperCase();
          if (!['ADMIN', 'COUNCIL', 'PROCTOR'].includes(role)) issues.push('Vai trò phải là ADMIN, COUNCIL hoặc PROCTOR.');
          if (emails.has(normalizeValue(email))) issues.push('Email đã tồn tại hoặc bị lặp trong file.');
          if (!issues.length) {
            payload = { email, fullName, role: role as StaffImportPayload['role'], password };
            emails.add(normalizeValue(email));
          }
        }
        return { rowNumber, displayName: fullName || 'Chưa có họ tên', identifier: identifier || '—', ...(email ? { email } : {}), ...(role ? { role } : {}), payload,
          status: issues.length ? 'skipped' : 'ready', message: issues.join(' ') || 'Sẵn sàng nhập.' };
      });
      setRows(parsed);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không đọc được file Excel. Hãy kiểm tra định dạng và thử lại.');
    }
  }

  async function importRows() {
    if (importing || disabled) return;
    const readyIndexes = rows.flatMap((row, index) => row.status === 'ready' && row.payload ? [index] : []);
    if (!readyIndexes.length) return;
    setImporting(true);
    setError('');
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(4, readyIndexes.length) }, async () => {
      while (cursor < readyIndexes.length) {
        const index = readyIndexes[cursor++];
        const row = rows[index];
        if (!row?.payload) continue;
        try {
          await onCreate(row.payload);
          setRows((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, payload: undefined, status: 'created', message: 'Đã tạo tài khoản.' } : item));
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'Tạo tài khoản thất bại.';
          setRows((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, payload: undefined, status: 'failed', message: message.includes('đã có tài khoản') || message.includes('đã tồn tại') ? 'Tài khoản bị trùng tại thời điểm nhập.' : message } : item));
        }
      }
    }));
    try {
      await onComplete();
      setFinished(true);
    } catch {
      setError('Tài khoản đã được xử lý nhưng danh sách chưa làm mới được. Hãy làm mới trang.');
    } finally {
      setImporting(false);
    }
  }

  const readyCount = rows.filter((row) => row.status === 'ready').length;
  const createdCount = rows.filter((row) => row.status === 'created').length;
  const skippedCount = rows.filter((row) => row.status === 'skipped').length;
  const failedCount = rows.filter((row) => row.status === 'failed').length;
  const title = isStudent ? 'Tài khoản sinh viên' : 'Tài khoản nhân sự';

  return <>
    <button className="button secondary account-import-trigger" type="button" aria-haspopup="dialog" disabled={disabled} onClick={() => { resetFile(); setOpen(true); }}>
      <LuUpload aria-hidden="true" />Nhập Excel
    </button>
    {open && typeof document !== 'undefined' ? createPortal(
      <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
        <section className="create-modal is-account-import" role="dialog" aria-modal="true" aria-labelledby="account-import-title">
          <header className="create-modal-head">
            <div className="create-modal-heading"><p className="eyebrow">NHẬP HÀNG LOẠT</p><h2 id="account-import-title">Import {title}</h2></div>
            <button className="icon-button" type="button" aria-label="Đóng import" disabled={importing} onClick={closeDialog}><LuX aria-hidden="true" /></button>
          </header>
          <div className="create-modal-body account-import-body">
            <div className="account-import-guidance">
              <span><LuFileSpreadsheet aria-hidden="true" /></span>
              <div><strong>Chọn file Excel .xlsx hoặc .xls</strong><p>{isStudent ? 'Bắt buộc: username, fullName, password; email là tùy chọn.' : 'Bắt buộc: email, fullName, role, password; role dùng ADMIN, COUNCIL hoặc PROCTOR.'} Đọc sheet đầu tiên, tối đa 1.000 dòng và 5 MB. Mật khẩu không hiện trong phần xem trước.</p></div>
            </div>
            <div className="account-import-controls">
              {isStudent ? (
                <button className="button secondary compact" type="button" onClick={() => void downloadStudentTemplate()}><LuDownload aria-hidden="true" />Tải mẫu Excel</button>
              ) : (
                <a className="button secondary compact" href="/staff-account-template.xlsx" download><LuDownload aria-hidden="true" />Tải mẫu Excel</a>
              )}
              <button className="button primary compact account-import-file-button" type="button" disabled={importing} onClick={() => inputRef.current?.click()}><LuUpload aria-hidden="true" />{fileName ? 'Đổi file' : 'Chọn file'}</button>
              <input ref={inputRef} className="account-import-hidden-input" type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" disabled={importing} onChange={(event) => void readFile(event)} />
            </div>
            {fileName ? <p className="account-import-filename"><LuFileSpreadsheet aria-hidden="true" />{fileName}</p> : null}
            {error ? <p className="flash error account-import-error" role="alert">{error}</p> : null}
            {rows.length ? <>
              <div className="account-import-summary" role="status">
                {finished ? <><strong>{createdCount} đã tạo</strong><span>{skippedCount} bỏ qua</span><span>{failedCount} lỗi</span></> : <><strong>{readyCount} sẵn sàng</strong><span>{skippedCount} dòng bỏ qua</span></>}
              </div>
              <div className="account-import-table-wrap">
                <table className="account-import-table">
                  <thead><tr><th>Dòng</th><th>Họ tên</th><th>{isStudent ? 'Username' : 'Email / vai trò'}</th><th>Kết quả</th></tr></thead>
                  <tbody>{rows.map((row) => <tr key={row.rowNumber} className={`is-${row.status}`}>
                    <td>{row.rowNumber}</td><td>{row.displayName}</td><td>{isStudent ? <>{row.identifier}{row.email ? <small>{row.email}</small> : null}</> : <>{row.identifier}<small>{row.role}</small></>}</td>
                    <td><span className="account-import-row-status">{row.status === 'created' ? <LuCircleCheck aria-hidden="true" /> : row.status === 'failed' || row.status === 'skipped' ? <LuCircleAlert aria-hidden="true" /> : null}{row.message}</span></td>
                  </tr>)}</tbody>
                </table>
              </div>
            </> : null}
            <footer className="account-import-footer">
              <button className="button secondary" type="button" disabled={importing} onClick={closeDialog}>Đóng</button>
              <button className="button primary" type="button" disabled={disabled || importing || finished || readyCount === 0} onClick={() => void importRows()}>
                {importing ? 'Đang nhập…' : finished ? 'Đã xử lý file' : `Nhập ${readyCount} tài khoản`}
              </button>
            </footer>
          </div>
        </section>
      </div>, document.body,
    ) : null}
  </>;
}

function normalizeHeader(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeValue(value: unknown) {
  return String(value ?? '').trim().toLowerCase();
}

function findColumn(headers: string[], aliases: string[]) {
  const index = headers.findIndex((header) => aliases.includes(header));
  return index < 0 ? undefined : index;
}
