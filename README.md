# Oral Exam Admin Web — local prototype

Next.js App Router workspace for Admin, Council, and Proctor accounts. Admins manage staff accounts and have Council operations access. Council members manage student accounts, exam sessions, grading, and proctor assignments. Assigned proctors can open and complete their sessions and record attendance.

Run `npm install`, then `npm run dev`; open `http://localhost:3000`. The app connects to the local backend at `http://localhost:4000` by default through `NEXT_PUBLIC_API_BASE`; override it in `.env.local` when using another backend.

Sign in with an account issued by an Admin. Admin, Council, and Proctor accounts use their assigned staff roles; students use their separate school-issued username and password in the exam client. In **Ca thi**, Council members can select a student account when adding a candidate or link the account to an existing roster entry.

**Đăng nhập bằng Google** appears when the backend has `GOOGLE_CLIENT_ID` configured. Register the admin web origin in Google's **Authorized JavaScript origins** and its `/login` URL in **Authorized redirect URIs** (locally `http://localhost:3000/login`). Use the Gmail or Google Workspace address on your staff account. See “Google sign-in for staff” in the backend README for setup.

For an active session, open its **Theo dõi** tab to see candidate exam progress. The table receives live updates through Server-Sent Events and reconnects automatically; use **Kết nối lại** to open a fresh stream manually.
