import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import CampusMap from './components/CampusMap';
import Header from './components/Header';
import Layout from './components/Layout';
import UsersExamplePage from './pages/UsersExamplePage';
import FocusRoomPage from './pages/FocusRoomPage';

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
    <BrowserRouter>
      <Routes>
        {/* Study Room uses MapLayout: Header + full-height map, no padding */}
        <Route element={<MapLayout />}>
          <Route path="/study-room" element={<CampusMap />} />
        </Route>

        {/* All other pages use the standard Layout */}
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="users-example" element={<UsersExamplePage />} />
          <Route path="focus-room" element={<FocusRoomPage />} />
          {/* Add more routes here as needed (e.g., /leaderboard) */}
          <Route
            path="*"
            element={
              <div>
                <h2>404 Not Found</h2>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
