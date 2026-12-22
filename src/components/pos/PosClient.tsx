"use client";

import {
  useState,
  useTransition,
  useCallback,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { createSaleAction } from "@/actions/order.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import CameraBarcodeScanner from "@/components/pos/CameraBarcodeScanner";
import ReceiptVoucherModal, {
  type ShopReceiptInfo,
} from "@/components/sales/ReceiptVoucherModal";
import type { SaleOrderRow } from "@/components/sales/SalesClient";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Input } from "@/components/ui/input";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import {
  ScanBarcode,
  Camera,
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Package,
  CheckCircle2,
  Receipt,
  Sparkles,
  Tag,
  PauseCircle,
  Play,
  Clock,
  Volume2,
  VolumeX,
} from "lucide-react";

export type PosProductItem = {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  barcode: string | null;
  unit: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  wholesalePrice: number | null;
  wholesaleMinQty: number | null;
  currentStock: number;
};

type CategoryOption = { id: string; name: string };
type CustomerOption = { id: string; name: string; phone: string | null };

type PosCartItem = {
  productId: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  maxStock: number;
  manualPriceOverride?: boolean;
};

type ParkedCart = {
  id: string;
  label: string;
  parkedAt: string;
  priceTier: "RETAIL" | "WHOLESALE";
  customerId: string;
  newCustomerName: string;
  discount: string;
  deliveryFee: string;
  note: string;
  items: PosCartItem[];
};

// ============================================================================
// PARKED CARTS LOCAL STORAGE STORE (SSR-SAFE)
// ============================================================================

const PARKED_STORAGE_KEY = "cosmetics_pos_parked_carts_v1";
const EMPTY_PARKED: ParkedCart[] = [];
const parkedListeners = new Set<() => void>();
let cachedParkedRaw: string | null = null;
let cachedParkedParsed: ParkedCart[] = EMPTY_PARKED;

function subscribeParked(cb: () => void) {
  parkedListeners.add(cb);
  return () => parkedListeners.delete(cb);
}

function getParkedSnapshot(): ParkedCart[] {
  if (typeof window === "undefined") return EMPTY_PARKED;
  try {
    const raw = window.localStorage.getItem(PARKED_STORAGE_KEY);
    if (raw === cachedParkedRaw) return cachedParkedParsed;
    cachedParkedRaw = raw;
    if (!raw) {
      cachedParkedParsed = EMPTY_PARKED;
      return EMPTY_PARKED;
    }
    const parsed = JSON.parse(raw);
    cachedParkedParsed = Array.isArray(parsed) ? parsed : EMPTY_PARKED;
    return cachedParkedParsed;
  } catch {
    return EMPTY_PARKED;
  }
}

function getParkedServerSnapshot(): ParkedCart[] {
  return EMPTY_PARKED;
}

function writeParkedCarts(next: ParkedCart[]) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(PARKED_STORAGE_KEY, raw);
    cachedParkedRaw = raw;
    cachedParkedParsed = next;
    parkedListeners.forEach((fn) => fn());
  } catch {
    // Ignore storage quota errors
  }
}

// ============================================================================
// WEB AUDIO API SCANNER BEEP
// ============================================================================

function playScanBeep(kind: "success" | "error") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1046.5, now); // C6 crisp POS beep
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.095);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore browsers blocking audio before interaction
  }
}

function createParkedId(): string {
  return `hold-${Date.now()}`;
}

function createFallbackOrderId(): string {
  return `POS${Date.now().toString(36).toUpperCase()}`;
}

function resolveUnitPriceForQty(
  prod: PosProductItem,
  qty: number,
  tier: "RETAIL" | "WHOLESALE",
): { price: number; isAutoWholesale: boolean } {
  if (tier === "WHOLESALE" && prod.wholesalePrice !== null) {
    return { price: prod.wholesalePrice, isAutoWholesale: false };
  }
  if (
    tier === "RETAIL" &&
    prod.wholesalePrice !== null &&
    prod.wholesaleMinQty !== null &&
    prod.wholesaleMinQty > 0 &&
    qty >= prod.wholesaleMinQty
  ) {
    return { price: prod.wholesalePrice, isAutoWholesale: true };
  }
  return { price: prod.defaultSellPrice, isAutoWholesale: false };
}

export default function PosClient({
  products,
  categories,
  customers,
  shopInfo,
  todayISO,
}: {
  products: PosProductItem[];
  categories: CategoryOption[];
  customers: CustomerOption[];
  shopInfo: ShopReceiptInfo;
  todayISO: string;
}) {
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priceTier, setPriceTier] = useState<"RETAIL" | "WHOLESALE">("RETAIL");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Parked / Held Carts
  const parkedCarts = useSyncExternalStore(
    subscribeParked,
    getParkedSnapshot,
    getParkedServerSnapshot,
  );
  const [parkedDrawerOpen, setParkedDrawerOpen] = useState(false);

  // Cart & Checkout State
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [orderDate, setOrderDate] = useState(todayISO);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [discount, setDiscount] = useState("0");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [paidMode, setPaidMode] = useState<"FULL" | "PARTIAL" | "UNPAID">(
    "FULL",
  );
  const [partialPaidInput, setPartialPaidInput] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodValue>("CASH");
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  // Last completed order for instant Voucher Modal
  const [lastCompletedVoucher, setLastCompletedVoucher] =
    useState<SaleOrderRow | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const cartQtyMap = new Map(cart.map((c) => [c.productId, c.quantity]));

  const triggerBeep = useCallback(
    (kind: "success" | "error") => {
      if (soundEnabled) playScanBeep(kind);
    },
    [soundEnabled],
  );

  function handleSwitchPriceTier(nextTier: "RETAIL" | "WHOLESALE") {
    setPriceTier(nextTier);
    setCart((prev) =>
      prev.map((item) => {
        const prod = productMap.get(item.productId);
        if (!prod) return item;
        const { price } = resolveUnitPriceForQty(prod, item.quantity, nextTier);
        return {
          ...item,
          unitPrice: price,
          manualPriceOverride: false,
        };
      }),
    );
  }

  const addProductToCart = useCallback(
    (prod: PosProductItem, viaBarcode = false): boolean => {
      if (prod.currentStock <= 0) {
        if (viaBarcode) triggerBeep("error");
        toast.error(
          isMy
            ? `"${prod.name}" တွင် လက်ကျန် Stock မရှိတော့ပါ (0 ${prod.unit})`
            : `"${prod.name}" is out of stock (0 ${prod.unit})`,
        );
        return false;
      }

      const existing = cart.find((c) => c.productId === prod.id);
      if (existing && existing.quantity + 1 > prod.currentStock) {
        if (viaBarcode) triggerBeep("error");
        toast.warning(
          isMy
            ? `"${prod.name}" လက်ကျန် ${prod.currentStock} ${prod.unit} သာရှိပါသည်`
            : `Only ${prod.currentStock} ${prod.unit} of "${prod.name}" available`,
        );
        return false;
      }

      const nextQty = existing ? existing.quantity + 1 : 1;
      const { price, isAutoWholesale } = resolveUnitPriceForQty(
        prod,
        nextQty,
        priceTier,
      );

      // Notify once when crossing into auto-wholesale tier
      if (
        isAutoWholesale &&
        prod.wholesaleMinQty &&
        nextQty === prod.wholesaleMinQty &&
        !existing?.manualPriceOverride
      ) {
        toast.info(
          isMy
            ? `🏷️ "${prod.name}" (${nextQty}+ ${prod.unit}) လက်ကားဈေး အလိုအလျောက် ပြောင်းပြီးပါပြီ`
            : `🏷️ Auto-wholesale price applied for "${prod.name}" (${nextQty}+ ${prod.unit})`,
        );
      }

      setCart((prev) => {
        const found = prev.find((c) => c.productId === prod.id);
        if (found) {
          const qty = Math.min(prod.currentStock, found.quantity + 1);
          const resolved = resolveUnitPriceForQty(prod, qty, priceTier);
          return prev.map((c) =>
            c.productId === prod.id
              ? {
                  ...c,
                  quantity: qty,
                  unitPrice: c.manualPriceOverride
                    ? c.unitPrice
                    : resolved.price,
                }
              : c,
          );
        }

        return [
          ...prev,
          {
            productId: prod.id,
            name: prod.name,
            unit: prod.unit,
            quantity: 1,
            unitPrice: price,
            unitCost: prod.defaultCostPrice,
            maxStock: prod.currentStock,
            manualPriceOverride: false,
          },
        ];
      });

      if (viaBarcode) triggerBeep("success");
      return true;
    },
    [cart, priceTier, isMy, triggerBeep],
  );

  const handleBarcodeMatch = useCallback(
    (rawCode: string) => {
      const clean = rawCode.trim().toLowerCase();
      if (!clean) return;
      const found = products.find(
        (p) => p.barcode && p.barcode.trim().toLowerCase() === clean,
      );
      if (!found) {
        triggerBeep("error");
        toast.error(
          isMy
            ? `Barcode "${rawCode}" နှင့် ကိုက်ညီသော ပစ္စည်းမတွေ့ပါ`
            : `No product matches barcode "${rawCode}"`,
        );
        return;
      }
      const added = addProductToCart(found, true);
      if (added) {
        toast.success(`+1 ${found.name}`);
      }
    },
    [products, addProductToCart, isMy, triggerBeep],
  );

  // Global USB / Bluetooth Hardware Barcode Scanner Listener
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = 0;

    function onGlobalKeyDown(e: KeyboardEvent) {
      // Ignore while modals/drawers are open
      if (
        scannerOpen ||
        mobileCartOpen ||
        parkedDrawerOpen ||
        Boolean(lastCompletedVoucher)
      ) {
        return;
      }

      const active = document.activeElement;
      const isTypingField =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable);

      if (isTypingField) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      if (now - lastKeyTime > 85) {
        buffer = "";
      }
      lastKeyTime = now;

      if (e.key === "Enter") {
        if (buffer.length >= 3) {
          e.preventDefault();
          const code = buffer;
          buffer = "";
          handleBarcodeMatch(code);
        } else {
          buffer = "";
        }
        return;
      }

      if (e.key.length === 1) {
        buffer += e.key;
      }
    }

    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [
    scannerOpen,
    mobileCartOpen,
    parkedDrawerOpen,
    lastCompletedVoucher,
    handleBarcodeMatch,
  ]);

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && search.trim()) {
      const q = search.trim().toLowerCase();
      const exactBarcode = products.find(
        (p) => p.barcode && p.barcode.trim().toLowerCase() === q,
      );
      if (exactBarcode) {
        e.preventDefault();
        const added = addProductToCart(exactBarcode, true);
        setSearch("");
        if (added) {
          toast.success(`+1 ${exactBarcode.name}`);
        }
      }
    }
  }

  function updateCartQty(productId: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }

    const prod = productMap.get(productId);
    const existing = cart.find((c) => c.productId === productId);
    const clampedQty = prod ? Math.min(prod.currentStock, nextQty) : nextQty;

    if (prod && nextQty > prod.currentStock) {
      toast.warning(
        isMy
          ? `လက်ကျန် ${prod.currentStock} ${prod.unit} သာရှိပါသည်`
          : `Only ${prod.currentStock} ${prod.unit} in stock`,
      );
    }

    if (prod && existing && !existing.manualPriceOverride) {
      const prevAuto = resolveUnitPriceForQty(
        prod,
        existing.quantity,
        priceTier,
      ).isAutoWholesale;
      const nextAuto = resolveUnitPriceForQty(
        prod,
        clampedQty,
        priceTier,
      ).isAutoWholesale;

      if (!prevAuto && nextAuto) {
        toast.info(
          isMy
            ? `🏷️ "${prod.name}" လက်ကားဈေး အလိုအလျောက် ပြောင်းပြီးပါပြီ`
            : `🏷️ Auto-wholesale price applied for "${prod.name}"`,
        );
      } else if (prevAuto && !nextAuto) {
        toast.info(
          isMy
            ? `"${prod.name}" လက်လီဈေး ပြန်ပြောင်းထားပါသည်`
            : `Reverted "${prod.name}" to retail price`,
        );
      }
    }

    setCart((prev) =>
      prev.map((c) => {
        if (c.productId !== productId) return c;
        const resolvedPrice =
          prod && !c.manualPriceOverride
            ? resolveUnitPriceForQty(prod, clampedQty, priceTier).price
            : c.unitPrice;
        return {
          ...c,
          quantity: clampedQty,
          unitPrice: resolvedPrice,
        };
      }),
    );
  }

  function updateCartPrice(productId: string, nextPrice: number) {
    setCart((prev) =>
      prev.map((c) =>
        c.productId === productId
          ? {
              ...c,
              unitPrice: Math.max(0, nextPrice),
              manualPriceOverride: true,
            }
          : c,
      ),
    );
  }

  // ============================================================================
  // HOLD / PARK CART HANDLERS
  // ============================================================================

  function resetActiveCart() {
    setCart([]);
    setSelectedCustomerId("");
    setNewCustomerName("");
    setDiscount("0");
    setDeliveryFee("0");
    setPaidMode("FULL");
    setPartialPaidInput("");
    setNote("");
    setMobileCartOpen(false);
  }

  function handleParkCurrentCart() {
    if (cart.length === 0) return;

    const customerLabel = selectedCustomerId
      ? (customers.find((c) => c.id === selectedCustomerId)?.name ?? "Customer")
      : newCustomerName.trim() ||
        (isMy
          ? `ဆိုင်းထား #${parkedCarts.length + 1}`
          : `Hold #${parkedCarts.length + 1}`);

    const nowTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Yangon",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());

    const entry: ParkedCart = {
      id: createParkedId(),
      label: customerLabel,
      parkedAt: nowTime,
      priceTier,
      customerId: selectedCustomerId,
      newCustomerName,
      discount,
      deliveryFee,
      note,
      items: cart,
    };

    writeParkedCarts([entry, ...parkedCarts]);
    resetActiveCart();
    toast.success(
      isMy
        ? `"${customerLabel}" ဘောင်ချာကို ခဏဆိုင်းထားပြီးပါပြီ`
        : `Parked voucher "${customerLabel}"`,
    );
  }

  function handleResumeParkedCart(target: ParkedCart) {
    let nextParked = parkedCarts.filter((p) => p.id !== target.id);

    // If current cart is not empty, auto-park it so nothing is lost
    if (cart.length > 0) {
      const currentLabel = selectedCustomerId
        ? (customers.find((c) => c.id === selectedCustomerId)?.name ??
          "Customer")
        : newCustomerName.trim() ||
          (isMy
            ? `ဆိုင်းထား #${nextParked.length + 1}`
            : `Hold #${nextParked.length + 1}`);

      const nowTime = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Yangon",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date());

      nextParked = [
        {
          id: createParkedId(),
          label: currentLabel,
          parkedAt: nowTime,
          priceTier,
          customerId: selectedCustomerId,
          newCustomerName,
          discount,
          deliveryFee,
          note,
          items: cart,
        },
        ...nextParked,
      ];
    }

    // Clamp resumed quantities to current live stock
    const clampedItems: PosCartItem[] = [];
    for (const item of target.items) {
      const liveProd = productMap.get(item.productId);
      if (!liveProd || liveProd.currentStock <= 0) continue;
      clampedItems.push({
        ...item,
        maxStock: liveProd.currentStock,
        quantity: Math.min(item.quantity, liveProd.currentStock),
      });
    }

    writeParkedCarts(nextParked);
    setPriceTier(target.priceTier);
    setSelectedCustomerId(target.customerId);
    setNewCustomerName(target.newCustomerName);
    setDiscount(target.discount);
    setDeliveryFee(target.deliveryFee);
    setNote(target.note);
    setPaidMode("FULL");
    setPartialPaidInput("");
    setCart(clampedItems);
    setParkedDrawerOpen(false);

    toast.success(
      isMy
        ? `"${target.label}" ဘောင်ချာ ပြန်ဖွင့်ပြီးပါပြီ`
        : `Resumed "${target.label}"`,
    );
  }

  function handleDeleteParkedCart(id: string) {
    writeParkedCarts(parkedCarts.filter((p) => p.id !== id));
    toast.success(
      isMy ? "ဆိုင်းထားသော ဘောင်ချာ ဖျက်ပြီးပါပြီ" : "Removed parked cart",
    );
  }

  const visibleProducts = products.filter((p) => {
    if (categoryFilter !== "ALL" && p.categoryId !== categoryFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        (p.categoryName ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const customerOptions = customers.map((c) => ({
    id: c.id,
    label: c.name,
    sublabel: c.phone || undefined,
  }));

  const totalUnits = cart.reduce((s, c) => s + c.quantity, 0);
  const subtotal = cart.reduce((s, c) => s + c.quantity * c.unitPrice, 0);
  const totalCost = cart.reduce((s, c) => s + c.quantity * c.unitCost, 0);
  const parsedDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const parsedDelivery = Math.max(0, Number(deliveryFee) || 0);
  const grandTotal = Math.max(0, subtotal - parsedDiscount + parsedDelivery);
  const estProfit = Math.max(0, subtotal - parsedDiscount) - totalCost;

  const paidNow =
    paidMode === "FULL"
      ? grandTotal
      : paidMode === "UNPAID"
        ? 0
        : Math.min(grandTotal, Math.max(0, Number(partialPaidInput) || 0));
  const balanceDue = Math.max(0, grandTotal - paidNow);

  function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (isPending || cart.length === 0) return;

    if (balanceDue > 0 && !selectedCustomerId && !newCustomerName.trim()) {
      toast.error(
        isMy
          ? "အကြွေး/တစ်ဝက်ပေး ဘောင်ချာအတွက် ဝယ်သူအမည် ရွေးချယ်ပါ"
          : "Select or enter a customer name for credit/partial sales",
      );
      return;
    }

    const snapshotCart = [...cart];
    const resolvedCustomerName = selectedCustomerId
      ? (customers.find((c) => c.id === selectedCustomerId)?.name ?? "Customer")
      : newCustomerName.trim() || "Walk-in Customer";

    startTransition(async () => {
      const res = await createSaleAction({
        orderDate,
        customerId: selectedCustomerId || undefined,
        customerName: selectedCustomerId
          ? undefined
          : newCustomerName.trim() || "Walk-in Customer",
        paidAmount: paidNow,
        paymentMethod: paidNow > 0 ? paymentMethod : undefined,
        discount: parsedDiscount,
        deliveryFee: parsedDelivery,
        note,
        items: snapshotCart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
        })),
      });

      if (res?.error) {
        toast.error(res.error);
        return;
      }

      const status: "PAID" | "PARTIAL" | "UNPAID" =
        paidNow >= grandTotal ? "PAID" : paidNow > 0 ? "PARTIAL" : "UNPAID";

      const syntheticVoucher: SaleOrderRow = {
        id: res.orderId ?? createFallbackOrderId(),
        orderDate,
        customerId: selectedCustomerId || "walk-in",
        customerName: resolvedCustomerName,
        subtotal,
        discount: parsedDiscount,
        deliveryFee: parsedDelivery,
        totalAmount: grandTotal,
        paidAmount: paidNow,
        status,
        totalCost,
        profit: estProfit,
        paymentMethod: paidNow > 0 ? paymentMethod : null,
        note: note.trim() || null,
        items: snapshotCart.map((c, idx) => ({
          id: `line-${idx}`,
          productId: c.productId,
          productName: c.name,
          unit: c.unit,
          quantity: c.quantity,
          returnedQty: 0,
          unitCost: c.unitCost,
          unitPrice: c.unitPrice,
          total: c.quantity * c.unitPrice,
        })),
      };

      resetActiveCart();
      setLastCompletedVoucher(syntheticVoucher);
      toast.success(
        isMy ? "ဘောင်ချာဖြတ်ပြီးပါပြီ ✓" : "Sale recorded successfully ✓",
      );
    });
  }

  const checkoutFormContent = (
    <form onSubmit={handleCheckout} className="space-y-3.5">
      {/* Hold / Park Quick Bar inside Cart */}
      {cart.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#0E111B] border border-[#282F47]">
          <span className="text-[11px] text-slate-400">
            {isMy
              ? "ဝယ်သူ ပစ္စည်းထပ်ရွေးနေပါသလား?"
              : "Customer still shopping?"}
          </span>
          <button
            type="button"
            onClick={handleParkCurrentCart}
            className="px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>{isMy ? "ခဏဆိုင်းထားမည်" : "Hold Cart"}</span>
          </button>
        </div>
      )}

      {/* Cart Items List */}
      {cart.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-[#2B324B] rounded-2xl bg-[#0E111B]/60">
          <ShoppingCart className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-400">{t.emptyCartHint}</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
          {cart.map((item) => {
            const prod = productMap.get(item.productId);
            const isWholesaleActive =
              prod?.wholesalePrice !== null &&
              prod?.wholesalePrice !== undefined &&
              item.unitPrice === prod.wholesalePrice;
            const isAutoWs =
              isWholesaleActive &&
              priceTier === "RETAIL" &&
              !item.manualPriceOverride;

            return (
              <div
                key={item.productId}
                className="p-2.5 rounded-2xl bg-[#0E111B] border border-[#282F47] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-bold text-white truncate">
                        {item.name}
                      </p>
                      {isWholesaleActive && (
                        <span className="px-1.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[9px] font-bold shrink-0">
                          {isAutoWs ? "Auto WS" : "WS"}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-slate-400">
                      Stock: {item.maxStock} {item.unit}
                      {prod?.wholesalePrice !== null &&
                      prod?.wholesaleMinQty &&
                      !isWholesaleActive
                        ? ` • ${prod.wholesaleMinQty}+ = ${formatMMK(prod.wholesalePrice)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, 0)}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-400"
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {/* Qty Stepper */}
                  <div className="inline-flex items-center gap-1 bg-[#171B2B] border border-[#2C334D] rounded-xl p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQty(item.productId, item.quantity - 1)
                      }
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:bg-[#232940]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-bold text-white">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQty(item.productId, item.quantity + 1)
                      }
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-300 hover:bg-[#232940]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Editable Unit Price */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <input
                      type="number"
                      min={0}
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateCartPrice(
                          item.productId,
                          Number(e.target.value) || 0,
                        )
                      }
                      className={`w-20 sm:w-24 px-2 py-1 rounded-xl bg-[#171B2B] border font-mono text-xs text-right ${
                        isWholesaleActive
                          ? "border-sky-500/50 text-sky-300"
                          : "border-[#2C334D] text-slate-100"
                      }`}
                    />
                    <span className="font-mono text-xs font-bold text-emerald-300 min-w-16 text-right truncate">
                      {formatMMK(item.quantity * item.unitPrice)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cart.length > 0 && (
        <>
          {/* Customer & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {t.customer}
              </label>
              <EntityCombobox
                options={customerOptions}
                value={selectedCustomerId}
                onChange={(id) => {
                  setSelectedCustomerId(id);
                  if (id) setNewCustomerName("");
                }}
                allowClear
                placeholder={
                  newCustomerName
                    ? `${t.newCustomer}: ${newCustomerName}`
                    : t.walkInCustomer
                }
                searchPlaceholder={t.searchOrTypeName}
                onQuickCreate={(typed) => {
                  setSelectedCustomerId("");
                  setNewCustomerName(typed);
                }}
                quickCreateLabel={t.newCustomer}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {t.saleDate}
              </label>
              <DatePicker value={orderDate} onChange={setOrderDate} />
            </div>
          </div>

          {/* Discount & Delivery */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {t.discountMmk}
              </label>
              <Input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="h-9 rounded-xl bg-[#0E111B] border-[#2B324B] font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {t.deliveryFeeMmk}
              </label>
              <Input
                type="number"
                min={0}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                className="h-9 rounded-xl bg-[#0E111B] border-[#2B324B] font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Payment Mode */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "FULL", label: t.fullPaid },
                  { id: "PARTIAL", label: t.partial },
                  { id: "UNPAID", label: t.credit },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaidMode(m.id)}
                  className={`py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    paidMode === m.id
                      ? "bg-rose-500/20 text-rose-200 border-rose-500/50"
                      : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paidMode === "PARTIAL" && (
              <Input
                type="number"
                required
                min={1}
                max={grandTotal}
                placeholder={t.paidNowPlaceholder}
                value={partialPaidInput}
                onChange={(e) => setPartialPaidInput(e.target.value)}
                className="h-9 rounded-xl bg-[#0E111B] border-[#2B324B] font-mono text-xs text-slate-100"
              />
            )}

            {paidNow > 0 && (
              <PaymentMethodPicker
                value={paymentMethod}
                onChange={setPaymentMethod}
              />
            )}
          </div>

          <Input
            placeholder={t.posNotePlaceholder}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-9 rounded-xl bg-[#0E111B] border-[#2B324B] text-xs text-slate-100"
          />

          {/* Summary Box */}
          <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>
                {t.subtotal} ({totalUnits} {t.itemsLabel})
              </span>
              <span className="font-mono text-slate-200">
                {formatMMK(subtotal)}
              </span>
            </div>
            {parsedDiscount > 0 && (
              <div className="flex justify-between text-rose-300">
                <span>{t.discount}</span>
                <span className="font-mono">-{formatMMK(parsedDiscount)}</span>
              </div>
            )}
            {parsedDelivery > 0 && (
              <div className="flex justify-between text-sky-300">
                <span>{t.deliveryFee}</span>
                <span className="font-mono">+{formatMMK(parsedDelivery)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm text-white pt-1 border-t border-[#252B42]">
              <span>{t.grandTotal}</span>
              <span className="font-mono text-base">
                {formatMMK(grandTotal)}
              </span>
            </div>
            {balanceDue > 0 && (
              <div className="flex justify-between text-amber-300 font-semibold">
                <span>{t.creditDue}</span>
                <span className="font-mono">{formatMMK(balanceDue)}</span>
              </div>
            )}
            <div className="flex justify-between text-[11px] text-emerald-400">
              <span>{t.estProfit}</span>
              <span className="font-mono">
                {estProfit >= 0 ? "+" : ""}
                {formatMMK(estProfit)}
              </span>
            </div>
          </div>

          <SubmitButton loading={isPending} loadingText={t.completingSale}>
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {t.completeSale} • {formatMMK(grandTotal)}
            </span>
          </SubmitButton>
        </>
      )}
    </form>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-4 pb-20 lg:pb-8">
      {/* Top POS Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-rose-400" />
            <span>{t.posTitle}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{t.posSubtitle}</p>
        </div>

        {/* Parked Carts, Sound Toggle, Last Voucher & Retail/Wholesale Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {parkedCarts.length > 0 && (
            <button
              type="button"
              onClick={() => setParkedDrawerOpen(true)}
              className="px-3 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/45 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>
                {isMy
                  ? `ဆိုင်းထား (${parkedCarts.length})`
                  : `Held (${parkedCarts.length})`}
              </span>
            </button>
          )}

          {lastCompletedVoucher && (
            <button
              type="button"
              onClick={() =>
                setLastCompletedVoucher({ ...lastCompletedVoucher })
              }
              className="px-3 py-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{t.lastVoucher}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-2 rounded-2xl bg-[#111420] hover:bg-[#1C2134] text-slate-300 border border-[#262C42] shrink-0 transition-colors"
            title={
              soundEnabled
                ? isMy
                  ? "Scan အသံ ပိတ်မည်"
                  : "Mute Scan Beep"
                : isMy
                  ? "Scan အသံ ဖွင့်မည်"
                  : "Enable Scan Beep"
            }
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>

          <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchPriceTier("RETAIL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                priceTier === "RETAIL"
                  ? "bg-rose-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.retail}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPriceTier("WHOLESALE")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                priceTier === "WHOLESALE"
                  ? "bg-sky-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.wholesale}
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Grid: Left Product Touch Grid, Right Desktop Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: Search, Camera Scan, Category Tabs & Product Grid */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3.5">
          {/* Search + Camera Scan Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t.posSearchPlaceholder}
                className="pl-10 pr-4 h-10 rounded-2xl bg-[#171B2B] border-[#2C334D] text-sm text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="h-10 px-3.5 rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-rose-300 border border-rose-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              title="Scan Barcode with Phone Camera"
            >
              <Camera className="w-4 h-4" />
              <span>{t.scan}</span>
            </button>
          </div>

          {/* Category Filter Pills (Scrollbar Hidden) */}
          {categories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setCategoryFilter("ALL")}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                  categoryFilter === "ALL"
                    ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                    : "bg-[#171B2B] text-slate-400 border-[#2C334D]"
                }`}
              >
                {t.all} ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                    categoryFilter === cat.id
                      ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                      : "bg-[#171B2B] text-slate-400 border-[#2C334D]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Product Touch Cards */}
          {visibleProducts.length === 0 ? (
            <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-10 text-center space-y-2">
              <Package className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm text-slate-400">{t.noMatchingProducts}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {visibleProducts.map((p) => {
                const inCartQty = cartQtyMap.get(p.id) ?? 0;
                const isOut = p.currentStock <= 0;
                const effectiveQty = inCartQty > 0 ? inCartQty : 1;
                const { price: displayPrice, isAutoWholesale } =
                  resolveUnitPriceForQty(p, effectiveQty, priceTier);
                const isWholesaleApplied =
                  p.wholesalePrice !== null &&
                  (priceTier === "WHOLESALE" || isAutoWholesale);

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => addProductToCart(p, false)}
                    className={`relative text-left p-3.5 rounded-2xl border transition-all active:scale-[0.98] flex flex-col justify-between min-h-28 ${
                      isOut
                        ? "bg-[#121521] border-[#22273B] opacity-50 cursor-not-allowed"
                        : inCartQty > 0
                          ? "bg-[#1D2236] border-rose-500 shadow-md shadow-rose-950/30"
                          : "bg-[#171B2B] hover:bg-[#1D2338] border-[#2C334D] hover:border-rose-500/45"
                    }`}
                  >
                    {inCartQty > 0 && (
                      <span className="absolute -top-2 -right-2 h-6 min-w-6 px-1.5 rounded-full bg-rose-600 text-white font-mono text-xs font-bold flex items-center justify-center shadow-lg">
                        ×{inCartQty}
                      </span>
                    )}

                    <div className="space-y-1">
                      <p className="font-bold text-xs sm:text-sm text-white line-clamp-2 leading-snug">
                        {p.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                        {p.categoryName && (
                          <span className="truncate max-w-22.5">
                            {p.categoryName}
                          </span>
                        )}
                        {p.barcode && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-sky-300/80">
                            <ScanBarcode className="w-2.5 h-2.5" />
                            {p.barcode.slice(-4)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 mt-2 border-t border-[#252B42] flex items-end justify-between gap-1">
                      <div className="min-w-0">
                        <p
                          className={`font-mono text-xs sm:text-sm font-bold truncate ${
                            isWholesaleApplied ? "text-sky-300" : "text-white"
                          }`}
                        >
                          {formatMMK(displayPrice)}
                        </p>
                        {isWholesaleApplied ? (
                          <span className="text-[9px] text-sky-400 inline-flex items-center gap-0.5">
                            <Tag className="w-2.5 h-2.5" />{" "}
                            {isAutoWholesale ? "Auto WS" : "WS"}
                          </span>
                        ) : p.wholesalePrice !== null && p.wholesaleMinQty ? (
                          <span className="text-[9px] font-mono text-slate-400 block truncate">
                            {p.wholesaleMinQty}+: {formatMMK(p.wholesalePrice)}
                          </span>
                        ) : null}
                      </div>

                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${
                          isOut
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-[#0E111B] text-emerald-300"
                        }`}
                      >
                        {isOut ? t.outOfStock : `${p.currentStock} ${p.unit}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Desktop Sticky Cart & Checkout Panel */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-6">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#252B42]">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-rose-400" />
                <h2 className="font-bold text-sm text-white">
                  {t.currentVoucher} ({totalUnits})
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs text-slate-400 hover:text-rose-300"
                >
                  {t.clear}
                </button>
              )}
            </div>

            {checkoutFormContent}
          </div>
        </div>
      </div>

      {/* MOBILE: Sticky Bottom Cart Bar */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-18 inset-x-3 z-20">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 text-white shadow-2xl shadow-rose-950/80 border border-rose-400/30 flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 font-mono text-xs font-bold">
                {totalUnits}
              </span>
              <span className="text-xs sm:text-sm font-semibold">
                {t.viewCartCheckout}
              </span>
            </div>
            <span className="font-mono text-sm font-bold">
              {formatMMK(grandTotal)} →
            </span>
          </button>
        </div>
      )}

      {/* MOBILE: Checkout Bottom Drawer */}
      <BottomDrawer
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title={`${t.posCheckout} (${totalUnits} ${t.itemsLabel})`}
        subtitle={t.posCheckoutSubtitle}
      >
        {checkoutFormContent}
      </BottomDrawer>

      {/* Parked / Held Carts Drawer */}
      <BottomDrawer
        open={parkedDrawerOpen}
        onClose={() => setParkedDrawerOpen(false)}
        title={
          isMy
            ? `ခဏဆိုင်းထားသော ဘောင်ချာများ (${parkedCarts.length})`
            : `Held Vouchers (${parkedCarts.length})`
        }
        subtitle={
          isMy
            ? "ပြန်ဖွင့်မည့် ဘောင်ချာကို ရွေးချယ်ပါ (လက်ရှိ Cart ရှိနေပါက အလိုအလျောက် ဆိုင်းထားပေးပါမည်)"
            : "Tap Resume to restore a held cart (any active cart will be held automatically)"
        }
      >
        <div className="space-y-3">
          {parkedCarts.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              {isMy
                ? "ခဏဆိုင်းထားသော ဘောင်ချာ မရှိပါ။"
                : "No parked carts right now."}
            </p>
          ) : (
            parkedCarts.map((pc) => {
              const pcQty = pc.items.reduce((s, i) => s + i.quantity, 0);
              const pcSub = pc.items.reduce(
                (s, i) => s + i.quantity * i.unitPrice,
                0,
              );
              const pcTotal = Math.max(
                0,
                pcSub -
                  (Number(pc.discount) || 0) +
                  (Number(pc.deliveryFee) || 0),
              );

              return (
                <div
                  key={pc.id}
                  className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate">
                        {pc.label}
                      </p>
                      <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-amber-400" />
                          {pc.parkedAt}
                        </span>
                        <span>•</span>
                        <span>
                          {pcQty} {t.itemsLabel}
                        </span>
                        <span>•</span>
                        <span className="font-mono font-semibold text-emerald-300">
                          {formatMMK(pcTotal)}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteParkedCart(pc.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400 truncate">
                    {pc.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleResumeParkedCart(pc)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/45 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {isMy ? "ဤဘောင်ချာ ပြန်ဖွင့်မည်" : "Resume Voucher"}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </BottomDrawer>

      {/* Camera Barcode Scanner Modal */}
      <CameraBarcodeScanner
        open={scannerOpen}
        onDetected={handleBarcodeMatch}
        onClose={() => setScannerOpen(false)}
      />

      {/* Instant Receipt Voucher Modal */}
      <ReceiptVoucherModal
        order={lastCompletedVoucher}
        shopInfo={shopInfo}
        onClose={() => setLastCompletedVoucher(null)}
      />
    </div>
  );
}