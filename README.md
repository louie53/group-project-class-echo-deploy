# Rush Hours

**Rush Hours** is a campus companion learning platform. It is built around two core features:

- **Focused study in real campus spaces.** Users can pick a classroom or study room on campus and enter a focus session, studying alongside others who are present in the same room.
- **In-space communication.** When users share the same space, they can talk to each other directly through Rush Hours — no need to swap social-media handles to reach a classmate, and conversations stay out of the way of any ongoing lecture.

🌐 **Live demo:** https://main.d105qt3p8qogsu.amplifyapp.com/

![Rush Hours overview](./docs/assets/overview.gif)

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/)

### Deployment

A comprehensive guide for deploying both the Frontend (AWS Amplify) and Backend (AWS EC2 & Docker) can be found in the [DEPLOYMENT.md](./DEPLOYMENT.md) file.

### Installation & Execution

1. **Install dependencies:**
   The project is configured with a `postinstall` script in the root directory that installs both client and server dependencies simultaneously.
   ```bash
   npm install
   ```

2. **Setup Environment Variables:**
   - Client: Create a `.env` file in the `client/` directory (e.g., for `VITE_API_URL`).
   - Server: Create a `.env` file in the `server/` directory (e.g., for `PORT`, `MONGODB_URI`).
   > **Note:** The database connection string (`MONGODB_URI`) is not committed to the repository. Please obtain it from the group chat and place it in `server/.env`.

3. **Run the Project (Development):**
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
