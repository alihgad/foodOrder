import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL,
});

async function main() {
  // Skip seeding if data already exists
  const existingGroup = await prisma.menuGroup.findFirst();
  if (existingGroup) {
    console.log("Database already has data, skipping seed.");
    return;
  }

  const password = await bcrypt.hash("password123", 10);

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { email: "alihgad2@gmail.com" },
    update: {},
    create: {
      email: "alihgad2@gmail.com",
      password,
      name: "Ali hassan",
      role: "ADMIN",
      company: "Al-yaqeen",
      gender: "male",
      isVerified: true,
    },
  });

  // Create test users
  await prisma.user.upsert({
    where: { email: "sara@example.com" },
    update: {},
    create: {
      email: "sara@example.com",
      password,
      name: "Sara Ahmed",
      age: 28,
      gender: "female",
      company: "FoodOrder",
      isVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "omar@example.com" },
    update: {},
    create: {
      email: "omar@example.com",
      password,
      name: "Omar Hassan",
      age: 32,
      gender: "male",
      company: "FoodOrder",
      isVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "layla@example.com" },
    update: {},
    create: {
      email: "layla@example.com",
      password,
      name: "Layla Noor",
      age: 26,
      gender: "female",
      company: "FoodOrder",
      isVerified: true,
    },
  });

  // Create a menu group
  const menuGroup = await prisma.menuGroup.create({
    data: {
      name: "Pizza Palace",
      description: "Our favorite pizza place",
      createdById: admin.id,
    },
  });

  // Add menu items to the group
  const items = [
    { name: "Margherita Pizza", price: 12.99, category: "Pizza", description: "Classic tomato and mozzarella" },
    { name: "Pepperoni Pizza", price: 14.99, category: "Pizza", description: "Loaded with pepperoni" },
    { name: "BBQ Chicken Pizza", price: 15.99, category: "Pizza", description: "BBQ sauce, chicken, red onion" },
    { name: "Caesar Salad", price: 8.99, category: "Sides", description: "Crisp romaine with caesar dressing" },
    { name: "Garlic Bread", price: 5.99, category: "Sides", description: "Toasted with garlic butter" },
    { name: "Coke", price: 2.49, category: "Drinks" },
    { name: "Sprite", price: 2.49, category: "Drinks" },
    { name: "Water", price: 1.49, category: "Drinks" },
  ];

  for (const item of items) {
    await prisma.menuItem.create({
      data: { groupId: menuGroup.id, ...item },
    });
  }

  // Create a sample session linked to the menu group
  const session = await prisma.foodSession.create({
    data: {
      title: "Friday Lunch",
      description: "Weekly team lunch order!",
      status: "ORDERING",
      createdById: admin.id,
      menuGroupId: menuGroup.id,
    },
  });

  // Create a poll
  await prisma.poll.create({
    data: {
      sessionId: session.id,
      question: "Where should we order from?",
      options: {
        create: [
          { name: "Pizza Palace" },
          { name: "Burger House" },
          { name: "Sushi Express" },
          { name: "Taco Fiesta" },
        ],
      },
    },
  });

  console.log("Seeded successfully!");
  console.log(`\nAdmin login:  alihgad2@gmail.com / password123`);
  console.log(`Test users:   sara@example.com / password123`);
  console.log(`              omar@example.com / password123`);
  console.log(`              layla@example.com / password123`);
  console.log(`\nMenu group:   ${menuGroup.name} (${items.length} items)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
