# Project Planning — Classroom / Lab Reservation System

## 1. Technologies

### Frontend
* Vite
* Tailwind CSS
* `sessionStorage` (JWT & session state)
* Axios (HTTP client + auth/error interceptors)

### Backend
* Flask
* ORM (e.g., SQLAlchemy)
* Pagination (`limit <= 12`)
* JWT authentication
* Query & interval filtering

---

## 2. App Process Sketch

1. **Authentication:** The user submits email and password on the Login page (`POST /auth/login`). The backend validates credentials against an active, non-deleted account and issues a JWT, which the frontend stores in `sessionStorage` and attaches automatically via an Axios request interceptor.
2. **2-Hour Live Room Status:** On the Rooms page, the frontend requests `GET /rooms/availability` for the upcoming 2 hours (`[now, now + 2h)` computed on the server, or a custom interval/day filter). The backend queries non-deleted rooms and overlapping `confirmed` reservations, derives each room's status (`out_of_service`, `reserved`, or `available`), and returns a paginated list (`limit <= 12`).
3. **Inspecting or Booking a Room:**
   * Clicking an `available` room leads to the reservation flow with that room preselected (`POST /reservations`). The backend validates school hours, duration, and room state, then checks for overlapping `confirmed` bookings inside an atomic transaction—returning `201 Created` on success or `409 Conflict` if taken.
   * Clicking a `reserved` room opens room details showing who reserved it and contact options (`mailto:` / WhatsApp). If the logged-in user owns the reservation or is an `admin`, they can release/cancel it (`PATCH /reservations/:id/cancel` or `DELETE /reservations/:id`) after confirmation.
4. **History, Profile & Admin Operations:** Users can filter past/recent reservations (`GET /reservations/history`) and update their own profile (`GET` / `PATCH /profile`). Admins can manage rooms (`POST` / `PATCH` / `DELETE /rooms`) and teacher accounts (`GET` / `POST` / `PATCH` / `DELETE /teachers`, `/teachers/:id/status`), with confirmation modals required for destructive or risky actions.

---

## 3. Entities & Data Rules

### Labs (`labs`)
* `id` (Primary Key)
* `name` (Unique among non-deleted labs)
* `active` (Boolean — `false` indicates `out_of_service`)
* `deleted` (Boolean — soft delete flag)

### Users (`users`)
* `id` (Primary Key)
* `name`
* `email` (Unique)
* `password_hash`
* `phone` (Optional — for `mailto:` / WhatsApp contact)
* `role` (`teacher` | `admin`)
* `active` (Boolean)
* `deleted` (Boolean — soft delete flag)

### Reservations (`reservations`)
* `id` (Primary Key)
* `lab_id` (Foreign Key -> `labs.id`)
* `teacher_id` (Foreign Key -> `users.id`)
* `starts_at` (UTC Datetime / Timestamp)
* `ends_at` (UTC Datetime / Timestamp)
* `status` (`confirmed` | `cancelled`)
* `created_at` (Timestamp)

### Core Scheduling & Data Integrity Rules
* **Free Is Derived, Not Stored:** Unbooked slots have no rows. A lab is `out_of_service` when `active = false`, `reserved` when a `confirmed` reservation overlaps `[windowStart, windowEnd)`, and `available` otherwise.
* **Overlap Condition:** Two intervals `[start_a, end_a)` and `[start_b, end_b)` overlap iff `start_a < end_b AND end_a > start_b`.
* **New Row on Booking:** Always insert a new `confirmed` record after checking for overlaps inside a transaction—never overwrite or reuse a `cancelled` row.
* **Soft Deletes:** Exclude `deleted = true` from active room/teacher lists and booking choices, while keeping joined records in history logs so past bookings remain readable.
* **School Hours & Pagination:** Enforce allowed hours/days on both UI and backend validation; cap list endpoints at `limit <= 12`.

---

## 4. Pages, Roles & Actions

### Home
* Minimal landing/redirect or basic info; safe to remove if `/login` or `/rooms` is the primary entry point.

### Login
* Sign in with email and password -> `POST /auth/login` -> store token in `sessionStorage` -> redirect to Rooms page; show errors for bad credentials or inactive accounts.

### Rooms Page (Main 2h View)
* Shows rooms (`limit <= 12`), status (`available`, `reserved`, `out_of_service`), and reserving teacher's name for the upcoming 2 hours (or custom day/interval filter).
* Shows an "all free" state when no active room is booked; clicking a free room goes to booking, and clicking an occupied room opens room details.

### Reservations Page
* Shows upcoming reservations (`limit <= 12`) with `day` or `start - end` filters (excluding disallowed non-school times).
* Teachers can create reservations (`POST /reservations`) and cancel their own upcoming reservations (with confirmation).

### Room Page (`/rooms/:id`)
* Shows room name, status, and booking info (or reserve button if available and active).
* Allows redirecting to teacher contact (`mailto:` / WhatsApp) when occupied, cancelling if booking owner or admin, or managing room status/deletion (with confirmation) for admin.

### Profile Page
* Shows current user's profile and lets teachers/users update allowed own info (`PATCH /profile`).
* Admin teacher deactivation/removal lives under teacher management rather than self-profile.

### History Page
* Shows recent/past reservations (`limit <= 12`) searchable by room or teacher and filterable by `day` or `start - end`.

### Teachers Page (Admin)
* Shows non-admin, non-deleted teachers (`limit <= 12`) with search, link to Add New Teacher, and link to inspect a teacher profile.

### Add New Room (Admin)
* Form to add a room by `name` (and remove/deactivate existing rooms with confirmation).

### Add New Teacher (Admin)
* Form to create a teacher account with required profile/contact/auth fields (`POST /teachers`).

---

## 5. API Endpoints & Logic

| Method | Endpoint | Role | Logic |
|---|---|---|---|
| `POST` | `/auth/login` | All | Verify `email` and `password` against `active = true` and `deleted = false` user; reject inactive/deleted users; return JWT. |
| `GET` | `/profile` | Auth required | Return authenticated user's profile (`id`, `name`, `email`, `phone`, `role`, `active`). |
| `PATCH` | `/profile` | Auth required | Update allowed own fields (`name`, `phone`, `password` after verifying current password); block role/status escalation. |
| `GET` | `/rooms/availability` | Auth required | Compute `[windowStart, windowEnd)` on server (default `now` to `now + 2h`, or validated range). Query non-deleted rooms + overlapping `confirmed` reservations + linked teacher info; map `out_of_service` / `reserved` / `available`; paginate (`limit <= 12`). |
| `GET` | `/rooms/:id` | Auth required | Fetch non-deleted room + recent/upcoming reservations + teacher contact info (`email`, `phone`) for occupied slots. |
| `POST` | `/rooms` | Admin only | Validate non-empty, unique `name` among non-deleted rooms; insert with `active = true`, `deleted = false`. |
| `PATCH` | `/rooms/:id` | Admin only | Update room info or toggle `active` (`out_of_service`); handle/flag overlapping or upcoming reservations when taking offline. |
| `DELETE` | `/rooms/:id` | Admin only | Soft-delete (`deleted = true`, `active = false`) after confirmation and handle future reservations. |
| `GET` | `/reservations/upcoming` | Auth required | Return upcoming `confirmed` reservations for current user (or filtered by `day` / `start - end`), paginated (`limit <= 12`). |
| `POST` | `/reservations` | Teacher / Admin | Validate `lab_id`, `starts_at`, `ends_at` against school hours, duration rules, `deleted = false`, and `active = true`. Inside an atomic transaction, verify no `confirmed` reservation overlaps (`existing.starts_at < ends_at AND existing.ends_at > starts_at`); insert `confirmed` booking (`201`) or return `409 Conflict`. |
| `PATCH` | `/reservations/:id/cancel` (or `DELETE /reservations/:id`) | Owner or Admin | After confirmation, verify `teacher_id === current_user.id` or `role === 'admin'`; set `status = 'cancelled'` (or delete/archive) to free the slot. |
| `GET` | `/reservations/history` | Auth required | Query past/recent reservations with optional search (`room` or `teacher`) and `day` or `start - end` filter; keep soft-deleted room/teacher joins for history; paginate (`limit <= 12`). |
| `GET` | `/teachers` | Admin only | List users where `role = 'teacher'` and `deleted = false`, with optional name search and pagination (`limit <= 12`). |
| `POST` | `/teachers` | Admin only | Validate required teacher fields (`name`, `email`, initial password, optional `phone`, etc.), enforce unique email, create user (`role = 'teacher'`, `active = true`, `deleted = false`). |
| `GET` | `/teachers/:id` | Admin only | Fetch teacher details and their upcoming/past reservations. |
| `PATCH` | `/teachers/:id/status` | Admin only | Toggle `active` (`true` / `false`) and handle upcoming reservations when deactivating. |
| `DELETE` | `/teachers/:id` | Admin only | Soft-delete (`deleted = true`, `active = false`) after confirmation and handle upcoming reservations. |

---

## 6. Pages Full Logic & Components

### Shared Components
* `AppShell` & `SidebarNav`: Role-aware navigation (`teacher` vs. `admin`), theme switcher, and logout (`sessionStorage` token cleanup).
* `ProtectedRoute`: Checks auth token and user role; redirects unauthenticated users to `/login` and blocks non-admins from admin routes.
* `TimeRangeFilter`: Date (`day`) and `start - end` time controls respecting disallowed non-school hours + `"Next 2 Hours"` reset.
* `SearchInput`: Search input for room or teacher queries.
* `PaginationBar`: Fixed `limit = 12` pagination controls.
* `StatusBadge`: Badges for `available`, `reserved`, `out_of_service`, and `cancelled`.
* `ConfirmModal`: Confirmation dialog before cancelling reservations, deactivating/removing teachers, or deleting rooms.
* `EmptyState` & `SkeletonGrid`: Fixed-dimension loading placeholders and empty states (such as all rooms free).
* `ToastNotification`: Feedback for `201 Created`, `409 Conflict`, and validation/API errors.

### Page Logic & View Components
* **Login (`/login`):** `EmailPasswordForm` -> `POST /auth/login` -> save token in `sessionStorage` -> navigate to `/rooms`; show inline error on invalid credentials or deactivated account.
* **Rooms Page (`/rooms`):** `TimeRangeFilter`, `SummaryBanner` ("all free" / counts), `RoomCardGrid` (`limit <= 12`), `RoomCard`, `PaginationBar`. Clicking `available` goes to booking with room preselected; clicking `reserved` opens `/rooms/:id`.
* **Room Page (`/rooms/:id`):** `RoomHeader`, `ActiveBookingCard` (`mailto:` / WhatsApp contact), `ReserveForm` (when available & active), `AdminRoomControls` (active toggle / delete), `ConfirmModal`. Shows cancel button if booking owner or admin.
* **Reservations Page (`/reservations`):** `TimeRangeFilter`, `NewReservationModal` / form (`POST /reservations`, handles `409 Conflict`), `ReservationList` (`limit <= 12`), `PaginationBar`, `ConfirmModal` for cancelling own reservations.
* **History Page (`/history`):** `SearchInput`, `TimeRangeFilter`, `HistoryTable` (`limit <= 12`), `PaginationBar`. Read-only view preserving soft-deleted room/teacher names.
* **Teachers Page (`/teachers`, Admin):** `SearchInput`, `+ Add Teacher` action, `TeacherTable` (`limit <= 12`), `PaginationBar` -> links to `/teachers/new` or `/teachers/:id`.
* **Teacher Detail (`/teachers/:id`, Admin):** `TeacherInfoCard`, `TeacherReservationsList`, `AdminTeacherActions` (activate/deactivate via `PATCH /teachers/:id/status`, remove via `DELETE /teachers/:id`) with `ConfirmModal`.
* **Add New Teacher (`/teachers/new`, Admin):** `TeacherForm` -> `POST /teachers` -> handle validation/duplicate email errors -> redirect to `/teachers` or `/teachers/:id`.
* **Add New Room (`/rooms/new`, Admin):** `RoomCreateForm` -> `POST /rooms` -> handle duplicate name errors -> refresh or redirect.
* **Profile Page (`/profile`):** `ProfileSummaryCard`, `EditProfileForm` -> `PATCH /profile` for self-service fields (`name`, `phone`, password).

---

## 7. Frontend Config & Two-Theme Styling

* **Attribute-Driven Themes:** Drive light and dark themes via `data-theme="light"` and `data-theme="dark"` on `<html>` (or root container), configured with Tailwind's custom/selector dark variant so both Tailwind utilities and CSS variables stay in sync.
* **Theme Tokens:** Define semantic variables for primary/surface/elevated backgrounds, primary/secondary text, subtle borders, accent color, and status colors (`available`, `reserved`, `out_of_service`).
* **Persistence & Anti-Flash:** Persist the selected theme (`light` | `dark`) in `sessionStorage` (or `localStorage`) and set `data-theme` before initial render to avoid a flash of the wrong theme.
* **Stable Layout Geometry:** Keep fixed/minimum dimensions on cards, lists, and modals so switching between `available`, `reserved` (with teacher details), `out_of_service`, and loading states does not cause layout shifts.