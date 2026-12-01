# Ticketing admin dashboard

A small React and Vite admin interface. The frontend calls the existing API directly; demo records are kept in a separate in-memory adapter and never sent to the API.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `VITE_API_BASE_URL` to the backend API root, including `/api/v1`. For a local backend use `http://localhost:3000/api/v1`; for Render, use that service's deployed API URL plus `/api/v1`.
3. Set `VITE_DEMO_MODE=true` to enable the clearly labeled demo preview button. Set it to `false` to disable demo data.
4. Run `npm install`, then `npm run dev`, and open the Vite URL shown in the terminal (usually `http://localhost:5173`). Use an administrator account for live mode.

The backend must allow the frontend's origin through CORS (`CLIENT_URL` in the backend configuration) for browser requests and the refresh-token cookie. Keep the frontend and API on the same site for the current `SameSite=Lax` refresh cookie policy. The app keeps the access token in memory only. It never stores or displays passwords, password hashes, or refresh tokens.

Run `npm run build` to create the static production build in `dist/`.

## Live and demo coverage

- Live authentication uses `POST /auth/login`, refreshes expired access tokens through `POST /auth/refresh`, and ends sessions with `POST /auth/logout`. Only a login response with role `admin` opens the live dashboard.
- Live user rows use the admin-only `GET /users?page=1&pageSize=20` endpoint, including its `id`, `name`, `email`, `role`, `status`, `lastLoginAt`, and `createdAt` fields. Ban and Unban call `POST /users/:userId/ban` and `POST /users/:userId/unban`. The profile panel uses available list fields; phone and last-order details remain demo-only because the list route does not return them.
- Live event types and published event rows use `GET /event-types` and `GET /events`. Venue creation uses `POST /places`; numbered seats use `POST /places/:placeId/seats`; event creation, edits, publishing, and ticket tiers use `POST /events`, `PATCH /events/:id`, `POST /events/:id/publish`, and `POST /events/:eventId/ticket-types`. Newly created drafts and places are retained in the page session because the API has no list endpoints for them. Cancellation is available only in demo preview; the live API has no cancel or general event-status endpoint.
- Orders are demo-only. The current `GET /orders` and `GET /orders/:id` endpoints return data for the signed-in user, so the admin view does not call them.

## Backend endpoints needed for full live admin coverage

- `GET /admin/users/:userId` for additional admin-readable profile fields and `GET /admin/users/:userId/orders/latest` for the last-order panel.
- `GET /admin/orders` with pagination and customer/event summaries for the recent-orders view.
- `GET /admin/events` (or a status filter on an admin event list) to read drafts and all event statuses.
- An admin-only event cancellation or status-update route to cancel live events.
- `GET /places` and `GET /places/:placeId/seats` so existing venues and seat IDs can be selected after reloading the dashboard.
