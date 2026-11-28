# Sweety

Sweety is a blood glucose tracker with an Express and PostgreSQL API written
in TypeScript and a React frontend written in JavaScript with JSX.

You can sign up, add or edit readings in four daily slots, and see your daily, month-to-date, and previous-month reports. You can also delete a reading if you entered it by mistake.

## Live Demo

[Open the deployed dashboard](https://iamsweety-pink.vercel.app/dashboard) and sign in with the shared demo account to explore the sample readings.

Email: `demo@sweety.example`
Password: `SweetyDemo123!` 

## Features

- User registration and login with cookie-based authentication.
- Add, edit, and delete glucose readings across four daily slots.
- Open View reading history on the dashboard to browse readings newest first, five per page.
- Daily, month-to-date, and previous-month reports.
- Input validation and duplicate reading prevention.
- Responsive interface with user-specific data.

## Tech Stack

- **Frontend:** React, Tailwind CSS, shadcn/ui, TanStack Query
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL (Neon)
- **Testing:** Vitest, Supertest

## Getting Started

Use Node.js 24. From the repository root, install the dependencies.

```sh
npm ci
```

Create a PostgreSQL database in Neon and copy its connection string from **Connect**. Copy `.env.example` to `.env` in the repository root. Set `DATABASE_URL` to that connection string and `JWT_SECRET` to a random secret of at least 32 bytes.

Run the migrations, load the demo account and sample readings, then start both the server and client.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

To run them separately, use `npm run dev -w server` and `npm run dev -w client` in two terminals.

## Testing

```sh
npm test
```

Integration tests cover authentication, reading validation, CRUD operations, report calculations, and user data isolation. Tests run in a temporary PostgreSQL schema that is removed afterward.

## Notes

With more time, I would make these improvements.

- Redis caching for faster report retrieval.
- BullMQ for background jobs and scheduled reading reminders.
- Docker Compose for easier local setup.
- Concurrency tests for simultaneous reading submissions.
- Field-level validation errors and improved accessibility.
## Screenshot

<p align="center">
  <img src="./client/public/Screenshot%202026-11-28%20201052.png" alt="Sweety Dashboard" width="900" />
</p>
