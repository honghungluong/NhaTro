/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Room, WaterBillingType } from '../types';
import { calculateRoomBill, formatVND } from '../utils';
import { 
  X, User, Flame, Droplet, Wifi, Trash2, 
  PlusCircle, CreditCard, Copy, Check, Save, 
  HelpCircle, Sparkles, UserPlus 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface InvoiceCalculatorProps {
  room: Room;
  onSave: (updatedRoom: Room) => void;
  onClose: () => void;
  currentMonth: string;
}

export default function InvoiceCalculator({ room, onSave, onClose, currentMonth }: InvoiceCalculatorProps) {
  // Room basic states
  const [status, setStatus] = useState<'Occupied' | 'Empty'>(room.status);
  const [tenantName, setTenantName] = useState(room.tenantName);
  const [rentalFee, setRentalFee] = useState(room.rentalFee);

  // Electricity states
  const [electricityOld, setElectricityOld] = useState(room.electricityOld);
  const [electricityNew, setElectricityNew] = useState(room.electricityNew);
  const [electricityPrice, setElectricityPrice] = useState(room.electricityPrice);

  // Water states
  const [waterType, setWaterType] = useState<WaterBillingType>(room.waterType);
  const [waterOld, setWaterOld] = useState(room.waterOld);
  const [waterNew, setWaterNew] = useState(room.waterNew);
  const [waterPricePerM3, setWaterPricePerM3] = useState(room.waterPricePerM3);
  const [waterPricePerPerson, setWaterPricePerPerson] = useState(room.waterPricePerPerson);
  const [numberOfTenants, setNumberOfTenants] = useState(room.numberOfTenants);

  // Extra fees states
  const [wifiFee, setWifiFee] = useState(room.wifiFee);
  const [garbageFee, setGarbageFee] = useState(room.garbageFee);
  const [otherFee, setOtherFee] = useState(room.otherFee);
  const [otherFeeLabel, setOtherFeeLabel] = useState(room.otherFeeLabel || 'Khác');

  // Calculation state
  const [copied, setCopied] = useState(false);
  const [isCalculated, setIsCalculated] = useState(room.isCalculated);
  const [isPaid, setIsPaid] = useState(room.isPaid);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Auto clear validation errors on input change
  useEffect(() => {
    setValidationError(null);
  }, [
    electricityOld, electricityNew, status, tenantName, 
    waterOld, waterNew, waterType, numberOfTenants
  ]);

  // Sync state if room changes
  useEffect(() => {
    setStatus(room.status);
    setTenantName(room.tenantName);
    setRentalFee(room.rentalFee);
    setElectricityOld(room.electricityOld);
    setElectricityNew(room.electricityNew);
    setElectricityPrice(room.electricityPrice);
    setWaterType(room.waterType);
    setWaterOld(room.waterOld);
    setWaterNew(room.waterNew);
    setWaterPricePerM3(room.waterPricePerM3);
    setWaterPricePerPerson(room.waterPricePerPerson);
    setNumberOfTenants(room.numberOfTenants);
    setWifiFee(room.wifiFee);
    setGarbageFee(room.garbageFee);
    setOtherFee(room.otherFee);
    setOtherFeeLabel(room.otherFeeLabel);
    setIsCalculated(room.isCalculated);
    setIsPaid(room.isPaid);
  }, [room]);

  // Increments / Decrements helper for mobile ease of input
  const adjustNumber = (current: number, updater: (val: number) => void, amount: number) => {
    if (current + amount >= 0) {
      updater(current + amount);
    }
  };

  // Construct a temporary draft room to use calculateRoomBill helper
  const draftRoom: Room = {
    ...room,
    status,
    tenantName,
    rentalFee,
    electricityOld,
    electricityNew,
    electricityPrice,
    waterType,
    waterOld,
    waterNew,
    waterPricePerM3,
    waterPricePerPerson,
    numberOfTenants,
    wifiFee,
    garbageFee,
    otherFee,
    otherFeeLabel,
    billMonth: currentMonth,
    isPaid,
    isCalculated
  };

  // Perform Calculation
  const billDetails = calculateRoomBill(draftRoom);

  // Validate indexes
  const handleCalculate = () => {
    if (status === 'Occupied') {
      if (!tenantName.trim()) {
        setValidationError('Vui lòng điền tên khách thuê!');
        return;
      }
      if (electricityNew < electricityOld) {
        setValidationError('Chỉ số ĐIỆN mới không được nhỏ hơn chỉ số cũ!');
        return;
      }
      if (waterType === 'usage' && waterNew < waterOld) {
        setValidationError('Chỉ số NƯỚC mới không được nhỏ hơn chỉ số cũ!');
        return;
      }
    }

    setValidationError(null);
    setIsCalculated(true);
  };

  // Export beautiful copy text format exactly matching user's requested style
  const getReceiptText = () => {
    const formattedRental = formatVND(billDetails.rentalCost);
    const elecKwh = billDetails.electricityKwh;
    const formattedElecCost = formatVND(billDetails.electricityCost);
    const formattedElecPrice = formatVND(electricityPrice);

    let waterStr = '';
    if (waterType === 'usage') {
      const waterUsed = billDetails.waterM3OrPax;
      waterStr = `- Nước (m³): ${waterOld} -> ${waterNew} (${waterUsed}m³) = ${formatVND(billDetails.waterCost)} (${formatVND(waterPricePerM3)}/m³)`;
    } else {
      waterStr = `- Nước: ${numberOfTenants} người x ${formatVND(waterPricePerPerson)} = ${formatVND(billDetails.waterCost)}`;
    }

    const formattedWifi = formatVND(wifiFee);
    const formattedGarbage = formatVND(garbageFee);
    const formattedOther = formatVND(otherFee);
    const formattedTotal = formatVND(billDetails.totalCost);

    return `${room.name} - Tiền nhà tháng ${currentMonth}
- Khách thuê: ${tenantName || 'N/A'}
- Tiền phòng: ${formattedRental}
- Điện (Cũ->Mới): ${electricityOld} -> ${electricityNew} (${elecKwh} kWh) = ${formattedElecCost} (${formattedElecPrice}/kWh)
${waterStr}
- Internet/Wifi: ${formattedWifi}
- Rác sinh hoạt: ${formattedGarbage}
${otherFee > 0 ? `- ${otherFeeLabel}: ${formattedOther}\n` : ''}---------------------------------
-> TỔNG CỘNG: ${formattedTotal}
(Vui lòng chuyển khoản hoặc đóng sớm. Trân trọng!)`;
  };

  // Clipboard Copier with robustness
  const handleCopyReceipt = async () => {
    const textToCopy = getReceiptText();
    
    // Modern approach
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch (e) {
      console.warn('Navigator clipboard write failed, using fallback.');
    }

    // Fallback approach using hidden text area
    try {
      const textArea = document.createElement('textarea');
      textArea.value = textToCopy;
      // Prevent scrolling
      textArea.style.top = '0';
      textArea.style.left = '0';
      textArea.style.position = 'fixed';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      if (successful) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        alert('Không thể tự sao chép. Vui lòng chọn và copy nội dung bên dưới!');
      }
    } catch (err) {
      alert('Không thể tự sao chép. Vui lòng chọn và copy nội dung bên dưới!');
    }
  };

  const handleSave = () => {
    const finalRoom: Room = {
      ...draftRoom,
      totalBill: billDetails.totalCost,
      isCalculated: isCalculated,
      isPaid: isPaid
    };
    onSave(finalRoom);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-xs overflow-y-auto">
      {/* Background Closer */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Calculator Window Panel */}
      <motion.div
        initial={{ y: '100%', opacity: 0.9 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0.9 }}
        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
        className="relative bg-slate-50 w-full max-w-2xl md:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] md:max-h-[85vh] z-10 overflow-hidden"
      >
        {/* Header bar */}
        <div className="bg-white border-b border-slate-100 px-5 py-4 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-xl text-base font-bold">
                {room.name}
              </span>
              <span>Chi tiết &amp; Tính tiền</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">Bản kê tiền nhà tháng {currentMonth}</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 transition-colors text-slate-400 hover:text-slate-600 touched-effect"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form Body - Scrollable content area */}
        <div className="overflow-y-auto p-5 space-y-6 flex-1 text-slate-700">
          
          {/* Quick error notification */}
          {validationError && (
            <div className="bg-rose-50 text-rose-700 text-sm font-semibold p-3.5 rounded-xl border border-rose-100 flex items-center gap-2 animate-bounce">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
              {validationError}
            </div>
          )}

          {/* SECTION 1: Status & Tenant properties */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-sm uppercase tracking-wider">Trạng thái phòng</span>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setStatus('Occupied');
                  }}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    status === 'Occupied' 
                      ? 'bg-emerald-500 text-white shadow-xs' 
                      : 'text-slate-505 hover:text-slate-800'
                  }`}
                >
                  Có khách
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus('Empty');
                    setTenantName('');
                    setIsCalculated(false);
                  }}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    status === 'Empty' 
                      ? 'bg-slate-400 text-white shadow-xs' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Còn trống
                </button>
              </div>
            </div>

            {status === 'Occupied' ? (
              <div className="space-y-4">
                {/* Tenant Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                    Họ tên khách thuê *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value)}
                      placeholder="Nhập tên người đại diện hợp đồng..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm font-semibold transition-all shadow-2xs"
                    />
                  </div>
                </div>

                {/* Base Rent price */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                    Giá cho thuê phòng (Hằng tháng) VNĐ
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-3.5 text-xs font-extrabold text-slate-400">💵</span>
                    <input
                      type="number"
                      value={rentalFee}
                      onChange={(e) => setRentalFee(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm font-extrabold text-slate-800 transition-all shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-2 text-center text-xs text-slate-400 font-medium">
                🍉 Phòng trống đang không phát sinh hóa đơn tiền phòng. Bạn vẫn có thể cập nhật các chỉ số nếu cần.
              </div>
            )}
          </div>

          {/* If room is empty, we don't strict block index entry, but we focus on occupied cases */}
          {status === 'Occupied' && (
            <>
              {/* SECTION 2: Electricity Inputs */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                  <Flame className="w-5 h-5 text-amber-500 shrink-0" />
                  <span className="font-bold text-slate-800 text-sm uppercase tracking-wider">Chỉ số Điện (kWh)</span>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 font-bold mb-1">Chỉ số cũ</label>
                    <input
                      type="number"
                      value={electricityOld}
                      onChange={(e) => setElectricityOld(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3 py-2 border rounded-xl font-bold text-slate-700 text-sm text-center focus:ring-2 focus:ring-emerald-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 font-bold mb-1">Chỉ số mới</label>
                    <input
                      type="number"
                      value={electricityNew}
                      onChange={(e) => setElectricityNew(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800 text-sm text-center focus:ring-2 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>

                {/* Adjustments buttons for fast mobile typing */}
                <div className="flex gap-2 justify-center py-1 bg-slate-50 rounded-xl">
                  <span className="text-[11px] text-slate-400 self-center font-bold mr-1">Tăng nhanh:</span>
                  <button
                    type="button"
                    onClick={() => adjustNumber(electricityNew, setElectricityNew, 5)}
                    className="px-2.5 py-1 bg-slate-200/60 hover:bg-slate-200 active:bg-slate-300 rounded-lg text-xs font-bold text-slate-600"
                  >
                    +5 kWh
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustNumber(electricityNew, setElectricityNew, 10)}
                    className="px-2.5 py-1 bg-slate-200/60 hover:bg-slate-200 active:bg-slate-300 rounded-lg text-xs font-bold text-slate-600"
                  >
                    +10 kWh
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustNumber(electricityNew, setElectricityNew, 50)}
                    className="px-2.5 py-1 bg-slate-200/60 hover:bg-slate-200 active:bg-slate-300 rounded-lg text-xs font-bold text-slate-600"
                  >
                    +50 kWh
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 font-bold mb-1">Đơn giá Điện (VNĐ/kWh)</label>
                  <input
                    type="number"
                    value={electricityPrice}
                    onChange={(e) => setElectricityPrice(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full px-3.5 py-2 border rounded-xl text-xs font-bold text-slate-600"
                  />
                </div>
              </div>

              {/* SECTION 3: Water Inputs */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <Droplet className="w-5 h-5 text-blue-500 shrink-0" />
                    <span className="font-bold text-slate-800 text-sm uppercase tracking-wider">Cách tính nước</span>
                  </div>
                  <div className="flex bg-slate-100 p-0.5 rounded-lg gap-0.5">
                    <button
                      type="button"
                      onClick={() => setWaterType('usage')}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                        waterType === 'usage' 
                          ? 'bg-blue-500 text-white shadow-xs' 
                          : 'text-slate-505 hover:text-slate-800'
                      }`}
                    >
                      Theo khối m³
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaterType('perpax')}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                        waterType === 'perpax' 
                          ? 'bg-blue-500 text-white shadow-xs' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Đầu người
                    </button>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {waterType === 'usage' ? (
                    <motion.div
                      key="water-usage"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-4 overflow-hidden"
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-slate-400 font-bold mb-1">Chỉ số cũ</label>
                          <input
                            type="number"
                            value={waterOld}
                            onChange={(e) => setWaterOld(Math.max(0, parseInt(e.target.value) || 0))}
                            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-700 text-sm text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 font-bold mb-1">Chỉ số mới</label>
                          <input
                            type="number"
                            value={waterNew}
                            onChange={(e) => setWaterNew(Math.max(0, parseInt(e.target.value) || 0))}
                            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800 text-sm text-center"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2 justify-center py-1 bg-slate-50 rounded-xl">
                        <span className="text-[11px] text-slate-400 self-center font-bold mr-1">Tăng nhanh:</span>
                        <button
                          type="button"
                          onClick={() => adjustNumber(waterNew, setWaterNew, 1)}
                          className="px-2.5 py-1 bg-slate-200/60 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-600"
                        >
                          +1 m³
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustNumber(waterNew, setWaterNew, 5)}
                          className="px-2.5 py-1 bg-slate-200/60 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-600"
                        >
                          +5 m³
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 font-bold mb-1">Đơn giá Nước (VNĐ/m³)</label>
                        <input
                          type="number"
                          value={waterPricePerM3}
                          onChange={(e) => setWaterPricePerM3(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full px-3.5 py-2 border rounded-xl text-xs font-bold text-slate-600"
                        />
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="water-perpax"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-4 overflow-hidden"
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-slate-400 font-bold mb-1">Số lượng khách thuê</label>
                          <div className="flex items-center border rounded-xl bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => adjustNumber(numberOfTenants, setNumberOfTenants, -1)}
                              className="px-3.5 py-2 hover:bg-slate-100 text-slate-600 font-bold text-sm bg-slate-50"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              value={numberOfTenants}
                              readOnly
                              className="w-full text-center outline-hidden border-0 text-sm font-bold text-slate-800"
                            />
                            <button
                              type="button"
                              onClick={() => adjustNumber(numberOfTenants, setNumberOfTenants, 1)}
                              className="px-3.5 py-2 hover:bg-slate-100 text-slate-600 font-bold text-sm bg-slate-50"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs text-slate-400 font-bold mb-1">Giá/người (VNĐ)</label>
                          <input
                            type="number"
                            value={waterPricePerPerson}
                            onChange={(e) => setWaterPricePerPerson(Math.max(0, parseInt(e.target.value) || 0))}
                            className="w-full px-3.5 py-2.5 border rounded-xl font-bold text-slate-800 text-sm"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 4: Fixed Fees / Extra */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                  <Wifi className="w-5 h-5 text-indigo-500 shrink-0" />
                  <span className="font-bold text-slate-800 text-sm uppercase tracking-wider">Phụ phí &amp; Tiện ích</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 font-semibold mb-1">Tiền Wifi/Internet (Wifi)</label>
                    <input
                      type="number"
                      value={wifiFee}
                      onChange={(e) => setWifiFee(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3.5 py-2 border rounded-xl font-semibold text-xs text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 font-semibold mb-1">Tiền đổ rác &amp; VS</label>
                    <input
                      type="number"
                      value={garbageFee}
                      onChange={(e) => setGarbageFee(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3.5 py-2 border rounded-xl font-semibold text-xs text-slate-700"
                    />
                  </div>
                </div>

                {/* Others customizable fee code */}
                <div className="grid grid-cols-12 gap-3 pt-1">
                  <div className="col-span-4">
                    <label className="block text-xs text-slate-400 font-semibold mb-1">Phí khác (Tên)</label>
                    <input
                      type="text"
                      value={otherFeeLabel}
                      onChange={(e) => setOtherFeeLabel(e.target.value)}
                      placeholder="Gửi xe, bảo vệ..."
                      className="w-full px-2.5 py-2 border rounded-xl text-xs font-semibold text-slate-700 focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="col-span-8">
                    <label className="block text-xs text-slate-400 font-semibold mb-1">Đơn giá lệ phí thêm (VNĐ)</label>
                    <input
                      type="number"
                      value={otherFee}
                      onChange={(e) => setOtherFee(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full px-3.5 py-2 border rounded-xl font-bold text-xs text-slate-800"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Interactive Calculation trigger button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleCalculate}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 touched-effect"
            >
              <Sparkles className="w-5 h-5" />
              <span>Cập Nhật &amp; Tính Toán Hóa Đơn</span>
            </button>
          </div>

          {/* SECTION 5: High Fidelity Paper Receipt Card */}
          {status === 'Occupied' && isCalculated && (
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 15 }}
              className="bg-white rounded-3xl border border-dashed border-slate-300 p-5 shadow-inner mt-4 relative"
            >
              {/* Receipt Header styling decorators */}
              <div className="absolute top-0 inset-x-0 h-1.5 flex justify-between overflow-hidden opacity-30 select-none">
                {[...Array(20)].map((_, i) => (
                  <span key={i} className="w-3 h-3 bg-slate-450 rotate-45 transform -translate-y-1.5 shrink-0" />
                ))}
              </div>

              <div className="text-center pb-4 pt-1 border-b border-dashed border-slate-200">
                <span className="text-[10px] bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded-full uppercase tracking-widest font-mono">
                  Biên Lai Tiền Nhà
                </span>
                <h3 className="text-xl font-black text-slate-800 mt-1 mb-0.5">PHÒNG {room.id}</h3>
                <p className="text-xs font-semibold text-slate-400 font-mono">Tháng {currentMonth}</p>
              </div>

              {/* Breakdown lines */}
              <div className="space-y-3.5 py-4 text-xs font-mono text-slate-650 border-b border-dashed border-slate-200">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Khách thuê:</span>
                  <span className="font-sans font-bold text-slate-800">{tenantName}</span>
                </div>
                
                <div className="flex justify-between items-start">
                  <div>
                    <span className="block text-slate-700 font-bold">1. Tiền phòng (Giá gốc)</span>
                  </div>
                  <span className="font-bold text-slate-800">{formatVND(billDetails.rentalCost)}</span>
                </div>

                <div className="flex justify-between items-start">
                  <div>
                    <span className="block text-slate-700 font-bold">2. Tiền Điện</span>
                    <span className="text-[10px] text-slate-400 block">
                      ({electricityOld} ➔ {electricityNew}) x {formatVND(electricityPrice)}
                    </span>
                  </div>
                  <span className="font-bold text-slate-800">{formatVND(billDetails.electricityCost)}</span>
                </div>

                <div className="flex justify-between items-start">
                  <div>
                    <span className="block text-slate-700 font-bold">3. Tiền Nước</span>
                    {waterType === 'usage' ? (
                      <span className="text-[10px] text-slate-400 block">
                        ({waterOld} ➔ {waterNew}m³) x {formatVND(waterPricePerM3)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 block">
                        {numberOfTenants} người x {formatVND(waterPricePerPerson)}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-slate-800">{formatVND(billDetails.waterCost)}</span>
                </div>

                <div className="flex justify-between items-start">
                  <div>
                    <span className="block text-slate-700 font-bold">4. Phụ phí Wifi &amp; Rác</span>
                    <span className="text-[10px] text-slate-400 block">
                      Wifi: {formatVND(wifiFee)} + Rác: {formatVND(garbageFee)}
                    </span>
                  </div>
                  <span className="font-bold text-slate-800">{formatVND(wifiFee + garbageFee)}</span>
                </div>

                {otherFee > 0 && (
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="block text-slate-700 font-bold">5. {otherFeeLabel || 'Khác'}</span>
                    </div>
                    <span className="font-bold text-slate-800">{formatVND(otherFee)}</span>
                  </div>
                )}
              </div>

              {/* Receipt Total block */}
              <div className="pt-4 text-center">
                <span className="text-[11px] font-bold text-slate-400 tracking-wider">TỔNG CỘNG HOÁ ĐƠN</span>
                <div className="text-2xl font-black text-emerald-600 mt-1 mb-4 font-mono decoration-double tracking-tight">
                  {formatVND(billDetails.totalCost)}
                </div>

                {/* Receipt Actions */}
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyReceipt}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs ${
                      copied 
                        ? 'bg-emerald-500 text-white' 
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Đã sao chép hóa đơn gửi Zalo!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-slate-500" />
                        <span>Sao chép hóa đơn (Gửi Zalo/SMS/Fb)</span>
                      </>
                    )}
                  </button>

                  {/* Payment toggle */}
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => setIsPaid(true)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        isPaid 
                          ? 'bg-teal-50 border-teal-200 text-teal-700 shadow-xs ring-2 ring-teal-500/10' 
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      👍 Đánh dấu Đã trả
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPaid(false)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        !isPaid 
                          ? 'bg-rose-50 border-rose-250 text-rose-700 shadow-xs ring-2 ring-rose-500/10' 
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      ❌ Đánh dấu Chưa trả
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

        </div>

        {/* Sticky Action Footer */}
        <div className="bg-white border-t border-slate-100 p-4 shrink-0 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 border border-slate-200 hover:bg-slate-50 rounded-2xl text-sm font-bold text-slate-500 transition-colors"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 max-w-[50%] py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-md transition-colors flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Lưu Thay Đổi</span>
          </button>
        </div>

      </motion.div>
    </div>
  );
}
