# Pathway

Pathway is a full-stack internship and job application tracker. It gives a job seeker one calm place to save opportunities, move them through a pipeline, and remember upcoming application deadlines and follow-ups.

## What it does

- Create, edit, search, filter, and remove applications.
- Track each role through Saved, Applied, Interview, Offer, and Rejected.
- Record work arrangement, location, application URL, dates, and private notes.
- Export the complete application pipeline to a spreadsheet-ready CSV.
- See a live dashboard with pipeline totals, a response-rate calculation, and deadlines due in the next seven days.
- Review a lightweight insights page and get helpful empty, loading, and error states.

## Stack and structure

- **MongoDB + Mongoose:** validated application documents and indexed status/deadline fields.
- **Express + Node.js:** REST API, request validation, JSON errors, and MongoDB connection lifecycle.
- **React + Vite:** responsive dashboard, accessible form dialog, live search and status filters.

```text
server/
  src/
    models/          Mongoose application model
    routes/          Applications REST endpoints and aggregate stats
    validation/      Zod request schemas
    app.js           Express app and error handling
    index.js         MongoDB connection and HTTP server
    seed.js          Optional sample data
  test/              API and input-validation tests
src/
  App.jsx            Dashboard, pipeline, insights, and application form
  api.js             Frontend API client
  styles.css         Responsive visual system
```

## Run locally

Requirements: Node.js 20+, npm, and MongoDB running locally (or a MongoDB connection string).

1. Copy `.env.example` to `.env` and set `MONGODB_URI` if your database is not at `mongodb://127.0.0.1:27017/pathway`.
2. Install dependencies: `npm install`
3. Start the API and frontend: `npm run dev`
4. Open `http://localhost:5173`.
5. To load sample opportunities, run `npm run seed` in another terminal. It only seeds an empty collection and will refuse to change existing application data.

The API is available at `http://localhost:5000/api`. `GET /api/health` reports API and database connection status.

## Validate

- `npm test` runs the backend route and request-validation tests.
- `npm run build` creates the production frontend bundle in `dist/`.
- The tests cover API health, invalid required fields, invalid URLs, and unknown routes. For a full persistence check, start MongoDB and exercise create → edit/status update → list/filter → delete in the UI.

## Known limitations

- No authentication or multi-user data isolation. This is a local, single-user portfolio demo and should not be exposed as-is to the public internet.
- The database is the source of truth; the app needs a reachable MongoDB instance and does not provide offline persistence.
- The API does not currently paginate application lists.
- The Code0 usage log is provided separately. Only record activities after actually running Code0 and independently checking its output.

## Code0 assessment requirement

Use the Code0 VS Code extension during your own review/development session, then complete [`CODE0_USAGE.md`](./CODE0_USAGE.md) with the actual prompts, assistance received, and checks you ran. Do not copy example wording as a claim of work that did not happen.
