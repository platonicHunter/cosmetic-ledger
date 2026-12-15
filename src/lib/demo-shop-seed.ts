import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const DEMO_SHOP_PRESETS = [
  {
    shopTitle: "Velvet Rose Cosmetics",
    shopPhone: "09-777888999",
    shopAddress: "Hledan Center, Yangon",
    supplier: { name: "Korea Beauty Wholesale", phone: "09-444555666" },
    customer: { name: "Ma Su Myat (VIP)", phone: "09-222333444" },
    products: [
      {
        name: "COSRX Snail Mucin Essence",
        cost: 24000,
        sell: 32000,
        wholesale: 29000,
        wholesaleMinQty: 3,
        qty: 20,
      },
      {
        name: "Beauty of Joseon Sunscreen",
        cost: 18000,
        sell: 25000,
        wholesale: 22500,
        wholesaleMinQty: 5,
        qty: 25,
      },
      {
        name: "Laneige Lip Sleeping Mask",
        cost: 21000,
        sell: 28000,
        wholesale: 25500,
        wholesaleMinQty: 4,
        qty: 15,
      },
    ],
  },
  {
    shopTitle: "Aura Glow Skincare",
    shopPhone: "09-555666777",
    shopAddress: "Junction City, Yangon",
    supplier: { name: "Bangkok Cosmetic Supply", phone: "09-333444555" },
    customer: { name: "Daw Khin Thandar", phone: "09-111222333" },
    products: [
      {
        name: "Anua Heartleaf Toner 250ml",
        cost: 22000,
        sell: 30000,
        wholesale: 27000,
        wholesaleMinQty: 3,
        qty: 18,
      },
      {
        name: "Rom&nd Juicy Lasting Tint",
        cost: 13500,
        sell: 18500,
        wholesale: 16500,
        wholesaleMinQty: 6,
        qty: 30,
      },
      {
        name: "Innisfree Green Tea Serum",
        cost: 26000,
        sell: 35000,
        wholesale: 32000,
        wholesaleMinQty: 3,
        qty: 14,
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

  let skincareCategory = await prisma.productCategory.findFirst({
    where: { userId: null, name: "Skincare" },
  });

  if (!skincareCategory) {
    skincareCategory = await prisma.productCategory.create({
      data: { userId: null, name: "Skincare", isActive: true },
    });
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
        paidAmount: 0,
        subscriptionEndsAt: params.expiryISO,
        billingNote: DEMO_BILLING_NOTE,
        shopPhone: preset.shopPhone,
        shopAddress: preset.shopAddress,
        receiptFooter: "Demo Voucher — Thank you for visiting!",
      },
    });

    const supplier = await prisma.supplier.create({
      data: {
        userId: demoUser.id,
        name: preset.supplier.name,
        phone: preset.supplier.phone,
      },
    });

    const customer = await prisma.customer.create({
      data: {
        userId: demoUser.id,
        name: preset.customer.name,
        phone: preset.customer.phone,
      },
    });

    const createdProducts = [];
    for (const sp of preset.products) {
      const prod = await prisma.product.create({
        data: {
          userId: demoUser.id,
          categoryId: skincareCategory.id,
          name: sp.name,
          unit: "pcs",
          defaultCostPrice: sp.cost,
          defaultSellPrice: sp.sell,
          wholesalePrice: sp.wholesale,
          wholesaleMinQty: sp.wholesaleMinQty,
          minStock: 5,
        },
      });
      await prisma.stockIn.create({
        data: {
          userId: demoUser.id,
          productId: prod.id,
          supplierId: supplier.id,
          quantity: sp.qty,
          unitCost: sp.cost,
          totalCost: sp.qty * sp.cost,
          date: params.todayISO,
          note: "Demo initial stock",
        },
      });
      createdProducts.push(prod);
    }

    const p1 = createdProducts[0];
    const p2 = createdProducts[1];
    const subtotal = p1.defaultSellPrice + p2.defaultSellPrice;

    const order = await prisma.order.create({
      data: {
        userId: demoUser.id,
        customerId: customer.id,
        orderDate: params.todayISO,
        subtotal,
        discount: 0,
        totalAmount: subtotal,
        paidAmount: subtotal,
        paymentMethod: "KPAY",
        status: "PAID",
        paidDate: params.todayISO,
        note: `Demo sale #${suffix}`,
        items: {
          create: [
            {
              productId: p1.id,
              quantity: 1,
              unitCost: p1.defaultCostPrice,
              unitPrice: p1.defaultSellPrice,
              total: p1.defaultSellPrice,
            },
            {
              productId: p2.id,
              quantity: 1,
              unitCost: p2.defaultCostPrice,
              unitPrice: p2.defaultSellPrice,
              total: p2.defaultSellPrice,
            },
          ],
        },
      },
    });

    await prisma.customerPayment.create({
      data: {
        userId: demoUser.id,
        customerId: customer.id,
        orderId: order.id,
        amount: subtotal,
        paymentMethod: "KPAY",
        date: params.todayISO,
        note: "Demo KPay sale",
      },
    });

    createdShops.push({ name: demoName, username: demoUsername });
  }

  return {
    shops: createdShops,
    defaultPassword: "1234",
    replacedCount: purged.deletedCount,
  };
}
