import React, { useState, useMemo } from 'react';
import { Student, SortingState, Gender, ParseResult } from './types';
import { generateMockStudents } from './services/mockData';
import { sortRound1, sortRound2 } from './services/sortingService';
import { parseCSV } from './services/csvParser';
import { DEFAULT_CSV_DATA } from './services/defaultData';
import { generateMasterCSV, generateClubSummaryCSV, downloadCSV } from './services/exportService';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from './constants';
import { Card } from './components/Card';
import { StatsChart } from './components/StatsChart';
import { StudentList } from './components/StudentList';
import { EmailDashboard } from './components/EmailDashboard'; 
import { ReassignmentDashboard } from './components/ReassignmentDashboard';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'setup' | 'round1' | 'round2' | 'adjust' | 'email'>('setup');
  const [adjustMode, setAdjustMode] = useState<'r1' | 'r2'>('r2'); // Default to R2 (Clubs)

  const [students, setStudents] = useState<Student[]>([]);
  const [sortingState, setSortingState] = useState<SortingState>({
    students: [],
    round1Results: [],
    round2Results: [],
    unassignedRound2: [],
    round2Errors: [],
    autoAssignedCount: 0
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [expandedCardId, setExpandedCardId] = useState<string | number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  // -- Handlers --

  const applyParsedData = (data: ParseResult) => {
    // Check if we loaded a file with existing results
    const hasExistingResults = data.round1Results.some(r => r.studentIds.length > 0) || 
                               data.round2Results.some(r => r.studentIds.length > 0);

    setStudents(data.students);
    setSortingState({
      students: data.students,
      round1Results: data.round1Results,
      round2Results: data.round2Results,
      unassignedRound2: [], // If loading results, we assume everyone assigned or we check diff
      round2Errors: [],
      autoAssignedCount: 0
    });
    
    setExpandedCardId(null);
    setShowErrors(false);

    if (hasExistingResults) {
      alert("Loaded file with existing sorting results. You can view assignments or send emails.");
      setActiveTab('round2'); // Jump to end view
    } else {
      setActiveTab('setup');
    }
  };

  const handleGenerateData = () => {
    // Mock data generator returns just students
    const mockStudents = generateMockStudents(200);
    applyParsedData({ 
        students: mockStudents, 
        round1Results: [], 
        round2Results: [] 
    });
  };

  const handleLoadClassData = () => {
    try {
      const data = parseCSV(DEFAULT_CSV_DATA);
      applyParsedData(data);
    } catch (e) {
      alert("Error parsing default CSV data");
      console.error(e);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        try {
          const data = parseCSV(content);
          applyParsedData(data);
        } catch (err) {
          alert("Failed to parse uploaded CSV file.");
          console.error(err);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadResults = () => {
    const csvContent = generateMasterCSV(
      sortingState.students,
      sortingState.round1Results,
      sortingState.round2Results,
      sortingState.unassignedRound2
    );
    downloadCSV(csvContent, 'JapanTrip_Student_Schedule.csv');
  };

  const handleDownloadClubRosters = () => {
    const csvContent = generateClubSummaryCSV(
        sortingState.students,
        sortingState.round2Results
    );
    downloadCSV(csvContent, 'JapanTrip_Club_Summaries.csv');
  };

  const runRound1 = () => {
    setIsProcessing(true);
    setExpandedCardId(null);
    setTimeout(() => {
      const results = sortRound1(students);
      setSortingState(prev => ({ ...prev, round1Results: results }));
      setIsProcessing(false);
    }, 500);
  };

  const runRound2 = () => {
    setIsProcessing(true);
    setExpandedCardId(null);
    setTimeout(() => {
      const { results, unassigned, errors, autoAssignedCount } = sortRound2(students);
      setSortingState(prev => ({ 
        ...prev, 
        round2Results: results,
        unassignedRound2: unassigned,
        round2Errors: errors,
        autoAssignedCount
      }));
      setIsProcessing(false);
    }, 800);
  };

  const toggleExpand = (id: string | number) => {
    setExpandedCardId(prev => prev === id ? null : id);
  };

  // -- Computed Data --

  const round1ChartData = useMemo(() => {
    return sortingState.round1Results.map(r => {
      const activity = ROUND_1_ACTIVITIES.find(a => a.id === r.activityId);
      return {
        name: activity?.name || `ID ${r.activityId}`,
        count: r.studentIds.length
      };
    });
  }, [sortingState.round1Results]);

  const round2ChartData = useMemo(() => {
    return sortingState.round2Results.map(r => {
      const club = ROUND_2_CLUBS.find(c => c.id === r.clubId);
      return {
        name: club?.name || `ID ${r.clubId}`,
        count: r.studentIds.length,
        capacity: club?.maxCapacity === 9999 ? 100 : club?.maxCapacity // visual cap for chart
      };
    });
  }, [sortingState.round2Results]);

  // -- Metrics Calculation --
  const getRound2Satisfaction = () => {
    if (sortingState.round2Results.length === 0) return null;
    // Skip calculation if we don't have preferences (e.g. loaded from result CSV)
    if (students.length > 0 && students[0].round2Preferences.length === 0) return null;

    let rank1 = 0, rank2 = 0, rank3 = 0, rank4 = 0, rank5 = 0;
    
    sortingState.round2Results.forEach(r => {
      r.studentIds.forEach(sid => {
        const student = students.find(s => s.id === sid);
        if (student) {
          const index = student.round2Preferences.indexOf(r.clubId);
          if (index === 0) rank1++;
          else if (index === 1) rank2++;
          else if (index === 2) rank3++;
          else if (index === 3) rank4++;
          else if (index === 4) rank5++;
        }
      });
    });

    return { rank1, rank2, rank3, rank4, rank5 };
  };

  const r2Stats = getRound2Satisfaction();
  
  // Check if we have results to enable tabs
  const hasR1Results = sortingState.round1Results.some(r => r.studentIds.length > 0);
  const hasR2Results = sortingState.round2Results.some(r => r.studentIds.length > 0);

  // -- Search Helper --
  const searchResults = useMemo(() => {
    if (!searchTerm) return null;
    const lower = searchTerm.toLowerCase();
    const foundStudents = students.filter(s => 
      s.name.toLowerCase().includes(lower) || s.id.toLowerCase().includes(lower)
    );
    
    return foundStudents.map(s => {
      // Find R1 Assignment
      const r1Assign = sortingState.round1Results.find(r => r.studentIds.includes(s.id));
      const r1Name = r1Assign 
        ? ROUND_1_ACTIVITIES.find(a => a.id === r1Assign.activityId)?.name 
        : "UNSORTED";

      // Find R2 Assignment
      const r2Assign = sortingState.round2Results.find(r => r.studentIds.includes(s.id));
      const r2Name = r2Assign 
        ? ROUND_2_CLUBS.find(c => c.id === r2Assign.clubId)?.name 
        : (sortingState.unassignedRound2.includes(s.id) ? "UNASSIGNED" : "UNSORTED");

      return { student: s, r1: r1Name, r2: r2Name };
    });
  }, [searchTerm, students, sortingState]);


  // -- Render Helpers --

  const TabButton = ({ id, label, disabled = false }: { id: typeof activeTab, label: string, disabled?: boolean }) => (
    <button
      onClick={() => !disabled && setActiveTab(id)}
      disabled={disabled}
      className={`px-6 py-4 font-bold text-sm uppercase tracking-wider border-2 border-white mr-4 mb-2 transition-all
        ${activeTab === id 
          ? 'bg-white text-black shadow-[4px_4px_0px_0px_#a3e635]' 
          : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-[4px_4px_0px_0px_#ffffff]'}
        ${disabled ? 'opacity-40 cursor-not-allowed shadow-none' : 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_#ffffff]'}
      `}
    >
      {label}
    </button>
  );

  const BrutalistButton = ({ onClick, disabled, children, colorClass = "bg-lime-400" }: any) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        w-full md:w-auto px-6 py-3 
        font-mono font-bold uppercase tracking-wider 
        border-2 border-white 
        text-black text-sm
        shadow-[6px_6px_0px_0px_#ffffff] 
        transition-all 
        hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_0px_#ffffff]
        active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_#ffffff]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0
        ${colorClass}
      `}
    >
      {children}
    </button>
  );

  return (
    <div className="min-h-screen bg-zinc-900 text-zinc-100 font-mono pb-20 selection:bg-lime-400 selection:text-black">
      {/* Header */}
      <header className="bg-zinc-900 border-b-2 border-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white border-2 border-black flex items-center justify-center text-2xl shadow-[3px_3px_0px_0px_#a3e635]">
              🇯🇵
            </div>
            <h1 className="text-2xl font-black uppercase tracking-tighter italic">JapanTrip<span className="text-lime-400">Sorting</span></h1>
          </div>
          
          <div className="flex items-center gap-6">
             {/* Search Bar */}
             <div className="relative hidden md:block group">
               <input 
                 type="text" 
                 placeholder="SEARCH STUDENT ID..." 
                 className="bg-zinc-800 text-white placeholder-zinc-500 border-2 border-white py-2 px-4 w-72 focus:outline-none focus:bg-black focus:shadow-[4px_4px_0px_0px_#a3e635] transition-all"
                 value={searchTerm}
                 onChange={(e) => setSearchTerm(e.target.value)}
               />
               {searchTerm && (
                 <div className="absolute top-12 right-0 w-80 bg-zinc-900 border-2 border-white shadow-[8px_8px_0px_0px_#000] z-50">
                   <div className="max-h-80 overflow-y-auto custom-scrollbar">
                     {searchResults && searchResults.length > 0 ? (
                       searchResults.map((res) => (
                         <div key={res.student.id} className="p-3 border-b-2 border-white hover:bg-zinc-800 text-white">
                           <div className="font-bold text-sm text-lime-400 uppercase">{res.student.name}</div>
                           <div className="text-xs text-zinc-400 mt-1 grid grid-cols-2 gap-2 font-mono">
                             <div><span className="text-white">R1:</span> {res.r1}</div>
                             <div><span className="text-white">R2:</span> {res.r2}</div>
                           </div>
                         </div>
                       ))
                     ) : (
                       <div className="p-4 text-center text-zinc-500 font-mono">NOT FOUND</div>
                     )}
                   </div>
                 </div>
               )}
             </div>
             
             <div className="hidden sm:block text-xs font-bold bg-white text-black border-2 border-white px-3 py-1 shadow-[3px_3px_0px_0px_#22d3ee]">
               {students.length > 0 ? `${students.length} STUDENTS` : 'NO DATA'}
             </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        
        {/* Navigation */}
        <div className="mb-10 flex flex-wrap">
          <TabButton id="setup" label="1. Setup" />
          <TabButton id="round1" label="2. Groups" disabled={students.length === 0} />
          <TabButton id="round2" label="3. Clubs" disabled={students.length === 0} />
          <TabButton id="adjust" label="3.5. Adjust" disabled={students.length === 0 || !hasR2Results} />
          <TabButton id="email" label="4. Notify" disabled={students.length === 0 || (!hasR2Results && activeTab !== 'email')} />
        </div>

        {/* --- VIEW: SETUP --- */}
        {activeTab === 'setup' && (
          <div className="space-y-8 animate-fade-in">
            <div className="grid md:grid-cols-2 gap-8">
              <Card title="Data Input">
                <p className="text-zinc-400 mb-8 font-mono text-sm">
                  Load student data to begin sorting. 
                  <br/><br/>
                  <strong className="text-white">SUPPORTED FORMATS:</strong><br/>
                  1. Raw Google Form CSV<br/>
                  2. Exported Result CSV (View Only mode)
                </p>
                <div className="flex flex-col gap-4">
                  <BrutalistButton onClick={handleLoadClassData}>
                    Load Class Data
                  </BrutalistButton>
                  
                  <div className="border-t border-zinc-700 pt-4 mt-2">
                    <label className="block text-xs text-zinc-500 mb-2 uppercase font-bold">Or Upload CSV File</label>
                    <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleFileUpload}
                      className="block w-full text-sm text-zinc-400
                        file:mr-4 file:py-2 file:px-4
                        file:border-2 file:border-white
                        file:text-xs file:font-bold file:uppercase
                        file:bg-zinc-900 file:text-white
                        hover:file:bg-zinc-800
                      "
                    />
                  </div>
                   <div className="border-t border-zinc-700 pt-4 mt-2">
                     <button onClick={handleGenerateData} className="text-xs text-zinc-500 underline hover:text-white">
                        Use Random Mock Data
                     </button>
                   </div>
                </div>
              </Card>

              <Card title="Statistics">
                {students.length === 0 ? (
                  <div className="flex items-center justify-center h-40 text-zinc-600 font-mono text-xl border-2 border-dashed border-zinc-700">
                    AWAITING DATA INPUT
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center p-4 bg-zinc-900 border-2 border-white">
                      <span className="text-zinc-400 uppercase text-sm">Total Count</span>
                      <span className="font-black text-3xl text-white">{students.length}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-zinc-900 border-2 border-white relative overflow-hidden group">
                         <div className="absolute top-0 right-0 p-1">
                            <div className="w-2 h-2 bg-cyan-400"></div>
                         </div>
                        <span className="block text-xs text-cyan-400 uppercase font-bold mb-2">Male</span>
                        <span className="text-2xl font-bold text-white group-hover:text-cyan-400 transition-colors">
                          {students.filter(s => s.gender === Gender.Male).length}
                        </span>
                      </div>
                      <div className="p-4 bg-zinc-900 border-2 border-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-1">
                            <div className="w-2 h-2 bg-fuchsia-400"></div>
                         </div>
                        <span className="block text-xs text-fuchsia-400 uppercase font-bold mb-2">Female</span>
                        <span className="text-2xl font-bold text-white group-hover:text-fuchsia-400 transition-colors">
                          {students.filter(s => s.gender === Gender.Female).length}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>
            
            {students.length > 0 && (
              <Card title="Full Roster" noPadding>
                <StudentList students={students} maxHeight="max-h-96" />
              </Card>
            )}
          </div>
        )}

        {/* --- VIEW: ROUND 1 --- */}
        {activeTab === 'round1' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between md:items-end gap-6 bg-zinc-800 p-6 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff]">
              <div>
                <h2 className="text-3xl font-black text-white uppercase italic">Round 1: Balancing</h2>
                <p className="text-zinc-400 mt-2 font-mono text-sm">Objective: Equal distribution across 4 activities.</p>
              </div>
              <BrutalistButton onClick={runRound1} disabled={isProcessing || hasR1Results} colorClass={hasR1Results ? "bg-zinc-200 text-zinc-500 border-zinc-500 shadow-none cursor-default" : "bg-white hover:bg-zinc-200"}>
                {isProcessing ? 'CALCULATING...' : (hasR1Results ? 'SORT COMPLETED' : 'EXECUTE SORT')}
              </BrutalistButton>
            </div>

            {sortingState.round1Results.length > 0 && (
              <>
                <Card title="Distribution Metrics">
                  <StatsChart data={round1ChartData} color="#a3e635" />
                </Card>

                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {sortingState.round1Results.map(result => {
                    const act = ROUND_1_ACTIVITIES.find(a => a.id === result.activityId)!;
                    const assignedStudents = students.filter(s => result.studentIds.includes(s.id));
                    const isExpanded = expandedCardId === act.id;

                    return (
                      <div key={act.id} className="bg-zinc-800 border-2 border-white shadow-[8px_8px_0px_0px_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[10px_10px_0px_0px_#000] transition-all flex flex-col">
                         <div className="p-5 border-b-2 border-white bg-zinc-900 flex-1">
                            <div className="flex justify-between items-start mb-4">
                               <h3 className="font-bold text-xl text-white uppercase leading-none">{act.name}</h3>
                               <span className="bg-lime-400 text-black border-2 border-white text-xs px-2 py-1 font-bold shadow-[2px_2px_0px_0px_#fff]">
                                 {assignedStudents.length}
                               </span>
                            </div>
                            <p className="text-xs text-zinc-400 mb-6 font-mono min-h-[3rem] uppercase">{act.description}</p>
                            
                            <button 
                               onClick={() => toggleExpand(act.id)}
                               className="w-full text-xs font-bold text-black bg-white hover:bg-zinc-200 py-2 border-2 border-black uppercase"
                            >
                               {isExpanded ? 'Collapse' : 'Show Roster'}
                            </button>
                         </div>
                         
                         {isExpanded && (
                           <div className="bg-zinc-900 border-t-2 border-white">
                              <StudentList students={assignedStudents} />
                           </div>
                         )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* --- VIEW: ROUND 2 --- */}
        {activeTab === 'round2' && (
          <div className="space-y-8">
             <div className="flex flex-col md:flex-row justify-between md:items-end gap-6 bg-zinc-800 p-6 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff]">
              <div>
                <h2 className="text-3xl font-black text-white uppercase italic">Round 2: Lottery</h2>
                <p className="text-zinc-400 mt-2 font-mono text-sm">Logic: Rank Priority (1-5) + Capacity Constraints + Auto Fill.</p>
              </div>
              <div className="flex flex-wrap gap-4 items-center">
                {sortingState.round2Results.length > 0 && (
                   <>
                     <BrutalistButton onClick={handleDownloadResults} colorClass="bg-cyan-400 hover:bg-cyan-300">
                       Student Schedule (CSV)
                     </BrutalistButton>
                     <BrutalistButton onClick={handleDownloadClubRosters} colorClass="bg-fuchsia-400 hover:bg-fuchsia-300">
                       Club Rosters (CSV)
                     </BrutalistButton>
                   </>
                )}
                <BrutalistButton onClick={runRound2} disabled={isProcessing || hasR2Results} colorClass={hasR2Results ? "bg-zinc-200 text-zinc-500 border-zinc-500 shadow-none cursor-default" : "bg-white hover:bg-zinc-200"}>
                  {isProcessing ? 'CALCULATING...' : (hasR2Results ? 'SORT COMPLETED' : 'EXECUTE LOTTERY')}
                </BrutalistButton>
              </div>
            </div>

            {sortingState.round2Results.length > 0 && (
              <>
                 {/* Error Log Section */}
                 {sortingState.round2Errors.length > 0 && (
                    <div className="border-2 border-red-500 bg-red-500/10 p-6 shadow-[6px_6px_0px_0px_#ef4444]">
                      <div className="flex justify-between items-center mb-4">
                        <div>
                          <h3 className="text-xl font-black text-red-500 uppercase">Input Validation Errors</h3>
                          <p className="text-xs text-red-400 font-mono mt-1">Found {sortingState.round2Errors.length} invalid preferences (Gender mismatch, etc). These were skipped.</p>
                        </div>
                        <button 
                          onClick={() => setShowErrors(!showErrors)}
                          className="px-4 py-2 bg-red-500 text-black font-bold uppercase text-xs border-2 border-white hover:bg-red-400"
                        >
                          {showErrors ? 'Hide Log' : 'View Log'}
                        </button>
                      </div>
                      
                      {showErrors && (
                        <div className="bg-black border-2 border-red-500 max-h-48 overflow-y-auto p-2 font-mono text-xs">
                           <table className="w-full text-left text-red-300">
                             <thead>
                               <tr className="border-b border-red-900">
                                 <th className="p-2">Student</th>
                                 <th className="p-2">Club</th>
                                 <th className="p-2">Error</th>
                               </tr>
                             </thead>
                             <tbody>
                               {sortingState.round2Errors.map((err, i) => (
                                 <tr key={i} className="hover:bg-red-900/20">
                                   <td className="p-2">{err.studentName} ({err.studentId})</td>
                                   <td className="p-2">{err.clubName}</td>
                                   <td className="p-2 text-white">{err.reason}</td>
                                 </tr>
                               ))}
                             </tbody>
                           </table>
                        </div>
                      )}
                    </div>
                 )}

                <div className="grid lg:grid-cols-3 gap-8">
                   <div className="lg:col-span-2 space-y-8">
                      <Card title="Allocation Visualization">
                        <StatsChart data={round2ChartData} color="#22d3ee" showCapacityLine />
                      </Card>
                      
                      {/* Satisfaction Metrics - Only show if we have Preference Data */}
                      {r2Stats && (
                        <Card title="Algorithm Efficiency">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="p-4 bg-lime-400/10 border-2 border-lime-400">
                                <div className="text-xs text-lime-400 font-bold uppercase mb-2">Rank 1 Match</div>
                                <div className="text-4xl font-black text-white">{r2Stats.rank1}</div> 
                                <div className="text-xs font-mono text-lime-400 mt-1">{Math.round(r2Stats.rank1/students.length*100)}%</div>
                            </div>
                            <div className="p-4 bg-cyan-400/10 border-2 border-cyan-400">
                                <div className="text-xs text-cyan-400 font-bold uppercase mb-2">Rank 2 Match</div>
                                <div className="text-4xl font-black text-white">{r2Stats.rank2}</div>
                            </div>
                            <div className="p-4 bg-yellow-400/10 border-2 border-yellow-400">
                                <div className="text-xs text-yellow-400 font-bold uppercase mb-2">Rank 3-5 Match</div>
                                <div className="text-4xl font-black text-white">{r2Stats.rank3 + r2Stats.rank4 + r2Stats.rank5}</div>
                            </div>
                            <div className="p-4 bg-fuchsia-400/10 border-2 border-fuchsia-400">
                                <div className="text-xs text-fuchsia-400 font-bold uppercase mb-2">Auto-Assigned</div>
                                <div className="text-4xl font-black text-white">{sortingState.autoAssignedCount}</div>
                                <div className="text-xs font-mono text-fuchsia-400 mt-1">Random Fill</div>
                            </div>
                            </div>
                        </Card>
                      )}
                   </div>
                   
                   <div>
                     <Card title="Overflow Status" className={`h-full ${sortingState.unassignedRound2.length > 0 ? 'border-red-500' : 'border-lime-500'}`} noPadding>
                        <div className="space-y-4">
                           <div className="text-center py-8 bg-zinc-900">
                             <div className="text-sm text-zinc-500 mb-2 font-mono uppercase">Unassigned</div>
                             <div className={`text-6xl font-black ${sortingState.unassignedRound2.length > 0 ? 'text-red-500' : 'text-lime-500'}`}>
                               {sortingState.unassignedRound2.length}
                             </div>
                             <p className="text-xs text-zinc-500 px-6 mt-4">
                               {sortingState.unassignedRound2.length === 0 
                                 ? "All students successfully placed!" 
                                 : "Students remaining after preferences and random assignment."}
                             </p>
                           </div>
                           
                           {sortingState.unassignedRound2.length > 0 && (
                             <div className="border-t-2 border-white">
                               <StudentList students={students.filter(s => sortingState.unassignedRound2.includes(s.id))} maxHeight="max-h-64" />
                             </div>
                           )}
                        </div>
                     </Card>
                   </div>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {sortingState.round2Results.map(result => {
                    const club = ROUND_2_CLUBS.find(c => c.id === result.clubId)!;
                    const assignedStudents = students.filter(s => result.studentIds.includes(s.id));
                    const count = assignedStudents.length;
                    const isFull = club.maxCapacity !== 9999 && count >= club.maxCapacity;
                    const isExpanded = expandedCardId === club.id;

                    return (
                      <div key={club.id} className={`bg-zinc-800 border-2 flex flex-col relative transition-all duration-200 ${isFull ? 'border-red-500 shadow-[6px_6px_0px_0px_#ef4444]' : 'border-white shadow-[6px_6px_0px_0px_#ffffff]'}`}>
                        {isFull && <div className="absolute top-0 right-0 bg-red-500 text-white border-l-2 border-b-2 border-white text-xs px-2 py-1 font-bold z-10">FULL</div>}
                        {club.genderRestriction === Gender.Male && <div className="absolute top-0 right-0 bg-cyan-400 text-black border-l-2 border-b-2 border-black text-xs px-2 py-1 font-bold z-10">MEN</div>}
                        {club.genderRestriction === Gender.Female && <div className="absolute top-0 right-0 bg-fuchsia-400 text-black border-l-2 border-b-2 border-black text-xs px-2 py-1 font-bold z-10">WOMEN</div>}
                        
                        <div className="p-4 flex-1">
                          <div className="flex justify-between items-start mb-4 mt-2">
                             <h3 className="font-bold text-white text-sm uppercase leading-tight max-w-[75%]">{club.name}</h3>
                             <span className={`text-2xl font-black ${isFull ? 'text-red-500' : 'text-white'}`}>
                               {count}
                             </span>
                          </div>
                          
                          <div className="w-full bg-zinc-700 h-3 border-2 border-white mb-4">
                             <div 
                               className={`h-full ${isFull ? 'bg-red-500' : 'bg-lime-400'}`} 
                               style={{ width: `${Math.min((count / (club.maxCapacity === 9999 ? count + 20 : club.maxCapacity)) * 100, 100)}%` }}
                             ></div>
                          </div>
                          <div className="flex justify-between text-xs text-zinc-400 mb-4 font-mono">
                            <span>MIN: {club.minCapacity}</span>
                            <span>MAX: {club.maxCapacity === 9999 ? '∞' : club.maxCapacity}</span>
                          </div>

                          <button 
                               onClick={() => toggleExpand(club.id)}
                               className="w-full text-center text-xs font-bold py-2 bg-zinc-900 text-white border-2 border-white hover:bg-white hover:text-black uppercase transition-colors"
                            >
                               {isExpanded ? 'Hide' : 'Students'}
                            </button>
                        </div>

                        {isExpanded && (
                           <div className="bg-zinc-900 p-0 border-t-2 border-white">
                              <StudentList students={assignedStudents} maxHeight="max-h-40" />
                           </div>
                         )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* --- VIEW: REASSIGNMENT DASHBOARD --- */}
        {activeTab === 'adjust' && (
          <div className="animate-fade-in space-y-8">
            <div className="flex flex-col md:flex-row justify-between md:items-end gap-6 bg-zinc-800 p-6 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff]">
              <div>
                <h2 className="text-3xl font-black text-white uppercase italic">Manual Adjustment</h2>
                <p className="text-zinc-400 mt-2 font-mono text-sm">Force move students. Warning: This bypasses lottery fairness.</p>
              </div>
              
              <div className="flex bg-black border border-zinc-700 p-1">
                 <button 
                    onClick={() => setAdjustMode('r1')}
                    className={`px-4 py-2 text-xs font-bold uppercase transition-all ${adjustMode === 'r1' ? 'bg-lime-400 text-black' : 'text-zinc-500 hover:text-white'}`}
                 >
                    Round 1 (Activities)
                 </button>
                 <button 
                    onClick={() => setAdjustMode('r2')}
                    className={`px-4 py-2 text-xs font-bold uppercase transition-all ${adjustMode === 'r2' ? 'bg-cyan-400 text-black' : 'text-zinc-500 hover:text-white'}`}
                 >
                    Round 2 (Clubs)
                 </button>
              </div>
            </div>
            
            <ReassignmentDashboard 
               key={adjustMode} // Force re-mount on switch
               students={students}
               type={adjustMode}
               // Transform Items
               items={adjustMode === 'r1' 
                 ? ROUND_1_ACTIVITIES.map(a => ({ ...a, maxCapacity: a.capacity })) 
                 : ROUND_2_CLUBS
               }
               // Transform Results
               results={adjustMode === 'r1'
                 ? sortingState.round1Results.map(r => ({ itemId: r.activityId, studentIds: r.studentIds }))
                 : sortingState.round2Results.map(r => ({ itemId: r.clubId, studentIds: r.studentIds }))
               }
               // Handle Updates
               onUpdate={(newGenericResults) => {
                  if (adjustMode === 'r1') {
                      const newR1 = newGenericResults.map(r => ({ activityId: r.itemId, studentIds: r.studentIds }));
                      setSortingState(prev => ({ ...prev, round1Results: newR1 }));
                  } else {
                      const newR2 = newGenericResults.map(r => ({ clubId: r.itemId, studentIds: r.studentIds }));
                      setSortingState(prev => ({ ...prev, round2Results: newR2 }));
                  }
               }}
            />
          </div>
        )}

        {/* --- VIEW: EMAIL NOTIFICATIONS (New) --- */}
        {activeTab === 'email' && (
           <div className="animate-fade-in space-y-8">
               <div className="flex flex-col md:flex-row justify-between md:items-end gap-6 bg-zinc-800 p-6 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff]">
                <div>
                  <h2 className="text-3xl font-black text-white uppercase italic">Notification System</h2>
                  <p className="text-zinc-400 mt-2 font-mono text-sm">Send customized HTML emails with assignments.</p>
                </div>
              </div>
              
              <EmailDashboard 
                 students={students} 
                 r1Results={sortingState.round1Results} 
                 r2Results={sortingState.round2Results}
              />
           </div>
        )}

      </main>
    </div>
  );
};

export default App;