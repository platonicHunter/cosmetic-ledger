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
  },
  my: {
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