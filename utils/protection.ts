export type ProtectionMode = 'OFF' | 'MONITOR' | 'ENFORCE';
export type GuardStatus = { status: 'ONLINE' | 'OFFLINE' | 'NOT_SEEN' | 'UNKNOWN'; findings: string[]; lastSeenAt: string | null };

export const protectionModes: { value: ProtectionMode; label: string; description: string }[] = [
  { value: 'OFF', label: 'Tắt', description: 'Thi như trước, không cần quyền quản trị trên máy sinh viên.' },
  { value: 'MONITOR', label: 'Chỉ ghi nhận', description: 'Ghi lại dấu hiệu gian lận để giám thị xem, không chặn sinh viên.' },
  { value: 'ENFORCE', label: 'Chặn', description: 'Sinh viên phải chạy phần bảo vệ và máy phải sạch mới mở được câu tiếp theo.' },
];
export const protectionModeLabel = (mode: ProtectionMode) => protectionModes.find((item) => item.value === mode)?.label ?? mode;

const toolNames: Record<string, string> = {
  ULTRAVIEWER: 'UltraViewer', TEAMVIEWER: 'TeamViewer', ANYDESK: 'AnyDesk', RUSTDESK: 'RustDesk', CHROME_REMOTE_DESKTOP: 'Chrome Remote Desktop',
  QUICK_ASSIST: 'Quick Assist', PARSEC: 'Parsec', SUNSHINE: 'Sunshine', NOMACHINE: 'NoMachine', SPLASHTOP: 'Splashtop', SUPREMO: 'Supremo',
  AEROADMIN: 'AeroAdmin', RADMIN: 'Radmin', DWSERVICE: 'DWService', TODESK: 'ToDesk', SUNLOGIN: 'Sunlogin', LOGMEIN: 'LogMeIn', SCREENCONNECT: 'ScreenConnect',
  ZOHO_ASSIST: 'Zoho Assist', REMOTE_UTILITIES: 'Remote Utilities', IPERIUS: 'Iperius Remote', GETSCREEN: 'Getscreen',
  OLLAMA: 'Ollama', LM_STUDIO: 'LM Studio', GPT4ALL: 'GPT4All', KOBOLDCPP: 'KoboldCpp', LLAMA_CPP: 'llama.cpp', MSTY: 'Msty', CLUELY: 'Cluely', INTERVIEW_CODER: 'Interview Coder',
};
const findingLabels: Record<string, string> = {
  REMOTE_SESSION: 'Máy đang bị điều khiển từ xa', EXTRA_DISPLAY: 'Nối thêm màn hình', USB_STORAGE: 'Cắm USB lưu trữ',
  NETWORK_UNLOCKED: 'Chưa khóa được mạng', WEBVIEW_OVERRIDE: 'App thi bị ép cài đặt lạ', HIDDEN_WINDOW: 'Cửa sổ ẩn khỏi ảnh chụp màn hình',
  VIRTUAL_MACHINE: 'Chạy trong máy ảo', SCAN_FAILED: 'Quét máy bị lỗi',
  BINARY_MISMATCH: 'App thi bị sửa đổi', DEBUGGER_ATTACHED: 'Có công cụ gỡ lỗi bám vào app',
};

export function findingLabel(finding: string): string {
  const tool = /^(REMOTE_TOOL|AI_TOOL)_(.+)$/.exec(finding);
  if (!tool) return findingLabels[finding] ?? finding;
  return `${tool[1] === 'AI_TOOL' ? 'App AI' : 'App điều khiển từ xa'}: ${toolNames[tool[2]] ?? tool[2]}`;
}

/** Keep in step with BLOCKING_FINDING in the API's exam-guard.mjs, which has the final say. */
export const isBlockingFinding = (finding: string) => /^(REMOTE_|AI_TOOL_|EXTRA_DISPLAY$|USB_STORAGE$|NETWORK_UNLOCKED$|WEBVIEW_OVERRIDE$|BINARY_MISMATCH$|DEBUGGER_ATTACHED$)/.test(finding);
