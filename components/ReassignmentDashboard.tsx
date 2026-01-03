import React, { useState, useMemo } from 'react';
import { Student, Gender } from '../types';

// Generic types to support both R1 and R2
export interface AdjustableItem {
  id: number;
  name: string;
  chineseName?: string;
  maxCapacity: number; // Normalized capacity (use 'capacity' for R1, 'maxCapacity' for R2)
  genderRestriction?: Gender | null;
}

export interface GenericResult {
  itemId: number; // Normalized (activityId or clubId)
  studentIds: string[];
}

interface ReassignmentDashboardProps {
  students: Student[];
  results: GenericResult[];
  items: AdjustableItem[];
  type: 'r1' | 'r2'; // Context for preferences
  onUpdate: (newResults: GenericResult[]) => void;
}

export const ReassignmentDashboard: React.FC<ReassignmentDashboardProps> = ({ students, results, items, type, onUpdate }) => {
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Derived State: Current Capacities
  const itemStats = useMemo(() => {
    return items.map(item => {
      const assigned = results.find(r => r.itemId === item.id)?.studentIds || [];
      return {
        ...item,
        count: assigned.length,
        isFull: item.maxCapacity !== 9999 && assigned.length >= item.maxCapacity,
        isOver: item.maxCapacity !== 9999 && assigned.length > item.maxCapacity,
        students: assigned.map(id => students.find(s => s.id === id)!).filter(Boolean)
      };
    });
  }, [results, students, items]);

  // Handle Move Logic
  const handleMove = (studentId: string, targetItemId: number) => {
    const targetItem = items.find(i => i.id === targetItemId);
    if (!targetItem) return;

    // 1. Remove from old item
    const newResults = results.map(r => ({
      ...r,
      studentIds: r.studentIds.filter(id => id !== studentId)
    }));

    // 2. Add to new item
    const targetResult = newResults.find(r => r.itemId === targetItemId);
    if (targetResult) {
      targetResult.studentIds.push(studentId);
    } else {
      newResults.push({ itemId: targetItemId, studentIds: [studentId] });
    }

    onUpdate(newResults);
  };

  // Filtered Students for Search
  const searchResults = useMemo(() => {
    if (!searchTerm) return [];
    return students.filter(s => 
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      s.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm, students]);

  return (
    <div className="grid lg:grid-cols-3 gap-6 h-[700px]">
      {/* Left Col: Item Overview */}
      <div className="lg:col-span-1 bg-zinc-800 border-2 border-white overflow-y-auto">
        <div className="p-4 bg-zinc-900 border-b-2 border-white sticky top-0 z-10">
          <h3 className="text-white font-bold uppercase">Capacities</h3>
        </div>
        <div className="divide-y divide-zinc-700">
          {itemStats.map(item => (
            <div 
              key={item.id}
              onClick={() => setSelectedItemId(item.id)}
              className={`p-4 cursor-pointer hover:bg-zinc-700 transition-colors ${selectedItemId === item.id ? 'bg-zinc-700' : ''}`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-white text-sm">{item.chineseName || item.name}</span>
                <span className={`text-xs font-mono font-bold px-2 py-0.5 ${item.isOver ? 'bg-red-500 text-white' : (item.isFull ? 'bg-yellow-500 text-black' : 'bg-lime-400 text-black')}`}>
                  {item.count} / {item.maxCapacity === 9999 ? '∞' : item.maxCapacity}
                </span>
              </div>
              <div className="text-[10px] text-zinc-400">
                {item.genderRestriction ? `Only ${item.genderRestriction}` : 'Open'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Middle Col: Member Management */}
      <div className="lg:col-span-2 bg-zinc-800 border-2 border-white flex flex-col">
        {selectedItemId ? (
          <>
             <div className="p-4 bg-zinc-900 border-b-2 border-white flex justify-between items-center">
                <div>
                   <h3 className="text-white font-bold uppercase text-lg">
                      {itemStats.find(i => i.id === selectedItemId)?.chineseName} Members
                   </h3>
                   <p className="text-xs text-zinc-400 mt-1">
                      Drag & Drop is not supported. Click "Move" to reassign.
                   </p>
                </div>
                <div className="relative">
                   <input 
                      type="text" 
                      placeholder="Find Student to Add..." 
                      className="bg-black border border-zinc-600 p-2 text-xs text-white w-64 focus:border-lime-400 outline-none"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                   />
                   {searchTerm && (
                     <div className="absolute top-full right-0 w-full bg-zinc-900 border border-zinc-600 mt-1 max-h-48 overflow-y-auto z-50">
                        {searchResults.map(s => (
                           <div key={s.id} className="p-2 hover:bg-zinc-700 border-b border-zinc-800 flex justify-between items-center group">
                              <div className="text-xs text-white">
                                 <span className="font-bold">{s.name}</span> ({s.id})
                              </div>
                              <button 
                                onClick={() => {
                                   handleMove(s.id, selectedItemId);
                                   setSearchTerm('');
                                }}
                                className="text-[10px] bg-lime-400 text-black px-2 py-1 font-bold uppercase hover:bg-white"
                              >
                                Add Here
                              </button>
                           </div>
                        ))}
                     </div>
                   )}
                </div>
             </div>
             
             <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                   {itemStats.find(i => i.id === selectedItemId)?.students.map(student => (
                     <div key={student.id} className="bg-zinc-900 border border-zinc-600 p-3 flex justify-between items-center group hover:border-white transition-colors">
                        <div>
                           <div className="font-bold text-white text-sm">{student.name}</div>
                           <div className="text-xs text-zinc-500 font-mono">{student.id}</div>
                           <div className="text-[10px] text-zinc-600 mt-1">
                              {/* Show preference rank if available */}
                              {type === 'r2' && (
                                 <span>Pref Rank: {student.round2Preferences.indexOf(selectedItemId) + 1 || 'N/A'}</span>
                              )}
                              {type === 'r1' && (
                                 <span>Pref Rank: {student.round1Preferences.indexOf(selectedItemId) + 1 || 'N/A'}</span>
                              )}
                           </div>
                        </div>
                        
                        <div className="relative group-hover:block hidden">
                           <select 
                              className="bg-black text-white text-[10px] border border-zinc-500 p-1 w-24"
                              onChange={(e) => {
                                 if (e.target.value) handleMove(student.id, parseInt(e.target.value));
                              }}
                              value=""
                           >
                              <option value="">Move to...</option>
                              {items.filter(i => i.id !== selectedItemId).map(i => (
                                 <option key={i.id} value={i.id}>
                                    {i.chineseName} ({results.find(r => r.itemId === i.id)?.studentIds.length}/{i.maxCapacity === 9999 ? '∞' : i.maxCapacity})
                                 </option>
                              ))}
                           </select>
                        </div>
                     </div>
                   ))}
                </div>
             </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-zinc-500 font-mono">
             SELECT AN ITEM TO MANAGE MEMBERS
          </div>
        )}
      </div>
    </div>
  );
};