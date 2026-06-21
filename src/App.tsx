/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Room, HouseSettings } from './types';
import { 
  getInitialRooms, 
  getCurrentMonthString, 
  formatVND, 
  calculateRoomBill 
} from './utils';
import Metrics from './components/Metrics';
import RoomCard from './components/RoomCard';
import InvoiceCalculator from './components/InvoiceCalculator';
import { 
  Home, 
  Settings, 
  RefreshCw, 
  SlidersHorizontal, 
  Info, 
  Map, 
  Check, 
  AlertTriangle,
  Moon,
  Coins,
  ChevronRight,
  Sparkles,
  X,
  Cloud,
  Database,
  ExternalLink,
  Link,
  LogOut,
  User,
  Copy,
  FileSpreadsheet,
  CheckCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  logout,
  getSpreadsheetData,
  saveSpreadsheetData,
  createSpreadsheet,
  getSpreadsheetSheets
} from './services/googleSheets';

// Default App-wide default settings
const DEFAULT_SETTINGS: HouseSettings = {
  defaultRentalFee: 1900000,
  defaultElectricityPrice: 3500,
  defaultWaterPricePerM3: 15000,
  defaultWaterPricePerPerson: 50000,
  defaultWifiFee: 50000,
  defaultGarbageFee: 30000
};

export default function App() {
  // --- Google Sheets Sync States ---
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState<string>(() => {
    return localStorage.getItem('rental_spreadsheet_id') || '1MIFRAFI1pAyN-hPLPJoDp_97D6-pfzkpFvs6ScxTqIc';
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [autoSync, setAutoSync] = useState<boolean>(() => {
    return localStorage.getItem('rental_auto_sync') !== 'false'; // default true
  });
  const [showGSheetsModal, setShowGSheetsModal] = useState(false);
  const [availableSheets, setAvailableSheets] = useState<string[]>([]);

  // --- Persistent States ---
  const [rooms, setRooms] = useState<Room[]>(() => {
    const saved = localStorage.getItem('rental_rooms_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Automatically migrate any room loaded with old default values to 1,900,000 VND
        const oldRentals = [2500000, 2800000, 3000000, 2600000];
        let migrated = false;
        const updated = parsed.map((room: Room) => {
          if (oldRentals.includes(room.rentalFee)) {
            migrated = true;
            const updatedRoom = { ...room, rentalFee: 1900000 };
            if (updatedRoom.isCalculated) {
              updatedRoom.totalBill = calculateRoomBill(updatedRoom).totalCost;
            }
            return updatedRoom;
          }
          return room;
        });
        if (migrated) {
          localStorage.setItem('rental_rooms_data', JSON.stringify(updated));
          return updated;
        }
        return parsed;
      } catch (e) {
        console.error('Error parsing rooms from localStorage', e);
      }
    }
    return getInitialRooms();
  });

  const [settings, setSettings] = useState<HouseSettings>(() => {
    const saved = localStorage.getItem('rental_house_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.defaultRentalFee === undefined) {
          parsed.defaultRentalFee = 1900000;
        }
        return parsed;
      } catch (e) {
        console.error('Error parsing settings from localStorage', e);
      }
    }
    return DEFAULT_SETTINGS;
  });

  const [currentMonth, setCurrentMonth] = useState<string>(() => {
    const saved = localStorage.getItem('rental_current_month');
    return saved || getCurrentMonthString();
  });

  // --- UI Filter & Selector States ---
  const [activeFilter, setActiveFilter] = useState<'All' | 'Occupied' | 'Empty' | 'Unpaid'>('All');
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  
  // --- Modals Toggle ---
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showToast, setShowToast] = useState<string | null>(null);

  // --- Dynamic Form state inside Reset Modal ---
  const [nextMonthInput, setNextMonthInput] = useState('');

  // --- LocalStorage synchronizer ---
  useEffect(() => {
    localStorage.setItem('rental_rooms_data', JSON.stringify(rooms));
  }, [rooms]);

  useEffect(() => {
    localStorage.setItem('rental_house_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('rental_current_month', currentMonth);
  }, [currentMonth]);

  // Toast auto-hider
  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  // Prepare input for next month when reset modal triggers
  const triggerResetModal = () => {
    const parts = currentMonth.split('/');
    if (parts.length === 2) {
      let month = parseInt(parts[0]);
      let year = parseInt(parts[1]);
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
      setNextMonthInput(`${String(month).padStart(2, '0')}/${year}`);
    } else {
      setNextMonthInput(currentMonth);
    }
    setShowResetModal(true);
  };

  // --- Google Sheets Sync Methods ---
  const handleRefreshAvailableMonths = async (tokenOverride?: string, idOverride?: string) => {
    const activeToken = tokenOverride || googleToken;
    const activeId = idOverride || spreadsheetId;
    if (!activeToken || !activeId) return;

    try {
      const sheetsList = await getSpreadsheetSheets(activeToken, activeId);
      setAvailableSheets(sheetsList);
    } catch (err) {
      console.error('Error getting list of sheets:', err);
    }
  };

  const handlePullFromSheet = async (tokenOverride?: string, idOverride?: string, monthOverride?: string) => {
    const activeToken = tokenOverride || googleToken;
    const activeId = idOverride || spreadsheetId;
    const activeMonth = monthOverride || currentMonth;
    if (!activeToken || !activeId) return;

    setIsSyncing(true);
    setSyncError(null);
    try {
      const remoteRooms = await getSpreadsheetData(activeToken, activeId, activeMonth);
      if (remoteRooms && remoteRooms.length === 5) {
        setRooms(remoteRooms);
        const firstRoomMonth = remoteRooms[0]?.billMonth;
        if (firstRoomMonth) {
          setCurrentMonth(firstRoomMonth);
        }
        triggerToast(`Đã tải thành công dữ liệu tháng ${activeMonth} từ Google Sheets!`);
      }
      await handleRefreshAvailableMonths(activeToken, activeId);
    } catch (err: any) {
      console.error('Error pulling from Sheets:', err);
      setSyncError(err.message || 'Lỗi không xác định khi tải dữ liệu');
      triggerToast('Lỗi khi tải dữ liệu từ Google Sheets!');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePushToSheet = async (tokenOverride?: string, idOverride?: string, roomsOverride?: Room[]) => {
    const activeToken = tokenOverride || googleToken;
    const activeId = idOverride || spreadsheetId;
    const activeRooms = roomsOverride || rooms;
    if (!activeToken || !activeId) return;

    setIsSyncing(true);
    setSyncError(null);
    try {
      await saveSpreadsheetData(activeToken, activeId, activeRooms);
      triggerToast('Đã đồng bộ hóa lưu vào Google Sheet thành công!');
      await handleRefreshAvailableMonths(activeToken, activeId);
    } catch (err: any) {
      console.error('Error pushing to Sheets:', err);
      setSyncError(err.message || 'Lỗi không xác định khi lưu dữ liệu');
      triggerToast('Lỗi đồng bộ hóa lên Google Sheets!');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreateAutoSheet = async () => {
    if (!googleToken) {
      triggerToast('Vui lòng kết nối tài khoản Google trước!');
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const generatedId = await createSpreadsheet(googleToken, rooms);
      setSpreadsheetId(generatedId);
      localStorage.setItem('rental_spreadsheet_id', generatedId);
      triggerToast('Đã tự động khởi tạo Google Sheet Database mới thành công!');
      await handlePushToSheet(googleToken, generatedId);
    } catch (err: any) {
      console.error('Error creating sheet:', err);
      setSyncError(err.message || 'Lỗi khi tạo Google Sheet mới');
      triggerToast('Lỗi khởi tạo Google Sheet mới.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSyncing(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        triggerToast(`Đã kết nối tài khoản Google: ${result.user.displayName || result.user.email}`);
        
        if (spreadsheetId) {
          await handlePullFromSheet(result.accessToken, spreadsheetId, currentMonth);
        }
      }
    } catch (err: any) {
      console.error('Google Auth login failed', err);
      triggerToast('Đăng nhập Google thất bại!');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logout();
      setGoogleUser(null);
      setGoogleToken(null);
      setAvailableSheets([]);
      triggerToast('Đã ngắt kết nối Google.');
    } catch (err) {
      console.error('Logout error', err);
    }
  };

  // --- Auth & Sync Initialization (On App Load) ---
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        if (spreadsheetId) {
          handlePullFromSheet(token, spreadsheetId, currentMonth);
        }
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setAvailableSheets([]);
      }
    );
    return () => unsubscribe();
  }, [spreadsheetId]);

  // Sync spreadsheet settings changes
  useEffect(() => {
    localStorage.setItem('rental_spreadsheet_id', spreadsheetId);
    if (googleToken && spreadsheetId) {
      handleRefreshAvailableMonths(googleToken, spreadsheetId);
    }
  }, [spreadsheetId, googleToken]);

  useEffect(() => {
    localStorage.setItem('rental_auto_sync', String(autoSync));
  }, [autoSync]);

  // --- Calculations and actions handlers ---
  
  // Apply default price settings to all rooms
  const handleApplySettings = (newSettings: HouseSettings) => {
    setSettings(newSettings);
    
    // Auto-update price constants and default rent fee in all rooms
    const nextRooms = rooms.map(room => {
      const updated = {
        ...room,
        rentalFee: newSettings.defaultRentalFee,
        electricityPrice: newSettings.defaultElectricityPrice,
        waterPricePerM3: newSettings.defaultWaterPricePerM3,
        waterPricePerPerson: newSettings.defaultWaterPricePerPerson,
        wifiFee: newSettings.defaultWifiFee,
        garbageFee: newSettings.defaultGarbageFee
      };
      
      // Keep calculated total outstanding bills correctly adjusted with the new pricing
      if (updated.isCalculated) {
        updated.totalBill = calculateRoomBill(updated).totalCost;
      }
      return updated;
    });
    
    setRooms(nextRooms);
    setShowSettingsModal(false);
    triggerToast('Đã áp dụng cài đặt đơn giá mặc định mới cho toàn bộ các phòng!');

    // Write to sheets if active
    if (googleToken && spreadsheetId && autoSync) {
      handlePushToSheet(googleToken, spreadsheetId, nextRooms);
    }
  };

  // Select a room to edit / calculate
  const handleSelectRoom = (room: Room) => {
    setSelectedRoom(room);
  };

  // Save detailed individual room calculator changes
  const handleSaveRoomDetails = (updatedRoom: Room) => {
    const nextRooms = rooms.map(r => r.id === updatedRoom.id ? updatedRoom : r);
    setRooms(nextRooms);
    setSelectedRoom(null);
    triggerToast(`Đã cập nhật hóa đơn ${updatedRoom.name} thành công!`);

    // Write to sheets if active
    if (googleToken && spreadsheetId && autoSync) {
      handlePushToSheet(googleToken, spreadsheetId, nextRooms);
    }
  };

  // Rollover monthly billing states
  const handleExecuteMonthRollover = () => {
    if (!nextMonthInput.match(/^\d{2}\/\d{4}$/)) {
      alert('Vui lòng nhập định dạng tháng/năm hợp lệ (MM/YYYY). Ví dụ: 07/2026');
      return;
    }

    const nextRooms = rooms.map(room => {
      const isOccupied = room.status === 'Occupied';
      const updatedElectOld = isOccupied ? room.electricityNew : room.electricityOld;
      const updatedWaterOld = (isOccupied && room.waterType === 'usage') ? room.waterNew : room.waterOld;

      return {
        ...room,
        billMonth: nextMonthInput,
        electricityOld: updatedElectOld,
        electricityNew: updatedElectOld,
        waterOld: updatedWaterOld,
        waterNew: updatedWaterOld,
        isPaid: false,
        isCalculated: false,
        totalBill: 0
      };
    });

    setRooms(nextRooms);
    setCurrentMonth(nextMonthInput);
    setShowResetModal(false);
    triggerToast(`Chào tháng mới ${nextMonthInput}! Chỉ số cũ đã được tự động kế thừa.`);

    // Write to sheets if active
    if (googleToken && spreadsheetId && autoSync) {
      handlePushToSheet(googleToken, spreadsheetId, nextRooms);
    }
  };

  // Helper trigger custom toast notifications
  const triggerToast = (msg: string) => {
    setShowToast(msg);
  };

  // --- Filtering computations ---
  const filteredRooms = useMemo(() => {
    return rooms.filter(room => {
      if (activeFilter === 'Occupied') return room.status === 'Occupied';
      if (activeFilter === 'Empty') return room.status === 'Empty';
      if (activeFilter === 'Unpaid') return room.status === 'Occupied' && room.isCalculated && !room.isPaid;
      return true; // All
    });
  }, [rooms, activeFilter]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col items-center">
      
      {/* Dynamic Native-App Custom Toast Banner */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-4 bg-slate-900 text-white font-bold text-xs md:text-sm px-5 py-3 rounded-2xl shadow-xl z-50 flex items-center gap-2.5 max-w-[90%] border border-slate-700/80"
          >
            <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full shrink-0 animate-ping" />
            <span>{showToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Responsive Frame */}
      <div className="w-full max-w-md md:max-w-4xl px-4 py-5 flex flex-col gap-5 flex-grow pb-16">
        
        {/* --- BRAND HEADER --- */}
        <div className="flex items-center justify-between bg-white px-4 py-3 bg-white/85 backdrop-blur-md rounded-2xl border border-slate-100 shadow-xs shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-emerald-600 rounded-xl text-white shadow-md shadow-emerald-600/20">
              <Home className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-850 uppercase tracking-wide leading-none font-sans">Chủ Trọ Pro</h1>
              <p className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mt-1">Hệ Thống Sheets Database</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2">
            <button
              onClick={() => setShowGSheetsModal(true)}
              className={`p-2 md:px-3 rounded-xl border transition-all touched-effect flex items-center gap-1.5 text-xs font-bold leading-none ${
                googleUser && googleToken
                  ? 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border-emerald-300'
                  : 'bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-700 border-indigo-250'
              }`}
              title={googleUser && googleToken ? "Đã kết nối cơ sở dữ liệu Google Sheets" : "Sử dụng Google Sheets làm Cơ sở dữ liệu"}
            >
              <Database className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {googleUser && googleToken ? 'Đã Kết Nối Data' : 'Kết Nối Data'}
              </span>
              <span className="inline sm:hidden">
                {googleUser && googleToken ? 'Dữ Liệu' : 'Kết Nối'}
              </span>
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                googleUser && googleToken ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
              }`} />
            </button>

            <span className="text-xs font-black text-slate-650 bg-slate-100/90 px-3 py-2 rounded-xl border border-slate-200 font-mono">
              📅 {currentMonth}
            </span>
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl border border-slate-250 transition-colors touched-effect"
              title="Đơn Giá Mặc Định"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* --- KPI METRICS WRAPPER --- */}
        <Metrics rooms={rooms} />

        {/* --- INTERACTIVE HOUSE SCHEMATIC MAP --- */}
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-2xs">
          <div className="flex items-center justify-between mb-3 pb-1 border-b border-rose-50/10">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-widest">
              <Map className="w-4 h-4 text-slate-400" />
              <span>Sơ đồ phòng nhà trọ</span>
            </div>
            <div className="flex gap-2 text-[10px] font-bold">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-300" />Trống</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400" />Chưa tính</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />Chưa trả</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Đã trả</span>
            </div>
          </div>

          {/* Graphical Map Representation of the 5 Rental Rooms */}
          <div className="grid grid-cols-5 gap-2 h-14 w-full">
            {rooms.map(room => {
              const isOccupied = room.status === 'Occupied';
              const colorClass = !isOccupied 
                ? 'bg-slate-200 border-slate-300 text-slate-500' // Empty
                : !room.isCalculated 
                  ? 'bg-blue-105 hover:bg-blue-200 border-blue-200 text-blue-700 font-bold' // Occupied but no bill
                  : room.isPaid 
                    ? 'bg-emerald-100 hover:bg-emerald-200 border-emerald-300 text-emerald-800 font-bold' // Paid
                    : 'bg-amber-100 hover:bg-amber-105 border-amber-300 text-amber-800 font-bold animate-pulse-subtle'; // Unpaid

              return (
                <div
                  key={room.id}
                  onClick={() => handleSelectRoom(room)}
                  className={`border rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all ${colorClass}`}
                >
                  <span className="text-[11px] font-black leading-none">{room.id}</span>
                  <span className="text-[8px] font-sans scale-90 mt-0.5 truncate max-w-full px-1">
                    {!isOccupied ? 'Trống' : room.isCalculated ? (room.isPaid ? 'Đã thu' : 'Chưa thu') : 'Chưa tính'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* --- ROOM GRID MANAGER VIEW --- */}
        <div className="flex flex-col gap-3">
          
          {/* Section title, filters bar & actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-black text-slate-550 uppercase tracking-widest flex items-center gap-1.5">
              <span>Danh Sách Phòng</span>
              <span className="text-xs bg-slate-200/80 text-slate-650 px-2.5 py-0.5 rounded-full font-bold">5</span>
            </h2>

            {/* Mobile friendly slide horizontal filter bar */}
            <div className="flex bg-slate-200/80 p-0.5 rounded-xl self-start sm:self-auto overflow-x-auto min-w-0 max-w-full scrollbar-none gap-0.5">
              <button
                onClick={() => setActiveFilter('All')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  activeFilter === 'All' 
                    ? 'bg-white text-slate-800 shadow-2xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tất cả ({rooms.length})
              </button>
              <button
                onClick={() => setActiveFilter('Occupied')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  activeFilter === 'Occupied' 
                    ? 'bg-white text-slate-800 shadow-2xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Có khách ({rooms.filter(r => r.status === 'Occupied').length})
              </button>
              <button
                onClick={() => setActiveFilter('Empty')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  activeFilter === 'Empty' 
                    ? 'bg-white text-slate-800 shadow-2xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Trống ({rooms.filter(r => r.status === 'Empty').length})
              </button>
              <button
                onClick={() => setActiveFilter('Unpaid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  activeFilter === 'Unpaid' 
                    ? 'bg-white text-slate-800 shadow-2xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Chưa thu ({rooms.filter(r => r.status === 'Occupied' && r.isCalculated && !r.isPaid).length})
              </button>
            </div>
          </div>

          {/* Rooms Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence mode="popLayout">
              {filteredRooms.map(room => (
                <RoomCard 
                  key={room.id}
                  room={room}
                  onSelect={handleSelectRoom}
                />
              ))}
            </AnimatePresence>
          </div>

          {/* Fallback empty view */}
          {filteredRooms.length === 0 && (
            <div className="bg-white rounded-3xl p-8 border border-slate-100 text-center text-slate-400">
              <Info className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold">Không tìm thấy phòng nào thỏa mãn điều kiện lọc.</p>
            </div>
          )}

        </div>

        {/* --- INVOICE CALCULATION MODAL / DRAWERS --- */}
        <AnimatePresence>
          {selectedRoom && (
            <InvoiceCalculator
              room={selectedRoom}
              currentMonth={currentMonth}
              onClose={() => setSelectedRoom(null)}
              onSave={handleSaveRoomDetails}
            />
          )}
        </AnimatePresence>

        {/* --- SETTINGS DIALOG (GENERAL DEFAULT UTILITIES PRICES) --- */}
        <AnimatePresence>
          {showSettingsModal && (
            <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
              <div className="absolute inset-0" onClick={() => setShowSettingsModal(false)} />
              
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 w-full max-w-sm relative z-10 space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-md font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Settings className="w-5 h-5 text-emerald-600" />
                    <span>Giá trần mặc định</span>
                  </h3>
                  <button 
                    onClick={() => setShowSettingsModal(false)}
                    className="text-slate-400 hover:text-slate-650"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <SettingsForm 
                  initialSettings={settings} 
                  onSave={handleApplySettings} 
                  onCancel={() => setShowSettingsModal(false)} 
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* --- ROLLOVER NEW MONTH MODAL (THE CROWN RESET SYSTEM) --- */}
        <AnimatePresence>
          {showResetModal && (
            <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
              <div className="absolute inset-0" onClick={() => setShowResetModal(false)} />
              
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 w-full max-w-sm relative z-10 space-y-4 text-slate-700"
              >
                <div className="flex items-center gap-2.5 pb-2 border-b border-rose-50 border-dashed justify-center">
                  <RefreshCw className="w-5 h-5 text-indigo-600 shrink-0" />
                  <h3 className="text-base font-black text-slate-800 uppercase tracking-widest">
                    Chốt Chu Kỳ Tháng Mới
                  </h3>
                </div>

                <div className="space-y-3.5 text-xs font-semibold text-slate-600">
                  <div className="bg-rose-50 text-rose-700 p-3 rounded-xl flex items-start gap-2 border border-rose-100">
                    <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      LƯU Ý QUAN TRỌNG: Hành động bàn giao chu kỳ sẽ cấu hình toàn trọ sang tháng tiếp theo. Hãy chắc chắn đã có sao lưu/gửi biên lai cho khách!
                    </p>
                  </div>

                  <ul className="list-inside list-disc space-y-1.5 pl-1.5 text-slate-550 border-b border-dashed pb-3">
                    <li>Copy chỉ số ĐIỆN MỚI tháng {currentMonth} ➔ ĐIỆN CŨ tháng tiếp theo.</li>
                    <li>Copy chỉ số NƯỚC MỚI tháng {currentMonth} ➔ NƯỚC CŨ tháng tiếp theo.</li>
                    <li>Chuyển toàn bộ phòng sang trạng thái <span className="font-bold text-rose-600">Chưa thu tiền</span>.</li>
                    <li>Khởi tạo hóa đơn trống mới cho kỳ tiếp theo.</li>
                  </ul>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Kỳ Thu Tiền Tiếp Theo (MM/YYYY)
                    </label>
                    <input
                      type="text"
                      placeholder="MM/YYYY"
                      value={nextMonthInput}
                      onChange={(e) => setNextMonthInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 border rounded-xl font-bold text-slate-800 text-sm focus:ring-2 focus:ring-emerald-500/20 text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    onClick={() => setShowResetModal(false)}
                    className="py-2.5 rounded-2xl font-bold bg-slate-100 text-slate-600 border border-slate-205 text-xs"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    onClick={handleExecuteMonthRollover}
                    className="py-2.5 bg-indigo-600 text-white rounded-2xl font-bold shadow-md hover:bg-indigo-700 duration-150 text-xs"
                  >
                    Bàn Giao &amp; Khởi Tạo
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* --- GOOGLE SHEETS DATABASE MODAL --- */}
        <AnimatePresence>
          {showGSheetsModal && (
            <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
              <div className="absolute inset-0" onClick={() => setShowGSheetsModal(false)} />
              
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 w-full max-w-lg relative z-10 space-y-4 text-slate-705 my-8 max-h-[90vh] overflow-y-auto scrollbar-none"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div>
                      <h3 className="text-sm md:text-base font-black text-slate-800 uppercase tracking-wide">
                        Cơ sở dữ liệu Google Sheets
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Kết nối &amp; lưu trữ thời gian thực</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowGSheetsModal(false)}
                    className="p-1 px-1.5 hover:bg-slate-50 text-slate-400 hover:text-slate-650 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Connection Status Banner */}
                <div className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between transition-all ${
                  googleUser && googleToken
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                    : 'bg-rose-50 text-rose-800 border-rose-100 animate-pulse'
                }`}>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      googleUser && googleToken ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`} />
                    <span>
                      Trạng thái: <strong className="font-black uppercase">{googleUser && googleToken ? 'ĐÃ KẾT NỐI DATA ✔' : 'CHƯA KẾT NỐI DATA ✘'}</strong>
                    </span>
                  </div>
                  {googleUser && googleToken ? (
                    <span className="text-[9px] bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-lg font-black tracking-wider uppercase">
                      Hoạt động
                    </span>
                  ) : (
                    <span className="text-[9px] bg-rose-100 text-rose-800 px-2.5 py-1 rounded-lg font-black tracking-wider uppercase">
                      Cần Đăng Nhập
                    </span>
                  )}
                </div>

                {isSyncing && (
                  <div className="bg-indigo-50 text-indigo-600 px-4 py-2 text-xs font-semibold rounded-xl flex items-center gap-2 border border-indigo-100/60 animate-pulse">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang tiến hành đồng bộ dữ liệu với Google Sheets...</span>
                  </div>
                )}

                {syncError && (
                  <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl flex items-start gap-2 border border-rose-100 text-xs font-semibold">
                    <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Lỗi đồng bộ:</span> {syncError}
                    </div>
                  </div>
                )}

                {/* 1. Authenticaton Section */}
                <div className="border border-slate-100 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                  <h4 className="text-xs font-extrabold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>Tài khoản Google</span>
                  </h4>

                  {!googleUser ? (
                    <div className="space-y-2.5">
                      <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                        Ứng dụng sử dụng Google Sheets API để đồng bộ dữ liệu phòng trọ. Nhấn Đăng nhập để kích hoạt quyền đọc/ghi.
                      </p>
                      
                      {/* Styled Google Sign-In Button */}
                      <button 
                        onClick={handleGoogleLogin} 
                        className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs px-4 py-3 border border-slate-205 rounded-xl transition-all shadow-xs shrink-0 touched-effect"
                      >
                        <svg className="w-4 h-4 shrink-0" version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                        </svg>
                        <span>Đăng nhập với Google</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2.5">
                        {googleUser.photoURL ? (
                          <img 
                            src={googleUser.photoURL} 
                            alt={googleUser.displayName || 'Google'} 
                            className="w-8 h-8 rounded-full border border-slate-150"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                            {googleUser.displayName?.charAt(0) || 'G'}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-black text-slate-800 leading-none">
                            {googleUser.displayName || 'Tài khoản Google'}
                          </p>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">
                            {googleUser.email}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={handleGoogleLogout}
                        className="p-1.5 rounded-lg border border-rose-100 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
                        title="Đăng xuất"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Spreadsheet Association config */}
                {googleUser && (
                  <div className="border border-slate-100 rounded-2xl p-4 bg-slate-50/50 space-y-3.5">
                    <h4 className="text-xs font-extrabold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                      <span>Cấu hình Spreadsheet</span>
                    </h4>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                          Spreadsheet ID (Mã định danh Google Sheet):
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Nhập Spreadsheet ID..."
                            value={spreadsheetId}
                            onChange={(e) => setSpreadsheetId(e.target.value.trim())}
                            className="flex-grow px-3 py-2 border rounded-xl font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-indigo-500/20"
                          />
                          {spreadsheetId && (
                            <a
                              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold rounded-xl flex items-center justify-center gap-1 shrink-0 transition-colors"
                              title="Mở Google Sheet"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* No spreadsheet ID action helper */}
                      {!spreadsheetId && (
                        <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/50 text-xs text-indigo-700 flex flex-col gap-2">
                          <p className="font-semibold leading-relaxed">
                            💡 Chưa có file? Hệ thống có thể tự động tạo sẵn và cấu hình một bảng tính Google Sheet mới để bạn sử dụng ngay lập tức!
                          </p>
                          <button
                            onClick={handleCreateAutoSheet}
                            disabled={isSyncing}
                            className="py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-[11px] h-8 flex items-center justify-center gap-1 shadow-md shadow-indigo-605/10 duration-150 self-start"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Tạo Google Sheet tự động</span>
                          </button>
                        </div>
                      )}

                      {spreadsheetId && (
                        <div className="space-y-3.5 pt-1.5">
                          {/* Sync buttons */}
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              onClick={() => handlePullFromSheet()}
                              disabled={isSyncing}
                              className="py-2.5 bg-indigo-100/50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl border border-indigo-200 flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                            >
                              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                              <span>Tải dữ liệu mới về</span>
                            </button>
                            <button
                              onClick={() => handlePushToSheet()}
                              disabled={isSyncing}
                              className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-1.5 shrink-0 transition-all touched-effect"
                            >
                              <CheckCheck className="w-4 h-4" />
                              <span>Đồng bộ lên Sheet</span>
                            </button>
                          </div>

                          {/* Auto sync settings */}
                          <label className="flex items-center gap-2.5 cursor-pointer bg-slate-100/60 p-2.5 rounded-xl border border-slate-150 hover:bg-slate-100 transition-colors">
                            <input
                              type="checkbox"
                              checked={autoSync}
                              onChange={(e) => setAutoSync(e.target.checked)}
                              className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
                            />
                            <div className="text-[11px]">
                              <p className="font-bold text-slate-700 leading-none">Tự động đồng bộ khi thay đổi</p>
                              <p className="text-[9px] text-slate-400 mt-0.5">Mọi hoạt động lưu hóa đơn sẽ cập nhật trực tiếp lên Sheet</p>
                            </div>
                          </label>

                          {/* Available sheets on Google Spreadsheet */}
                          {availableSheets.length > 0 && (
                            <div className="pt-3 border-t border-slate-100 space-y-2">
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                                Các tháng lưu trữ trên Google Sheet:
                              </label>
                              <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-0.5">
                                {availableSheets.map((month) => {
                                  const isActive = month === currentMonth;
                                  return (
                                    <button
                                      key={month}
                                      onClick={() => handlePullFromSheet(googleToken || undefined, spreadsheetId, month)}
                                      disabled={isSyncing}
                                      className={`px-3 py-2 text-xs font-bold rounded-xl border text-left flex items-center justify-between gap-1 transition-all touched-effect ${
                                        isActive
                                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700 font-extrabold'
                                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
                                      }`}
                                    >
                                      <span className="truncate">Tháng {month}</span>
                                      {isActive && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 3. Setup instruction module */}
                <div className="border border-slate-100 rounded-2xl p-4 bg-amber-50/40 text-amber-900 space-y-2.5 text-xs">
                  <h4 className="text-xs font-black text-amber-800 uppercase tracking-wide flex items-center gap-1.5">
                    <Info className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>Hướng dẫn thiết lập chi tiết</span>
                  </h4>
                  <ol className="list-decimal list-inside space-y-1.5 text-[11px] leading-relaxed text-amber-800 font-semibold pl-0.5">
                    <li>
                      <span className="font-bold text-slate-800">Bước 1:</span> Thực hiện đăng nhập để cấp quyền Google Sheets.
                    </li>
                    <li>
                      <span className="font-bold text-slate-800">Bước 2:</span> Bấm nút <span className="font-bold text-slate-800">Tạo Google Sheet tự động</span> để tạo file của riêng bạn, hoặc sao chép mã ID từ url file Sheet có sẵn dán vào ô nhập.
                    </li>
                    <li>
                      <span className="font-bold text-slate-800">Bước 3:</span> Spreadsheet ID là chuỗi ký tự nằm giữa <code className="bg-amber-100/80 px-1 rounded font-mono text-[9px]">/d/</code> và <code className="bg-amber-100/80 px-1 rounded font-mono text-[9px]">/edit</code> trên đường dẫn URL trình duyệt.
                    </li>
                    <li>
                      <span className="font-bold text-slate-800">Bước 4:</span> Bảng tính tự động có cấu trúc cột cố định. Hãy tránh xóa cột hoặc hàng để bảo đảm dữ liệu đồng bộ chính xác.
                    </li>
                  </ol>
                </div>

                {/* Footer buttons */}
                <div className="pt-2">
                  <button
                    onClick={() => setShowGSheetsModal(false)}
                    className="w-full py-2.5 rounded-2xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-650 border border-slate-205 text-xs transition-colors shrink-0"
                  >
                    Đóng cửa sổ
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* --- SYSTEM ACTION ROW --- */}
        <div className="bg-white p-4 rounded-2xl border border-slate-100 select-none shadow-3xs shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-bold uppercase tracking-wider">
            <Info className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Hết tháng trọ? Bàn giao chỉ số ➔</span>
          </div>
          <button
            onClick={triggerResetModal}
            className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 active:bg-slate-950 text-xs text-white font-extrabold rounded-xl transition-all shadow-md shadow-slate-900/10 flex items-center gap-1.5 touched-effect"
          >
            <RefreshCw className="w-4 h-4 animate-spin-slow text-emerald-400" />
            <span>Đổi Kỳ Tính Tiền ➔</span>
          </button>
        </div>

      </div>
    </div>
  );
}


// --- AUXILIARY SUB-COMPONENT: GENERAL SETTINGS UTILITIES FORMS ---
interface SettingsFormProps {
  initialSettings: HouseSettings;
  onSave: (settings: HouseSettings) => void;
  onCancel: () => void;
}

function SettingsForm({ initialSettings, onSave, onCancel }: SettingsFormProps) {
  const [rentDefault, setRentDefault] = useState(initialSettings.defaultRentalFee || 1900000);
  const [elecDefault, setElecDefault] = useState(initialSettings.defaultElectricityPrice);
  const [waterDefault, setWaterDefault] = useState(initialSettings.defaultWaterPricePerM3);
  const [waterPaxDefault, setWaterPaxDefault] = useState(initialSettings.defaultWaterPricePerPerson);
  const [wifiDefault, setWifiDefault] = useState(initialSettings.defaultWifiFee);
  const [garbageDefault, setGarbageDefault] = useState(initialSettings.defaultGarbageFee);

  const handleFormSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      defaultRentalFee: rentDefault,
      defaultElectricityPrice: elecDefault,
      defaultWaterPricePerM3: waterDefault,
      defaultWaterPricePerPerson: waterPaxDefault,
      defaultWifiFee: wifiDefault,
      defaultGarbageFee: garbageDefault
    });
  };

  return (
    <form onSubmit={handleFormSave} className="space-y-4 text-slate-700 text-xs">
      
      <div className="space-y-3">
        <div>
          <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
            💵 Giá thuê phòng mặc định (VNĐ/tháng)
          </label>
          <input
            type="number"
            value={rentDefault}
            onChange={(e) => setRentDefault(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
            ⚡ Đơn giá điện mặc định (VNĐ/kWh)
          </label>
          <input
            type="number"
            value={elecDefault}
            onChange={(e) => setElecDefault(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
            💧 Đơn giá nước khối mặc định (VNĐ/m³)
          </label>
          <input
            type="number"
            value={waterDefault}
            onChange={(e) => setWaterDefault(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
            👥 Đơn giá nước đầu người mặc định (VNĐ/người)
          </label>
          <input
            type="number"
            value={waterPaxDefault}
            onChange={(e) => setWaterPaxDefault(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
              🌐 Wifi mặc định
            </label>
            <input
              type="number"
              value={wifiDefault}
              onChange={(e) => setWifiDefault(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full px-2.5 py-2 border rounded-xl font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-500 uppercase tracking-wider mb-1">
              🗑️ rác &amp; VS mặc định
            </label>
            <input
              type="number"
              value={garbageDefault}
              onChange={(e) => setGarbageDefault(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full px-2.5 py-2 border rounded-xl font-bold text-slate-800"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={onCancel}
          className="py-2 rounded-xl bg-slate-100 font-bold border border-slate-200 text-slate-500 text-[11px]"
        >
          Hủy Bỏ
        </button>
        <button
          type="submit"
          className="py-2 bg-emerald-600 text-white rounded-xl font-bold shadow-xs text-[11px] hover:bg-emerald-700"
        >
          Lưu &amp; Thay Đổi Tất Cả
        </button>
      </div>

    </form>
  );
}
