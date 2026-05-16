import { PrismaClient, UserRole, ProductUnit } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Clean existing data
  await prisma.expense.deleteMany();
  await prisma.supplierDebt.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.inventoryBatch.deleteMany();
  await prisma.productPrice.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash("password123", 12);

  // Create users
  const owner = await prisma.user.create({
    data: { name: "Pemilik Toko", email: "owner@tokosayur.id", password, role: "OWNER", phone: "081234567890" },
  });

  const cashier = await prisma.user.create({
    data: { name: "Kasir 1", email: "kasir@tokosayur.id", password, role: "CASHIER", phone: "081234567891" },
  });

  const staff = await prisma.user.create({
    data: { name: "Staff Gudang", email: "staff@tokosayur.id", password, role: "STAFF", phone: "081234567892" },
  });

  const customer = await prisma.user.create({
    data: { name: "Budi Santoso", email: "budi@email.com", password, role: "CUSTOMER", phone: "081234567893", address: "Jl. Melati No. 5, Jakarta" },
  });

  console.log("✅ Users created");

  // Create suppliers
  const supplier1 = await prisma.supplier.create({
    data: { name: "UD Sumber Rejeki", phone: "081111111111", address: "Pasar Induk Kramat Jati" },
  });
  const supplier2 = await prisma.supplier.create({
    data: { name: "CV Tani Makmur", phone: "082222222222", address: "Pasar Induk Cipinang" },
  });

  console.log("✅ Suppliers created");

  // Create products with prices and inventory
  const productsData = [
    { name: "Bayam Hijau", unit: ProductUnit.KG, price: 8000, purchasePrice: 5000, stock: 25, image: "bayam" },
    { name: "Kangkung", unit: ProductUnit.KG, price: 6000, purchasePrice: 3500, stock: 30, image: "kangkung" },
    { name: "Sawi Putih", unit: ProductUnit.KG, price: 10000, purchasePrice: 6000, stock: 20, image: "sawi-putih" },
    { name: "Wortel", unit: ProductUnit.KG, price: 12000, purchasePrice: 8000, stock: 18, image: "wortel" },
    { name: "Kentang", unit: ProductUnit.KG, price: 16000, purchasePrice: 11000, stock: 22, image: "kentang" },
    { name: "Tomat", unit: ProductUnit.KG, price: 9000, purchasePrice: 5500, stock: 15, image: "tomat" },
    { name: "Bawang Merah", unit: ProductUnit.KG, price: 35000, purchasePrice: 28000, stock: 12, image: "bawang-merah" },
    { name: "Bawang Putih", unit: ProductUnit.KG, price: 30000, purchasePrice: 24000, stock: 10, image: "bawang-putih" },
    { name: "Cabai Merah", unit: ProductUnit.KG, price: 45000, purchasePrice: 35000, stock: 8, image: "cabai-merah" },
    { name: "Cabai Rawit", unit: ProductUnit.KG, price: 50000, purchasePrice: 40000, stock: 5, image: "cabai-rawit" },
    { name: "Timun", unit: ProductUnit.KG, price: 7000, purchasePrice: 4000, stock: 16, image: "timun" },
    { name: "Terong", unit: ProductUnit.KG, price: 8000, purchasePrice: 5000, stock: 14, image: "terong" },
    { name: "Buncis", unit: ProductUnit.KG, price: 11000, purchasePrice: 7000, stock: 10, image: "buncis" },
    { name: "Kol / Kubis", unit: ProductUnit.PCS, price: 8000, purchasePrice: 5000, stock: 20, image: "kol" },
    { name: "Brokoli", unit: ProductUnit.PCS, price: 12000, purchasePrice: 8000, stock: 8, image: "brokoli" },
    { name: "Jagung Manis", unit: ProductUnit.PCS, price: 5000, purchasePrice: 3000, stock: 35, image: "jagung" },
    { name: "Tahu Putih", unit: ProductUnit.PCS, price: 500, purchasePrice: 300, stock: 100, image: "tahu" },
    { name: "Tempe", unit: ProductUnit.PCS, price: 5000, purchasePrice: 3500, stock: 40, image: "tempe" },
    { name: "Telur Ayam", unit: ProductUnit.KG, price: 28000, purchasePrice: 24000, stock: 25, image: "telur" },
    { name: "Beras Premium", unit: ProductUnit.KG, price: 14500, purchasePrice: 12500, stock: 50, image: "beras" },
    { name: "Minyak Goreng 1L", unit: ProductUnit.PCS, price: 18000, purchasePrice: 15500, stock: 30, image: "minyak" },
    { name: "Gula Pasir", unit: ProductUnit.KG, price: 16000, purchasePrice: 14000, stock: 20, image: "gula" },
    { name: "Daun Bawang", unit: ProductUnit.ONS, price: 3000, purchasePrice: 1500, stock: 8, image: "daun-bawang" },
    { name: "Seledri", unit: ProductUnit.ONS, price: 3000, purchasePrice: 1500, stock: 6, image: "seledri" },
    { name: "Jahe", unit: ProductUnit.ONS, price: 5000, purchasePrice: 3000, stock: 5, image: "jahe" },
    { name: "Kunyit", unit: ProductUnit.ONS, price: 4000, purchasePrice: 2500, stock: 4, image: "kunyit" },
    { name: "Lengkuas", unit: ProductUnit.ONS, price: 4000, purchasePrice: 2500, stock: 3, image: "lengkuas" },
    { name: "Jeruk Nipis", unit: ProductUnit.ONS, price: 8000, purchasePrice: 5000, stock: 6, image: "jeruk-nipis" },
    { name: "Pisang", unit: ProductUnit.KG, price: 12000, purchasePrice: 8000, stock: 10, image: "pisang" },
    { name: "Pepaya", unit: ProductUnit.KG, price: 8000, purchasePrice: 5000, stock: 8, image: "pepaya" },
  ];

  for (const p of productsData) {
    const product = await prisma.product.create({
      data: { name: p.name, unit: p.unit, image: p.image },
    });

    await prisma.productPrice.create({
      data: { productId: product.id, price: p.price, purchasePrice: p.purchasePrice },
    });

    // Create inventory batch
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + Math.floor(Math.random() * 10) + 3); // 3-13 days

    await prisma.inventoryBatch.create({
      data: {
        productId: product.id,
        quantity: p.stock,
        unit: p.unit,
        purchasePrice: p.purchasePrice,
        supplierId: Math.random() > 0.5 ? supplier1.id : supplier2.id,
        expiryDate: expiry,
      },
    });
  }

  console.log(`✅ ${productsData.length} products created with prices and inventory`);

  // Create supplier debts
  await prisma.supplierDebt.create({
    data: {
      supplierId: supplier1.id,
      amount: 1500000,
      description: "Pembelian sayur mingguan - April",
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.supplierDebt.create({
    data: {
      supplierId: supplier2.id,
      amount: 2000000,
      description: "Pembelian beras dan minyak",
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      paidAmount: 500000,
    },
  });

  console.log("✅ Supplier debts created");

  // Create sample expenses
  const expenseCategories = ["Operasional", "Transport", "Listrik", "Air", "Sewa", "Lainnya"];
  for (const cat of expenseCategories) {
    await prisma.expense.create({
      data: {
        category: cat,
        description: `Biaya ${cat.toLowerCase()} bulan ini`,
        amount: Math.floor(Math.random() * 500000) + 100000,
        expenseDate: new Date(Date.now() - Math.floor(Math.random() * 15) * 24 * 60 * 60 * 1000),
        createdBy: owner.id,
      },
    });
  }

  console.log("✅ Sample expenses created");
  console.log("\n🎉 Seed complete!");
  console.log("\n📋 Demo accounts:");
  console.log("  Owner:    owner@tokosayur.id / password123");
  console.log("  Cashier:  kasir@tokosayur.id / password123");
  console.log("  Staff:    staff@tokosayur.id / password123");
  console.log("  Customer: budi@email.com / password123");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
