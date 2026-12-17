import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { API_BASE_URL } from '../api';

export default function AddStudent() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  
  // State for the CSV file
  const [csvFile, setCsvFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  // V2 Pure State - Now includes total_possible_assessments
  const [formData, setFormData] = useState({
    student_id: '', name: '', email: '', 
    code_module: 'CS201', 
    num_of_prev_attempts: 0, studied_credits: 60, 
    average_score: '', 
    assessments_submitted: '', 
    total_possible_assessments: '', // NEW FIELD
    total_lms_clicks: ''
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prevState => ({ ...prevState, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (formData.average_score < 0 || formData.average_score > 100) newErrors.average_score = "Must be between 0 and 100";
    if (formData.num_of_prev_attempts < 0) newErrors.num_of_prev_attempts = "Cannot be negative";
    if (formData.studied_credits <= 0) newErrors.studied_credits = "Must be greater than 0";
    
    // Check for logical submission data
    if (parseInt(formData.assessments_submitted) > parseInt(formData.total_possible_assessments)) {
      newErrors.assessments_submitted = "Cannot exceed total possible assignments";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) return alert("Please select a CSV file first.");
    setIsUploading(true);
    
    const uploadData = new FormData();
    uploadData.append('file', csvFile);

    try {
      const response = await fetch(`${API_BASE_URL}/students/bulk-upload`, {
        method: 'POST',
        body: uploadData 
      });
      const data = await response.json();
      if (response.ok) {
        let msg = `${data.message} Added ${data.added}, updated ${data.updated}.`;
        if (data.skipped?.length) msg += `\n\nSkipped (unsupported course): ${data.skipped.join(', ')}`;
        alert(msg);
        navigate('/students'); 
      } else {
        alert("Upload failed: " + data.error);
      }
    } catch {
      alert("Could not connect to the server.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); 
    if (!validateForm()) return; 
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          num_of_prev_attempts: parseInt(formData.num_of_prev_attempts),
          studied_credits: parseInt(formData.studied_credits),
          average_score: parseFloat(formData.average_score),
          assessments_submitted: parseInt(formData.assessments_submitted),
          total_possible_assessments: parseInt(formData.total_possible_assessments), // SEND NEW FIELD
          total_lms_clicks: parseInt(formData.total_lms_clicks)
        })
      });

      const data = await response.json();
      if (response.ok) {
        alert(`Success! Predicted ${data.student.risk_label} Course Risk. Reason: ${data.student.risk_reason}`);
        navigate('/students'); 
      } else {
        alert("Error saving course record: " + (data.error || "Unknown error"));
      }
    } catch {
      alert("Could not connect to the backend server.");
    } finally {
      setIsLoading(false);
    }
  };

  // Styles remain consistent with your existing design
  const sectionLabel = { fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1px', color: '#94a3b8', marginBottom: '1.25rem', fontWeight: '700', display: 'block' };
  const customLabel = { display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '6px' };
  const inputStyle = { width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.9rem', outline: 'none', backgroundColor: '#f8fafc' };

  return (
    <div className="container" style={{ padding: '2rem', maxWidth: '900px', margin: '0 auto' }}>
      
      {/* Bulk Upload Section */}
      <div style={{ backgroundColor: 'white', padding: '2.5rem', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', marginBottom: '3rem', border: '1px solid #e2e8f0' }}>
        <div style={{ borderLeft: '4px solid #CC0000', paddingLeft: '1.5rem' }}>
          <h2 style={{ marginBottom: '0.5rem', color: '#1e293b', fontSize: '1.5rem', fontWeight: '700' }}>Bulk Upload via CSV</h2>
          <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>
            Ensure your headers match the updated V2 format: 
            <code style={{backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', marginLeft: '5px'}}>...average_score, assessments_submitted, total_possible_assessments, total_lms_clicks</code>.
          </p>
          <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>
            No data handy? <a href={`${API_BASE_URL}/demo/sample.csv`} download style={{ color: '#CC0000', fontWeight: 600 }}>Download the sample roster</a> (fictional students), edit it if you like, and upload it here.
          </p>
        </div>
        <form onSubmit={handleBulkUpload} style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <input type="file" accept=".csv" className="form-control" style={{ maxWidth: '400px' }} onChange={(e) => setCsvFile(e.target.files[0])} />
          <button type="submit" className="btn" style={{ backgroundColor: 'var(--color-gray-800)', color: 'white' }} disabled={isUploading || !csvFile}>
            {isUploading ? 'Processing Data...' : 'Upload & Analyze Roster'}
          </button>
        </form>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '3rem' }}>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e2e8f0' }} />
        <span style={{ color: '#94a3b8', fontWeight: '600', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px' }}>OR</span>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e2e8f0' }} />
      </div>

      {/* Manual Entry Section */}
      <div style={{ backgroundColor: 'white', padding: '2.5rem', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
        <h2 style={{ marginBottom: '1rem' }}>Add Single Course Record</h2>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <section>
            <h3 style={sectionLabel}>Personal Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div><label style={customLabel}>Student ID</label><input type="text" style={inputStyle} name="student_id" required value={formData.student_id} onChange={handleChange} /></div>
              <div><label style={customLabel}>Name</label><input type="text" style={inputStyle} name="name" required value={formData.name} onChange={handleChange} /></div>
              <div><label style={customLabel}>Email Address</label><input type="email" style={inputStyle} name="email" required value={formData.email} onChange={handleChange} /></div>
            </div>
          </section>

          <section>
            <h3 style={sectionLabel}>Academic & Engagement Metrics</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div>
                <label style={customLabel}>Course</label>
                <select name="code_module" style={inputStyle} value={formData.code_module} onChange={handleChange}>
                  {['EH201', 'CS201', 'CS231', 'PSY201', 'MS11', 'HY101', 'THR242'].map(mod => <option key={mod} value={mod}>{mod}</option>)}
                </select>
              </div>
              <div>
                <label style={customLabel}>Previous Attempts</label>
                <input type="number" style={inputStyle} name="num_of_prev_attempts" min="0" required value={formData.num_of_prev_attempts} onChange={handleChange} />
              </div>
              <div>
                <label style={customLabel}>Current Avg Score (%)</label>
                <input type="number" step="0.1" style={inputStyle} name="average_score" required value={formData.average_score} onChange={handleChange} />
                {errors.average_score && <span style={{ color: 'red', fontSize: '0.75rem' }}>{errors.average_score}</span>}
              </div>
              <div>
                <label style={customLabel}>Total LMS Clicks</label>
                <input type="number" style={inputStyle} name="total_lms_clicks" required value={formData.total_lms_clicks} onChange={handleChange} />
              </div>

              {/* SPLIT SUBMISSION ROW FOR CLARITY */}
              <div>
                <label style={customLabel}>Assignments Submitted</label>
                <input type="number" style={inputStyle} name="assessments_submitted" required value={formData.assessments_submitted} onChange={handleChange} />
              </div>
              <div>
                <label style={customLabel}>Total Possible Assignments</label>
                <input type="number" style={inputStyle} name="total_possible_assessments" required value={formData.total_possible_assessments} onChange={handleChange} />
                {errors.assessments_submitted && <span style={{ color: 'red', fontSize: '0.75rem' }}>{errors.assessments_submitted}</span>}
              </div>
            </div>
          </section>

          <button type="submit" className="btn btn-primary" style={{ marginTop: '1.5rem', padding: '12px' }} disabled={isLoading}>
            {isLoading ? 'Analyzing Risk...' : 'Analyze & Save Course Record'}
          </button>
        </form>
      </div>
    </div>
  );
}