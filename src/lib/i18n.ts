"use client";

import { useSyncExternalStore } from "react";

export type AppLang = "en" | "my";

const COOKIE_NAME = "app_lang";
const listeners = new Set<() => void>();

function readLangFromCookie(): AppLang {
  if (typeof document === "undefined") return "en";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${COOKIE_NAME}=`));
  const val = match?.split("=")[1];
  return val === "my" ? "my" : "en";
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot(): AppLang {
  return readLangFromCookie();
}

function getServerSnapshot(): AppLang {
  return "en";
}

export function setAppLang(next: AppLang) {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((fn) => fn());
}

export const DICT = {
  en: {
    // Navigation & Auth
    appSubtitleUser: "Inventory & POS Suite",
    appSubtitleAdmin: "Admin Control Console",
    navOverview: "Overview",
    navCategories: "Categories",
    navUsersBilling: "Users & Billing",
    navDashboard: "Dashboard",
    navPos: "POS Counter",
    navSales: "Sales",
    navCustomers: "Customers",
    navProducts: "Products",
    navSuppliers: "Suppliers",
    navExpenses: "Expenses",
    navCashbook: "Cashbook",
    navReports: "Reports",
    navSettings: "Settings",
    signOut: "Sign Out",
    signOutTitle: "Sign out of account?",
    signOutDesc: "Are you sure you want to sign out from",
    cancel: "Cancel",
    confirmSignOut: "Sign Out",
    signingOut: "Signing out...",

    // Error Boundaries
    errorTitle: "Unable to Load Page",
    errorDesc:
      "A temporary network or server delay occurred. Please tap Retry to reload.",
    errorHome: "Home",
    errorRetry: "Retry",
    globalErrorTitle: "Something Went Wrong",
    globalErrorDesc:
      "An unexpected application error occurred. Please reload to continue.",
    globalErrorReload: "Reload Application",

    // POS Counter
    posTitle: "POS Counter",
    posSubtitle: "Tap items or scan barcodes to build a voucher in seconds",
    lastVoucher: "Last Voucher",
    retail: "Retail",
    wholesale: "Wholesale",
    posSearchPlaceholder: "Search name or scan barcode (Enter)...",
    scan: "Scan",
    all: "All",
    noMatchingProducts: "No matching products found.",
    outOfStock: "Out",
    currentVoucher: "Current Voucher",
    clear: "Clear",
    emptyCartHint: "Tap product cards on the left to add items",
    customer: "Customer",
    walkInCustomer: "Walk-in Customer",
    searchOrTypeName: "Search or type name...",
    newCustomer: "New customer",
    saleDate: "Sale Date",
    discountMmk: "Discount (MMK)",
    deliveryFeeMmk: "Delivery Fee (MMK)",
    fullPaid: "Full Paid",
    partial: "Partial",
    credit: "Credit",
    paidNowPlaceholder: "Paid amount now (MMK)...",
    posNotePlaceholder: "Note / Delivery address (optional)",
    subtotal: "Subtotal",
    itemsLabel: "items",
    discount: "Discount",
    deliveryFee: "Delivery Fee",
    grandTotal: "Grand Total",
    creditDue: "Credit Due",
    estProfit: "Est. Gross Profit",
    completeSale: "Complete Sale",
    completingSale: "Recording voucher...",
    viewCartCheckout: "View Cart & Checkout",
    posCheckout: "POS Checkout",
    posCheckoutSubtitle: "Adjust quantities, select customer & complete sale",

    // Camera Scanner
    scannerTitle: "Camera Barcode Scanner",
    scannerSubtitle: "Align product barcode inside the frame",
    scannerClose: "Done / Close Camera",

    // Products & Inventory
    productsTitle: "Products & Inventory",
    productsSubtitle:
      "Manage stock levels, Barcode, Wholesale prices, Expiry dates & WAC",
    stockIn: "Stock In",
    adjust: "Adjust",
    importExcel: "Import Excel",
    addProduct: "Add Product",
    activeItems: "Active Items",
    lowStock: "Low Stock",
    stockValueWac: "Stock Value (WAC)",
    activeTab: "Active",
    lowStockTab: "Low Stock",
    expiringTab: "Expiring",
    archivedTab: "Archived",
    productSearchPlaceholder: "Search name, category, or barcode...",
    allCategories: "All Categories",
    noMatchingFilter: "No products match your current filter.",
    avgCostWac: "Avg Cost (WAC)",
    retailWholesale: "Retail / Wholesale",
    unitMargin: "Unit Margin",
    archived: "Archived",
    recentMovements: "Recent Stock Movements",
    noMovements: "No stock movements recorded yet.",
  },
  my: {
    // Navigation & Auth
    appSubtitleUser: "ဆိုင်စာရင်းနှင့် POS စနစ်",
    appSubtitleAdmin: "Admin ထိန်းချုပ်မှုစနစ်",
    navOverview: "ခြုံငုံကြည့်ရန်",
    navCategories: "အမျိုးအစားများ",
    navUsersBilling: "ဆိုင်အကောင့်နှင့် ငွေပေးချေမှု",
    navDashboard: "ပင်မစာမျက်နှာ",
    navPos: "POS ကောင်တာ",
    navSales: "အရောင်းစာရင်း",
    navCustomers: "ဝယ်သူနှင့် အကြွေး",
    navProducts: "ကုန်ပစ္စည်းနှင့် Stock",
    navSuppliers: "ပစ္စည်းသွင်းသူများ",
    navExpenses: "ဆိုင်အသုံးစရိတ်",
    navCashbook: "ငွေစာရင်း (Wallet)",
    navReports: "အရှုံး/အမြတ် စာရင်း",
    navSettings: "ဆက်တင်နှင့် Excel",
    signOut: "အကောင့်မှ ထွက်မည်",
    signOutTitle: "အကောင့်မှ ထွက်မည်လား?",
    signOutDesc: "အကောင့်မှ Sign Out လုပ်ရန် သေချာပါသလား —",
    cancel: "မထွက်ပါ",
    confirmSignOut: "ထွက်မည်",
    signingOut: "ထွက်နေပါသည်...",

    // Error Boundaries
    errorTitle: "စာမျက်နှာ ဖွင့်မရပါ",
    errorDesc:
      "အင်တာနက်လိုင်း သို့မဟုတ် ဆာဗာ ခဏနှေးကွေးနေခြင်း ဖြစ်နိုင်ပါသည်။ အောက်ပါခလုတ်ကို နှိပ်၍ ပြန်လည်ကြိုးစားကြည့်ပါ။",
    errorHome: "ပင်မစာမျက်နှာ",
    errorRetry: "ပြန်ကြိုးစားမည်",
    globalErrorTitle: "စနစ်အတွင်း ယာယီချို့ယွင်းမှု ဖြစ်ပွားနေပါသည်",
    globalErrorDesc:
      "စနစ်အတွင်း ယာယီချို့ယွင်းမှု ဖြစ်ပွားသွားပါသည်။ ခေတ္တစောင့်ပြီး ပြန်လည်ဖွင့်ကြည့်ပါ။",
    globalErrorReload: "ပြန်လည်ဖွင့်မည်",

    // POS Counter
    posTitle: "POS အမြန်အရောင်းကောင်တာ",
    posSubtitle:
      "ပစ္စည်းကတ်များကို တို့၍ သို့မဟုတ် Barcode စကန်ဖတ်၍ စက္ကန့်ပိုင်းအတွင်း ဘောင်ချာဖြတ်ပါ",
    lastVoucher: "နောက်ဆုံးဘောင်ချာ",
    retail: "လက်လီ",
    wholesale: "လက်ကား",
    posSearchPlaceholder: "ပစ္စည်းအမည် ရှာပါ သို့မဟုတ် Barcode ဖတ်ပါ...",
    scan: "စကန်ဖတ်မည်",
    all: "အားလုံး",
    noMatchingProducts: "ကိုက်ညီသော ကုန်ပစ္စည်း မတွေ့ပါ။",
    outOfStock: "ကုန်ပြီ",
    currentVoucher: "လက်ရှိဘောင်ချာ",
    clear: "ရှင်းမည်",
    emptyCartHint: "ဘယ်ဘက်မှ ပစ္စည်းကတ်များကို တို့၍ ထည့်သွင်းပါ",
    customer: "ဝယ်သူအမည်",
    walkInCustomer: "ဆိုင်လာဝယ်သူ (Walk-in)",
    searchOrTypeName: "ဝယ်သူအမည် ရှာပါ သို့မဟုတ် ရိုက်ထည့်ပါ...",
    newCustomer: "ဝယ်သူအသစ်",
    saleDate: "အရောင်းရက်စွဲ",
    discountMmk: "လျှော့ဈေး (MMK)",
    deliveryFeeMmk: "ပို့ဆောင်ခ (MMK)",
    fullPaid: "လက်ငင်းအပြည့်",
    partial: "တစ်ဝက်ပေး",
    credit: "အကြွေး",
    paidNowPlaceholder: "ယခုပေးချေငွေ ထည့်ပါ (MMK)...",
    posNotePlaceholder: "မှတ်ချက် / ပို့ရမည့်လိပ်စာ (ထည့်လိုကထည့်ပါ)",
    subtotal: "စုစုပေါင်းသင့်ငွေ",
    itemsLabel: "ခု",
    discount: "လျှော့ဈေး",
    deliveryFee: "ပို့ဆောင်ခ",
    grandTotal: "ကျသင့်ငွေစုစုပေါင်း",
    creditDue: "ကျန်ငွေ (အကြွေး)",
    estProfit: "ခန့်မှန်းအမြတ်ငွေ",
    completeSale: "ဘောင်ချာဖြတ်မည်",
    completingSale: "ဘောင်ချာဖြတ်နေပါသည်...",
    viewCartCheckout: "ခြင်းတောင်းကြည့်ရန်နှင့် ငွေရှင်းရန်",
    posCheckout: "POS ငွေရှင်းရန်",
    posCheckoutSubtitle: "အရေအတွက်ညှိပါ၊ ဝယ်သူရွေးပါ နှင့် ဘောင်ချာဖြတ်ပါ",

    // Camera Scanner
    scannerTitle: "ကင်မရာ Barcode စကန်နာ",
    scannerSubtitle: "ပစ္စည်း Barcode ကို ဘောင်အတွင်း ချိန်ပေးပါ",
    scannerClose: "ပြီးပြီ / ကင်မရာပိတ်မည်",

    // Products & Inventory
    productsTitle: "ကုန်ပစ္စည်းနှင့် လက်ကျန်စာရင်း",
    productsSubtitle:
      "Stock လက်ကျန်၊ Barcode၊ လက်ကားဈေး၊ သက်တမ်းကုန်ရက်နှင့် WAC အရင်းဈေးများ စီမံပါ",
    stockIn: "အဝယ်သွင်း",
    adjust: "စာရင်းညှိ",
    importExcel: "Excel သွင်းမည်",
    addProduct: "ပစ္စည်းအသစ်",
    activeItems: "ရောင်းချနေသောပစ္စည်း",
    lowStock: "လက်ကျန်နည်းပစ္စည်း",
    stockValueWac: "လက်ကျန်တန်ဖိုး (WAC)",
    activeTab: "အသုံးပြုဆဲ",
    lowStockTab: "လက်ကျန်နည်း",
    expiringTab: "သက်တမ်းကုန်ခါနီး",
    archivedTab: "သိမ်းဆည်းထား",
    productSearchPlaceholder: "ပစ္စည်းအမည်၊ အမျိုးအစား သို့မဟုတ် Barcode ရှာပါ...",
    allCategories: "အမျိုးအစားအားလုံး",
    noMatchingFilter: "ရှာဖွေထားသော စာရင်းနှင့် ကိုက်ညီသည့် ပစ္စည်းမရှိပါ။",
    avgCostWac: "ပျမ်းမျှအရင်း (WAC)",
    retailWholesale: "လက်လီ / လက်ကား",
    unitMargin: "တစ်ခုချင်းအမြတ်",
    archived: "ပိတ်သိမ်းထားသည်",
    recentMovements: "လတ်တလော Stock အဝင်/အထွက် မှတ်တမ်း",
    noMovements: "Stock အဝင်/အထွက် မှတ်တမ်း မရှိသေးပါ။",
  },
} as const;

export function useLanguage() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    lang,
    setLang: setAppLang,
    t: DICT[lang],
  };
}