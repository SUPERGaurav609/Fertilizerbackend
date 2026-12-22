import express from 'express';
import { protect, authorize, authorizeOrderEditor } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { buildOrderItemsAndTotals, ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('agm'));

router.get('/dashboard', async (req, res) => {
  try {
    // AGM sees: (1) Orders from Sales Persons under RMs reporting to this AGM,
    // (2) Orders placed by RMs themselves, and (3) Direct-report Sales Persons (Ayodhya & Bundelkhand)
    const directReports = await User.find({ reportingTo: req.user._id }).select('_id role');
    const myRmIds = directReports.filter((u) => u.role === 'rm').map((r) => r._id);
    const directIds = directReports.map((u) => u._id);

    const teamUnderRms = await User.find({ role: 'sales', reportingTo: { $in: myRmIds } }).select('_id');
    const allVisibleUserIds = [...directIds, ...teamUnderRms.map((s) => s._id)];

    const [orders, products] = await Promise.all([
      Order.find({ status: { $ne: 'pending_rm' }, salesPerson: { $in: allVisibleUserIds } })
        .populate(ORDER_POPULATE)
        .sort({ createdAt: -1 }),
      Product.find({ isActive: true }).populate('category', 'name').sort({ sku: 1 }),
    ]);

    const stats = {
      awaitingAgm: orders.filter((o) => o.status === 'forwarded_agm').length,
      sentToAccountant: orders.filter((o) => ['pending_accountant', 'dues_hold', 'accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(o.status)).length,
      rejectedByAgm: orders.filter((o) => o.status === 'rejected' && o.rejectedByRole === 'agm').length,
      totalVisible: orders.length,
    };

    res.json({ stats, orders, products });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// AGM can edit orders (strictly RM & AGM)
router.put('/orders/:id', authorizeOrderEditor, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['forwarded_agm', 'pending_accountant'].includes(order.status)) {
      return res.status(400).json({ message: 'Order cannot be edited at this stage' });
    }

    const { items: rawItems, notes, deliveryAddress, editSummary } = req.body;
    if (rawItems) {
      const { items, subtotal, gstAmount, totalAmount } = await buildOrderItemsAndTotals(rawItems);
      order.items = items;
      order.subtotal = subtotal;
      order.gstAmount = gstAmount;
      order.totalAmount = totalAmount;
    }
    if (notes !== undefined) order.notes = notes;
    if (deliveryAddress !== undefined) order.deliveryAddress = deliveryAddress;

    order.editHistory.push({
      editedBy: req.user._id,
      editedByName: req.user.name,
      editedByRole: 'agm',
      summary: editSummary || 'Order items/details updated by AGM',
    });

    await order.save();
    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order updated by AGM', order: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// AGM approves and forwards to Accountant
router.post('/orders/:id/approve', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'forwarded_agm') {
      return res.status(400).json({ message: 'Only orders forwarded by RM can be approved by AGM' });
    }
    order.status = 'pending_accountant';
    order.agmReviewedBy = req.user._id;
    order.agmReviewedAt = new Date();
    order.agmRemarks = req.body.remarks || 'Approved by AGM & sent to Account Team';
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order approved and sent to Accountant', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// AGM rejects order with a reason
router.post('/orders/:id/reject', async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'forwarded_agm') {
      return res.status(400).json({ message: 'Only orders awaiting AGM can be rejected here' });
    }
    order.status = 'rejected';
    order.rejectionReason = reason.trim();
    order.rejectedBy = req.user._id;
    order.rejectedByRole = 'agm';
    order.agmReviewedBy = req.user._id;
    order.agmReviewedAt = new Date();
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order rejected by AGM', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
