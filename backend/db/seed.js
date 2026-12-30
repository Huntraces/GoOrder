import prisma from './index.js';
import { randomBytes, pbkdf2Sync } from 'crypto';
import bcrypt from 'bcryptjs';

// ─── helpers ────────────────────────────────────────────────────────────────
const hashPassword = (password) =>
  bcrypt.hashSync(password, 10);

const generateSalt = () => randomBytes(16).toString('hex');

// ─── legacy demo slug (kept for backward-compat) ────────────────────────────
const DEMO_SLUG = 'goorder-demo';

// ─── main account slug ──────────────────────────────────────────────────────
const ADMIN_SLUG = 'goorder-restaurant';
const ADMIN_EMAIL = 'admin@goorder.in';
const ADMIN_PASSWORD = 'founderin';

// ─────────────────────────────────────────────────────────────────────────────
export async function seedDatabase() {
  await seedLegacyDemo();
  await seedAdminAccount();
  await seedBillingPlans();
}

// ─────────────────────────────────────────────────────────────────────────────
// Legacy demo (unchanged – only created if missing)
// ─────────────────────────────────────────────────────────────────────────────
async function seedLegacyDemo() {
  const existing = await prisma.restaurant.findUnique({ where: { slug: DEMO_SLUG } });
  if (existing) return;

  console.log('🌱 Seeding legacy demo restaurant data...');

  await prisma.restaurant.create({
    data: {
      slug: DEMO_SLUG,
      name: 'GOORDER Demo',
      category: 'Premium Fine Dining',
      taxRate: 5,
      serviceCharge: 20,
      currency: '₹',
      upiId: 'demo@goorder',
      mobile: '+91 9876543210',
    },
  });

  await prisma.user.create({
    data: {
      email: 'demo@goorder.in',
      salt: 'demo-salt',
      passwordHash: 'demo-hash',
      name: 'Demo Admin',
      restaurantSlug: DEMO_SLUG,
    },
  });

  for (let i = 1; i <= 8; i++) {
    await prisma.table.create({
      data: {
        tableNumber: `table-${i}`,
        name: `Table ${i}`,
        restaurantSlug: DEMO_SLUG,
      },
    });
  }

  const menuItems = [
    { name: 'Truffle Fries',    description: 'Crispy fries tossed in truffle oil and parmesan.',           price: 290, category: 'Starters',  isVeg: true,  rating: 4.8, reviews: 124, image: 'https://images.unsplash.com/photo-1534080564583-6be75777b70a?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Garlic Wings',     description: 'Chicken wings glazed in spicy garlic sauce.',                price: 350, category: 'Starters',  isVeg: false, rating: 4.5, reviews: 89,  image: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Margherita Pizza', description: 'Classic wood-fired pizza with fresh basil and mozzarella.', price: 550, category: 'Mains',     isVeg: true,  rating: 4.9, reviews: 256, image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Grilled Salmon',   description: 'Norwegian salmon with asparagus and lemon butter sauce.',   price: 890, category: 'Mains',     isVeg: false, rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1485921325833-c519f76c4927?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Tiramisu',         description: 'Coffee-flavored Italian dessert with mascarpone.',           price: 320, category: 'Desserts', isVeg: true,  rating: 4.9, reviews: 67,  image: 'https://images.unsplash.com/photo-1571115177098-24ec42ed204d?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Masala Chai',      description: 'Traditional Indian spiced milk tea.',                        price: 80,  category: 'Beverages',isVeg: true,  rating: 4.6, reviews: 45,  image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=400&h=300' },
    { name: 'Virgin Mojito',    description: 'Refreshing drink with mint, lime, and soda.',               price: 180, category: 'Beverages',isVeg: true,  rating: 4.4, reviews: 31,  image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=400&h=300' },
  ];

  await prisma.menuItem.createMany({
    data: menuItems.map((item) => ({ ...item, restaurantSlug: DEMO_SLUG })),
  });

  console.log('✅ Legacy demo data seeded.');
}

// ─────────────────────────────────────────────────────────────────────────────
// admin@goorder.in — full-featured test account
// ─────────────────────────────────────────────────────────────────────────────
async function seedAdminAccount() {
  const salt = generateSalt();
  const passwordHash = hashPassword(ADMIN_PASSWORD);

  // Always sync admin user password hash with bcrypt
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {
      passwordHash,
    },
    create: {
      email: ADMIN_EMAIL,
      salt,
      passwordHash,
      name: 'Admin User',
      restaurantSlug: ADMIN_SLUG,
    },
  });

  try {
    var existing = await prisma.restaurant.findUnique({ where: { slug: ADMIN_SLUG } });
  } catch (_) {
    existing = null;
  }
  if (existing) {
    console.log('ℹ️  Admin account already seeded – updated password hash.');
    return;
  }

  console.log('🌱 Seeding admin@goorder.in test account...');

  // ── 1. Restaurant ──────────────────────────────────────────────────────────
  try {
    await prisma.restaurant.create({
      data: {
        slug: ADMIN_SLUG,
        name: 'Spice Lounge',
        category: 'Multi-Cuisine Fine Dining',
        taxRate: 5,
        serviceCharge: 10,
        currency: '₹',
        isDemoMode: false,
        isOpen: true,
        upiId: 'spicelounge@pay',
        mobile: '+91 9876543210',
      },
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      console.log('ℹ️  Restaurant slug already exists – continuing.');
    } else {
      throw err;
    }
  }

  // ── 3. Tables (16 tables in a nice layout) ─────────────────────────────────
  const tableLayouts = [
    // Row 1 — 4 square tables
    { tableNumber: 'table-1',  name: 'Table 1',  x: 50,  y: 50,  width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-2',  name: 'Table 2',  x: 180, y: 50,  width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-3',  name: 'Table 3',  x: 310, y: 50,  width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-4',  name: 'Table 4',  x: 440, y: 50,  width: 80, height: 80, shape: 'rectangle' },
    // Row 2 — 4 square tables
    { tableNumber: 'table-5',  name: 'Table 5',  x: 50,  y: 180, width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-6',  name: 'Table 6',  x: 180, y: 180, width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-7',  name: 'Table 7',  x: 310, y: 180, width: 80, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-8',  name: 'Table 8',  x: 440, y: 180, width: 80, height: 80, shape: 'rectangle' },
    // Row 3 — 4 round tables (circle)
    { tableNumber: 'table-9',  name: 'Table 9',  x: 75,  y: 310, width: 80, height: 80, shape: 'circle'    },
    { tableNumber: 'table-10', name: 'Table 10', x: 205, y: 310, width: 80, height: 80, shape: 'circle'    },
    { tableNumber: 'table-11', name: 'Table 11', x: 335, y: 310, width: 80, height: 80, shape: 'circle'    },
    { tableNumber: 'table-12', name: 'Table 12', x: 465, y: 310, width: 80, height: 80, shape: 'circle'    },
    // Row 4 — 2 large banquet tables + 2 single seats
    { tableNumber: 'table-13', name: 'VIP 1',    x: 50,  y: 440, width: 160, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-14', name: 'VIP 2',    x: 260, y: 440, width: 160, height: 80, shape: 'rectangle' },
    { tableNumber: 'table-15', name: 'Bar 1',    x: 470, y: 440, width: 60,  height: 60, shape: 'circle'    },
    { tableNumber: 'table-16', name: 'Bar 2',    x: 550, y: 440, width: 60,  height: 60, shape: 'circle'    },
  ];

  await prisma.table.createMany({
    data: tableLayouts.map(t => ({ ...t, restaurantSlug: ADMIN_SLUG })),
  });

  // ── 4. Menu items ──────────────────────────────────────────────────────────
  const menuItems = [
    // ── Starters ──
    {
      name: 'Crispy Paneer Tikka',
      description: 'Marinated cottage cheese cubes grilled in a tandoor, served with mint chutney.',
      price: 320, category: 'Starters', isVeg: true, rating: 4.8, reviews: 215,
      image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Chicken Seekh Kebab',
      description: 'Minced chicken with fresh herbs and spices, skewered and flame-grilled.',
      price: 380, category: 'Starters', isVeg: false, rating: 4.7, reviews: 189,
      image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Truffle Fries',
      description: 'Crispy golden fries tossed in white truffle oil and parmesan shavings.',
      price: 290, category: 'Starters', isVeg: true, rating: 4.9, reviews: 312,
      image: 'https://images.unsplash.com/photo-1534080564583-6be75777b70a?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Garlic Butter Mushrooms',
      description: 'Button mushrooms sautéed in garlic butter with fresh herbs and cream.',
      price: 270, category: 'Starters', isVeg: true, rating: 4.6, reviews: 98,
      image: 'https://images.unsplash.com/photo-1608500218889-b3e3fba2e969?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Garlic Wings',
      description: 'Crispy chicken wings tossed in house-made spicy garlic glaze.',
      price: 360, category: 'Starters', isVeg: false, rating: 4.5, reviews: 177,
      image: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Veg Spring Rolls',
      description: 'Crispy rolls filled with julienned vegetables and glass noodles, served with sweet chilli sauce.',
      price: 220, category: 'Starters', isVeg: true, rating: 4.3, reviews: 64,
      image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&q=80&w=400&h=300',
    },

    // ── Mains ──
    {
      name: 'Butter Chicken',
      description: 'Slow-cooked chicken in a rich tomato-butter-cream curry. A timeless classic.',
      price: 480, category: 'Mains', isVeg: false, rating: 4.9, reviews: 521,
      image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Dal Makhani',
      description: 'Black lentils and kidney beans slow-cooked overnight with butter and cream.',
      price: 350, category: 'Mains', isVeg: true, rating: 4.8, reviews: 402,
      image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Paneer Lababdar',
      description: 'Fresh cottage cheese in a spiced onion-tomato-cashew gravy.',
      price: 400, category: 'Mains', isVeg: true, rating: 4.7, reviews: 283,
      image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Grilled Salmon',
      description: 'Norwegian salmon fillet with asparagus, cherry tomatoes and lemon butter sauce.',
      price: 890, category: 'Mains', isVeg: false, rating: 4.7, reviews: 142,
      image: 'https://images.unsplash.com/photo-1485921325833-c519f76c4927?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Margherita Pizza',
      description: 'Classic Neapolitan pizza with San Marzano tomatoes, fresh mozzarella and basil.',
      price: 550, category: 'Mains', isVeg: true, rating: 4.9, reviews: 356,
      image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Pepperoni Pizza',
      description: 'Hand-stretched pizza loaded with premium pepperoni and aged mozzarella.',
      price: 620, category: 'Mains', isVeg: false, rating: 4.8, reviews: 291,
      image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Veg Biryani',
      description: 'Fragrant basmati rice layered with seasonal vegetables, caramelised onions and saffron.',
      price: 380, category: 'Mains', isVeg: true, rating: 4.6, reviews: 201,
      image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Chicken Biryani',
      description: 'Slow-dum cooked biryani with tender chicken, whole spices and golden fried onions.',
      price: 450, category: 'Mains', isVeg: false, rating: 4.9, reviews: 498,
      image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&q=80&w=400&h=300',
    },

    // ── Breads ──
    {
      name: 'Butter Naan',
      description: 'Soft leavened bread baked in a tandoor, generously brushed with salted butter.',
      price: 60, category: 'Breads', isVeg: true, rating: 4.7, reviews: 310,
      image: 'https://images.unsplash.com/photo-1615361200141-f45040f367be?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Garlic Naan',
      description: 'Fluffy tandoor bread topped with minced garlic and fresh coriander.',
      price: 80, category: 'Breads', isVeg: true, rating: 4.8, reviews: 265,
      image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Stuffed Paratha',
      description: 'Whole-wheat bread stuffed with spiced potato filling, served with butter and pickle.',
      price: 120, category: 'Breads', isVeg: true, rating: 4.5, reviews: 88,
      image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&q=80&w=400&h=300',
    },

    // ── Desserts ──
    {
      name: 'Gulab Jamun',
      description: 'Soft milk-solid dumplings soaked in cardamom rose syrup, served warm.',
      price: 180, category: 'Desserts', isVeg: true, rating: 4.8, reviews: 193,
      image: 'https://images.unsplash.com/photo-1601303516534-bf01dc6aca0e?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Tiramisu',
      description: 'Authentic Italian dessert with espresso-soaked savoiardi and mascarpone cream.',
      price: 320, category: 'Desserts', isVeg: true, rating: 4.9, reviews: 167,
      image: 'https://images.unsplash.com/photo-1571115177098-24ec42ed204d?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Chocolate Lava Cake',
      description: 'Warm molten chocolate cake with a gooey centre, served with vanilla ice cream.',
      price: 350, category: 'Desserts', isVeg: true, rating: 5.0, reviews: 224,
      image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Kulfi Falooda',
      description: 'Traditional Indian ice cream with rose syrup, basil seeds and vermicelli.',
      price: 200, category: 'Desserts', isVeg: true, rating: 4.7, reviews: 112,
      image: 'https://images.unsplash.com/photo-1488900128323-21503983a07e?auto=format&fit=crop&q=80&w=400&h=300',
    },

    // ── Beverages ──
    {
      name: 'Masala Chai',
      description: 'Freshly brewed Indian spiced milk tea with ginger, cardamom and cinnamon.',
      price: 80, category: 'Beverages', isVeg: true, rating: 4.6, reviews: 145,
      image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Virgin Mojito',
      description: 'Chilled mocktail with fresh mint, lime juice, sugar and sparkling water.',
      price: 180, category: 'Beverages', isVeg: true, rating: 4.4, reviews: 81,
      image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Mango Lassi',
      description: 'Thick blended yogurt drink with Alphonso mango pulp and a pinch of cardamom.',
      price: 160, category: 'Beverages', isVeg: true, rating: 4.8, reviews: 233,
      image: 'https://images.unsplash.com/photo-1553361371-9b22f78e8b1d?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Cold Coffee',
      description: 'Blended iced coffee with full-cream milk and caramel drizzle.',
      price: 200, category: 'Beverages', isVeg: true, rating: 4.5, reviews: 97,
      image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=400&h=300',
    },
    {
      name: 'Fresh Lime Soda',
      description: 'Zesty lime juice with soda water — sweet, salted or masala.',
      price: 120, category: 'Beverages', isVeg: true, rating: 4.4, reviews: 58,
      image: 'https://images.unsplash.com/photo-1582196016295-f8c8bd4b3a99?auto=format&fit=crop&q=80&w=400&h=300',
    },
  ];

  await prisma.menuItem.createMany({
    data: menuItems.map(item => ({ ...item, restaurantSlug: ADMIN_SLUG })),
  });

  // ── 5. Fetch inserted menu items to get their IDs ─────────────────────────
  const savedItems = await prisma.menuItem.findMany({ where: { restaurantSlug: ADMIN_SLUG } });
  const byName = Object.fromEntries(savedItems.map(i => [i.name, i]));

  // ── 6. Fetch tables to get their cuid IDs ─────────────────────────────────
  const savedTables = await prisma.table.findMany({ where: { restaurantSlug: ADMIN_SLUG } });
  const tableByNumber = Object.fromEntries(savedTables.map(t => [t.tableNumber, t]));

  // ── 7. Seed realistic orders in different statuses ────────────────────────
  const now = new Date();
  const minutesAgo = (m) => new Date(now.getTime() - m * 60_000);

  const ordersData = [
    // ── NEW / PENDING orders ──
    {
      tableNumber: 'table-1', customerName: 'Rahul Sharma', customerPhone: '9876543210',
      status: 'new', createdAt: minutesAgo(3),
      items: [
        { item: byName['Crispy Paneer Tikka'], qty: 2 },
        { item: byName['Butter Chicken'],      qty: 1 },
        { item: byName['Butter Naan'],         qty: 4 },
        { item: byName['Mango Lassi'],         qty: 2 },
      ],
    },
    {
      tableNumber: 'table-5', customerName: 'Priya Mehta', customerPhone: '9123456780',
      status: 'new', createdAt: minutesAgo(5),
      items: [
        { item: byName['Garlic Wings'],       qty: 1 },
        { item: byName['Pepperoni Pizza'],    qty: 1 },
        { item: byName['Cold Coffee'],        qty: 2 },
      ],
    },
    {
      tableNumber: 'table-9', customerName: 'Arjun Kapoor', customerPhone: '9988776655',
      status: 'new', createdAt: minutesAgo(1),
      items: [
        { item: byName['Chicken Biryani'],   qty: 2 },
        { item: byName['Dal Makhani'],       qty: 1 },
        { item: byName['Garlic Naan'],       qty: 3 },
        { item: byName['Masala Chai'],       qty: 2 },
      ],
    },

    // ── PREPARING orders ──
    {
      tableNumber: 'table-2', customerName: 'Sneha Patel', customerPhone: '8765432100',
      status: 'preparing', createdAt: minutesAgo(18),
      items: [
        { item: byName['Margherita Pizza'],      qty: 1 },
        { item: byName['Truffle Fries'],         qty: 1 },
        { item: byName['Chocolate Lava Cake'],   qty: 2 },
        { item: byName['Virgin Mojito'],         qty: 2 },
      ],
    },
    {
      tableNumber: 'table-6', customerName: 'Vikram Rao', customerPhone: '7654321098',
      status: 'preparing', createdAt: minutesAgo(22),
      items: [
        { item: byName['Grilled Salmon'],        qty: 2 },
        { item: byName['Garlic Butter Mushrooms'], qty: 1 },
        { item: byName['Fresh Lime Soda'],       qty: 2 },
      ],
    },
    {
      tableNumber: 'table-13', customerName: 'Ananya Singh', customerPhone: '8899001122',
      status: 'preparing', createdAt: minutesAgo(12),
      items: [
        { item: byName['Chicken Seekh Kebab'],  qty: 2 },
        { item: byName['Dal Makhani'],          qty: 2 },
        { item: byName['Paneer Lababdar'],      qty: 1 },
        { item: byName['Butter Naan'],          qty: 6 },
        { item: byName['Gulab Jamun'],          qty: 2 },
      ],
    },

    // ── READY orders ──
    {
      tableNumber: 'table-3', customerName: 'Rohit Kumar', customerPhone: '9001234567',
      status: 'ready', createdAt: minutesAgo(35),
      items: [
        { item: byName['Veg Biryani'],        qty: 2 },
        { item: byName['Kulfi Falooda'],      qty: 2 },
        { item: byName['Masala Chai'],        qty: 3 },
      ],
    },
    {
      tableNumber: 'table-10', customerName: 'Divya Nair', customerPhone: '9876012345',
      status: 'ready', createdAt: minutesAgo(28),
      items: [
        { item: byName['Paneer Lababdar'],    qty: 1 },
        { item: byName['Stuffed Paratha'],    qty: 2 },
        { item: byName['Tiramisu'],           qty: 2 },
        { item: byName['Mango Lassi'],        qty: 2 },
      ],
    },

    // ── COMPLETED / old orders for reports ──
    {
      tableNumber: 'table-4', customerName: 'Amit Joshi', customerPhone: '9823100234',
      status: 'completed', createdAt: minutesAgo(70),
      items: [
        { item: byName['Butter Chicken'],     qty: 2 },
        { item: byName['Dal Makhani'],        qty: 1 },
        { item: byName['Garlic Naan'],        qty: 4 },
        { item: byName['Gulab Jamun'],        qty: 2 },
        { item: byName['Masala Chai'],        qty: 2 },
      ],
    },
    {
      tableNumber: 'table-7', customerName: 'Kavya Reddy', customerPhone: '9700012345',
      status: 'completed', createdAt: minutesAgo(100),
      items: [
        { item: byName['Crispy Paneer Tikka'],  qty: 1 },
        { item: byName['Margherita Pizza'],     qty: 2 },
        { item: byName['Truffle Fries'],        qty: 2 },
        { item: byName['Cold Coffee'],          qty: 2 },
        { item: byName['Chocolate Lava Cake'],  qty: 2 },
      ],
    },
    {
      tableNumber: 'table-11', customerName: 'Suresh Bhat', customerPhone: '8001234987',
      status: 'completed', createdAt: minutesAgo(150),
      items: [
        { item: byName['Chicken Biryani'],     qty: 1 },
        { item: byName['Garlic Wings'],        qty: 2 },
        { item: byName['Virgin Mojito'],       qty: 2 },
        { item: byName['Tiramisu'],            qty: 1 },
      ],
    },
    {
      tableNumber: 'table-14', customerName: 'Meera Iyer', customerPhone: '9654000321',
      status: 'completed', createdAt: minutesAgo(180),
      items: [
        { item: byName['Grilled Salmon'],        qty: 2 },
        { item: byName['Paneer Lababdar'],       qty: 1 },
        { item: byName['Butter Naan'],           qty: 4 },
        { item: byName['Kulfi Falooda'],         qty: 2 },
        { item: byName['Mango Lassi'],           qty: 2 },
      ],
    },
    {
      tableNumber: 'table-8', customerName: 'Nikhil Verma', customerPhone: '9812567890',
      status: 'completed', createdAt: minutesAgo(240),
      items: [
        { item: byName['Veg Spring Rolls'],      qty: 2 },
        { item: byName['Chicken Seekh Kebab'],   qty: 1 },
        { item: byName['Dal Makhani'],           qty: 1 },
        { item: byName['Pepperoni Pizza'],       qty: 1 },
        { item: byName['Fresh Lime Soda'],       qty: 3 },
      ],
    },
  ];

  // Build and insert each order ───────────────────────────────────────────────
  for (const o of ordersData) {
    const table = tableByNumber[o.tableNumber];
    if (!table) continue;

    const subtotal = o.items.reduce((s, { item, qty }) => s + item.price * qty, 0);
    const taxAmt   = parseFloat(((subtotal * 5) / 100).toFixed(2));
    const svcAmt   = parseFloat((subtotal > 0 ? 10 : 0).toFixed(2));
    const total    = parseFloat((subtotal + taxAmt + svcAmt).toFixed(2));

    await prisma.order.create({
      data: {
        restaurantSlug: ADMIN_SLUG,
        tableId: table.id,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        subtotal,
        tax: taxAmt,
        serviceCharge: svcAmt,
        total,
        status: o.status,
        createdAt: o.createdAt,
        items: {
          create: o.items.map(({ item, qty }) => ({
            menuItemId: item.id,
            name: item.name,
            price: item.price,
            quantity: qty,
          })),
        },
      },
    });
  }

  // ── Seed Delivery Executives ──
  const existingExecs = await prisma.deliveryExecutive.findMany({ where: { restaurantSlug: ADMIN_SLUG } });
  if (existingExecs.length === 0) {
    await prisma.deliveryExecutive.createMany({
      data: [
        { name: 'Rahul Sharma', phone: '9876543210', email: 'rahul@goorder.in', status: 'available', restaurantSlug: ADMIN_SLUG, isActive: true },
        { name: 'Priya Patel', phone: '9876543211', email: 'priya@goorder.in', status: 'available', restaurantSlug: ADMIN_SLUG, isActive: true },
        { name: 'Amit Kumar', phone: '9876543212', email: 'amit@goorder.in', status: 'available', restaurantSlug: ADMIN_SLUG, isActive: true },
      ],
    });
    console.log(`   🚚 Delivery Executives: 3 seeded`);
  }

  // ── Subscription for admin ──
  const adminPlan = await prisma.billingPlan.findFirst({ where: { key: 'smartserve' } });
  if (adminPlan) {
    const existingSub = await prisma.subscription.findUnique({ where: { restaurantSlug: ADMIN_SLUG } });
    if (!existingSub) {
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
      await prisma.subscription.create({
        data: {
          restaurantSlug: ADMIN_SLUG,
          planId: adminPlan.id,
          status: 'ACTIVE',
          trialType: 'NONE',
          planType: 'SMARTSERVE',
          billingCycle: 'MONTHLY',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          autoRenew: true,
        },
      });
      await prisma.restaurantFingerprint.upsert({
        where: { restaurantSlug: ADMIN_SLUG },
        create: { restaurantSlug: ADMIN_SLUG, email: ADMIN_EMAIL, hasUsedFreeTrial: true, hasUsedPaidTrial: true },
        update: {},
      });
      console.log(`   📋 Subscription: SmartServe (active)`);
    }
  }

  // ── PlatformSettings defaults ──
  await prisma.platformSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });

  console.log(`✅ Admin account seeded successfully.`);
  console.log(`   📧 Email    : ${ADMIN_EMAIL}`);
  console.log(`   🔑 Password : ${ADMIN_PASSWORD}`);
  console.log(`   🏠 Restaurant: Spice Lounge (${ADMIN_SLUG})`);
  console.log(`   🪑 Tables   : 16`);
  console.log(`   🍽️  Menu     : ${menuItems.length} items`);
  console.log(`   📋 Orders   : ${ordersData.length} (new/preparing/ready/completed)`);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Seed Billing Plans
// ─────────────────────────────────────────────────────────────────────────────
async function seedBillingPlans() {
  const existing = await prisma.billingPlan.findFirst();
  if (existing) return;

  console.log('🌱 Seeding billing plans...');

  const plans = [
    {
      key: 'litebite',
      name: 'LiteBite',
      description: 'Perfect for small cafés and food stalls just starting out.',
      priceMonthly: 0,
      priceAnnual: 0,
      sortOrder: 0,
      features: [
        'Digital QR Menu',
        'Easy setup in minutes',
        'Instant updates anytime',
        'Basic reporting',
        'UPI Payments',
        'Credit / Debit Cards',
        'Digital Billing System',
        'Split Checks',
        'Floor Plan Management',
        'Table Management',
        'Sales Dashboard',
        'Staff Management',
        'Menu Item & Category Management',
        'Item Availability Control',
      ],
    },
    {
      key: 'smartserve',
      name: 'SmartServe',
      description: 'For restaurants that want full digital ordering and management.',
      priceMonthly: 999,
      priceAnnual: 9990,
      sortOrder: 1,
      features: [
        'Menu, items & categories',
        'Orders & KOT (Kitchen Order Tickets)',
        'Staff & customer management',
        'Payments & reports dashboard',
        'Thermal printer integration',
        'Digital QR Menu',
        'Easy setup in minutes',
        'UPI Payments',
        'Credit / Debit Cards',
        'Digital Billing System',
        'Split Checks',
        'Reopen Checks',
        'Auto-Numbering',
        'Close of Day Reporting',
        'Kitchen Display System (KDS)',
        'Floor Plan Management',
        'Seat Management',
        'Waiter Request System',
        'Order-Ready Texts',
        'Table Management',
        'Reservation System',
        'Sales Dashboard',
        'Real-Time Analytics',
        'Daily Sales Summary Email',
        'Reconciliation Report',
        'Menu Performance Reports',
        'Kitchen Performance Reports',
        'Custom Work Week',
        'Staff Management',
        'Team Sales & Activity Reports',
        'Shift Management',
        'Team Chat',
        'Customized Digital Receipts',
        'Customer Directory',
        'Coupons & Promotions',
        'Loyalty Rewards Program',
        'Multi-Venue Management',
        'New Hire Onboarding',
        'Chat Support',
        'Email Support',
        'Phone Support',
        'Advanced Modifiers',
        'Bulk Edit Menu Items',
        'Service Charges',
        'Instant Payouts',
        'Discounts & Refunds',
      ],
    },
    {
      key: 'dinepro',
      name: 'DinePro',
      description: 'Best for growing restaurants and multi-location businesses.',
      priceMonthly: 1999,
      priceAnnual: 19990,
      sortOrder: 2,
      features: [
        'All SmartServe features',
        'Reservations + table booking',
        'Waiter request system',
        'Exportable reports',
        'Payment gateway integrations',
        'Priority support',
      ],
    },
    {
      key: 'chainmaster',
      name: 'ChainMaster',
      description: 'Built for large restaurants, chains, and franchises.',
      priceMonthly: 4999,
      priceAnnual: 49990,
      sortOrder: 3,
      features: [
        'All DinePro features',
        'Multi-branch control panel',
        'Delivery executive management',
        'Expense tracking tools',
        'Theme settings & customer-facing display',
        'Dedicated success manager',
      ],
    },
  ];

  for (const plan of plans) {
    await prisma.billingPlan.create({
      data: {
        ...plan,
        features: JSON.stringify(plan.features),
      },
    });
  }

  console.log(`   ✅ ${plans.length} billing plans seeded.`);
}
