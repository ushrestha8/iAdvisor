import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  // useLocation tells us what the current URL is, so we can highlight the active button
  const location = useLocation();

  return (
    <header className="header" style={{ marginBottom: '2rem' }}>
      <div className="header-content">
        
        {/* Logo and App Title */}
        <Link to="/" className="header-logo" style={{ textDecoration: 'none' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span>iAdvisor</span>
        </Link>

        {/* Navigation Links */}
        <div style={{ display: 'flex', gap: '1rem' }}>
          
          <Link 
            to="/students" 
            className={`btn ${location.pathname === '/students' ? 'btn-primary' : ''}`}
            style={location.pathname !== '/students' ? { backgroundColor: 'transparent', color: 'var(--color-gray-600)' } : {}}
          >
            Directory
          </Link>
        </div>
        
      </div>
    </header>
  );
}