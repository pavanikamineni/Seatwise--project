# SeatWise – Smart Examination Seating & Hall Allocation System

MERN-stack app that lets admins and exam officers model the campus, schedule exams,
auto-allocate seats with branch separation, review the plan on a visual seat grid,
and publish it. Students see their timetable and seat and download a hall ticket;
anyone can look up a published seat by roll number on the landing page.

## Tech stack
| Layer | Tech |
|---|---|
| Frontend | React 19, React Router 7, Axios, Vite |
| Backend | Node.js 18+, Express 5, Mongoose 9 |
| Database | MongoDB 6+ |
| Auth & security | JWT, bcrypt, role guards, Helmet, rate limiting |
| PDF | PDFKit (hall tickets) |

## Folder structure
```
seatwise/
├── server/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── models/        User, Building, Floor, Hall, Subject, Student, Exam, SeatingPlan, Allocation
│   │   ├── middleware/    auth.js (JWT + roles), error.js
│   │   ├── routes/        auth, campus (buildings/floors/halls/subjects), students, exams, plans, me, public
│   │   ├── services/      allocator.js (seat algorithm), conflicts.js (clash check), schedule.js
│   │   ├── utils/         hallTicket.js (PDF), httpError.js
│   │   ├── app.js, server.js, seed.js
│   └── tests/allocator.test.js
└── client/
    └── src/
        ├── api.js, auth.jsx, App.jsx, styles.css
        ├── components/    StaffLayout, ResourcePage (generic CRUD), Alert
        └── pages/         Landing, Login, Dashboard, Campus, Subjects, Students,
                           Exams, Plans, PlanDetail (seat planner), Users, StudentHome
```

## Run it locally
Prerequisites: Node.js 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. backend
cd server
cp .env.example .env           # edit MONGO_URI / JWT_SECRET if needed
npm install
npm run seed                   # demo data (wipes the seatwise DB)
npm run dev                    # http://localhost:5000

# 2. frontend (new terminal)
cd client
npm install
npm run dev                    # http://localhost:5173  (proxies /api to :5000)
```

Demo logins after seeding:

| Role | Username | Password |
|---|---|---|
| Admin | admin@seatwise.edu | admin123 |
| Officer | officer@seatwise.edu | officer123 |
| Student | 23EC001 (any seeded roll no) | same as roll no, e.g. 23EC001 |

Try it: log in as officer → **Seating Plans** → *Generate* on the first slot → *Run allocation* →
swap a few seats → *Publish*. Then search `23EC001` on the landing page, or log in as that student
and download the hall ticket.

## Tests
```bash
cd server && npm test     # allocator + conflict-detection unit tests (no DB needed)
```

## Production build
```bash
cd client && npm run build
cd ../server && NODE_ENV=production npm start   # serves client/dist and the API on :5000
```

## Roles
| Action | Admin | Officer | Student |
|---|---|---|---|
| Manage buildings, floors, halls, subjects, students, exams | ✓ | ✓ | |
| Generate / edit / publish seating plans | ✓ | ✓ | |
| Unpublish (unlock) a plan | ✓ | | |
| Create staff accounts | ✓ | | |
| View own timetable, seat, hall ticket | | | ✓ |

See the project report for the architecture, schema, API list and algorithm write-up.
