# Oral Exam Admin Web — local prototype

Next.js 16 App Router + TypeScript prototype for the C4 Web quản trị container. It displays submissions, recording verification progress and receipts. Next.js is the requested framework; C4 itself specifies an in-browser SPA but does not choose a framework. C4 says this container still needs an ADR, so this prototype intentionally has no roles, exam configuration or grading workflow yet.

Run `npm install`, then `npm run dev`; open `http://localhost:3000`. Backend gateway defaults to `http://localhost:8080`; override with `NEXT_PUBLIC_API_BASE`.
