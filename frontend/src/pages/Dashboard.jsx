import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function Dashboard() {
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch all course records to calculate global metrics
  useEffect(() => {
    const fetchRecords = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/students`);
        if (!response.ok) throw new Error('Failed to fetch data');
        const data = await response.json();
        setRecords(data.students); // API still returns the array under the "students" key
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRecords();
  }, []);

  if (isLoading) return <div className="container" style={{ padding: '2rem' }}>Loading dashboard data...</div>;
  if (error) return <div className="container" style={{ padding: '2rem', color: 'red' }}>Error: {error}</div>;

  // --- Calculate V2 Analytics ---
  const totalRecords = records.length;
  const highRiskCount = records.filter(r => r.risk_label === 'High').length;
  const lowRiskCount = records.filter(r => r.risk_label === 'Low').length;
  
  const globalAvgScore = totalRecords > 0 
    ? (records.reduce((acc, curr) => acc + (curr.average_score || 0), 0) / totalRecords).toFixed(1) 
    : 0;

  // Data for Risk Distribution Pie Chart
  const riskPieData = [
    { name: 'High Risk', value: highRiskCount, color: 'var(--color-danger)' },
    { name: 'Low/Medium Risk', value: totalRecords - highRiskCount, color: 'var(--color-success)' }
  ];

  // Data for Module Distribution Bar Chart (Counting how many records belong to each course module)
  const moduleCounts = records.reduce((acc, record) => {
    const moduleName = record.code_module || 'Unknown';
    acc[moduleName] = (acc[moduleName] || 0) + 1;
    return acc;
  }, {});
  
  // Sort alphabetically so the chart looks organized
  const moduleBarData = Object.keys(moduleCounts).sort().map(key => ({
    name: `Module ${key}`,
    records: moduleCounts[key]
  }));

  return (
    <div className="container" style={{ padding: '2rem' }}>
      
      {/* Welcome Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '2.5rem', color: 'var(--color-gray-900)', marginBottom: '0.5rem' }}>iAdvisor Overview</h2>
        <p style={{ color: 'var(--color-gray-600)', fontSize: '1.1rem' }}>Welcome to the Course-Level Risk Prediction Platform.</p>
      </div>

      {/* Top Level Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)', borderLeft: '4px solid var(--color-primary)' }}>
          <p style={{ color: 'var(--color-gray-500)', fontWeight: '600', marginBottom: '0.5rem' }}>Monitored Course Records</p>
          <h3 style={{ fontSize: '2.5rem', margin: 0, color: 'var(--color-gray-900)' }}>{totalRecords}</h3>
        </div>
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)', borderLeft: '4px solid var(--color-danger)' }}>
          <p style={{ color: 'var(--color-danger)', fontWeight: '600', marginBottom: '0.5rem' }}>Action Required (High Risk)</p>
          <h3 style={{ fontSize: '2.5rem', margin: 0, color: 'var(--color-danger)' }}>{highRiskCount}</h3>
        </div>
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)', borderLeft: '4px solid var(--color-success)' }}>
          <p style={{ color: 'var(--color-gray-500)', fontWeight: '600', marginBottom: '0.5rem' }}>Global Avg Score</p>
          <h3 style={{ fontSize: '2.5rem', margin: 0, color: 'var(--color-gray-900)' }}>{globalAvgScore}%</h3>
        </div>
      </div>

      {/* Charts Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '2.5rem' }}>
        
        {/* Risk Distribution Chart */}
        <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', color: 'var(--color-gray-800)', textAlign: 'center' }}>Global Risk Distribution</h3>
          <div style={{ height: '300px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={80} outerRadius={120} paddingAngle={5} dataKey="value">
                  {riskPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: 'var(--shadow-sm)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Records by Module Chart */}
        <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', color: 'var(--color-gray-800)', textAlign: 'center' }}>Records Tracked by Module</h3>
          <div style={{ height: '300px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={moduleBarData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-gray-200)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'var(--color-gray-50)' }} contentStyle={{ borderRadius: '8px', border: 'none' }} />
                <Bar dataKey="records" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Quick Actions Area */}
      <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)', textAlign: 'center' }}>
        <h3 style={{ marginBottom: '1rem', color: 'var(--color-gray-800)' }}>Quick Actions</h3>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem' }}>
          <Link to="/students" className="btn" style={{ backgroundColor: 'var(--color-gray-100)', color: 'var(--color-gray-800)', padding: '0.75rem 1.5rem' }}>
            View Course Directory
          </Link>
          <Link to="/add" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
            + Add Course Record
          </Link>
        </div>
      </div>

    </div>
  );
}