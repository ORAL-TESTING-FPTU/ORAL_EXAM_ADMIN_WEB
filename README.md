# Oral Exam Admin Web — local prototype

Next.js App Router workspace for council and proctor accounts. Council members manage student accounts, exam sessions, and proctor assignments. Assigned proctors can open and complete their sessions and record attendance.

Run `npm install`, then `npm run dev`; open `http://localhost:3000`. Backend gateway defaults to `http://localhost:8080`; override with `NEXT_PUBLIC_API_BASE`.

Sign in with the council email and password configured in the backend. Choose **Sinh viên** to create a school-issued username and password. In **Ca thi**, select the corresponding account when adding a candidate, or link the account to a candidate already on the roster. Linking the student account lets that student see the scheduled session and enter it once the session opens.

For an active session, open its **Theo dõi** tab to see candidate exam progress. The table receives live updates through Server-Sent Events and reconnects automatically; use **Kết nối lại** to open a fresh stream manually.
