/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Room } from './types';

/**
 * Format a number as Vietnam Dong currency string (e.g., 2,500,000 ₫ or 2.500.000 ₫)
 */
export function formatVND(value: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Get current month and year in format "MM/YYYY" based on the environment time
 */
export function getCurrentMonthString(): string {
  // Current metadata shows local time is June 2026
  const date = new Date('2026-06-16T20:56:37-07:00');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}/${year}`;
}

/**
 * Calculate the total invoice for a room based on current state
 */
export function calculateRoomBill(room: Room): {
  rentalCost: number;
  electricityKwh: number;
  electricityCost: number;
  waterCost: number;
  waterM3OrPax: number;
  fixedCost: number;
  totalCost: number;
} {
  const rentalCost = room.status === 'Occupied' ? room.rentalFee : 0;

  // Electricity calculation
  const electricityKwh = Math.max(0, room.electricityNew - room.electricityOld);
  const electricityCost = room.status === 'Occupied' ? electricityKwh * room.electricityPrice : 0;

  // Water calculation
  let waterCost = 0;
  let waterM3OrPax = 0;
  if (room.status === 'Occupied') {
    if (room.waterType === 'usage') {
      waterM3OrPax = Math.max(0, room.waterNew - room.waterOld);
      waterCost = waterM3OrPax * room.waterPricePerM3;
    } else {
      waterM3OrPax = room.numberOfTenants;
      waterCost = room.numberOfTenants * room.waterPricePerPerson;
    }
  }

  // Fixed costs
  const fixedCost = room.status === 'Occupied' 
    ? (room.wifiFee + room.garbageFee + room.otherFee) 
    : 0;

  const totalCost = rentalCost + electricityCost + waterCost + fixedCost;

  return {
    rentalCost,
    electricityKwh,
    electricityCost,
    waterCost,
    waterM3OrPax,
    fixedCost,
    totalCost,
  };
}

/**
 * Default sample tenant list for initializing the 5-room rental manager
 */
export function getInitialRooms(): Room[] {
  const currentMonth = getCurrentMonthString();
  return [
    {
      id: 101,
      name: 'Phòng 101',
      tenantName: 'Nguyễn Văn An',
      status: 'Occupied',
      rentalFee: 1900000,
      
      electricityOld: 2120,
      electricityNew: 2245,
      electricityPrice: 3500,

      waterType: 'usage',
      waterOld: 412,
      waterNew: 424,
      waterPricePerM3: 15000,
      waterPricePerPerson: 50000,
      numberOfTenants: 2,

      wifiFee: 50000,
      garbageFee: 30000,
      otherFee: 0,
      otherFeeLabel: 'Phụ thu',

      billMonth: currentMonth,
      isPaid: true,
      isCalculated: true,
      totalBill: 2597500, // Precalculated total bill with 1,900,000 rent
    },
    {
      id: 102,
      name: 'Phòng 102',
      tenantName: 'Trần Thị Bình',
      status: 'Occupied',
      rentalFee: 1900000,

      electricityOld: 1850,
      electricityNew: 1990,
      electricityPrice: 3500,

      waterType: 'perpax',
      waterOld: 0,
      waterNew: 0,
      waterPricePerM3: 15000,
      waterPricePerPerson: 50000,
      numberOfTenants: 3,

      wifiFee: 50000,
      garbageFee: 30000,
      otherFee: 100000,
      otherFeeLabel: 'Gửu xe',

      billMonth: currentMonth,
      isPaid: false,
      isCalculated: true,
      totalBill: 2720000, // Precalculated total bill with 1,900,000 rent
    },
    {
      id: 103,
      name: 'Phòng 103',
      tenantName: '',
      status: 'Empty',
      rentalFee: 1900000,

      electricityOld: 980,
      electricityNew: 980,
      electricityPrice: 3500,

      waterType: 'usage',
      waterOld: 110,
      waterNew: 110,
      waterPricePerM3: 15000,
      waterPricePerPerson: 50000,
      numberOfTenants: 0,

      wifiFee: 50000,
      garbageFee: 30000,
      otherFee: 0,
      otherFeeLabel: 'Phụ thu',

      billMonth: currentMonth,
      isPaid: false,
      isCalculated: false,
      totalBill: 0,
    },
    {
      id: 104,
      name: 'Phòng 104',
      tenantName: 'Lê Hoàng Cường',
      status: 'Occupied',
      rentalFee: 1900000,

      electricityOld: 3410,
      electricityNew: 3560,
      electricityPrice: 3500,

      waterType: 'usage',
      waterOld: 580,
      waterNew: 595,
      waterPricePerM3: 15000,
      waterPricePerPerson: 50000,
      numberOfTenants: 1,

      wifiFee: 50000,
      garbageFee: 30000,
      otherFee: 0,
      otherFeeLabel: 'Phụ thu',

      billMonth: currentMonth,
      isPaid: false,
      isCalculated: true,
      totalBill: 2730000, // Precalculated total bill with 1,900,000 rent
    },
    {
      id: 105,
      name: 'Phòng 105',
      tenantName: 'Phạm Minh Duy',
      status: 'Occupied',
      rentalFee: 1900000,

      electricityOld: 1520,
      electricityNew: 1615,
      electricityPrice: 3500,

      waterType: 'perpax',
      waterOld: 0,
      waterNew: 0,
      waterPricePerM3: 15000,
      waterPricePerPerson: 50000,
      numberOfTenants: 2,

      wifiFee: 50000,
      garbageFee: 30000,
      otherFee: 50000,
      otherFeeLabel: 'Phí vệ sinh thêm',

      billMonth: currentMonth,
      isPaid: false,
      isCalculated: true,
      totalBill: 2462500, // Precalculated total bill with 1,900,000 rent
    },
  ];
}
