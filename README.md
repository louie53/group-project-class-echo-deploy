# Class Echo (MERN Stack Project)

Welcome to the Class Echo project repository. This document outlines the project setup, directory structure, development guidelines, code standards, and workflow rules.

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/)

### Installation & Execution

1. **Install dependencies:**
   The project is set up with a single `postinstall` script in the root directory that installs both client and server dependencies simultaneously.
   ```bash
   npm install
   ```

2. **Setup Environment Variables:**
   - Client: Create a `.env` file in the `client/` directory (e.g., for `VITE_API_URL`).
   - Server: Create a `.env` file in the `server/` directory (e.g., for `PORT`, `MONGO_URI`).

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
     *Note: The backend automatically restarts on save using `ts-node-dev`. The server runs on port `5001` to prevent macOS AirPlay conflicts.*

---

## 📂 Project Directory Structure

We maintain a strict separation of concerns. Both `client` and `server` strictly follow standardized modular directory structures.

### Frontend (`client/src/`)
- `assets/`: Static assets like images, fonts, icons.
- `components/`: Reusable UI pieces (e.g., Buttons, Modals, Map components).
- `pages/`: Top-level route components (e.g., `BuildingDetail.tsx`, `Home.tsx`).
- `hooks/`: Custom React hooks extracting reusable stateful logic (e.g., `useSessions.ts`).
- `services/`: API interaction logic. **All Axios requests must be defined here**.
- `types/`: Global TypeScript interfaces and types.
- `utils/`: Reusable helper functions and formatting utilities.

### Backend (`server/src/`)
- `config/`: Configuration files (e.g., Database connection, Envs).
- `models/`: Mongoose schemas defining our database structures.
- `controllers/`: Functions that handle incoming HTTP requests and responses (core business logic).
- `routes/`: Express route definitions connecting endpoints to controllers.
- `services/`: (Optional) Complex business logic extracted from controllers to keep them lean.
- `middleware/`: Custom Express middlewares (e.g., authentication, error handling).
- `types/`: Global TypeScript interfaces and types.
- `utils/`: General helper functions.

---

## 🛠️ Development Guidelines

### Frontend Development Workflow

#### 1. How to Create a New Page
1. Create a new `.tsx` file in `client/src/pages/` (e.g., `UserProfile.tsx`).
2. Add the component to your routing map in `client/src/App.tsx` (using `react-router-dom`).
3. If the page becomes complex, decompose smaller sections into reusable pieces and place them in `client/src/components/`.

#### 2. How to Handle Data & API Requests (Axios)
**Do not write Axios calls directly inside UI components!**
1. Create/edit a service file in `client/src/services/` (e.g., `apiClient.ts` or `sessionService.ts`).
2. Define your Axios request function:
   ```typescript
   export const fetchUserProfile = async (userId: string) => {
     const response = await apiClient.get(`/users/${userId}`);
     return response.data;
   };
   ```
3. Use a custom hook in `client/src/hooks/` (or React Query) to fetch this data if it dictates UI state (loading/error).
4. Import and consume the hook/service in your UI Component.

#### 3. How to Write CSS
- **Global:** `index.css` is for global resets, body styles, and declaring CSS variables.
- **Component Styling:** We use standard CSS or CSS Modules.
- **CSS Modules:** To prevent class name collisions in a team environment, prefer creating a module file (e.g., `Button.module.css`) next to your component. Import it using `import styles from './Button.module.css'` and apply classes safely.

### Backend Development Workflow

#### 1. How to Define Database Schemas
1. Create a new `.ts` file in `server/src/models/` (e.g., `User.ts`).
2. Import `mongoose`, define a `Schema`, and compile it into a `model`.
3. You should also define and export a matching TypeScript interface to ensure strict type safety when manipulating documents.

#### 2. How to Create New Interfaces / API Routes
1. **Controller:** Write the request handler logic in `server/src/controllers/` (e.g., `userController.ts` exporting functions like `export const getUser = async (req, res) => { ... }`).
2. **Route:** Connect the endpoint URL to that controller function in `server/src/routes/` (e.g., `userRoutes.ts` with `router.get('/:id', getUser)`).
3. **Registration:** Import and register the router into the main App instance located in `server/src/index.ts` (`app.use('/api/users', userRoutes)`).

### Error Handling Standard (try/catch)

To ensure standard and consistent error tracking, we use a centralized error handling strategy so you can easily pinpoint bugs to specific pages and methods.

#### 1. Backend Error Handling (Express)
Do **not** use `res.status(500).json(...)` directly inside your controllers to manually define error JSONs.
Instead, use the `AppError` utility class and pass it to the `next()` function. The global error handler will catch it and format it uniformly (injecting the timestamp, req path, and method).
```typescript
import { AppError } from '../utils/AppError';

export const getUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      // 1. Pass operational errors to the global handler
      return next(new AppError('User not found', 404)); 
    }
    res.json({ success: true, data: user });
  } catch (error) {
    // 2. Pass unexpected crashes to the global handler
    next(new AppError('Failed to fetch user', 500)); 
  }
};
```

#### 2. Frontend Error Handling (React)
Do **not** write raw `axios.get` calls in components and manually parse `.catch(err)`. 
All API calls must use `apiClient` from `client/src/services/apiClient.ts` because it has a **Global Interceptor** that automatically catches backend errors and translates them into a clean string.

In your React Hooks, you can safely use `try/catch` to simply catch the single, neat error string.
```typescript
try {
  const result = await fetchUserProfile(id);
  // Do something with result
} catch (error: unknown) {
  // The global apiClient interceptor guarantees the error has a valid message.
  const message = error instanceof Error ? error.message : 'An error occurred';
  // Display 'message' to the user (e.g., via a Toast or saving to 'error' state)
}
```

---

## ✅ Linting & Rules (ESLint)

We enforce strict TypeScript and ESLint standards. 

### Running Linters
You can run linting on both the frontend and backend simultaneously from the root directory:
```bash
npm run lint
```

### Core Code Rules
- **No `any` Types Police:** The use of `any` is strictly prohibited. You must define explicit interfaces for all API responses, component props, and object structures. If a structure is truly unknown, use the `unknown` type and narrow it down safely.
- **Unused Variables:** Defining variables or imports that are never used will trigger an error. Clean up dead code immediately.
- **Strict React Hooks:** Hooks must only be called inside React functional components or custom hooks, and the `useEffect` dependency array must be completely accurate.

---

## 🌳 Git Branching Strategy

Our repository operates on a simplified Feature Branching workflow based off of `main`.
There are no intermediate shared branches like `develop` or `testing`.

### Rules
1. **`main` is protected:** Direct commits to `main` should be avoided for feature work. `main` must always be deployable.
2. **Feature Branches:** Every developer works on their own dedicated branch created exclusively from `main`.
   - Creating a branch: `git checkout -b feature/<your-feature-name>`
   - Push your branch frequently to track progress.
3. **Pull Requests (PR):**
   - Once the feature is complete, verify all formatting and linting locally (`npm run format && npm run lint`).
   - Create a Pull Request against `main`. This will trigger the GitHub Actions CI pipeline automatically.
   - **Protection Rule:** To maintain high code quality, a PR must pass all CI checks and obtain **2 approvals from teammates** before the Merge button unlocks.
