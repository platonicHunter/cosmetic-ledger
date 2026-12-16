export type SupplierSummary = {
  id: string;
  name: string;
  phone: string | null;
  openingBalance: number;
  note: string | null;
  isArchived: boolean;
  totalPurchased: number;
  totalPaid: number;
  balanceDue: number;
};
