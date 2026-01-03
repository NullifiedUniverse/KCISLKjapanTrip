import React from 'react';
import { Student, Gender } from '../types';

interface StudentListProps {
  students: Student[];
  maxHeight?: string;
}

export const StudentList: React.FC<StudentListProps> = React.memo(({ students, maxHeight = "max-h-60" }) => {
  if (students.length === 0) return <div className="text-xs text-zinc-500 p-4 text-center font-mono">NO DATA</div>;

  const males = students.filter(s => s.gender === Gender.Male).length;
  const females = students.filter(s => s.gender === Gender.Female).length;

  // IMPORTANT: Do NOT sort the students here. Array.prototype.sort mutates the array in place,
  // which reorders the actual master list in the app state.
  // Rendering the list as-is preserves the CSV/upload order.

  return (
    <div className="border-t-2 border-white bg-zinc-900 font-mono text-sm">
      <div className="flex justify-between items-center p-2 bg-zinc-800 border-b-2 border-white">
         <span className="font-bold text-white uppercase">ROSTER: {students.length}</span>
         <div className="flex gap-2 text-xs font-bold">
            <span className="text-black bg-cyan-400 border border-white px-2 py-0.5 shadow-[2px_2px_0px_0px_#fff]">M: {males}</span>
            <span className="text-black bg-fuchsia-400 border border-white px-2 py-0.5 shadow-[2px_2px_0px_0px_#fff]">F: {females}</span>
         </div>
      </div>
      <div className={`${maxHeight} overflow-y-auto custom-scrollbar`}>
        <table className="min-w-full text-xs">
          <tbody>
            {students.map((s, idx) => (
              <tr key={s.id} className={`border-b border-zinc-700 hover:bg-zinc-800 transition-colors ${idx % 2 === 0 ? 'bg-zinc-900' : 'bg-[#1e1e22]'}`}>
                <td className="py-2 px-3 flex items-center gap-3">
                  <div 
                    className={`flex-shrink-0 w-3 h-3 border border-white ${s.gender === Gender.Male ? 'bg-cyan-400' : 'bg-fuchsia-400'}`}
                    title={s.gender}
                  ></div>
                  <span className="text-zinc-200 uppercase tracking-tight">{s.name}</span>
                </td>
                <td className="text-right px-3 text-zinc-500 font-mono">{s.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});