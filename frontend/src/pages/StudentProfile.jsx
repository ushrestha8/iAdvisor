import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';

import { API_BASE_URL } from '../api';

export default function StudentProfile() {
  const { id } = useParams(); 
  
  const [student, setStudent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isGeneratingEmail, setIsGeneratingEmail] = useState(false);
  const [generatedEmail, setGeneratedEmail] = useState('');
  const [emailNotice, setEmailNotice] = useState('');
  const [activeEmailCourse, setActiveEmailCourse] = useState(null);

  useEffect(() => {
    const fetchStudent = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/students/${id}`);
        if (!response.ok) throw new Error("Student data could not be loaded.");
        const data = await response.json();
        setStudent(data.student);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStudent();
  }, [id]);

  const getBadgeStyle = (riskLabel) => {
    if (riskLabel === 'High') return { backgroundColor: 'var(--color-danger-light)', color: 'var(--color-danger)' };
    if (riskLabel === 'Medium') return { backgroundColor: 'var(--color-warning-light)', color: 'var(--color-warning)' };
    return { backgroundColor: 'var(--color-success-light)', color: 'var(--color-success)' };
  };

  const handleGenerateCourseEmail = async (courseCode, primaryKeyId) => {
    setIsGeneratingEmail(true);
    setGeneratedEmail('');
    setEmailNotice('');
    setActiveEmailCourse(courseCode);
    
    try {
      const response = await fetch(`${API_BASE_URL}/students/${primaryKeyId}/generate-email`, {
        method: 'POST'
      });
      const data = await response.json();
      if (response.ok) {
        setGeneratedEmail(data.email);
        setEmailNotice(data.notice || '');
      } else alert("Error generating email: " + (data.error || "Unknown error"));
    } catch {
      alert("Could not connect to the server.");
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  if (isLoading) return <div className="container" style={{ padding: '2rem' }}>Loading student profile...</div>;
  if (error) return <div className="container" style={{ padding: '2rem', color: 'red' }}>Error: {error}. (Did you reset your database?)</div>;
  if (!student) return null;

  return (
    <div className="container" style={{ padding: '2rem' }}>
      
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/students" style={{ textDecoration: 'none', color: 'var(--color-gray-600)', fontSize: '0.9rem' }}>&larr; Back to Directory</Link>
      </div>

      {/* Profile Header (Safe Fallbacks Added) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', boxShadow: 'var(--shadow-sm)' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem', marginBottom: '0.25rem', color: 'var(--color-gray-900)' }}>{student?.name || 'Unknown Student'}</h2>
          <p style={{ color: 'var(--color-gray-600)', fontSize: '1rem', margin: 0 }}>
            ID: {student?.student_id || id} • {student?.email || 'No email provided'}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ display: 'inline-block', padding: '0.4rem 1rem', borderRadius: '9999px', fontSize: '0.9rem', fontWeight: '600', ...getBadgeStyle(student?.overall_risk) }}>
            {student?.overall_risk || 'Low'} Aggregate Risk
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: '1rem', color: 'var(--color-gray-800)', fontSize: '1.3rem' }}>Course Breakdown</h3>
      
      <div style={{ display: 'grid', gap: '1rem' }}>
        {/* Optional Chaining (?.) prevents crashes if courses array is missing */}
        {student?.courses?.map((course) => {
          const badgeColors = getBadgeStyle(course?.risk_label);
          const isTrendingUp = (course?.risk_probability || 0) < 0.45;

          return (
            <div key={course.id || Math.random()} style={{ 
              backgroundColor: 'white', 
              padding: '1.25rem', 
              borderRadius: '8px', 
              borderLeft: `5px solid ${badgeColors.color}`, 
              boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
            }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-gray-800)' }}>
                  Module: {course?.code_module || 'N/A'}
                </h4>
                <span style={{ 
                  backgroundColor: badgeColors.backgroundColor, 
                  color: badgeColors.color, 
                  padding: '2px 10px', 
                  borderRadius: '4px', 
                  fontSize: '0.85rem',
                  fontWeight: 'bold' 
                }}>
                  {course?.risk_label || 'Low'} ({((course?.risk_probability || 0) * 100).toFixed(0)}%)
                </span>
              </div>

              {/* Momentum & Peer Row */}
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: '0.6rem 1rem', 
                backgroundColor: '#f8fafc', 
                borderRadius: '6px',
                border: '1px solid #e2e8f0',
                marginBottom: '1rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>{isTrendingUp ? '📈' : '📉'}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: '600', color: isTrendingUp ? '#10b981' : '#ef4444' }}>
                      {isTrendingUp ? 'Improving' : 'Declining'}
                    </span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                   <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: '800', textTransform: 'uppercase' }}>
                    Peer Comparison
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#1e293b' }}>
                    <strong>{course?.average_score || 0}%</strong> <span style={{ color: '#94a3b8' }}>vs</span> Avg: <strong>{course?.peer_avg_score ? `${Number(course.peer_avg_score).toFixed(1)}%` : 'N/A'}</strong>
                  </span>
                </div>
              </div>

              {/* Data Grid with Safe Math Fallbacks */}
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(4, 1fr)', 
                gap: '0.5rem', 
                marginBottom: '1rem' 
              }}>
                  {[
                    { label: 'Avg Score', value: `${course?.average_score || 0}%` },
                    { label: 'LMS Clicks', value: course?.total_lms_clicks || 0 },
                    { 
                      label: 'Submissions', 
                      value: `${course?.assessments_submitted || 0}/${course?.total_possible_assessments || 0}`,
                      subValue: `(${((course?.submission_rate || 0) * 100).toFixed(0)}%)`
                    },
                    { label: 'Attempts', value: course?.num_of_prev_attempts || 0 }
                  ].map((item, idx) => (
                    <div key={idx} style={{ textAlign: 'center', padding: '0.4rem', borderRight: idx < 3 ? '1px solid #edf2f7' : 'none' }}>
                      <p style={{ margin: 0, fontSize: '0.6rem', color: '#718096', textTransform: 'uppercase', fontWeight: '700' }}>{item.label}</p>
                      <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: '600', color: '#2d3748' }}>
                        {item.value} 
                        {item.subValue && <span style={{fontSize: '0.7rem', color: '#718096', marginLeft: '3px'}}>{item.subValue}</span>}
                      </p>
                    </div>
                  ))}
              </div>

              {/* XAI Risk Reason Insight */}
              {course?.risk_label !== 'Low' && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: '4px', backgroundColor: '#fff5f5', border: '1px solid #feb2b2', fontSize: '0.85rem', color: '#c53030' }}>
                  <strong>Primary Concern:</strong> {course?.risk_reason || "Lower than average performance metrics."}
                </div>
              )}

              {course?.risk_label !== 'Low' && (
                <button 
                  className="btn btn-primary"
                  onClick={() => handleGenerateCourseEmail(course.code_module, course.id)}
                  disabled={isGeneratingEmail}
                  style={{ 
                    width: '100%', 
                    padding: '0.5rem',
                    fontSize: '0.85rem',
                    backgroundColor: badgeColors.color, 
                    borderColor: badgeColors.color 
                  }}
                >
                  {isGeneratingEmail && activeEmailCourse === course.code_module ? 'Analyzing...' : `Draft Intervention Email`}
                </button>
              )}

              {/* Email Editor Box */}
              {generatedEmail && activeEmailCourse === course?.code_module && (
                <div style={{ marginTop: '1rem', padding: '1rem', border: '1px solid var(--color-gray-300)', borderRadius: '6px', backgroundColor: '#f8fafc' }}>
                  <h5 style={{ margin: '0 0 0.75rem 0', fontSize: '0.9rem', color: 'var(--color-gray-800)' }}>{emailNotice ? 'Review Template Draft:' : 'Review AI Draft:'}</h5>
                  {emailNotice && (
                    <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.8rem', color: 'var(--color-gray-600)' }}>{emailNotice}</p>
                  )}
                  <textarea 
                    value={generatedEmail} 
                    onChange={(e) => setGeneratedEmail(e.target.value)}
                    style={{ width: '100%', minHeight: '120px', padding: '0.75rem', fontSize: '0.9rem', borderRadius: '4px', border: '1px solid var(--color-gray-300)', fontFamily: 'inherit', marginBottom: '1rem' }} 
                  />
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                      className="btn" 
                      style={{ fontSize: '0.85rem', backgroundColor: '#e2e8f0' }}
                      onClick={() => { navigator.clipboard.writeText(generatedEmail); alert("Copied!"); }}
                    >
                      Copy
                    </button>
                    <button 
                      className="btn btn-primary"
                      style={{ fontSize: '0.85rem', backgroundColor: 'var(--color-primary)' }}
                      onClick={() => {
                        const subject = encodeURIComponent(`Academic Support: ${course.code_module}`);
                        const body = encodeURIComponent(generatedEmail);
                        window.location.href = `mailto:${student.email}?subject=${subject}&body=${body}`;
                      }}
                    >
                      Send via Email App ↗
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  );
}