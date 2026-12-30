import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function clearRegistrations() {
  if (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== undefined) {
    console.error('This script can only run in development mode (NODE_ENV=development or unset).');
    process.exit(1);
  }

  console.log('Clearing all user registration data...\n');

  const steps = [
    { name: 'Deliveries',      action: () => prisma.delivery.deleteMany() },
    { name: 'DeliveryExecutives', action: () => prisma.deliveryExecutive.deleteMany() },
    { name: 'OrderItems',      action: () => prisma.orderItem.deleteMany() },
    { name: 'Orders',          action: () => prisma.order.deleteMany() },
    { name: 'MenuItems',       action: () => prisma.menuItem.deleteMany() },
    { name: 'Tables',          action: () => prisma.table.deleteMany() },
    { name: 'PlatformInvoices', action: () => prisma.platformInvoice.deleteMany() },
    { name: 'ReminderLogs',     action: () => prisma.reminderLog.deleteMany() },
    { name: 'SubscriptionEvents', action: () => prisma.subscriptionEvent.deleteMany() },
    { name: 'Invoices',         action: () => prisma.invoice.deleteMany() },
    { name: 'PaymentTransactions', action: () => prisma.paymentTransaction.deleteMany() },
    { name: 'Subscriptions',    action: () => prisma.subscription.deleteMany() },
    { name: 'PlatformSubscriptions', action: () => prisma.platformSubscription.deleteMany() },
    { name: 'RestaurantFingerprints', action: () => prisma.restaurantFingerprint.deleteMany() },
    { name: 'Users',            action: () => prisma.user.deleteMany() },
    { name: 'Restaurants',      action: () => prisma.restaurant.deleteMany() },
  ];

  for (const step of steps) {
    try {
      const result = await step.action();
      console.log(`  ✓ ${step.name}: ${result.count} deleted`);
    } catch (err) {
      console.error(`  ✗ ${step.name}: ${err.message}`);
    }
  }

  console.log('\nDone. You can now register a new account.');
}

clearRegistrations()
  .catch((err) => {
    console.error('Script failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
