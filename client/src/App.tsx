import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import CampusMap from './components/CampusMap';
import Header from './components/Header';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import UsersExamplePage from './pages/UsersExamplePage';
import FocusRoomPage from './pages/FocusRoomPage';
import LoginPage from './pages/LoginPage';
import DevLoginPage from './pages/DevLoginPage';
import ComsolSetupPage from './pages/ComsolSetupPage';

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

// Map layout: keeps the shared Header but the outlet fills remaining height with no padding
const MapLayout = () => (
  <div className="flex flex-col" style={{ height: '100vh', overflow: 'hidden' }}>
    <Header />
    <div className="flex-1 overflow-hidden">
      <Outlet />
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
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
                <Route path="profile" element={<ComsolSetupPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
