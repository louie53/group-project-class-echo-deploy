import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
// import Home from './pages/Home'; // We will create this
import UsersExamplePage from './pages/UsersExamplePage';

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
          {/* Add more routes here as needed (e.g., /study-room, /leaderboard) */}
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
