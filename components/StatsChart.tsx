import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface DataPoint {
  name: string;
  count: number;
  capacity?: number;
}

interface StatsChartProps {
  data: DataPoint[];
  color?: string;
  showCapacityLine?: boolean;
}

export const StatsChart: React.FC<StatsChartProps> = ({ data, color = "#a3e635" }) => {
  return (
    <div className="h-64 w-full font-mono text-xs">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
          <CartesianGrid strokeDasharray="0" stroke="#52525b" vertical={false} />
          <XAxis 
            dataKey="name" 
            angle={-45} 
            textAnchor="end" 
            interval={0} 
            height={60} 
            tick={{fontSize: 10, fill: '#fff'}}
            stroke="#fff"
          />
          <YAxis tick={{fill: '#fff'}} stroke="#fff" />
          <Tooltip 
            cursor={{fill: '#3f3f46'}}
            contentStyle={{ 
              backgroundColor: '#18181b', 
              border: '2px solid #fff', 
              borderRadius: '0px',
              color: '#fff',
              boxShadow: '4px 4px 0px 0px #fff'
            }}
          />
          <Bar dataKey="count" fill={color}>
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.capacity && entry.count > entry.capacity ? '#ef4444' : color} 
                stroke="#fff"
                strokeWidth={2}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};