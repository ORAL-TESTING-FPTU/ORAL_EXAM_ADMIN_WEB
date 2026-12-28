<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Thiết kế giao diện

- Khi thiết kế mới hoặc chỉnh sửa giao diện, sử dụng component shadcn/ui. Kiểm tra và tái sử dụng các component trong `components/ui` trước khi tạo component mới.
- Nếu còn thiếu, bổ sung component shadcn/ui theo mẫu New York vào `components/ui`, dùng Radix UI cho các hành vi tương tác và CSS Modules theo quy ước của dự án. Giữ màu sắc, kích thước và trạng thái nhất quán với giao diện hiện có.
- Ưu tiên ghép các component có sẵn. Tránh viết lại nút, ô nhập, hộp thoại hay nhóm lựa chọn riêng cho từng màn hình khi đã có component tương ứng.
- Kiểm tra nhãn truy cập, thao tác bàn phím, trạng thái focus, disabled, lỗi và hiển thị trên màn hình nhỏ. Chạy `npm run typecheck` sau khi sửa.
