/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type WaterBillingType = 'usage' | 'perpax';

export interface Room {
  id: number;
  name: string;           // E.g., "Phong 101" or "Room 101"
  tenantName: string;
  status: 'Occupied' | 'Empty';
  rentalFee: number;      // Fixed base price in VND

  // Electricity
  electricityOld: number;
  electricityNew: number;
  electricityPrice: number; // Price per kWh in VND

  // Water
  waterType: WaterBillingType;
  waterOld: number;
  waterNew: number;
  waterPricePerM3: number;    // Price per m3 in VND
  waterPricePerPerson: number; // Price per person in VND (for fixed method)
  numberOfTenants: number;    // Number of tenants in the room

  // Fixed/Extra Fees
  wifiFee: number;
  garbageFee: number;
  otherFee: number;
  otherFeeLabel: string; // Dynamic label, e.g. "Gui xe", "Bao ve"

  // Status and Current Month
  billMonth: string;  // E.g., "06/2026"
  isPaid: boolean;
  isCalculated: boolean;
  totalBill: number;  // Cached total calculated
}

export interface HouseSettings {
  defaultRentalFee: number;
  defaultElectricityPrice: number;
  defaultWaterPricePerM3: number;
  defaultWaterPricePerPerson: number;
  defaultWifiFee: number;
  defaultGarbageFee: number;
}
