import React, { useState, useEffect, useRef } from 'react';
import { Student, Round1Result, Round2Result, EmailJob, EmailStatus, EmailConfig } from '../types';
import { processEmailQueue, generateEmailHTML } from '../services/emailService';
import { DEFAULT_EMAIL_CONFIG } from '../services/defaultEmailTemplate';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';
import { Card } from './Card';

interface EmailDashboardProps {
  students: Student[];
  r1Results: Round1Result[];
  r2Results: Round2Result[];
}

const TEMPLATE_VARIABLES = [
  { label: 'Name', value: '{{name}}', color: 'bg-lime-400 text-black' },
  { label: 'Activity Name', value: '{{round1_activity}}', color: 'bg-cyan-400 text-black' },
  { label: 'Club Name', value: '{{round2_club}}', color: 'bg-fuchsia-400 text-black' },
];

export const EmailDashboard: React.FC<EmailDashboardProps> = ({ students, r1Results, r2Results }) => {
  // Main Config State
  const [config, setConfig] = useState<EmailConfig>(DEFAULT_EMAIL_CONFIG);
  
  // UI State
  const [view, setView] = useState<'editor' | 'queue'>('editor'); // Default to editor to see settings first
  const [isSending, setIsSending] = useState(false);
  
  // Job State
  const [jobs, setJobs] = useState<EmailJob[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingJob, setEditingJob] = useState<EmailJob | null>(null);
  
  // Control Refs
  const stopRequest = useRef(false);

  // Filter State
  const [filterType, setFilterType] = useState<'all' | 'status' | 'r1' | 'r2'>('all');
  const [filterValue, setFilterValue] = useState<string>('');

  // Focus ref for textareas
  const messageInputRef = useRef<HTMLTextAreaElement>(null);

  // Initialize jobs
  useEffect(() => {
    if (jobs.length === 0 && students.length > 0) {
      const initialJobs: EmailJob[] = students.map(s => ({
        studentId: s.id,
        name: s.name,
        email: s.email,
        status: 'idle',
        retryCount: 0
      }));
      setJobs(initialJobs);
    }
  }, [students]);

  // -- Filter Logic --
  const filteredJobs = jobs.filter(job => {
    if (filterType === 'all') return true;
    
    if (filterType === 'status') {
        return job.status === filterValue;
    }

    if (filterType === 'r1') {
        let r1Name = "";
        if (job.context) r1Name = job.context.round1Name;
        else {
            const r1 = r1Results.find(r => r.studentIds.includes(job.studentId));
            const act = r1 ? ROUND_1_ACTIVITIES.find(a => a.id === r1.activityId) : null;
            r1Name = act ? (act.chineseName || act.name) : "Unsorted";
        }
        return r1Name === filterValue;
    }

    if (filterType === 'r2') {
        let r2Name = "";
        if (job.context) r2Name = job.context.round2Name;
        else {
            const r2 = r2Results.find(r => r.studentIds.includes(job.studentId));
            const club = r2 ? ROUND_2_CLUBS.find(c => c.id === r2.clubId) : null;
            r2Name = club ? (club.chineseName || club.name) : "Unassigned";
        }
        return r2Name === filterValue;
    }

    return true;
  });

  // -- Helpers --

  const updateConfig = (key: keyof EmailConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const updateJob = (id: string, updates: Partial<EmailJob>) => {
    setJobs(prev => prev.map(job => job.studentId === id ? { ...job, ...updates } : job));
  };

  const insertVariable = (variable: string) => {
    const el = messageInputRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = config.introMessage;
    const newText = text.substring(0, start) + variable + text.substring(end);
    
    updateConfig('introMessage', newText);
    
    setTimeout(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + variable.length;
    }, 0);
  };

  const getPreviewHTML = () => {
    const targetJob = jobs.find(j => selectedIds.has(j.studentId)) || jobs[0];
    if (!targetJob) return "<div style='padding:20px; font-family:sans-serif'>No data to preview. Add a test user or load data.</div>";

    return generateEmailHTML(
      targetJob.name,
      targetJob.studentId,
      targetJob.email,
      r1Results,
      r2Results,
      config,
      targetJob.context
    );
  };

  // -- Actions --

  const handleGenerateTestUser = () => {
    const randomR1 = ROUND_1_ACTIVITIES[Math.floor(Math.random() * ROUND_1_ACTIVITIES.length)];
    const randomR2 = ROUND_2_CLUBS[Math.floor(Math.random() * ROUND_2_CLUBS.length)];
    const id = `TEST-${Math.floor(Math.random() * 9000) + 1000}`;
    
    const testJob: EmailJob = {
        studentId: id,
        name: "Test Student",
        email: "test@example.com",
        status: 'idle',
        retryCount: 0,
        context: {
            round1Name: randomR1.chineseName || randomR1.name,
            round2Name: randomR2.chineseName || randomR2.name
        }
    };
    setJobs(prev => [testJob, ...prev]);
    setSelectedIds(prev => new Set(prev).add(id));
    if (view === 'queue') {
        // stay in queue
    }
  };

  const handleSendAll = async () => {
    if (!config.smtpPass) {
        alert("SMTP Password required.");
        return;
    }
    if (!window.confirm(`Are you sure you want to send emails to ${jobs.length} recipients?`)) return;
    
    setIsSending(true);
    stopRequest.current = false;
    
    await processEmailQueue(jobs, updateJob, config, r1Results, r2Results, () => stopRequest.current);
    
    setIsSending(false);
    if (!stopRequest.current) alert("Batch processing complete.");
    else alert("Batch processing cancelled.");
  };

  const handleSendSelected = async () => {
    if (!config.smtpPass) {
        alert("SMTP Password required.");
        return;
    }
    const targetIds = Array.from(selectedIds);
    if (targetIds.length === 0) {
        alert("Select at least one recipient.");
        return;
    }
    
    setIsSending(true);
    stopRequest.current = false;
    
    const testJobs = jobs.filter(j => targetIds.includes(j.studentId));
    await processEmailQueue(testJobs, updateJob, config, r1Results, r2Results, () => stopRequest.current);
    
    setIsSending(false);
    if (!stopRequest.current) alert("Selected batch complete.");
    else alert("Batch processing cancelled.");
  };

  const handleReset = () => {
    if (isSending) return;
    if (!window.confirm("Reset all statuses to IDLE?")) return;
    setJobs(prev => prev.map(j => ({ ...j, status: 'idle', retryCount: 0, lastError: undefined })));
  };

  const deleteTestUser = (id: string) => {
    if (!window.confirm("Remove this test user?")) return;
    setJobs(prev => prev.filter(j => j.studentId !== id));
    setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
    });
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const getStatusColor = (status: EmailStatus) => {
    switch(status) {
        case 'sent': return 'text-lime-400';
        case 'failed': return 'text-red-500';
        case 'sending': return 'text-yellow-400 animate-pulse';
        case 'retrying': return 'text-orange-400 animate-pulse';
        default: return 'text-zinc-500';
    }
  };

  // -- Render --

  return (
    <div className="space-y-6">
      
      {/* Tab Nav */}
      <div className="flex flex-col md:flex-row gap-4 justify-between bg-zinc-800 p-4 border-2 border-white shadow-[4px_4px_0px_0px_#fff]">
         <div className="flex gap-4">
            <button 
                onClick={() => setView('editor')} 
                className={`px-4 py-2 font-bold uppercase border-2 border-white transition-all ${view === 'editor' ? 'bg-white text-black shadow-[2px_2px_0px_0px_#a3e635]' : 'bg-black text-white hover:bg-zinc-800'}`}
            >
                1. Configure & Preview
            </button>
            <button 
                onClick={() => setView('queue')} 
                className={`px-4 py-2 font-bold uppercase border-2 border-white transition-all ${view === 'queue' ? 'bg-white text-black shadow-[2px_2px_0px_0px_#a3e635]' : 'bg-black text-white hover:bg-zinc-800'}`}
            >
                2. Queue & Send
            </button>
         </div>
         <div className="flex gap-4 items-center font-mono text-sm">
             <span className="text-lime-400">SENT: {jobs.filter(j => j.status === 'sent').length}</span>
             <span className="text-red-500">FAILED: {jobs.filter(j => j.status === 'failed').length}</span>
         </div>
      </div>

      {view === 'editor' && (
          <div className="grid xl:grid-cols-2 gap-6 min-h-[800px]">
              
              {/* Left Column: Settings */}
              <div className="space-y-6">
                  
                  {/* SMTP Config */}
                  <Card title="SMTP Connection" className="border-t-4 border-t-lime-400" noPadding>
                    <div className="p-6 bg-zinc-800 grid grid-cols-2 gap-4">
                        <div className="col-span-2 md:col-span-1">
                             <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">Host</label>
                             <input className="w-full bg-black border border-zinc-700 p-2 text-zinc-300 font-mono text-xs" 
                               value={config.smtpHost} onChange={(e) => updateConfig('smtpHost', e.target.value)} />
                        </div>
                        <div className="col-span-2 md:col-span-1">
                             <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">Port</label>
                             <input className="w-full bg-black border border-zinc-700 p-2 text-zinc-300 font-mono text-xs" 
                               value={config.smtpPort} type="number" onChange={(e) => updateConfig('smtpPort', parseInt(e.target.value))} />
                        </div>
                        <div className="col-span-2">
                             <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">User</label>
                             <input className="w-full bg-black border border-zinc-700 p-2 text-zinc-300 font-mono text-xs" 
                               value={config.smtpUser} onChange={(e) => updateConfig('smtpUser', e.target.value)} />
                        </div>
                        <div className="col-span-2">
                             <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">Password (Required)</label>
                             <input className="w-full bg-black border border-zinc-700 p-2 text-white font-mono text-xs focus:border-lime-400 focus:outline-none" 
                               value={config.smtpPass} type="password" onChange={(e) => updateConfig('smtpPass', e.target.value)} />
                        </div>
                        <div className="col-span-2">
                             <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1">Sender Name</label>
                             <input className="w-full bg-black border border-zinc-700 p-2 text-white font-mono text-xs" 
                               value={config.senderName} onChange={(e) => updateConfig('senderName', e.target.value)} />
                        </div>
                    </div>
                  </Card>

                  {/* Message Content */}
                  <div className="bg-zinc-800 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff] flex flex-col h-full">
                      <div className="p-4 border-b-2 border-white bg-zinc-900">
                           <h3 className="text-white font-bold uppercase">Email Content</h3>
                      </div>
                      <div className="p-6 space-y-4">
                           <div>
                                <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Email Subject</label>
                                <input className="w-full bg-[#1e1e1e] border border-zinc-700 p-2 text-white focus:outline-none focus:border-white" 
                                  value={config.subject} onChange={(e) => updateConfig('subject', e.target.value)} />
                           </div>
                           
                           <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Header Title</label>
                                    <input className="w-full bg-[#1e1e1e] border border-zinc-700 p-2 text-white focus:outline-none focus:border-white" 
                                    value={config.headerTitle} onChange={(e) => updateConfig('headerTitle', e.target.value)} />
                                </div>
                                <div>
                                    <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Year Accent</label>
                                    <input className="w-full bg-[#1e1e1e] border border-zinc-700 p-2 text-white focus:outline-none focus:border-white" 
                                    value={config.headerYear} onChange={(e) => updateConfig('headerYear', e.target.value)} />
                                </div>
                           </div>

                           <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="block text-xs uppercase font-bold text-zinc-500">Main Message</label>
                                    <div className="flex gap-1">
                                        {TEMPLATE_VARIABLES.map(v => (
                                            <button key={v.value} onClick={() => insertVariable(v.value)} className={`text-[10px] px-1 font-bold uppercase ${v.color} hover:opacity-80`}>
                                                + {v.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <textarea 
                                    ref={messageInputRef}
                                    className="w-full h-32 bg-[#1e1e1e] border border-zinc-700 p-3 text-sm text-zinc-300 focus:outline-none focus:border-white resize-none" 
                                    value={config.introMessage} onChange={(e) => updateConfig('introMessage', e.target.value)} 
                                />
                           </div>

                           <div>
                                <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Closing Note (Small Text)</label>
                                <textarea className="w-full h-16 bg-[#1e1e1e] border border-zinc-700 p-2 text-xs text-zinc-400 focus:outline-none focus:border-white resize-none" 
                                  value={config.closingMessage} onChange={(e) => updateConfig('closingMessage', e.target.value)} />
                           </div>

                           <div>
                                <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Footer Text</label>
                                <input className="w-full bg-[#1e1e1e] border border-zinc-700 p-2 text-xs text-zinc-500 focus:outline-none focus:border-white" 
                                  value={config.footerText} onChange={(e) => updateConfig('footerText', e.target.value)} />
                           </div>
                      </div>
                  </div>
              </div>

              {/* Right Column: Preview */}
              <div className="flex flex-col h-full">
                   <div className="bg-zinc-100 p-2 border-2 border-white border-b-0 flex justify-between items-center">
                       <span className="text-xs font-bold uppercase text-zinc-500">Live Preview</span>
                       <div className="flex gap-2">
                           <button onClick={handleGenerateTestUser} className="text-xs bg-white border border-zinc-300 px-2 py-1 text-black font-bold uppercase hover:bg-lime-400">
                               + New Test User
                           </button>
                       </div>
                   </div>
                   <div className="flex-1 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff] bg-white overflow-hidden relative">
                       <iframe 
                           title="Preview"
                           className="w-full h-full bg-white absolute inset-0"
                           srcDoc={getPreviewHTML()}
                           sandbox="allow-same-origin"
                       />
                   </div>
                   <p className="text-right text-xs text-zinc-500 mt-2 font-mono">
                       Previewing: {jobs.find(j => selectedIds.has(j.studentId))?.name || (jobs[0]?.name) || "N/A"}
                   </p>
              </div>
          </div>
      )}

      {view === 'queue' && (
          <Card title="SMTP Dispatcher" noPadding>
              <div className="p-4 bg-zinc-800 border-b-2 border-white flex flex-col gap-4">
                  {/* Action Bar */}
                  <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                      <div className="flex gap-2 items-center">
                        {!isSending ? (
                            <>
                                <button 
                                    onClick={handleSendAll}
                                    className="bg-lime-400 text-black px-4 py-2 font-bold uppercase border-2 border-white shadow-[2px_2px_0px_0px_#fff] hover:translate-y-[-1px] active:translate-y-[1px]"
                                >
                                    Send Batch
                                </button>
                                <button 
                                    onClick={handleSendSelected}
                                    disabled={selectedIds.size === 0}
                                    className="bg-cyan-400 text-black px-4 py-2 font-bold uppercase border-2 border-white shadow-[2px_2px_0px_0px_#fff] hover:translate-y-[-1px] active:translate-y-[1px] disabled:opacity-50"
                                >
                                    Send Selected ({selectedIds.size})
                                </button>
                            </>
                        ) : (
                            <div className="flex gap-4 items-center">
                                <button 
                                    onClick={() => stopRequest.current = true}
                                    className="bg-red-500 text-white px-6 py-2 font-bold uppercase border-2 border-white animate-pulse hover:bg-red-600"
                                >
                                    STOP / CANCEL
                                </button>
                                <span className="text-lime-400 font-mono font-bold animate-pulse">
                                    PROCESSING... {jobs.filter(j => j.status === 'sent').length} / {jobs.length}
                                </span>
                            </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button 
                            onClick={handleGenerateTestUser}
                            className="bg-fuchsia-500 text-white px-4 py-2 font-bold uppercase border-2 border-white hover:bg-fuchsia-400"
                        >
                            + Test User
                        </button>
                        <button 
                            onClick={handleReset}
                            disabled={isSending}
                            className="bg-zinc-700 text-white px-4 py-2 font-bold uppercase border-2 border-white disabled:opacity-50"
                        >
                            Reset All
                        </button>
                      </div>
                  </div>

                  {/* Filter Toolbar */}
                  <div className="flex gap-4 items-center bg-black p-2 border border-zinc-700 text-xs font-mono">
                      <span className="text-zinc-500 uppercase font-bold">Filter By:</span>
                      <select 
                        className="bg-zinc-900 text-white border border-zinc-700 p-1 outline-none"
                        value={filterType}
                        onChange={(e) => { setFilterType(e.target.value as any); setFilterValue(''); }}
                      >
                          <option value="all">Show All</option>
                          <option value="status">Status</option>
                          <option value="r1">Round 1 (Activity)</option>
                          <option value="r2">Round 2 (Club)</option>
                      </select>

                      {filterType !== 'all' && (
                          <select 
                            className="bg-zinc-900 text-white border border-zinc-700 p-1 outline-none min-w-[150px]"
                            value={filterValue}
                            onChange={(e) => setFilterValue(e.target.value)}
                          >
                              <option value="">-- Select --</option>
                              {filterType === 'status' && (
                                  ['idle', 'sending', 'sent', 'failed'].map(s => <option key={s} value={s}>{s.toUpperCase()}</option>)
                              )}
                              {filterType === 'r1' && (
                                  ROUND_1_ACTIVITIES.map(a => <option key={a.id} value={a.chineseName || a.name}>{a.chineseName || a.name}</option>)
                              )}
                              {filterType === 'r2' && (
                                  ROUND_2_CLUBS.map(c => <option key={c.id} value={c.chineseName || c.name}>{c.chineseName || c.name}</option>)
                              )}
                          </select>
                      )}
                      
                      <span className="ml-auto text-zinc-500">Showing {filteredJobs.length} / {jobs.length}</span>
                  </div>
              </div>

              <div className="max-h-[600px] overflow-y-auto bg-zinc-900">
                  <table className="w-full text-left text-sm font-mono">
                      <thead className="bg-zinc-950 text-zinc-400 uppercase text-xs sticky top-0 z-10 shadow-lg">
                          <tr>
                              <th className="p-3 w-10 bg-zinc-950">
                                  <input 
                                    type="checkbox" 
                                    onChange={(e) => {
                                        if (e.target.checked) {
                                            // Add all filtered jobs to selection
                                            const newSet = new Set(selectedIds);
                                            filteredJobs.forEach(j => newSet.add(j.studentId));
                                            setSelectedIds(newSet);
                                        } else {
                                            // Remove all filtered jobs from selection
                                            const newSet = new Set(selectedIds);
                                            filteredJobs.forEach(j => newSet.delete(j.studentId));
                                            setSelectedIds(newSet);
                                        }
                                    }}
                                    checked={filteredJobs.length > 0 && filteredJobs.every(j => selectedIds.has(j.studentId))}
                                  />
                              </th>
                              <th className="p-3 bg-zinc-950">Recipient</th>
                              <th className="p-3 bg-zinc-950">Assignments</th>
                              <th className="p-3 bg-zinc-950">Status</th>
                              <th className="p-3 bg-zinc-950">Actions</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                          {filteredJobs.map(job => {
                              const isTestUser = !!job.context;
                              let r1Text = "", r2Text = "";
                              if (job.context) {
                                  r1Text = job.context.round1Name;
                                  r2Text = job.context.round2Name;
                              } else {
                                  const r1 = r1Results.find(r => r.studentIds.includes(job.studentId));
                                  const r1Act = r1 ? ROUND_1_ACTIVITIES.find(a => a.id === r1.activityId) : null;
                                  r1Text = r1Act ? (r1Act.chineseName || r1Act.name) : "-";
                                  
                                  const r2 = r2Results.find(r => r.studentIds.includes(job.studentId));
                                  const r2Club = r2 ? ROUND_2_CLUBS.find(c => c.id === r2.clubId) : null;
                                  r2Text = r2Club ? (r2Club.chineseName || r2Club.name) : "-";
                              }

                              const isSelected = selectedIds.has(job.studentId);

                              return (
                                <tr key={job.studentId} className={`transition-colors ${isTestUser ? 'bg-fuchsia-900/10 hover:bg-fuchsia-900/20' : 'hover:bg-zinc-800'} ${isSelected ? 'bg-zinc-800' : ''}`}>
                                    <td className="p-3">
                                        <input 
                                            type="checkbox" 
                                            checked={isSelected}
                                            onChange={() => toggleSelect(job.studentId)}
                                        />
                                    </td>
                                    <td className="p-3">
                                        <div className="font-bold text-white flex items-center gap-2">
                                            {job.name}
                                            {isTestUser && <span className="text-[9px] bg-fuchsia-500 text-white px-1 font-bold uppercase rounded-sm">Test</span>}
                                        </div>
                                        <div className="text-xs text-zinc-500">{job.email}</div>
                                        <div className="text-[10px] text-zinc-600 font-mono">{job.studentId}</div>
                                    </td>
                                    <td className="p-3">
                                        <div className="text-xs text-cyan-400 truncate max-w-[150px]" title={r1Text}>R1: {r1Text}</div>
                                        <div className="text-xs text-fuchsia-400 truncate max-w-[150px]" title={r2Text}>R2: {r2Text}</div>
                                    </td>
                                    <td className="p-3">
                                        <span className={`font-bold uppercase text-xs ${getStatusColor(job.status)}`}>{job.status}</span>
                                        {job.lastError && <div className="text-[10px] text-red-500 mt-1 max-w-[120px] truncate" title={job.lastError}>{job.lastError}</div>}
                                    </td>
                                    <td className="p-3">
                                        {isTestUser && (
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => setEditingJob(job)}
                                                    className="text-xs bg-zinc-700 text-white px-2 py-1 border border-zinc-500 hover:bg-white hover:text-black"
                                                >
                                                    Edit
                                                </button>
                                                <button 
                                                    onClick={() => deleteTestUser(job.studentId)}
                                                    className="text-xs bg-red-900/50 text-red-200 px-2 py-1 border border-red-800 hover:bg-red-600 hover:text-white"
                                                >
                                                    X
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                              );
                          })}
                      </tbody>
                  </table>
              </div>
          </Card>
      )}

      {/* --- EDIT MODAL (FOR TEST USERS) --- */}
      {editingJob && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-zinc-900 border-2 border-white shadow-[8px_8px_0px_0px_#f0abfc] w-full max-w-md">
                <div className="bg-fuchsia-500 p-4 border-b-2 border-white flex justify-between items-center">
                    <h3 className="font-bold text-white uppercase">Edit Test User</h3>
                    <button onClick={() => setEditingJob(null)} className="text-white hover:text-black font-bold">X</button>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); setJobs(prev => prev.map(j => j.studentId === editingJob.studentId ? editingJob : j)); setEditingJob(null); }} className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Name</label>
                        <input className="w-full bg-black border border-zinc-700 p-2 text-white focus:border-fuchsia-500 focus:outline-none"
                            value={editingJob.name} onChange={e => setEditingJob({...editingJob, name: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Email</label>
                        <input className="w-full bg-black border border-zinc-700 p-2 text-white focus:border-fuchsia-500 focus:outline-none"
                            value={editingJob.email} onChange={e => setEditingJob({...editingJob, email: e.target.value})} />
                    </div>
                    
                    {editingJob.context && (
                        <div className="border-t border-zinc-800 pt-4 mt-4 space-y-4">
                            <p className="text-xs font-bold text-fuchsia-400 uppercase">Mock Assignments</p>
                            <div>
                                <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Round 1 Activity</label>
                                <select className="w-full bg-black border border-zinc-700 p-2 text-white focus:border-fuchsia-500 focus:outline-none text-xs"
                                    value={editingJob.context.round1Name}
                                    onChange={e => setEditingJob({...editingJob, context: { ...editingJob.context!, round1Name: e.target.value }})}>
                                    {ROUND_1_ACTIVITIES.map(a => <option key={a.id} value={a.chineseName || a.name}>{a.chineseName || a.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs uppercase font-bold text-zinc-500 mb-1">Round 2 Club</label>
                                <select className="w-full bg-black border border-zinc-700 p-2 text-white focus:border-fuchsia-500 focus:outline-none text-xs"
                                    value={editingJob.context.round2Name}
                                    onChange={e => setEditingJob({...editingJob, context: { ...editingJob.context!, round2Name: e.target.value }})}>
                                    {ROUND_2_CLUBS.map(c => <option key={c.id} value={c.chineseName || c.name}>{c.chineseName || c.name}</option>)}
                                </select>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-4">
                        <button type="button" onClick={() => setEditingJob(null)} className="px-4 py-2 text-xs font-bold uppercase text-zinc-400 hover:text-white">Cancel</button>
                        <button type="submit" className="px-6 py-2 bg-fuchsia-500 text-white font-bold uppercase border-2 border-white shadow-[2px_2px_0px_0px_#fff] active:translate-y-0.5 active:shadow-none">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
};