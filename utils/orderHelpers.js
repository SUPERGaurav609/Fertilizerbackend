import Product from '../models/Product.js';

export async function buildOrderItemsAndTotals(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('At least one product item is required');
  }

  const productIds = rawItems.map((i) => i.productId || i.product);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  let gstAmount = 0;
  const items = [];

  for (const raw of rawItems) {
    const pid = String(raw.productId || raw.product);
    const prod = productMap.get(pid);
    if (!prod) {
      throw new Error(`Product not found: ${pid}`);
    }
    const qty = Number(raw.quantity);
    if (!qty || qty < 1) {
      throw new Error(`Invalid quantity for ${prod.name}`);
    }
    const unitPrice = raw.unitPrice !== undefined ? Number(raw.unitPrice) : prod.unitPrice;
    const base = qty * unitPrice;
    const gst = (base * (prod.gstPercent || 5)) / 100;
    subtotal += base;
    gstAmount += gst;

    items.push({
      product: prod._id,
      productName: prod.name,
      sku: prod.sku,
      unit: prod.unit,
      quantity: qty,
      unitPrice,
      gstPercent: prod.gstPercent || 5,
      lineTotal: Math.round((base + gst) * 100) / 100,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;
  gstAmount = Math.round(gstAmount * 100) / 100;
  const totalAmount = Math.round((subtotal + gstAmount) * 100) / 100;

  return { items, subtotal, gstAmount, totalAmount };
}

export const ORDER_POPULATE = [
  { path: 'dealer', select: 'name firmName phone gstNumber address region pendingDues creditLimit' },
  { path: 'salesPerson', select: 'name email phone employeeCode region' },
  { path: 'rmReviewedBy', select: 'name role' },
  { path: 'agmReviewedBy', select: 'name role' },
  { path: 'invoicedBy', select: 'name role' },
  { path: 'rejectedBy', select: 'name role' },
  { path: 'dispatchSlips.dispatchedBy', select: 'name role' },
];
