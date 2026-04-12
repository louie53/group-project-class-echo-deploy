import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import Layout from './components/Layout';
import Header from './components/Header';
import CampusMap from './components/CampusMap';
import UsersExamplePage from './pages/UsersExamplePage';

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
