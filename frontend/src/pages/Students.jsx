import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, AlertCircle, Search, Plus } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function Students() {
  const [rawRecords, setRawRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/students`);
        if (!response.ok) throw new Error('Failed to fetch data');
        const data = await response.json();
        setRawRecords(data.students);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStudents();
  }, []);

  // GROUP THE DATA: Bundling flat records into holistic student profiles
  const groupedStudents = useMemo(() => {
    const map = rawRecords.reduce((acc, curr) => {
      if (!acc[curr.student_id]) {
        acc[curr.student_id] = {
          student_id: curr.student_id,
          name: curr.name,
          email: curr.email,
          courses: [],
          highest_risk: 'Low',
          reasons: new Set(), 
          intervention_status: curr.intervention_status || 'Pending'
        };
      }
      
      acc[curr.student_id].courses.push(curr);
      if (curr.risk_reason) acc[curr.student_id].reasons.add(curr.risk_reason);
      
      if (curr.risk_label === 'High') {
        acc[curr.student_id].highest_risk = 'High';
      } else if (curr.risk_label === 'Medium' && acc[curr.student_id].highest_risk !== 'High') {
        acc[curr.student_id].highest_risk = 'Medium';
      }
      
      return acc;
    }, {});
    
    return Object.values(map);
  }, [rawRecords]);

  const handleDelete = async (studentId) => {
    if (!window.confirm("Are you sure you want to remove this student and ALL their courses?")) return; 
    try {
      const response = await fetch(`${API_BASE_URL}/students/${studentId}`, { method: 'DELETE' });
      if (response.ok) {
        setRawRecords(prev => prev.filter(r => r.student_id !== studentId));
      }
    } catch (error) {
      alert("Server error while trying to delete.");
    }
  };

  const handleStatusChange = async (studentId, newStatus) => {
    try {
      const response = await fetch(`${API_BASE_URL}/students/${studentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intervention_status: newStatus })
      });
      if (response.ok) {
        setRawRecords(prev => prev.map(r => r.student_id === studentId ? { ...r, intervention_status: newStatus } : r));
      }
    } catch (error) {
      alert("Server error while updating status.");
    }
  };

  const getBadgeStyle = (riskLabel) => {
    if (riskLabel === 'High') return { backgroundColor: 'var(--color-danger-light)', color: 'var(--color-danger)' };
    if (riskLabel === 'Medium') return { backgroundColor: 'var(--color-warning-light)', color: 'var(--color-warning)' };
    return { backgroundColor: 'var(--color-success-light)', color: 'var(--color-success)' };
  };

  const filteredStudents = groupedStudents.filter(student => {
    const term = searchTerm.toLowerCase();
    const reasonsStr = Array.from(student.reasons).join(' ').toLowerCase();
    return (
      (student.name?.toLowerCase().includes(term)) ||
      (student.student_id?.toLowerCase().includes(term)) ||
      (student.highest_risk?.toLowerCase().includes(term)) ||
      (reasonsStr.includes(term)) 
    );
  });

  return (
    <div className="container" style={{ padding: '2rem' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ fontSize: '1.8rem', color: 'var(--color-gray-900)', marginBottom: '0.25rem' }}>iAdvisor Directory</h2>
          <p style={{ color: 'var(--color-gray-500)', margin: 0 }}>Holistic performance tracking for University students.</p>
        </div>
        <Link to="/add" className="btn btn-primary" style={{ backgroundColor: '#1582ee', borderColor: '#0672ff', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} /> Add Course Record
        </Link>
      </div>

      <div style={{ marginBottom: '2rem', position: 'relative', maxWidth: '500px' }}>
        <Search style={{ position: 'absolute', left: '12px', top: '12px', color: '#94a3b8' }} size={20} />
        <input 
          type="text" 
          placeholder="Search by name, ID, or risk reason..." 
          style={{ padding: '12px 15px 12px 40px', width: '100%', borderRadius: '6px', border: '1px solid #e2e8f0', outline: 'none' }}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p>Loading student analytics...</p>
      ) : error ? (
        <p style={{ color: 'red' }}>Error: {error}</p>
      ) : filteredStudents.length === 0 ? (
        /* --- START EMPTY STATE --- */
        <div style={{ 
          textAlign: 'center', 
          padding: '5rem 2rem', 
          backgroundColor: 'white', 
          borderRadius: '12px', 
          border: '2px dashed #cbd5e1',
          boxShadow: 'var(--shadow-sm)' 
        }}>
          <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>📋</div>
          <h3 style={{ color: '#1e293b', fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem' }}>No Student Records Found</h3>
          <Link to="/add" className="btn btn-primary" style={{ backgroundColor: '#137dff', borderColor: '#0d89ed', padding: '0.75rem 2rem' }}>
            Add Your First Record
          </Link>
        </div>
        /* --- END EMPTY STATE --- */
      ) : (
        <div style={{ overflowX: 'auto', backgroundColor: 'white', borderRadius: '8px', boxShadow: 'var(--shadow-sm)', border: '1px solid var(--color-gray-200)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid var(--color-gray-200)' }}>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>Student Detail</th>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>Course Load</th>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>Aggregate Risk</th>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>Primary Concern</th>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>Status</th>
                <th style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((student) => (
                <tr key={student.student_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem' }}>
                    <Link to={`/students/${student.student_id}`} style={{ color: '#004684', textDecoration: 'none', fontWeight: '600' }}>
                      {student.name}
                    </Link>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>ID: {student.student_id}</div>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    {student.courses.length} Classes
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ padding: '0.3rem 0.8rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', ...getBadgeStyle(student.highest_risk) }}>
                      {student.highest_risk}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem', color: '#475569' }}>
                    {student.highest_risk !== 'Low' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <AlertCircle size={18} color="#ef4444" />
                        {Array.from(student.reasons)[0] || "Performance Gap"}
                      </div>
                    ) : <span style={{color: '#94a3b8'}}>Normal</span>}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <select
                      value={student.intervention_status || 'Pending'}
                      onChange={(e) => handleStatusChange(student.student_id || student.id, e.target.value)}
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '6px',
                        border: '1px solid var(--color-gray-300)',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                        cursor: 'pointer',
                        outline: 'none',
                        // Color coding logic!
                        backgroundColor: 
                          student.intervention_status === 'Resolved' ? '#dcfce7' : // Green
                          student.intervention_status === 'Emailed' ? '#dbeafe' : // Blue
                          student.intervention_status === 'Meeting Set' ? '#fef08a' : // Yellow
                          '#fee2e2', // Red (Pending default)
                        color: 'var(--color-gray-900)'
                      }}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Emailed">Emailed</option>
                      <option value="Meeting Set">Meeting Set</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <button onClick={() => handleDelete(student.student_id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#cbd5e1' }}>
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}