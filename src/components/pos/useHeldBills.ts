"use client";

import { useState, useEffect, useCallback } from "react";

export type HeldBillItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unit?: string;
};

export type HeldBill = {
  id: string;
  savedAt: string;
  label: string;
  customerId: string;
  discount: number;
  deliveryFee: number;
  note: string;
  items: HeldBillItem[];
  totalAmount: number;
};

const STORAGE_KEY = "ledger_pos_held_bills";

export function useHeldBills() {
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHeldBills(parsed);
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  const persist = useCallback((next: HeldBill[]) => {
    setHeldBills(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const holdBill = useCallback(
    (bill: Omit<HeldBill, "id" | "savedAt">) => {
      const entry: HeldBill = {
        ...bill,
        id: crypto.randomUUID(),
        savedAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      persist([entry, ...heldBills]);
      return entry;
    },
    [heldBills, persist],
  );

  const removeHeldBill = useCallback(
    (id: string) => {
      persist(heldBills.filter((b) => b.id !== id));
    },
    [heldBills, persist],
  );

  const clearHeldBills = useCallback(() => {
    persist([]);
  }, [persist]);

  return {
    heldBills,
    holdBill,
    removeHeldBill,
    clearHeldBills,
  };
}