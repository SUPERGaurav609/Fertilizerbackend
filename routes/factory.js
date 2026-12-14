import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('factory'));

router.get('/dashboard', async (req, res) => {
  try {
    const [orders, products] = await Promise.all([
      Order.find({
        status: { $in: ['accepted_invoiced', 'partially_dispatched', 'dispatched'] },
      })
        .populate(ORDER_POPULATE)
        .sort({ createdAt: -1 }),
      // Basic product/material visibility (full inventory excluded for Phase 1)
      Product.find({ isActive: true }).populate('category', 'name').sort({ name: 1 }),
    ]);

    const totalSlips = orders.reduce((sum, o) => sum + (o.dispatchSlips?.length || 0), 0);
    const stats = {
      readyToDispatch: orders.filter((o) => o.status === 'accepted_invoiced').length,
      partiallyDispatched: orders.filter((o) => o.status === 'partially_dispatched').length,
      fullyDispatched: orders.filter((o) => o.status === 'dispatched').length,
      totalDispatchSlips: totalSlips,
    };

    res.json({ stats, orders, products });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Generate dispatch slip (supports multiple slips per order, e.g., 2-3 slips as needed)
router.post('/orders/:id/dispatch-slip', async (req, res) => {
  try {
    const { vehicleNumber, driverName, driverPhone, batchNumber, itemsSummary, dispatchedQty, remarks, markComplete } = req.body;
    if (!vehicleNumber || !driverName || !itemsSummary || !dispatchedQty) {
      return res.status(400).json({ message: 'Vehicle number, driver name, items summary, and quantity are required' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(order.status)) {
      return res.status(400).json({ message: 'Order must be accepted & invoiced by Accountant before dispatch' });
    }

    const slipIndex = (order.dispatchSlips?.length || 0) + 1;
    const slipNumber = `DSP-${order.orderNumber.replace('ORD-', '')}-${String(slipIndex).padStart(2, '0')}`;

    order.dispatchSlips.push({
      slipNumber,
      vehicleNumber: vehicleNumber.toUpperCase().trim(),
      driverName: driverName.trim(),
      driverPhone: driverPhone || '',
      batchNumber: batchNumber || '',
      itemsSummary: itemsSummary.trim(),
      dispatchedQty: Number(dispatchedQty),
      remarks: remarks || '',
      dispatchedBy: req.user._id,
    });

    const totalOrderedQty = order.items.reduce((sum, i) => sum + i.quantity, 0);
    const totalDispatchedQty = order.dispatchSlips.reduce((sum, s) => sum + s.dispatchedQty, 0);

    if (markComplete || totalDispatchedQty >= totalOrderedQty) {
      order.status = 'dispatched';
    } else {
      order.status = 'partially_dispatched';
    }

    await order.save();
    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.status(201).json({ message: `Dispatch Slip ${slipNumber} generated`, order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
