# Oral Exam Admin Web — local prototype

Next.js App Router workspace for Admin, Council, and Proctor accounts. Admins manage staff accounts and have Council operations access. Council members manage student accounts, exam sessions, grading, and proctor assignments. Assigned proctors can open and complete their sessions and record attendance.

Run `npm install`, then `npm run dev`; open `http://localhost:3000`. Backend gateway defaults to `http://localhost:8080`; override with `NEXT_PUBLIC_API_BASE`.

Sign in with an account issued by an Admin. Admin, Council, and Proctor accounts use their assigned staff roles; students use their separate school-issued username and password in the exam client. In **Ca thi**, Council members can select a student account when adding a candidate or link the account to an existing roster entry.

For an active session, open its **Theo dõi** tab to see candidate exam progress. The table receives live updates through Server-Sent Events and reconnects automatically; use **Kết nối lại** to open a fresh stream manually.
