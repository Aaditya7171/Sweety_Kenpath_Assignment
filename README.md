# Sweety

Sweety is a blood glucose tracker with an Express and PostgreSQL API written
in TypeScript and a React frontend written in JavaScript with JSX.

You can sign up, add or edit readings in four daily slots, and see your daily, month-to-date, and previous-month reports. You can also delete a reading if you entered it by mistake.

## Features

- User registration and login with cookie-based authentication.
- Add, edit, and delete glucose readings across four daily slots.
- Open **View reading history** on the dashboard to browse readings newest first, five per page.
- Daily, month-to-date, and previous-month reports.
- Input validation and duplicate reading prevention.
- Responsive interface with user-specific data.

## Tech Stack

- **Frontend:** React, Tailwind CSS, shadcn/ui, TanStack Query
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL (Neon)
- **Testing:** Vitest, Supertest

## Getting Started

Requires Node.js 24 and PostgreSQL database.

Install dependencies:

```
npm ci
```

Copy `.env.example` to `.env` and configure the database URL and JWT secret.

Run the migrations, seed the database, and start the application:

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

## Demo Account

- **Email:** demo@sweety.example
- **Password:** SweetyDemo123!

demo account comes with sample readings to explore the reports

## Testing

```sh
npm test
```

Integration tests cover authentication, reading validation, CRUD operations, report calculations, and user data isolation. Tests run in a temporary PostgreSQL schema that is removed afterward.

## Notes

All reading dates follow IST. Monthly reports cover the entire previous calendar month. Demo readings are synthetic.

## Future Improvements

- Glucose trend charts
- Redis-based report caching
- Automated reminders
- Docker support
- Doctor access

## Screenshot

<p align="center">
  <img src="./client/public/Screenshot%202026-11-28%20201052.png" alt="Sweety Dashboard" width="900" />
</p>
