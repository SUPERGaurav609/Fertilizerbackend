import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import Attendance from '../models/Attendance.js';
import Order from '../models/Order.js';
import Dealer from '../models/Dealer.js';
import Product from '../models/Product.js';
import { buildOrderItemsAndTotals, ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('sales'));

// Dashboard stats + catalog + dealers for sales person
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const [orders, todayAttendance, dealers, products] = await Promise.all([
      Order.find({ salesPerson: req.user._id }).populate(ORDER_POPULATE).sort({ createdAt: -1 }),
      Attendance.findOne({ user: req.user._id, date: today }),
      Dealer.find().sort({ firmName: 1 }),
      Product.find({ isActive: true }).populate('category', 'name').sort({ name: 1 }),
    ]);

    const todayOrders = orders.filter((o) => o.createdAt.toISOString().split('T')[0] === today);
    const stats = {
      totalOrders: orders.length,
      todayOrdersCount: todayOrders.length,
      pendingReview: orders.filter((o) => ['pending_rm', 'forwarded_agm', 'pending_accountant'].includes(o.status)).length,
      duesHold: orders.filter((o) => o.status === 'dues_hold').length,
      dispatchedOrInvoiced: orders.filter((o) => ['accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(o.status)).length,
      rejected: orders.filter((o) => o.status === 'rejected').length,
      totalValue: orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    };

    res.json({ stats, todayAttendance, dealers, products, recentOrders: orders.slice(0, 6) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark Attendance
router.get('/attendance', async (req, res) => {
  try {
    const records = await Attendance.find({ user: req.user._id }).sort({ date: -1 }).limit(30);
    res.json({ records });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/attendance', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { location, notes, status } = req.body;
    let record = await Attendance.findOne({ user: req.user._id, date: today });
    if (record) {
      record.checkOutTime = new Date();
      if (notes) record.notes = notes;
      await record.save();
      return res.json({ message: 'Check-out marked for today', record });
    }
    record = await Attendance.create({
      user: req.user._id,
      date: today,
      location: location || req.user.region || 'Field Visit',
      notes: notes || '',
      status: status || 'Present',
    });
    res.status(201).json({ message: 'Attendance marked successfully', record });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add new Party / Dealer by Sales Executive
router.post('/dealers', async (req, res) => {
  try {
    const { name, firmName, phone, gstNumber, address, region } = req.body;
    if (!name || !firmName || !phone) {
      return res.status(400).json({ message: 'Owner name, firm name, and phone are required' });
    }
    const dealer = await Dealer.create({
      name: name.trim(),
      firmName: firmName.trim(),
      phone: phone.trim(),
      gstNumber: gstNumber || '',
      address: address || '',
      region: region || req.user.region || 'Central Zone',
      pendingDues: 0,
    });
    res.status(201).json({ message: 'Party / Dealer added successfully', dealer });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Add Today Order
router.post('/orders', async (req, res) => {
  try {
    const { dealerId, items: rawItems, notes, deliveryAddress } = req.body;
    const dealer = await Dealer.findById(dealerId);
    if (!dealer) return res.status(404).json({ message: 'Dealer/Party not found' });

    const { items, subtotal, gstAmount, totalAmount } = await buildOrderItemsAndTotals(rawItems);
    const count = await Order.countDocuments();
    const orderNumber = `ORD-${new Date().getFullYear()}-${String(count + 1001).padStart(4, '0')}`;

    const order = await Order.create({
      orderNumber,
      dealer: dealer._id,
      salesPerson: req.user._id,
      region: dealer.region || req.user.region,
      items,
      subtotal,
      gstAmount,
      totalAmount,
      notes: notes || '',
      deliveryAddress: deliveryAddress || dealer.address || '',
      status: 'pending_rm',
    });

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.status(201).json({ message: 'Order submitted to Regional Manager', order: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Check Previous Order Update (Read-only for Sales)
router.get('/orders', async (req, res) => {
  try {
    const orders = await Order.find({ salesPerson: req.user._id })
      .populate(ORDER_POPULATE)
      .sort({ createdAt: -1 });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
