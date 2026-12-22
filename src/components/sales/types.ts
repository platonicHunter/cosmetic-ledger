export type SellableProduct = {
  id: string;
  name: string;
  unit?: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  currentStock: number;
};

export type SaleOrderRow = {
  id: string;
  orderDate: string;
  customerId: string;
  customerName: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  totalCost: number;
  profit: number;
  paymentMethod: string | null;
  note: string | null;
  items: {
    id: string;
    productId: string;
    productName: string;
    unit?: string;
    quantity: number;
    returnedQty?: number;
    unitCost: number;
    unitPrice: number;
    total: number;
  }[];
};

export type VoidedSaleOrderRow = {
  id: string;
  orderDate: string;
  deletedAt: string;
  voidReason: string | null;
  customerId: string;
  customerName: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  paymentMethod: string | null;
  note: string | null;
  items: {
    id: string;
    productId: string;
    productName: string;
    unit?: string;
    quantity: number;
    returnedQty?: number;
    unitPrice: number;
    total: number;
  }[];
};

export type CustomerOption = {
  id: string;
  name: string;
  phone: string | null;
};

export type CartLine = {
  key: string;
  productId: string;
  quantity: string;
  unitPrice: string;
};