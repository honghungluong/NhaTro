/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User,
  signOut
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Room } from '../types';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configure Google OAuth provider with required Sheets scope
export const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.setCustomParameters({
  prompt: 'select_account'
});

let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Helpers to persist and check token validity
function getSavedToken(): string | null {
  const token = localStorage.getItem('rental_google_access_token');
  const expiryStr = localStorage.getItem('rental_google_token_expiry');
  if (token && expiryStr) {
    const expiry = parseInt(expiryStr, 10);
    if (!isNaN(expiry) && Date.now() < expiry) {
      return token;
    }
  }
  return null;
}

function saveToken(token: string) {
  cachedAccessToken = token;
  localStorage.setItem('rental_google_access_token', token);
  // Access tokens typically expire in 3600 seconds. We save for up to 55 minutes to be safe.
  localStorage.setItem('rental_google_token_expiry', String(Date.now() + 55 * 60 * 1000));
}

function clearSavedToken() {
  cachedAccessToken = null;
  localStorage.removeItem('rental_google_access_token');
  localStorage.removeItem('rental_google_token_expiry');
}

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      const activeToken = getSavedToken();
      if (activeToken) {
        cachedAccessToken = activeToken;
        if (onAuthSuccess) onAuthSuccess(user, activeToken);
      } else {
        // Since we reload page, token might be cleared from memory or expired,
        // user is logged in via Firebase but needs fresh access token.
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      clearSavedToken();
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Auth');
    }

    saveToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return getSavedToken();
};

export const logout = async () => {
  await signOut(auth);
  clearSavedToken();
};

/**
 * --- GOOGLE SHEETS API IMPLEMENTATION ---
 */

const HEADERS = [
  "Mã Phòng", "Tên Phòng", "Khách Thuê", "Trạng Thái", "Giá Thuê (VNĐ)",
  "Chỉ Số Điện Cũ", "Chỉ Số Điện Mới", "Đơn Giá Điện (VND/kWh)",
  "Kiểu Tính Nước (usage/perpax)", "Chỉ Số Nước Cũ", "Chỉ Số Nước Mới", "Đơn Giá Nước Khối",
  "Đơn Giá Nước Đầu Người", "Số Người Thuê", "Tiền Wifi", "Tiền Rác & VS",
  "Chi Phí Khác", "Nội Dung Chi Phí Khác", "Tháng Tính Tiền",
  "Đã Thanh Toán (TRUE/FALSE)", "Đã Thiết Lập Hóa Đơn (TRUE/FALSE)", "Tổng Tiền Hóa Đơn (VNĐ)"
];

/**
 * Create a new Google Spreadsheet and populate it with initial headers & values
 */
export async function createSpreadsheet(accessToken: string, initialRooms: Room[]): Promise<string> {
  // 1. Create empty spreadsheet
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: 'Chủ Trọ Pro - Quản Lý Phòng Trọ (Database)'
      }
    })
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const spreadsheet = await createResponse.json();
  const spreadsheetId = spreadsheet.spreadsheetId;

  // 2. Write headers and rooms initial values
  await saveSpreadsheetData(accessToken, spreadsheetId, initialRooms);

  return spreadsheetId;
}

/**
 * Helper to ensure a specific month sheet (tab) exists.
 * If not exists, create it using batchUpdate.
 */
async function ensureSheetExists(accessToken: string, spreadsheetId: string, sheetTitle: string): Promise<void> {
  const metaResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });

  if (!metaResponse.ok) {
    const errText = await metaResponse.text();
    throw new Error(`Không thể lấy thông tin cấu trúc Google Sheet: ${errText}`);
  }

  const metadata = await metaResponse.json();
  const sheets = metadata.sheets || [];
  const exists = sheets.some((s: any) => s.properties?.title === sheetTitle);

  if (!exists) {
    // Add the sheet
    const createSheetResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: sheetTitle
              }
            }
          }
        ]
      })
    });

    if (!createSheetResponse.ok) {
      const errText = await createSheetResponse.text();
      throw new Error(`Không thể tạo Tab mới '${sheetTitle}' trên Google Sheet: ${errText}`);
    }
  }
}

/**
 * Get all available months (tabs starting with "Tháng ") in the Spreadsheet
 */
export async function getSpreadsheetSheets(accessToken: string, spreadsheetId: string): Promise<string[]> {
  const metaResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });

  if (!metaResponse.ok) {
    const errText = await metaResponse.text();
    throw new Error(`Không thể lấy thông tin cấu trúc Google Sheet: ${errText}`);
  }

  const metadata = await metaResponse.json();
  const sheets = metadata.sheets || [];
  return sheets
    .map((s: any) => s.properties?.title || "")
    .filter((title: string) => title.startsWith("Tháng "))
    .map((title: string) => title.replace("Tháng ", "").replace("-", "/")); // convert back to MM/YYYY
}

/**
 * Update Google Sheet values for the 5 rooms under a specific month tab
 */
export async function saveSpreadsheetData(accessToken: string, spreadsheetId: string, rooms: Room[]): Promise<boolean> {
  if (!rooms || rooms.length === 0) return false;
  const monthString = rooms[0].billMonth || "06/2026";
  const sheetTitle = `Tháng ${monthString.replace('/', '-')}`;

  // Ensure this monthly tab exists first!
  await ensureSheetExists(accessToken, spreadsheetId, sheetTitle);

  // Format rooms to 2D array representing rows
  const rows = rooms.map(room => [
    room.id,
    room.name,
    room.tenantName || "",
    room.status,
    room.rentalFee,
    room.electricityOld,
    room.electricityNew,
    room.electricityPrice,
    room.waterType,
    room.waterOld,
    room.waterNew,
    room.waterPricePerM3,
    room.waterPricePerPerson,
    room.numberOfTenants,
    room.wifiFee,
    room.garbageFee,
    room.otherFee,
    room.otherFeeLabel || "",
    room.billMonth,
    room.isPaid ? "TRUE" : "FALSE",
    room.isCalculated ? "TRUE" : "FALSE",
    room.totalBill
  ]);

  const bodyValue = {
    range: `'${sheetTitle}'!A1:V6`,
    majorDimension: 'ROWS',
    values: [
      HEADERS,
      ...rows
    ]
  };

  const updateResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${sheetTitle}'!A1:V6?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(bodyValue)
    }
  );

  if (!updateResponse.ok) {
    const errText = await updateResponse.text();
    throw new Error(`Gặp lỗi khi ghi thông tin lên tab '${sheetTitle}': ${errText}`);
  }

  return true;
}

/**
 * Fetch latest room data for a specific bill month from spreadsheetId
 */
export async function getSpreadsheetData(accessToken: string, spreadsheetId: string, billMonth: string): Promise<Room[]> {
  const sheetTitle = `Tháng ${billMonth.replace('/', '-')}`;

  // Check if spreadsheet contains this monthly tab
  const metaResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });

  if (!metaResponse.ok) {
    const errText = await metaResponse.text();
    throw new Error(`Không thể lấy cấu trúc bảng tính: ${errText}`);
  }

  const metadata = await metaResponse.json();
  const sheets = metadata.sheets || [];
  const exists = sheets.some((s: any) => s.properties?.title === sheetTitle);

  if (!exists) {
    throw new Error(`Chưa có dữ liệu cho '${sheetTitle}' trên Google Sheet. Bạn hãy bấm nút "ĐỒNG BỘ LÊN SHEET" để tạo tab mới và tải dữ liệu lên nhé!`);
  }

  const getResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${sheetTitle}'!A2:V6`,
    {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    }
  );

  if (!getResponse.ok) {
    const errText = await getResponse.text();
    throw new Error(`Gặp lỗi khi lấy thông tin từ tab '${sheetTitle}': ${errText}`);
  }

  const result = await getResponse.json();
  const rows = result.values;

  if (!rows || rows.length < 5) {
    throw new Error(`Định dạng dữ liệu trên tab '${sheetTitle}' chưa đầy đủ cấu trúc 5 phòng trọ. Vui lòng bấm nút 'ĐỒNG BỘ LÊN SHEET' để ghi mới đè lên và định hình lại bảng tính!`);
  }

  const parsedRooms: Room[] = rows.map((row: any[]) => {
    const getValue = (idx: number, fallback: any = "") => {
      if (!row || row[idx] === undefined || row[idx] === null) return fallback;
      return row[idx];
    };

    return {
      id: Number(getValue(0, 0)) || 0,
      name: String(getValue(1, "")),
      tenantName: String(getValue(2, "")),
      status: (getValue(3, "") === 'Occupied' || getValue(3, "") === 'Empty') ? getValue(3, "") : 'Empty',
      rentalFee: Number(getValue(4, 0)) || 0,
      electricityOld: Number(getValue(5, 0)) || 0,
      electricityNew: Number(getValue(6, 0)) || 0,
      electricityPrice: Number(getValue(7, 0)) || 0,
      waterType: getValue(8, "") === 'perpax' ? 'perpax' : 'usage',
      waterOld: Number(getValue(9, 0)) || 0,
      waterNew: Number(getValue(10, 0)) || 0,
      waterPricePerM3: Number(getValue(11, 0)) || 0,
      waterPricePerPerson: Number(getValue(12, 0)) || 0,
      numberOfTenants: Number(getValue(13, 0)) || 0,
      wifiFee: Number(getValue(14, 0)) || 0,
      garbageFee: Number(getValue(15, 0)) || 0,
      otherFee: Number(getValue(16, 0)) || 0,
      otherFeeLabel: String(getValue(17, "")),
      billMonth: String(getValue(18, "")),
      isPaid: String(getValue(19, "FALSE")).toUpperCase() === 'TRUE',
      isCalculated: String(getValue(20, "FALSE")).toUpperCase() === 'TRUE',
      totalBill: Number(getValue(21, 0)) || 0
    };
  });

  return parsedRooms;
}
