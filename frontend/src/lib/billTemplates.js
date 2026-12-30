const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export const TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'Dark elegant theme with gold accents',
    preview: 'bg-[#1a1a2e]',
    accent: '#ffd700',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Clean white design with thin borders',
    preview: 'bg-white',
    accent: '#333',
  },
  {
    id: 'thermal',
    name: 'Thermal',
    description: 'Compact 58mm receipt style',
    preview: 'bg-white',
    accent: '#000',
  },
  {
    id: 'premium',
    name: 'Premium',
    description: 'Gold & black luxury layout',
    preview: 'bg-[#0d0d0d]',
    accent: '#d4a843',
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Colorful brand-focused design',
    preview: 'bg-white',
    accent: '#ff5e00',
  },
];

function renderLogo(restaurant) {
  if (!restaurant.logo) return '';
  return `<img src="${restaurant.logo}" alt="${restaurant.name}" style="max-height:50px;max-width:180px;display:block;margin:0 auto 8px;object-fit:contain;" />`;
}

const GOORDER_FOOTER = '<p style="font-size:7px;margin:8px 0 0;color:#999;letter-spacing:1px;">Powered by <strong>GoOrder</strong></p>';

export function renderBillHTML(order, restaurant, tableName, pax, perPerson, shouldSplit) {
  const cur = restaurant.currency || '₹';
  const template = order.billTemplate || restaurant.billTemplate || 'classic';

  const templates = {
    classic: renderClassic,
    minimal: renderMinimal,
    thermal: renderThermal,
    premium: renderPremium,
    modern: renderModern,
  };

  const render = templates[template] || renderClassic;
  return render(order, restaurant, cur, tableName, pax, perPerson, shouldSplit);
}

function renderClassic(order, restaurant, cur, tableName, pax, perPerson, shouldSplit) {
  return `
    <div style="width:100%;max-width:420px;margin:0 auto;background:#1a1a2e;color:#fff;font-family:'DM Sans',sans-serif;border-radius:0;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#1a1a2e,#16213e);padding:32px 24px 20px;text-align:center;border-bottom:2px solid rgba(255,215,0,0.3);">
        ${renderLogo(restaurant)}
        <h1 style="font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:800;margin:0 0 4px;letter-spacing:1px;color:#ffd700;">${restaurant.name}</h1>
        <p style="font-size:10px;margin:0 0 12px;color:#888;letter-spacing:3px;text-transform:uppercase;">${restaurant.category || ''}</p>
        <div style="width:40px;height:2px;background:#ffd700;margin:0 auto 12px;border-radius:2px;"></div>
        <p style="font-size:9px;margin:0;color:#666;">${new Date(order.timestamp).toLocaleString()} · #${order.id}</p>
        <span style="display:inline-block;margin-top:8px;padding:3px 14px;border-radius:99px;font-size:9px;font-weight:700;background:rgba(255,215,0,0.12);color:#ffd700;letter-spacing:1px;text-transform:uppercase;">${tableName}</span>
      </div>
      <div style="padding:20px 24px;">
        ${renderCustomerInfo(order)}
        ${renderItemsTable(order, cur, '#ffd700', '#fff', '#2a2a4a', '#888')}
        ${renderTotals(order, cur, '#ffd700', '#888', '#2a2a4a')}
        ${shouldSplit ? renderSplitInfo(pax, perPerson, cur, '#888', '#ffd700') : ''}
        ${renderPayment(order, restaurant, cur)}
      </div>
      <div style="padding:16px 24px 24px;text-align:center;border-top:1px solid #2a2a4a;">
        <p style="font-size:10px;margin:0 0 2px;color:#888;">Thank You For Dining With Us!</p>
        ${GOORDER_FOOTER}
      </div>
    </div>`;
}

function renderMinimal(order, restaurant, cur, tableName, pax, perPerson, shouldSplit) {
  return `
    <div style="width:100%;max-width:420px;margin:0 auto;background:#fff;color:#333;font-family:'DM Sans',sans-serif;border-radius:0;overflow:hidden;border:1px solid #eee;">
      <div style="padding:28px 24px 16px;text-align:center;border-bottom:1px solid #f0f0f0;">
        ${renderLogo(restaurant)}
        <h1 style="font-family:'DM Sans',sans-serif;font-size:20px;font-weight:800;margin:0 0 2px;color:#111;letter-spacing:-0.3px;">${restaurant.name}</h1>
        <p style="font-size:10px;margin:0 0 8px;color:#999;">${restaurant.category || ''}</p>
        <p style="font-size:9px;margin:0;color:#bbb;">${new Date(order.timestamp).toLocaleString()}</p>
        <div style="margin-top:8px;display:flex;justify-content:center;gap:12px;">
          <span style="font-size:9px;color:#888;">#${order.id}</span>
          <span style="font-size:9px;font-weight:600;color:#333;">${tableName}</span>
        </div>
      </div>
      <div style="padding:16px 24px;">
        ${renderCustomerInfo(order, '#fafafa', '#333', '#888')}
        ${renderItemsTable(order, cur, '#111', '#333', '#f5f5f5', '#999')}
        <div style="border-top:1px solid #eee;margin:12px 0 0;padding-top:12px;">
          ${renderTotals(order, cur, '#111', '#999', '#f5f5f5')}
        </div>
        ${shouldSplit ? renderSplitInfo(pax, perPerson, cur, '#999', '#111') : ''}
        ${renderPayment(order, restaurant, cur, '#fafafa', '#333')}
      </div>
      <div style="padding:16px 24px 24px;text-align:center;border-top:1px solid #f0f0f0;">
        <p style="font-size:10px;margin:0 0 2px;color:#bbb;">Thank you · ${restaurant.name}</p>
        ${GOORDER_FOOTER}
      </div>
    </div>`;
}

function renderThermal(order, restaurant, cur, tableName, pax, perPerson, shouldSplit) {
  const dots = ''.padEnd(32, '·');
  return `
    <div style="width:100%;max-width:300px;margin:0 auto;background:#fff;color:#000;font-family:'Courier New',monospace;font-size:11px;padding:16px;">
      <div style="text-align:center;margin-bottom:12px;border-bottom:1px dashed #000;padding-bottom:12px;">
        ${renderLogo(restaurant)}
        <h1 style="font-family:'Courier New',monospace;font-size:16px;font-weight:800;margin:0 0 2px;text-transform:uppercase;letter-spacing:2px;">${restaurant.name}</h1>
        <p style="font-size:9px;margin:0 0 6px;text-transform:uppercase;">${restaurant.category || ''}</p>
        <p style="font-size:9px;margin:0;">${new Date(order.timestamp).toLocaleString()}</p>
        <p style="font-size:9px;margin:2px 0 0;">Order: ${order.id}</p>
        <p style="font-size:9px;font-weight:700;margin:4px 0 0;">${tableName}</p>
      </div>
      ${renderCustomerInfo(order, '#f5f5f5', '#000', '#666')}
      <div style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;font-weight:700;border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;font-size:10px;">
          <span style="width:24px;">Qty</span>
          <span style="flex:1;">Item</span>
          <span style="width:60px;text-align:right;">Amount</span>
        </div>
        ${order.items.map(item => `
          <div style="display:flex;justify-content:space-between;font-size:10px;padding:2px 0;">
            <span style="width:24px;">${item.quantity}</span>
            <span style="flex:1;">${item.name}</span>
            <span style="width:60px;text-align:right;">${cur}${(item.price * item.quantity).toFixed(2)}</span>
          </div>
        `).join('')}
      </div>
      <div style="border-top:1px dashed #000;padding-top:8px;">
        ${renderTotals(order, cur, '#000', '#666', '#f5f5f5')}
      </div>
      ${shouldSplit ? renderSplitInfo(pax, perPerson, cur, '#666', '#000') : ''}
      ${renderPayment(order, restaurant, cur, '#f5f5f5', '#000')}
      <div style="text-align:center;margin-top:16px;padding-top:12px;border-top:1px dashed #000;">
        <p style="font-size:9px;margin:0 0 2px;font-weight:700;">Thank You!</p>
        ${''.padEnd(32, '·')}
        ${GOORDER_FOOTER}
      </div>
    </div>`;
}

function renderPremium(order, restaurant, cur, tableName, pax, perPerson, shouldSplit) {
  return `
    <div style="width:100%;max-width:420px;margin:0 auto;background:#0d0d0d;color:#e0d5c0;font-family:'Cormorant Garamond',serif;border-radius:0;overflow:hidden;">
      <div style="padding:40px 28px 24px;text-align:center;border-bottom:1px solid rgba(212,168,67,0.25);background:linear-gradient(180deg,#0d0d0d,#1a1a1a);">
        <div style="width:50px;height:2px;background:#d4a843;margin:0 auto 16px;"></div>
        ${renderLogo(restaurant)}
        <h1 style="font-family:'Cormorant Garamond',serif;font-size:34px;font-weight:700;margin:0 0 4px;color:#d4a843;letter-spacing:3px;text-transform:uppercase;">${restaurant.name}</h1>
        <p style="font-size:11px;margin:0 0 16px;color:#666;letter-spacing:4px;text-transform:uppercase;">${restaurant.category || ''}</p>
        <div style="width:50px;height:1px;background:rgba(212,168,67,0.3);margin:0 auto 16px;"></div>
        <p style="font-size:10px;margin:0;color:#555;">${new Date(order.timestamp).toLocaleString()}</p>
        <p style="font-size:10px;margin:4px 0 0;color:#d4a843;letter-spacing:2px;">#${order.id}</p>
        <span style="display:inline-block;margin-top:12px;padding:4px 20px;border:1px solid rgba(212,168,67,0.3);font-size:10px;font-weight:600;color:#d4a843;letter-spacing:2px;text-transform:uppercase;">${tableName}</span>
      </div>
      <div style="padding:24px 28px;">
        ${renderCustomerInfo(order, '#1a1a1a', '#d4a843', '#666')}
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead>
            <tr style="border-bottom:1px solid rgba(212,168,67,0.2);">
              <th style="text-align:left;padding:8px 4px;font-size:9px;color:#666;font-weight:700;letter-spacing:2px;text-transform:uppercase;width:30px;">QTY</th>
              <th style="text-align:left;padding:8px 4px;font-size:9px;color:#666;font-weight:700;letter-spacing:2px;text-transform:uppercase;">ITEM</th>
              <th style="text-align:right;padding:8px 4px;font-size:9px;color:#666;font-weight:700;letter-spacing:2px;text-transform:uppercase;width:80px;">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map((item, i) => `
              <tr style="border-bottom:1px solid #1a1a1a;">
                <td style="padding:8px 4px;font-size:12px;font-weight:600;color:#d4a843;">${item.quantity}</td>
                <td style="padding:8px 4px;font-size:12px;color:#e0d5c0;">${item.name}</td>
                <td style="padding:8px 4px;font-size:12px;text-align:right;color:#e0d5c0;">${cur}${(item.price * item.quantity).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${renderTotals(order, cur, '#d4a843', '#666', '#1a1a1a')}
        ${shouldSplit ? renderSplitInfo(pax, perPerson, cur, '#666', '#d4a843') : ''}
        ${renderPayment(order, restaurant, cur, '#1a1a1a', '#d4a843')}
      </div>
      <div style="padding:20px 28px 32px;text-align:center;border-top:1px solid rgba(212,168,67,0.15);">
        <div style="width:30px;height:1px;background:rgba(212,168,67,0.3);margin:0 auto 12px;"></div>
        <p style="font-size:11px;margin:0 0 2px;color:#d4a843;letter-spacing:2px;font-style:italic;">Bon Appétit</p>
        ${GOORDER_FOOTER}
      </div>
    </div>`;
}

function renderModern(order, restaurant, cur, tableName, pax, perPerson, shouldSplit) {
  return `
    <div style="width:100%;max-width:420px;margin:0 auto;background:#fff;color:#333;font-family:'DM Sans',sans-serif;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
      <div style="background:linear-gradient(135deg,#ff5e00,#ff8a65);padding:28px 24px 20px;color:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;">
          <div>
            ${renderLogo(restaurant)}
            <h1 style="font-size:22px;font-weight:800;margin:0;color:#fff;">${restaurant.name}</h1>
            <p style="font-size:10px;margin:2px 0 0;opacity:0.8;">${restaurant.category || ''}</p>
          </div>
          <div style="background:rgba(255,255,255,0.2);padding:6px 14px;border-radius:99px;font-size:9px;font-weight:700;">${tableName}</div>
        </div>
        <div style="display:flex;gap:16px;font-size:9px;opacity:0.85;">
          <span>#${order.id}</span>
          <span>${new Date(order.timestamp).toLocaleString()}</span>
        </div>
      </div>
      <div style="padding:20px 24px;">
        ${renderCustomerInfo(order, '#fff5f0', '#ff5e00', '#888')}
        <div style="margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:2px solid #ff5e00;font-size:9px;font-weight:700;color:#ff5e00;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px;">
            <span>Item</span>
            <span style="text-align:right;width:80px;">Amount</span>
          </div>
          ${order.items.map(item => `
            <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f0f0f0;font-size:13px;">
              <span><span style="font-weight:700;color:#ff5e00;">${item.quantity}×</span> ${item.name}</span>
              <span style="font-weight:600;text-align:right;width:80px;">${cur}${(item.price * item.quantity).toFixed(2)}</span>
            </div>
          `).join('')}
        </div>
        <div style="background:#fafafa;border-radius:12px;padding:14px 16px;">
          ${renderTotals(order, cur, '#ff5e00', '#888', '#f0f0f0')}
        </div>
        ${shouldSplit ? renderSplitInfo(pax, perPerson, cur, '#888', '#ff5e00') : ''}
        ${renderPayment(order, restaurant, cur, '#fff5f0', '#ff5e00')}
      </div>
      <div style="padding:16px 24px;text-align:center;border-top:4px solid #ff5e00;background:#fafafa;">
        <p style="font-size:11px;margin:0 0 2px;font-weight:700;color:#ff5e00;">Thank you for ordering!</p>
        ${GOORDER_FOOTER}
      </div>
    </div>`;
}

function renderCustomerInfo(order, bg, label, text) {
  if (!order.customerName && !order.customerPhone && !order.deliveryAddress) return '';
  return `
    <div style="margin-bottom:12px;padding:12px 14px;background:${bg || '#f8f9fa'};border-radius:10px;">
      ${order.customerName ? `<p style="margin:0 0 2px;font-size:11px;font-weight:700;color:${label || '#333'};">${order.customerName}</p>` : ''}
      ${order.customerPhone ? `<p style="margin:0;font-size:10px;color:${text || '#888'};">${order.customerPhone}</p>` : ''}
      ${order.orderType === 'delivery' && order.deliveryAddress ? `<p style="margin:6px 0 0;padding-top:6px;border-top:1px solid rgba(0,0,0,0.06);font-size:9px;color:${text || '#888'};">📍 ${order.deliveryAddress}</p>` : ''}
    </div>`;
}

function renderItemsTable(order, cur, accent, primary, rowBg, muted) {
  return `
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
      <thead>
        <tr style="border-bottom:2px solid ${accent};">
          <th style="text-align:left;padding:6px 4px;font-size:9px;color:${muted};font-weight:700;letter-spacing:1px;text-transform:uppercase;width:30px;">QTY</th>
          <th style="text-align:left;padding:6px 4px;font-size:9px;color:${muted};font-weight:700;letter-spacing:1px;text-transform:uppercase;">ITEM</th>
          <th style="text-align:right;padding:6px 4px;font-size:9px;color:${muted};font-weight:700;letter-spacing:1px;text-transform:uppercase;width:70px;">AMOUNT</th>
        </tr>
      </thead>
      <tbody>
        ${order.items.map((item, i) => `
          <tr style="border-bottom:1px solid ${rowBg};">
            <td style="padding:7px 4px;font-size:11px;font-weight:700;color:${accent};font-family:'DM Sans',sans-serif;">${item.quantity}</td>
            <td style="padding:7px 4px;font-size:11px;color:${primary};">${item.name}</td>
            <td style="padding:7px 4px;font-size:11px;text-align:right;font-weight:600;color:${primary};">${cur}${(item.price * item.quantity).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

function renderTotals(order, cur, accent, muted, bg) {
  return `
    <div style="font-size:11px;">
      ${[
        { label: 'Subtotal', value: order.subtotal },
        { label: `Tax`, value: order.tax },
        { label: 'Service Charge', value: order.serviceCharge },
        order.orderType === 'delivery' && order.deliveryFee ? { label: 'Delivery Fee', value: order.deliveryFee } : null,
      ].filter(Boolean).map(row => `
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <span style="color:${muted};">${row.label}</span>
          <span style="font-weight:600;">${cur}${row.value.toFixed(2)}</span>
        </div>
      `).join('')}
      ${order.discount > 0 ? `
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <span style="color:#22c55e;">Discount</span>
          <span style="font-weight:600;color:#22c55e;">-${cur}${order.discount.toFixed(2)}</span>
        </div>
      ` : ''}
      <div style="border-top:2px solid ${bg};margin:8px 0 0;padding-top:8px;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:13px;font-weight:800;color:${accent};">TOTAL</span>
        <span style="font-size:18px;font-weight:900;color:${accent};">${cur}${order.total.toFixed(2)}</span>
      </div>
    </div>`;
}

function renderSplitInfo(pax, perPerson, cur, muted, accent) {
  return `
    <div style="font-size:10px;margin-top:8px;padding:8px 12px;border-radius:8px;background:${accent}10;">
      <div style="display:flex;justify-content:space-between;">
        <span style="color:${muted};">Per Person (${pax} pax)</span>
        <span style="font-weight:700;color:${accent};">${cur}${perPerson}</span>
      </div>
    </div>`;
}

function renderPayment(order, restaurant, cur, bg, accent) {
  return `
    <div style="margin-top:12px;padding:14px;border-radius:10px;border:1px dashed ${bg || '#ddd'};background:${bg || '#fafafa'};text-align:center;">
      <p style="font-size:9px;font-weight:800;margin:0 0 6px;letter-spacing:1px;color:${accent || '#333'};">PAYMENT</p>
      <p style="font-size:10px;margin:0 0 8px;color:#888;">
        UPI: <span style="font-weight:700;color:${accent || '#333'};">${restaurant.upiId || `pay@${restaurant.slug}.upi`}</span>
      </p>
      ${restaurant.upiId ? `
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(`upi://pay?pa=${restaurant.upiId}&am=${order.total}&tn=Order%20${order.id}&cu=INR`)}"
          alt="QR" style="width:90px;height:90px;display:inline-block;border-radius:8px;" />
      ` : ''}
    </div>`;
}
