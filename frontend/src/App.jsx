import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard'; // NEW: Import the Dashboard
import AddStudent from './pages/AddStudent';
import Students from './pages/Students';
import StudentProfile from './pages/StudentProfile';
import Navbar from './components/Navbar';
import DemoBanner from './components/DemoBanner';

function App() {
  return (
    <Router>
      <div style={{ backgroundColor: 'var(--color-gray-50)', minHeight: '100vh' }}>
        <DemoBanner />
        <Navbar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/students" element={<Students />} />
          <Route path="/students/:id" element={<StudentProfile />} />
          <Route path="/add" element={<AddStudent />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;