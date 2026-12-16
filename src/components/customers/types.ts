export type CustomerSummary = {
  id: string;
  name: string;
  phone: string | null;
  openingBalance: number;
  note: string | null;
  isArchived: boolean;
  totalOrdered: number;
  totalPaid: number;
  balanceDue: number;
};
