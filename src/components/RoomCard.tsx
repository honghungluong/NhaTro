/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Room } from '../types';
import { formatVND } from '../utils';
import { User, Flame, Droplet, CreditCard, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';

interface RoomCardProps {
  key?: React.Key;
  room: Room;
  onSelect: (room: Room) => void;
}

export default function RoomCard({ room, onSelect }: RoomCardProps) {
  const isOccupied = room.status === 'Occupied';
  
  // Calculate electricity delta
  const elecDelta = isOccupied ? Math.max(0, room.electricityNew - room.electricityOld) : 0;
  
  // Calculate water delta if usage based
  const waterDelta = isOccupied && room.waterType === 'usage' 
    ? Math.max(0, room.waterNew - room.waterOld) 
    : 0;

  return (
    <motion.div
      whileTap={{ scale: 0.98 }}
      onClick={() => onSelect(room)}
      className={`bg-white rounded-2xl shadow-sm border p-4 transition-all hover:shadow-md cursor-pointer relative overflow-hidden flex flex-col justify-between ${
        room.isCalculated && !room.isPaid 
          ? 'border-amber-200 bg-amber-50/10' 
          : room.isCalculated && room.isPaid 
            ? 'border-emerald-100 bg-emerald-50/10' 
            : 'border-slate-100'
      }`}
    >
      {/* Visual Indicator Block on side */}
      <div 
        className={`absolute top-0 left-0 w-1.5 h-full ${
          !isOccupied 
            ? 'bg-slate-300' 
            : !room.isCalculated 
              ? 'bg-blue-400' 
              : room.isPaid 
                ? 'bg-emerald-500' 
                : 'bg-amber-500'
        }`}
      />

      <div className="pl-2">
        {/* Header inside Card */}
        <div className="flex items-start justify-between mb-3">
          <div>
            <h4 className="text-lg font-bold text-slate-800 tracking-tight">{room.name}</h4>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`inline-block w-2.5 h-2.5 rounded-full ${isOccupied ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              <span className="text-xs font-semibold text-slate-500">
                {isOccupied ? 'Có khách' : 'Trống'}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {isOccupied && (
              <>
                {/* Billing Status Badge */}
                {!room.isCalculated ? (
                  <span className="text-[10px] uppercase tracking-wider font-bold bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full border border-blue-100">
                    Chưa tính tiền
                  </span>
                ) : room.isPaid ? (
                  <span className="text-[10px] uppercase tracking-wider font-bold bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-full border border-emerald-100">
                    Đã thanh toán
                  </span>
                ) : (
                  <span className="text-[10px] uppercase tracking-wider font-bold bg-rose-50 text-rose-600 px-2.5 py-1 rounded-full border border-rose-100 animate-pulse">
                    Chưa thu tiền
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Tenant Information */}
        {isOccupied ? (
          <div className="space-y-3.5 mt-4">
            <div className="flex items-center gap-2.5 text-slate-700 bg-slate-50 p-2 rounded-xl">
              <div className="p-1 bg-white rounded-lg shadow-2xs">
                <User className="w-4 h-4 text-slate-500" />
              </div>
              <span className="text-sm font-semibold truncate max-w-[150px]">
                {room.tenantName || 'Chưa điền tên'}
              </span>
            </div>

            {/* Quick Indices info */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Điện: <strong className="text-slate-700">{elecDelta} kWh</strong></span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Droplet className="w-4 h-4 text-blue-500 shrink-0" />
                <span>
                  Nước:{' '}
                  <strong className="text-slate-700 animate-none">
                    {room.waterType === 'usage' ? `${waterDelta} m³` : `${room.numberOfTenants} người`}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50 mt-2">
            <p className="text-xs text-slate-400 font-medium font-sans">Sẵn sàng đón khách</p>
            <span className="text-[11px] text-emerald-600 font-bold mt-1 bg-emerald-50 px-2.5 py-0.5 rounded-full">
              Giá: {formatVND(room.rentalFee)}
            </span>
          </div>
        )}

        {/* Divider & Calculated Total */}
        {isOccupied && room.isCalculated && (
          <div className="border-t border-slate-100 mt-4 pt-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-slate-400" />
              <span className="text-xs text-slate-500">Tổng hóa đơn:</span>
            </div>
            <span className="text-sm font-extrabold text-slate-800">
              {formatVND(room.totalBill)}
            </span>
          </div>
        )}
      </div>

      {/* Action Indicator */}
      {isOccupied && (
        <div className="absolute right-2 bottom-4 text-slate-300">
          <ChevronRight className="w-5 h-5" />
        </div>
      )}
    </motion.div>
  );
}
