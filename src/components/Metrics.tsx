/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Room } from '../types';
import { formatVND } from '../utils';
import { Home, CheckCircle2, AlertTriangle, CreditCard } from 'lucide-react';
import { motion } from 'motion/react';

interface MetricsProps {
  rooms: Room[];
}

export default function Metrics({ rooms }: MetricsProps) {
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter(r => r.status === 'Occupied');
  const occupiedCount = occupiedRooms.length;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedCount / totalRooms) * 100) : 0;

  // Let's summarize financial details
  // Only calculated rooms have a real total bill
  const calculatedOccupiedRooms = occupiedRooms.filter(r => r.isCalculated);
  
  const totalExpected = calculatedOccupiedRooms.reduce((acc, r) => acc + r.totalBill, 0);
  const totalPaid = calculatedOccupiedRooms.filter(r => r.isPaid).reduce((acc, r) => acc + r.totalBill, 0);
  const totalUnpaid = totalExpected - totalPaid;

  const paidRoomsCount = calculatedOccupiedRooms.filter(r => r.isPaid).length;
  const totalCalculatedCount = calculatedOccupiedRooms.length;
  
  const colProgressPercent = totalCalculatedCount > 0 
    ? Math.round((paidRoomsCount / totalCalculatedCount) * 100) 
    : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
      {/* Occupancy Card */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Lấp Đầy</span>
          <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
            <Home className="w-5 h-5" />
          </div>
        </div>
        <div>
          <h3 className="text-lg md:text-xl font-bold text-slate-800">
            {occupiedCount}/{totalRooms} Phòng
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">Tỉ lệ thuê: {occupancyRate}%</p>
        </div>
      </motion.div>

      {/* Total Collected Card */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Đã Thu</span>
          <div className="p-2 bg-teal-50 rounded-xl text-teal-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div>
          <h3 className="text-lg md:text-xl font-bold text-slate-800">
            {formatVND(totalPaid)}
          </h3>
          <p className="text-xs text-teal-500 mt-0.5 font-medium">
            {paidRoomsCount}/{totalCalculatedCount} hóa đơn
          </p>
        </div>
      </motion.div>

      {/* Unpaid Bills Card */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Chưa Thu</span>
          <div className="p-2 bg-rose-50 rounded-xl text-rose-500">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
        <div>
          <h3 className="text-lg md:text-xl font-bold text-slate-800">
            {formatVND(totalUnpaid)}
          </h3>
          <p className="text-xs text-rose-500 mt-0.5 font-medium">
            Có {totalCalculatedCount - paidRoomsCount} phòng chưa trả
          </p>
        </div>
      </motion.div>

      {/* Progress & Projected Total */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
        className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 col-span-2 md:col-span-1 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tiến Độ Thu</span>
          <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>
        <div>
          <div className="flex items-end justify-between mb-1">
            <span className="text-xs text-slate-400">Tổng thu dự kiến</span>
            <span className="text-xs font-bold text-slate-700">{colProgressPercent}%</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-1">
            <div 
              className="bg-emerald-500 h-full transition-all duration-500"
              style={{ width: `${colProgressPercent}%` }}
            />
          </div>
          <p className="text-xs font-semibold text-slate-800 text-right">
            {formatVND(totalExpected)}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
