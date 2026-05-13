# Rush Hours

**Rush Hours** is a campus companion learning platform. It is built around two core features:

- **Focused study in real campus spaces.** Users can pick a classroom or study room on campus and enter a focus session, studying alongside others who are present in the same room.
- **In-space communication.** When users share the same space, they can talk to each other directly through Rush Hours — no need to swap social-media handles to reach a classmate, and conversations stay out of the way of any ongoing lecture.

🌐 **Live demo:** https://main.d105qt3p8qogsu.amplifyapp.com/

📄 **Original proposal:** [Team Echo Proposal (PDF)](./docs/original_proposal.pdf)

![Rush Hours overview](./docs/assets/overview.gif)

---

## 📋 Project Management & Process

### Weekly meetings
Meeting minutes from our weekly team meetings are kept under
[`docs/meeting_record/`](./docs/meeting_record/), one file per meeting.

> The original commit history for these files lives on the `meeting_record` branch — they have been copied into `main` here for easier access.

### Task breakdown & assignment
All feature work, bugs, and per-member assignments are tracked as tickets on
our **GitHub Project board** — see the *Projects* tab of this repository.

### Proposal scope coverage

All **Must-have features** from our original team proposal have been delivered:

- Login Module
- User Setting Module
- Building and Classroom Selection Module
- Focus Room Module
  - Focus Timer Module
  - Dynamic Display Module
    - Selectable Privacy Exposure Levels
    - Vivid Interactive Display
- Real-time Chat Module

Beyond the original proposal scope, we additionally delivered:

- **Campus Overview** — a top-level live view of which buildings are currently active
- **AI moderation for the Real-time Chat Module** — chat content is filtered through the OpenAI Moderations API

---

## 👥 Team Contributions

All members contributed ideas during design discussions and took part in testing across the project. The table below highlights the specific features each member primarily led.

| Member | GitHub | Primary Contributions |
|---|---|---|
| **Frank Chen** | `Frank Chen` / `xpchenfrank` | project coordination, design system, focus room implementation, automated testing infrastructure, final cross-feature integration |
| **Louie Liu** | `Louie Liu` / `louie53` | project scaffolding, coding conventions & branching workflow, GitHub Actions CI setup, campus selection page, production deployment configuration |
| **Sejong Kin** | `ksj20833` | chat feature, AI-based content moderation |
| **Gia Jia** | `Jieyu Jia` / `magee` | focus room timer, overall UI styling |
| **Cendong Lu** | `clu518-sudo` | user profile management, focus history UI, meeting minutes |
| **Ivan Qian** | `Ivan` | Google OAuth sign-in, email OTP registration, user session management |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v20 or higher (CI runs Node 22)
- [npm](https://www.npmjs.com/)

### Deployment

A comprehensive guide for deploying both the Frontend (AWS Amplify) and Backend (AWS EC2 & Docker) can be found in the [DEPLOYMENT.md](./DEPLOYMENT.md) file.

### Installation & Execution

1. **Install dependencies:**
   The project is configured with a `postinstall` script in the root directory that installs both client and server dependencies simultaneously.
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   Download `client.env` and `server.env` from the **Project — Private info / API key / etc submission** page on Canvas. Place them into the respective sub-packages and rename each to `.env`:
   ```bash
   mv client.env client/.env
   mv server.env server/.env
   ```

3. **Run the project (development):**
   Open two terminal windows:
   - **Terminal 1 (Frontend):**
     ```bash
     cd client
     npm run dev
     ```
   - **Terminal 2 (Backend):**
     ```bash
     cd server
     npm run dev
     ```
     *Note: The backend automatically restarts on save using `ts-node-dev`. The server runs on port `5001` by default to prevent macOS AirPlay conflicts.*

---

## 📂 Project Directory Structure

We maintain a strict separation of concerns. Both `client` and `server` follow standardized modular directory structures.

### Frontend (`client/src/`)
- `assets/`: Static assets like images, fonts, icons.
- `components/`: Reusable UI components (e.g., Buttons, Modals).
- `pages/`: Top-level route components.
- `hooks/`: Custom React hooks for reusable stateful logic.
- `services/`: API interaction logic. **All Axios requests must be defined here**.
- `types/`: Modular TypeScript interfaces. Export feature-specific types (e.g., `user.ts`) and centralize them in `index.ts` (Barrel Export).
- `utils/`: Reusable helper functions and formatting utilities.

### Backend (`server/src/`)
- `config/`: Configuration files (e.g., Database connection, Envs).
- `models/`: Mongoose schemas defining database structures.
- `controllers/`: Request handler functions (core business logic).
- `routes/`: Express route definitions connecting endpoints to controllers.
- `services/`: (Optional) Complex business logic extracted from controllers.
- `middleware/`: Custom Express middlewares (e.g., authentication, error handling).
- `types/`: Modular TypeScript interfaces. Export feature-specific types and centralize them in `index.ts`.
- `utils/`: General helper functions.

---

## 🛠️ Development Guidelines

### Frontend Development Workflow

#### 1. Creating a New Page
1. Create a new `.tsx` file in `client/src/pages/`.
2. Add the component to the routing map in `client/src/App.tsx` (using `react-router-dom`).
3. If the page becomes complex, decompose sections into reusable components in `client/src/components/`.

#### 2. Handling Data & API Requests (Axios)
**Do not write Axios calls directly inside UI components!**
1. Create/edit a service file in `client/src/services/`.
2. Define your Axios request function.
3. Use a custom hook or service to fetch data.
4. Consume the hook/service in your UI Component.

#### 3. Styling Rules
- **Global:** `index.css` is for global resets, variables, and the `@tailwind` directives.
- **Component Styling:** Use **Tailwind CSS** for all styling. Rely on standard utility classes (`className="flex px-4 ..."`) to keep components highly performant, responsive, and completely self-contained without needing separate CSS files.

### Backend Development Workflow

#### 1. Defining Database Schemas
1. Create a new `.ts` file in `server/src/models/`.
2. Define a Mongoose `Schema` and export a matching TypeScript interface for type safety.

#### 2. Creating New API Routes
1. **Controller:** Write request handler logic in `server/src/controllers/`.
2. **Route:** Connect the endpoint URL to the controller in `server/src/routes/`.
3. **Registration:** Register the router in the main App instance in `server/src/index.ts`.

### Error Handling Standard

To ensure consistent error tracking, we use a centralized error handling strategy.

#### 1. Backend Error Handling (Express)
Do **not** use `res.status(500).json(...)` directly inside controllers.
Use the `AppError` utility class and pass it to `next()`. The global error handler formats it uniformly.

#### 2. Frontend Error Handling (React)
Do **not** use raw `axios.get` calls in components.
Use `apiClient` from `client/src/services/apiClient.ts` as it includes a **Global Interceptor** that catches backend errors and translates them into clean strings.

---

## ✅ Linting & Rules (ESLint & Prettier)

We enforce strict TypeScript and formatting standards.

### Commands
- `npm run lint`: Run ESLint on both frontend and backend.
- `npm run format`: Automatically format all code via Prettier.

### Core Rules
- **No `any` Types:** The use of `any` is strictly prohibited. Define explicit interfaces.
- **Unused Variables:** Unused variables or imports will trigger errors.
- **Strict React Hooks:** Rules of Hooks must be followed strictly.
- **Custom Logger Only (No Console):** Native `console.*` usage is discouraged. All system alerts, tracking, and error logging must use the custom `logger` utility (`src/utils/logger.ts`). This ensures logs are uniformly formatted with timestamps and file/method contexts (e.g., `logger.error('userService -> fetchUsers', 'Failed', error)`).

---

## 🌳 Git Branching Strategy

Our repository operates on a Feature Branching workflow based off of `main`.

### Rules
1. **`main` is protected:** Direct commits to `main` should be avoided for feature work. `main` must always be deployable.
2. **Feature Branches:** Every developer works on a dedicated branch from `main`.
   - Creation: `git checkout -b feature/<your-feature-name>`
3. **Pull Requests (PR):**
   - Verify formatting and linting locally (`npm run format && npm run lint`).
   - Create a PR against `main` to trigger CI.
   - **Up-to-Date Requirement:** Your PR branch MUST be up to date with `main` before merging. The GitHub Actions CI check will fail if your branch is behind `main`. Pull `origin main` locally to resolve conflicts before pushing.
   - **Protection Rule:** PRs must pass CI checks and obtain **2 teammate approvals** before merging.

---

## 🧪 Testing

The project uses **[Vitest](https://vitest.dev/)** as the test runner for both client and server, with coverage reporting via `@vitest/coverage-v8`.

### Test stack

|  | Client | Server |
|---|---|---|
| Runner | Vitest (jsdom) | Vitest (Node) |
| Helpers | `@testing-library/react`, `user-event`, `jest-dom` | `supertest` (HTTP), `mongodb-memory-server` (isolated DB per test file) |

### How to run

From either `client/` or `server/`:

```bash
npm test            # watch mode
npm run test:run    # single run
npm run test:coverage   # generate coverage report
```

### What is covered

Because the product's core user interaction lives in the **focus room** (entering a classroom, recording focus sessions, signing in via OTP to get there), our automated tests concentrate on those backend paths plus the user-visible refresh guard that protects active sessions:

- **Focus history API** (`POST /api/focus-history`, `PATCH .../close`) — success cases, validation errors, auth gating, idempotent close, cross-user isolation
- **Profile dashboard aggregation** — totals, study streak, in-progress exclusion, auth
- **Email OTP service** — code issuance with hash-only storage, rollback on email send failure
- **`RefreshGuard` component** — F5 confirmation dialog opens / closes (Escape, Stay, Refresh-anyway button behavior)
- **`countryNameFromCode` utility** — case-insensitive lookup with fallback

### Data isolation

- **Tests** never hit any real database. [`server/vitest.setup.ts`](./server/vitest.setup.ts) strips `MONGODB_URI` at startup, and each test file spins up its own in-memory MongoDB instance.
- **Development** connects to a `test` database, while **production** uses a dedicated `rush-hours` database on the same cluster. The two are fully isolated — no development data ever lands in production.

### Pre-submission smoke testing

Before submission, we initialized the production `rush-hours` database from scratch and the **entire team** ran a coordinated round of **end-to-end smoke testing** during a lab session, walking through the full focus-room flow on the live deployment to confirm every member's feature works in production.

### CI integration

Every PR against `main` automatically runs both test suites via dedicated workflows ([`backend-tests.yml`](./.github/workflows/backend-tests.yml), [`frontend-tests.yml`](./.github/workflows/frontend-tests.yml)) with path filtering, so frontend-only changes don't trigger backend tests and vice versa.

---

## 🚀 Learning Beyond Course Material

Several parts of the system go beyond standard MERN coursework:

- **Real-time presence and chat** via Socket.IO, with cross-tab session enforcement and reconnection-aware handlers
- **Email OTP authentication** using [Resend](https://resend.com) — hash-only OTP storage, TTL + resend cooldown + attempt limits, with rollback when email delivery fails
- **Google OAuth** sign-in alongside the OTP flow
- **AI-powered content moderation** for chat via the OpenAI Moderations API
- **Production deployment**: AWS EC2 with Docker + Nginx reverse proxy + Certbot SSL on a free DuckDNS domain — full runbook in [DEPLOYMENT.md](./DEPLOYMENT.md)
