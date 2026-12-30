import { forwardRef } from 'react';
import { useApp } from '../context/AppContext';

// Thermal printer optimized styling (58mm / 80mm equivalent)
const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

const ReceiptPrinter = forwardRef(({ order }, ref) => {
  const { restaurant, tables } = useApp();

  if (!order) return null;

  const isDelivery = order.orderType === 'delivery';
  const tableName = isDelivery ? '🚚 Delivery' : tables?.find(t => t.id === order.tableId)?.name || order.tableId || '-';

  return (
    <div ref={ref} className="bg-white text-black p-4 w-[300px] mx-auto text-xs" style={SANS}>
      {/* Header */}
      <div className="text-center mb-4 border-b border-black pb-4 border-dashed">
        <h1 style={SERIF} className="text-2xl font-bold uppercase">{restaurant?.name}</h1>
        <p className="mt-1 font-semibold uppercase">{restaurant?.category}</p>
        <p className="mt-2 text-[10px]">Date: {new Date(order.timestamp).toLocaleString()}</p>
        <p className="text-[10px]">Order ID: {order.id}</p>
        <p className="text-[10px] font-bold">{isDelivery ? 'Type: Delivery' : `Table: ${tableName}`}</p>
      </div>

      {/* Customer Info */}
      {(order.customerName || order.customerPhone) && (
        <div className="mb-3 p-2 text-[10px]" style={{ background: '#f5f5f5', borderRadius: 6 }}>
          <div className="flex justify-between">
            <span><strong>Name:</strong> {order.customerName || '-'}</span>
            <span><strong>Phone:</strong> {order.customerPhone || '-'}</span>
          </div>
          {isDelivery && order.deliveryAddress && (
            <div className="mt-1 pt-1" style={{ borderTop: '1px dashed #ccc' }}>
              <span><strong>Address:</strong> {order.deliveryAddress}</span>
              {order.deliveryInstructions && <span className="block"><strong>Note:</strong> {order.deliveryInstructions}</span>}
            </div>
          )}
        </div>
      )}

      {/* Items */}
      <div className="mb-4">
        <div className="flex justify-between font-bold border-b border-black pb-1 mb-2">
          <span className="w-8">Qty</span>
          <span className="flex-1">Item</span>
          <span className="w-16 text-right">Amount</span>
        </div>
        
        {order.items.map((item, idx) => (
          <div key={idx} className="flex justify-between mb-1">
            <span className="w-8">{item.quantity}</span>
            <span className="flex-1 pr-2">{item.name}</span>
            <span className="w-16 text-right">
              {restaurant?.currency || '₹'}{(item.price * item.quantity).toFixed(2)}
            </span>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="border-t border-black pt-2 border-dashed space-y-1">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{restaurant?.currency || '₹'}{order.subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Tax ({restaurant?.taxRate || 0}%)</span>
          <span>{restaurant?.currency || '₹'}{order.tax.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Service Charge</span>
          <span>{restaurant?.currency || '₹'}{order.serviceCharge.toFixed(2)}</span>
        </div>
        {isDelivery && (
          <div className="flex justify-between">
            <span>Delivery Fee</span>
            <span>{restaurant?.currency || '₹'}{(order.deliveryFee || 0).toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-sm mt-2 pt-2 border-t border-black">
          <span>Total</span>
          <span>{restaurant?.currency || '₹'}{order.total.toFixed(2)}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center mt-8 pt-4 border-t border-black border-dashed">
        <p className="font-bold">Thank You For Dining With Us!</p>
        <p className="text-[10px] mt-2">Powered by GOORDER</p>
      </div>
    </div>
  );
});

ReceiptPrinter.displayName = 'ReceiptPrinter';

export default ReceiptPrinter;
