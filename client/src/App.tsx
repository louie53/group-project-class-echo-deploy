import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
// Pull the pixel-art theme variables (`--bg`, `--border`, `--ink`, etc.) up to
// the app root so any component can reference them with bg-[var(--bg)] etc,
// without depending on FocusTimer being mounted to load the stylesheet.
import './styles/stardew.css';
import CampusMap from './components/CampusMap';
import Header from './components/Header';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CurrentRoomProvider } from './context/CurrentRoomContext';
import UsersExamplePage from './pages/UsersExamplePage';
import FocusRoomPage from './pages/FocusRoomPage';
import LoginPage from './pages/LoginPage';
import DevLoginPage from './pages/DevLoginPage';
import ProfileSetupPage from './pages/ProfileSetupPage';

// Temporary placeholders until we create the actual pages
const Home = () => (
  <div>
    <h2>Welcome Home</h2>
    <p>This is the main dashboard.</p>
    <br />
    <a href="/study-room">🗺️ Open Campus Map (Select Classroom UI)</a>
    <br />
    <a href="/users-example">View the End-to-End Example Flow</a>
  </div>
);

// Map layout: header floats transparently above the campus map so the full
// background image is visible. The outlet fills the entire viewport (header
// is positioned absolute on top of it, not flowed above).
const MapLayout = () => (
  <div className="relative" style={{ height: '100vh', overflow: 'hidden' }}>
    <div className="absolute inset-x-0 top-0 z-10">
      <Header transparent />
    </div>
    <div className="h-full">
      <Outlet />
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CurrentRoomProvider>
          <Toaster position="top-center" richColors closeButton />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/dev-login" element={<DevLoginPage />} />

              <Route element={<ProtectedRoute />}>
                {/* Home uses MapLayout: Header + full-height map, no padding */}
                <Route element={<MapLayout />}>
                  <Route path="/" element={<CampusMap />} />
                </Route>

                {/* All other pages use the standard Layout */}
                <Route path="/" element={<Layout />}>
                  <Route path="study-room" element={<Home />} />
                  <Route path="users-example" element={<UsersExamplePage />} />
                  <Route path="focus-room" element={<FocusRoomPage />} />
                  <Route path="focus-room/:classroomId" element={<FocusRoomPage />} />
                  <Route path="profile" element={<ProfileSetupPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </CurrentRoomProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
