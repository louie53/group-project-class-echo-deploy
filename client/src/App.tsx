import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
// import Home from './pages/Home'; // We will create this
import UsersExamplePage from './pages/UsersExamplePage';
import FocusRoomPage from './pages/FocusRoomPage';

// Temporary placeholders until we create the actual pages
const Home = () => (
  <div>
    <h2>Welcome Home</h2>
    <p>This is the main dashboard.</p>
    <br />
    <a href="/users-example">View the End-to-End Example Flow</a>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="users-example" element={<UsersExamplePage />} />
          <Route path="study-room" element={<FocusRoomPage />} />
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
