import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

function shiftDaysISO(baseISO: string, deltaDays: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

type DemoProductSeed = {
  name: string;
  category: string;
  barcode: string;
  unit: string;
  cost: number;
  sell: number;
  wholesale: number;
  wholesaleMinQty: number;
  qty: number;
  minStock: number;
  expiryOffsetDays?: number; // positive days from today
};

type DemoShopPreset = {
  shopTitle: string;
  shopPhone: string;
  shopAddress: string;
  suppliers: { name: string; phone: string; note: string }[];
  customers: { name: string; phone: string; note?: string }[];
  products: DemoProductSeed[];
};

const DEMO_SHOP_PRESETS: DemoShopPreset[] = [
  {
    shopTitle: "Velvet Rose Cosmetics",
    shopPhone: "09-777888999",
    shopAddress: "Hledan Center, Yangon",
    suppliers: [
      {
        name: "Korea Beauty Wholesale",
        phone: "09-444555666",
        note: "Seoul direct import (KPay / Cash)",
      },
      {
        name: "Yangon Cosmetic Hub",
        phone: "09-450112233",
        note: "Local distributor — 7 days credit",
      },
      {
        name: "Thai Glow Trading",
        phone: "09-798223344",
        note: "Body care & lip tints",
      },
    ],
    customers: [
      {
        name: "Ma Su Myat (VIP)",
        phone: "09-222333444",
        note: "Wholesale buyer",
      },
      { name: "Daw Thidar Win", phone: "09-250445566", note: "Hledan regular" },
      { name: "Hnin Wai Lwin", phone: "09-789112200", note: "Online delivery" },
      {
        name: "May Thu Aung (Reseller)",
        phone: "09-965334455",
        note: "Mandalay express",
      },
      { name: "Aye Chan Moe", phone: "09-421778899" },
      { name: "Walk-in Customer", phone: "" },
    ],
    products: [
      {
        name: "COSRX Snail Mucin 96 Essence 100ml",
        category: "Skincare",
        barcode: "8809416470009",
        unit: "bottle",
        cost: 24000,
        sell: 32000,
        wholesale: 29000,
        wholesaleMinQty: 3,
        qty: 28,
        minStock: 5,
        expiryOffsetDays: 320,
      },
      {
        name: "Beauty of Joseon Relief Sun SPF50+",
        category: "Sunscreen",
        barcode: "8809738312537",
        unit: "tube",
        cost: 18000,
        sell: 25000,
        wholesale: 22500,
        wholesaleMinQty: 5,
        qty: 32,
        minStock: 6,
        expiryOffsetDays: 280,
      },
      {
        name: "Laneige Lip Sleeping Mask Berry 20g",
        category: "Lip Care",
        barcode: "8809685819516",
        unit: "jar",
        cost: 21000,
        sell: 28500,
        wholesale: 25500,
        wholesaleMinQty: 4,
        qty: 18,
        minStock: 5,
      },
      {
        name: "Anua Heartleaf 77% Soothing Toner 250ml",
        category: "Skincare",
        barcode: "8809640732515",
        unit: "bottle",
        cost: 22000,
        sell: 30000,
        wholesale: 27000,
        wholesaleMinQty: 3,
        qty: 22,
        minStock: 5,
      },
      {
        name: "SKIN1004 Madagascar Centella Ampoule",
        category: "Skincare",
        barcode: "8809576261141",
        unit: "bottle",
        cost: 23500,
        sell: 31500,
        wholesale: 28500,
        wholesaleMinQty: 3,
        qty: 6, // Will become Low Stock after sales
        minStock: 5,
      },
      {
        name: "Rom&nd Juicy Lasting Tint #06 Figfig",
        category: "Lip Care",
        barcode: "8809625241063",
        unit: "pcs",
        cost: 13500,
        sell: 18500,
        wholesale: 16500,
        wholesaleMinQty: 6,
        qty: 35,
        minStock: 8,
      },
      {
        name: "Rom&nd Zero Velvet Tint #02 Joyful",
        category: "Lip Care",
        barcode: "8809625242022",
        unit: "pcs",
        cost: 13000,
        sell: 18000,
        wholesale: 16000,
        wholesaleMinQty: 6,
        qty: 5, // Low stock
        minStock: 6,
      },
      {
        name: "Maybelline Fit Me Matte Foundation #128",
        category: "Makeup",
        barcode: "6902395722120",
        unit: "bottle",
        cost: 19500,
        sell: 26000,
        wholesale: 23500,
        wholesaleMinQty: 4,
        qty: 16,
        minStock: 4,
      },
      {
        name: "3CE Mood Recipe Face Blush Rose Beige",
        category: "Makeup",
        barcode: "8809523681121",
        unit: "box",
        cost: 25000,
        sell: 34000,
        wholesale: 31000,
        wholesaleMinQty: 3,
        qty: 12,
        minStock: 3,
      },
      {
        name: "CeraVe Foaming Facial Cleanser 236ml",
        category: "Skincare",
        barcode: "3337875597357",
        unit: "bottle",
        cost: 27000,
        sell: 36000,
        wholesale: 33000,
        wholesaleMinQty: 3,
        qty: 15,
        minStock: 4,
      },
      {
        name: "NIVEA Extra Bright C&E Vitamin Lotion 320ml",
        category: "Body Care",
        barcode: "8850029032412",
        unit: "bottle",
        cost: 11500,
        sell: 15500,
        wholesale: 13800,
        wholesaleMinQty: 6,
        qty: 30,
        minStock: 8,
      },
      {
        name: "Vaseline Healthy Bright Gluta-Hya Dewy",
        category: "Body Care",
        barcode: "8851932425612",
        unit: "tube",
        cost: 12000,
        sell: 16500,
        wholesale: 14500,
        wholesaleMinQty: 6,
        qty: 24,
        minStock: 6,
      },
      {
        name: "Biore UV Aqua Rich Watery Essence SPF50+",
        category: "Sunscreen",
        barcode: "4901301413246",
        unit: "tube",
        cost: 16500,
        sell: 22500,
        wholesale: 20000,
        wholesaleMinQty: 5,
        qty: 14,
        minStock: 5,
        expiryOffsetDays: 22, // Expiring soon alert!
      },
      {
        name: "Peripera Ink Airy Velvet #08 Pretty Orange",
        category: "Lip Care",
        barcode: "8809612854085",
        unit: "pcs",
        cost: 10500,
        sell: 15000,
        wholesale: 13200,
        wholesaleMinQty: 6,
        qty: 4, // Low stock
        minStock: 5,
        expiryOffsetDays: 14, // Expiring soon alert!
      },
      {
        name: "Mediheal Tea Tree Essential Mask (Box 10)",
        category: "Skincare",
        barcode: "8809615058015",
        unit: "box",
        cost: 15000,
        sell: 21000,
        wholesale: 18500,
        wholesaleMinQty: 4,
        qty: 20,
        minStock: 4,
      },
    ],
  },
  {
    shopTitle: "Aura Glow Skincare",
    shopPhone: "09-555666777",
    shopAddress: "Junction City, Yangon",
    suppliers: [
      {
        name: "Bangkok Cosmetic Supply",
        phone: "09-333444555",
        note: "Thai & Japanese skincare",
      },
      {
        name: "Seoul Direct Myanmar",
        phone: "09-770889900",
        note: "K-Beauty official stockist",
      },
      {
        name: "Mandalay Beauty Mart",
        phone: "09-971223311",
        note: "Wholesale makeup lots",
      },
    ],
    customers: [
      { name: "Daw Khin Thandar", phone: "09-111222333", note: "VIP member" },
      { name: "Su Wai Phyo", phone: "09-442118899", note: "Credit allowed" },
      {
        name: "Nang Kham Hom",
        phone: "09-765001122",
        note: "Taunggyi reseller",
      },
      { name: "Ei Mon Kyaw", phone: "09-951224466" },
      { name: "Khin Yadana", phone: "09-456778811" },
      { name: "Walk-in Customer", phone: "" },
    ],
    products: [
      {
        name: "Innisfree Green Tea Seed Serum 80ml",
        category: "Skincare",
        barcode: "8809652891015",
        unit: "bottle",
        cost: 26000,
        sell: 35000,
        wholesale: 32000,
        wholesaleMinQty: 3,
        qty: 20,
        minStock: 5,
      },
      {
        name: "Hada Labo Gokujyun Hydrating Lotion",
        category: "Skincare",
        barcode: "4987241155729",
        unit: "bottle",
        cost: 19000,
        sell: 26000,
        wholesale: 23500,
        wholesaleMinQty: 4,
        qty: 26,
        minStock: 5,
      },
      {
        name: "Anessa Perfect UV Sunscreen Milk 60ml",
        category: "Sunscreen",
        barcode: "4909978147129",
        unit: "bottle",
        cost: 34000,
        sell: 45000,
        wholesale: 41000,
        wholesaleMinQty: 3,
        qty: 14,
        minStock: 4,
      },
      {
        name: "Some By Mi AHA BHA PHA 30 Days Toner",
        category: "Skincare",
        barcode: "8809647390015",
        unit: "bottle",
        cost: 17500,
        sell: 24000,
        wholesale: 21500,
        wholesaleMinQty: 4,
        qty: 5, // Low stock
        minStock: 5,
      },
      {
        name: "The Ordinary Niacinamide 10% + Zinc 1%",
        category: "Skincare",
        barcode: "769915190311",
        unit: "bottle",
        cost: 15000,
        sell: 21000,
        wholesale: 18500,
        wholesaleMinQty: 5,
        qty: 28,
        minStock: 6,
      },
      {
        name: "Etude Fixing Tint #05 Midnight Mauve",
        category: "Lip Care",
        barcode: "8809707271055",
        unit: "pcs",
        cost: 13500,
        sell: 18500,
        wholesale: 16500,
        wholesaleMinQty: 6,
        qty: 24,
        minStock: 6,
      },
      {
        name: "Dior Addict Lip Glow #001 Pink",
        category: "Lip Care",
        barcode: "3348901552011",
        unit: "pcs",
        cost: 68000,
        sell: 85000,
        wholesale: 79000,
        wholesaleMinQty: 2,
        qty: 8,
        minStock: 3,
      },
      {
        name: "Clio Kill Cover Mesh Glow Cushion #03",
        category: "Makeup",
        barcode: "8809815334039",
        unit: "box",
        cost: 32000,
        sell: 43000,
        wholesale: 39000,
        wholesaleMinQty: 3,
        qty: 12,
        minStock: 3,
      },
      {
        name: "Canmake Marshmallow Finish Powder MO",
        category: "Makeup",
        barcode: "4901008304564",
        unit: "box",
        cost: 18500,
        sell: 25000,
        wholesale: 22500,
        wholesaleMinQty: 4,
        qty: 4, // Low stock
        minStock: 5,
        expiryOffsetDays: 18, // Expiring soon!
      },
      {
        name: "Cetaphil Gentle Skin Cleanser 500ml",
        category: "Skincare",
        barcode: "3499320013420",
        unit: "bottle",
        cost: 29000,
        sell: 38000,
        wholesale: 35000,
        wholesaleMinQty: 3,
        qty: 16,
        minStock: 4,
      },
      {
        name: "Eucerin Spotless Brightening Body Lotion",
        category: "Body Care",
        barcode: "4005800289125",
        unit: "bottle",
        cost: 24000,
        sell: 32000,
        wholesale: 29000,
        wholesaleMinQty: 3,
        qty: 18,
        minStock: 4,
      },
      {
        name: "Mistine Aqua Base Ultra Sun Cream",
        category: "Sunscreen",
        barcode: "8859178701234",
        unit: "tube",
        cost: 11000,
        sell: 15500,
        wholesale: 13500,
        wholesaleMinQty: 6,
        qty: 25,
        minStock: 6,
        expiryOffsetDays: 25, // Expiring soon!
      },
      {
        name: "Round Lab Birch Juice Moisturizing Sun",
        category: "Sunscreen",
        barcode: "8809657112450",
        unit: "tube",
        cost: 20000,
        sell: 27500,
        wholesale: 24500,
        wholesaleMinQty: 4,
        qty: 15,
        minStock: 4,
      },
      {
        name: "Torriden DIVE-IN Hyaluronic Acid Serum",
        category: "Skincare",
        barcode: "8809784600015",
        unit: "bottle",
        cost: 21500,
        sell: 29500,
        wholesale: 26500,
        wholesaleMinQty: 4,
        qty: 3, // Low stock
        minStock: 5,
      },
      {
        name: "Bath & Body Works Japanese Cherry Mist",
        category: "Body Care",
        barcode: "0667555123456",
        unit: "bottle",
        cost: 28000,
        sell: 38000,
        wholesale: 34500,
        wholesaleMinQty: 3,
        qty: 12,
        minStock: 3,
      },
    ],
  },
];

const DEMO_BILLING_NOTE = "Demo Trial Account";

export async function deleteShopUsersSafely(userIds: string[]) {
  if (userIds.length === 0) return;

  await prisma.$transaction([
    // 1. Sales Return items & headers first
    prisma.salesReturnItem.deleteMany({
      where: { salesReturn: { userId: { in: userIds } } },
    }),
    prisma.salesReturn.deleteMany({
      where: { userId: { in: userIds } },
    }),

    // 2. Payments & Order items (before Orders and Products because Product has onDelete: Restrict)
    prisma.customerPayment.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.supplierPayment.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.orderItem.deleteMany({
      where: { order: { userId: { in: userIds } } },
    }),
    prisma.order.deleteMany({ where: { userId: { in: userIds } } }),

    // 3. Stock, Expenses, Cashbook & Daily Closings
    prisma.stockIn.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.stockAdjustment.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.expense.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.cashbookEntry.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.dailyClosing.deleteMany({ where: { userId: { in: userIds } } }),

    // 4. Master records
    prisma.product.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.productCategory.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.customer.deleteMany({ where: { userId: { in: userIds } } }),
    prisma.supplier.deleteMany({ where: { userId: { in: userIds } } }),

    // 5. Subscription payments, announcements & finally User accounts
    prisma.subscriptionPayment.deleteMany({
      where: { userId: { in: userIds } },
    }),
    prisma.systemAnnouncement.deleteMany({
      where: { targetUserId: { in: userIds } },
    }),
    prisma.user.deleteMany({ where: { id: { in: userIds } } }),
  ]);
}

export async function purgeExistingDemoShops() {
  const demoNames = DEMO_SHOP_PRESETS.map((p) => `${p.shopTitle} (Demo)`);

  const existingDemos = await prisma.user.findMany({
    where: {
      role: "USER",
      OR: [
        { billingNote: DEMO_BILLING_NOTE },
        { name: { in: demoNames } },
        { username: { startsWith: "demo" } },
      ],
    },
    select: { id: true, username: true },
  });

  if (existingDemos.length === 0) {
    return { deletedCount: 0, deletedUsernames: [] as string[] };
  }

  await deleteShopUsersSafely(existingDemos.map((u) => u.id));

  return {
    deletedCount: existingDemos.length,
    deletedUsernames: existingDemos.map((u) => u.username),
  };
}

export async function seedDemoShopAccounts(params: {
  todayISO: string;
  expiryISO: string;
  count?: number;
}) {
  const purged = await purgeExistingDemoShops();

  const count = Math.min(params.count ?? 2, DEMO_SHOP_PRESETS.length);
  const passwordHash = await bcrypt.hash("1234", 10);

  // Ensure standard global categories exist
  const requiredCategories = [
    "Skincare",
    "Makeup",
    "Sunscreen",
    "Lip Care",
    "Body Care",
  ];
  const categoryMap = new Map<string, string>();

  for (const catName of requiredCategories) {
    let cat = await prisma.productCategory.findFirst({
      where: { userId: null, name: catName },
    });
    if (!cat) {
      cat = await prisma.productCategory.create({
        data: { userId: null, name: catName, isActive: true },
      });
    }
    categoryMap.set(catName, cat.id);
  }

  const createdShops: { name: string; username: string }[] = [];

  for (let i = 0; i < count; i++) {
    const preset = DEMO_SHOP_PRESETS[i];
    const suffix = Math.floor(100 + Math.random() * 900);
    const demoUsername = `demo${suffix}`;
    const demoName = `${preset.shopTitle} (Demo)`;

    const demoUser = await prisma.user.create({
      data: {
        name: demoName,
        username: demoUsername,
        passwordHash,
        role: "USER",
        isActive: true,
        monthlyFee: 30000,
        paidAmount: 30000,
        subscriptionEndsAt: params.expiryISO,
        billingNote: DEMO_BILLING_NOTE,
        shopPhone: preset.shopPhone,
        shopAddress: preset.shopAddress,
        receiptFooter: "ဝယ်ယူအားပေးမှုကို အထူးကျေးဇူးတင်ပါသည်။",
      },
    });

    // 1. Create Suppliers
    const createdSuppliers = [];
    for (const sup of preset.suppliers) {
      const s = await prisma.supplier.create({
        data: {
          userId: demoUser.id,
          name: sup.name,
          phone: sup.phone,
          note: sup.note,
        },
      });
      createdSuppliers.push(s);
    }

    // 2. Create Customers
    const createdCustomers = [];
    for (const cust of preset.customers) {
      const c = await prisma.customer.create({
        data: {
          userId: demoUser.id,
          name: cust.name,
          phone: cust.phone || null,
          note: cust.note ?? null,
        },
      });
      createdCustomers.push(c);
    }

    // 3. Create 15 Products + Initial Stock-Ins across Suppliers
    const stockInDate = shiftDaysISO(params.todayISO, -12);
    const createdProducts: {
      id: string;
      defaultCostPrice: number;
      defaultSellPrice: number;
      wholesalePrice: number | null;
    }[] = [];
    const supplierTotals = new Map<string, number>();

    for (let idx = 0; idx < preset.products.length; idx++) {
      const sp = preset.products[idx];
      const supplier = createdSuppliers[idx % createdSuppliers.length];
      const expiryDate = sp.expiryOffsetDays
        ? shiftDaysISO(params.todayISO, sp.expiryOffsetDays)
        : null;

      const prod = await prisma.product.create({
        data: {
          userId: demoUser.id,
          categoryId: categoryMap.get(sp.category) ?? null,
          name: sp.name,
          barcode: sp.barcode,
          unit: sp.unit,
          defaultCostPrice: sp.cost,
          defaultSellPrice: sp.sell,
          wholesalePrice: sp.wholesale,
          wholesaleMinQty: sp.wholesaleMinQty,
          expiryDate,
          minStock: sp.minStock,
        },
      });

      const totalCost = sp.qty * sp.cost;
      await prisma.stockIn.create({
        data: {
          userId: demoUser.id,
          productId: prod.id,
          supplierId: supplier.id,
          quantity: sp.qty,
          unitCost: sp.cost,
          totalCost,
          date: stockInDate,
          note: "Opening stock purchase",
        },
      });

      supplierTotals.set(
        supplier.id,
        (supplierTotals.get(supplier.id) ?? 0) + totalCost,
      );
      createdProducts.push(prod);
    }

    // 4. Cashbook: Owner Capital In + Transfer + Drawing (so Wallets look realistic)
    await prisma.cashbookEntry.createMany({
      data: [
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -13),
          type: "CAPITAL_IN",
          toMethod: "CASH",
          amount: 1500000,
          note: "ဆိုင်ဖွင့် ကနဦး အရင်းအနှီး (Cash)",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -13),
          type: "CAPITAL_IN",
          toMethod: "KPAY",
          amount: 2000000,
          note: "ဆိုင်ဖွင့် ကနဦး အရင်းအနှီး (KPay)",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -3),
          type: "TRANSFER",
          fromMethod: "KPAY",
          toMethod: "CASH",
          amount: 150000,
          note: "KPay မှ ငွေသားထုတ်ယူခြင်း",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -2),
          type: "OWNER_DRAWING",
          fromMethod: "CASH",
          amount: 50000,
          note: "ဆိုင်ရှင် ကိုယ်ပိုင်ထုတ်ယူငွေ",
        },
      ],
    });

    // 5. Supplier Partial Payments (leaves realistic Payable balances)
    const sup0Total = supplierTotals.get(createdSuppliers[0].id) ?? 0;
    const sup1Total = supplierTotals.get(createdSuppliers[1].id) ?? 0;
    const sup2Total = supplierTotals.get(createdSuppliers[2].id) ?? 0;

    await prisma.supplierPayment.createMany({
      data: [
        {
          userId: demoUser.id,
          supplierId: createdSuppliers[0].id,
          date: shiftDaysISO(params.todayISO, -11),
          amount: Math.round((sup0Total * 0.7) / 1000) * 1000,
          paymentMethod: "KPAY",
          note: "70% invoice payment via KPay",
        },
        {
          userId: demoUser.id,
          supplierId: createdSuppliers[1].id,
          date: shiftDaysISO(params.todayISO, -8),
          amount: Math.round((sup1Total * 0.5) / 1000) * 1000,
          paymentMethod: "CASH",
          note: "Half payment in cash",
        },
        {
          userId: demoUser.id,
          supplierId: createdSuppliers[2].id,
          date: shiftDaysISO(params.todayISO, -5),
          amount: sup2Total,
          paymentMethod: "KPAY",
          note: "Paid in full",
        },
      ],
    });

    // 6. Create 12 Realistic Sales Orders across Today and Past 10 Days
    const orderTemplates: {
      dayOffset: number;
      custIdx: number;
      items: { prodIdx: number; qty: number; useWholesale?: boolean }[];
      discount: number;
      deliveryFee: number;
      payMode: "PAID" | "PARTIAL" | "UNPAID";
      method: "CASH" | "KPAY" | "WAVEPAY" | "AYAPAY";
      note: string;
    }[] = [
      {
        dayOffset: 0,
        custIdx: 0,
        items: [
          { prodIdx: 0, qty: 3, useWholesale: true },
          { prodIdx: 1, qty: 2 },
        ],
        discount: 2000,
        deliveryFee: 0,
        payMode: "PAID",
        method: "KPAY",
        note: "VIP wholesale pickup",
      },
      {
        dayOffset: 0,
        custIdx: 5,
        items: [
          { prodIdx: 5, qty: 2 },
          { prodIdx: 2, qty: 1 },
        ],
        discount: 0,
        deliveryFee: 0,
        payMode: "PAID",
        method: "CASH",
        note: "Walk-in counter sale",
      },
      {
        dayOffset: 0,
        custIdx: 2,
        items: [
          { prodIdx: 7, qty: 1 },
          { prodIdx: 10, qty: 2 },
        ],
        discount: 0,
        deliveryFee: 3000,
        payMode: "PARTIAL",
        method: "WAVEPAY",
        note: "Delivery to Sanchaung",
      },
      {
        dayOffset: -1,
        custIdx: 1,
        items: [
          { prodIdx: 3, qty: 2 },
          { prodIdx: 9, qty: 1 },
        ],
        discount: 1000,
        deliveryFee: 0,
        payMode: "PAID",
        method: "AYAPAY",
        note: "Regular customer",
      },
      {
        dayOffset: -1,
        custIdx: 3,
        items: [
          { prodIdx: 1, qty: 5, useWholesale: true },
          { prodIdx: 11, qty: 2 },
        ],
        discount: 0,
        deliveryFee: 4000,
        payMode: "UNPAID",
        method: "KPAY",
        note: "Express bus credit order",
      },
      {
        dayOffset: -2,
        custIdx: 4,
        items: [
          { prodIdx: 8, qty: 1 },
          { prodIdx: 14, qty: 2 },
        ],
        discount: 0,
        deliveryFee: 2500,
        payMode: "PAID",
        method: "KPAY",
        note: "Online order",
      },
      {
        dayOffset: -3,
        custIdx: 5,
        items: [
          { prodIdx: 4, qty: 2 }, // Pushes product #4 into Low Stock
          { prodIdx: 12, qty: 1 },
        ],
        discount: 0,
        deliveryFee: 0,
        payMode: "PAID",
        method: "CASH",
        note: "Counter sale",
      },
      {
        dayOffset: -4,
        custIdx: 0,
        items: [
          { prodIdx: 5, qty: 6, useWholesale: true },
          { prodIdx: 10, qty: 3 },
        ],
        discount: 3000,
        deliveryFee: 0,
        payMode: "PARTIAL",
        method: "KPAY",
        note: "Reseller batch #2",
      },
      {
        dayOffset: -5,
        custIdx: 1,
        items: [
          { prodIdx: 0, qty: 1 },
          { prodIdx: 13, qty: 1 },
        ],
        discount: 0,
        deliveryFee: 0,
        payMode: "PAID",
        method: "CASH",
        note: "In-store purchase",
      },
      {
        dayOffset: -6,
        custIdx: 2,
        items: [
          { prodIdx: 2, qty: 2 },
          { prodIdx: 6, qty: 1 },
        ],
        discount: 0,
        deliveryFee: 3000,
        payMode: "PAID",
        method: "WAVEPAY",
        note: "Gift set delivery",
      },
      {
        dayOffset: -8,
        custIdx: 3,
        items: [
          { prodIdx: 9, qty: 2 },
          { prodIdx: 11, qty: 2 },
        ],
        discount: 2000,
        deliveryFee: 3500,
        payMode: "PAID",
        method: "KPAY",
        note: "Mandalay shipment",
      },
      {
        dayOffset: -10,
        custIdx: 4,
        items: [
          { prodIdx: 7, qty: 1 },
          { prodIdx: 14, qty: 1 },
        ],
        discount: 0,
        deliveryFee: 0,
        payMode: "PAID",
        method: "CASH",
        note: "Opening week sale",
      },
    ];

    for (const tpl of orderTemplates) {
      const oDate = shiftDaysISO(params.todayISO, tpl.dayOffset);
      const customer = createdCustomers[tpl.custIdx];

      const lineItems = tpl.items.map((it) => {
        const prod = createdProducts[it.prodIdx];
        const unitPrice =
          it.useWholesale && prod.wholesalePrice !== null
            ? prod.wholesalePrice
            : prod.defaultSellPrice;
        return {
          productId: prod.id,
          quantity: it.qty,
          unitCost: prod.defaultCostPrice,
          unitPrice,
          total: it.qty * unitPrice,
        };
      });

      const subtotal = lineItems.reduce((s, li) => s + li.total, 0);
      const totalAmount = Math.max(
        0,
        subtotal - tpl.discount + tpl.deliveryFee,
      );
      const paidAmount =
        tpl.payMode === "PAID"
          ? totalAmount
          : tpl.payMode === "PARTIAL"
            ? Math.round((totalAmount * 0.5) / 1000) * 1000
            : 0;

      const order = await prisma.order.create({
        data: {
          userId: demoUser.id,
          customerId: customer.id,
          orderDate: oDate,
          subtotal,
          discount: tpl.discount,
          deliveryFee: tpl.deliveryFee,
          totalAmount,
          paidAmount,
          status: tpl.payMode,
          paymentMethod: paidAmount > 0 ? tpl.method : null,
          paidDate: paidAmount > 0 ? oDate : null,
          note: tpl.note,
          items: { create: lineItems },
        },
      });

      if (paidAmount > 0) {
        await prisma.customerPayment.create({
          data: {
            userId: demoUser.id,
            customerId: customer.id,
            orderId: order.id,
            date: oDate,
            amount: paidAmount,
            paymentMethod: tpl.method,
            note:
              tpl.payMode === "PAID"
                ? "Paid in full on sale"
                : "Partial payment on sale",
          },
        });
      }
    }

    // 7. Operating Expenses (5 realistic entries)
    await prisma.expense.createMany({
      data: [
        {
          userId: demoUser.id,
          date: params.todayISO,
          title: "ထုပ်ပိုးပစ္စည်းနှင့် ဘူးခွံများ",
          amount: 12000,
          paymentMethod: "CASH",
          note: "Bubble wrap & paper bags",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -2),
          title: "Facebook / TikTok ကြော်ငြာခ",
          amount: 35000,
          paymentMethod: "KPAY",
          note: "Weekly boost",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -4),
          title: "ပစ္စည်းပို့ဆောင်ခ",
          amount: 8500,
          paymentMethod: "WAVEPAY",
          note: "Express gate delivery",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -6),
          title: "ဆိုင်မီတာခ / ရေဖိုး / အင်တာနက်",
          amount: 28000,
          paymentMethod: "KPAY",
          note: "Monthly fiber Wi-Fi",
        },
        {
          userId: demoUser.id,
          date: shiftDaysISO(params.todayISO, -9),
          title: "ဝန်ထမ်းလစာ / ကော်မရှင်",
          amount: 45000,
          paymentMethod: "CASH",
          note: "Part-time helper bonus",
        },
      ],
    });

    // 8. Stock Adjustments (Damaged + Tester so Reports & Movements show them)
    await prisma.stockAdjustment.createMany({
      data: [
        {
          userId: demoUser.id,
          productId: createdProducts[5].id,
          date: shiftDaysISO(params.todayISO, -4),
          quantity: -1,
          reason: "INTERNAL_USE",
          note: "Counter tester sample",
        },
        {
          userId: demoUser.id,
          productId: createdProducts[10].id,
          date: shiftDaysISO(params.todayISO, -2),
          quantity: -1,
          reason: "DAMAGED",
          note: "Pump broken during transit",
        },
      ],
    });

    createdShops.push({ name: demoName, username: demoUsername });
  }

  return {
    shops: createdShops,
    defaultPassword: "1234",
    replacedCount: purged.deletedCount,
  };
}
