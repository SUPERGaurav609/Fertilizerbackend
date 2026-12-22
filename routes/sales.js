import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import Attendance from '../models/Attendance.js';
import Order from '../models/Order.js';
import Dealer from '../models/Dealer.js';
import Product from '../models/Product.js';
import CollectionPlan from '../models/CollectionPlan.js';
import User from '../models/User.js';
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
      Dealer.find({ assignedSalesPerson: req.user._id }).sort({ firmName: 1 }),
      Product.find({ isActive: true }).populate('category', 'name').sort({ sku: 1 }),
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
    const {
      location,
      lat,
      lng,
      meterReading,
      meterPhoto,
      notes,
      status,
    } = req.body;

    let record = await Attendance.findOne({ user: req.user._id, date: today });

    // Punch-Out flow
    if (record) {
      const endReading = meterReading !== undefined && meterReading !== '' ? Number(meterReading) : undefined;
      if (endReading !== undefined && record.startMeterReading !== undefined && endReading < record.startMeterReading) {
        return res.status(400).json({
          message: `End meter reading (${endReading} km) cannot be less than Start meter reading (${record.startMeterReading} km).`,
        });
      }

      record.checkOutTime = new Date();
      if (location) record.checkOutLocation = location;
      if (lat !== undefined) record.checkOutLat = Number(lat);
      if (lng !== undefined) record.checkOutLng = Number(lng);
      if (endReading !== undefined) {
        record.endMeterReading = endReading;
        if (record.startMeterReading !== undefined) {
          record.distanceKm = Math.max(0, Math.round((endReading - record.startMeterReading) * 10) / 10);
        }
      }
      if (meterPhoto) record.endMeterPhoto = meterPhoto;
      if (notes) record.notes = notes;
      await record.save();
      return res.json({
        message: `Punch-Out marked! Distance travelled: ${record.distanceKm || 0} km`,
        record,
      });
    }

    // Punch-In flow
    if (meterReading === undefined || meterReading === '') {
      return res.status(400).json({ message: 'Start meter reading is required for Punch-In' });
    }
    if (!meterPhoto) {
      return res.status(400).json({ message: 'Meter photo (camera or upload) is required for Punch-In' });
    }

    record = await Attendance.create({
      user: req.user._id,
      date: today,
      location: location || req.user.region || 'Field Visit',
      checkInLat: lat !== undefined ? Number(lat) : undefined,
      checkInLng: lng !== undefined ? Number(lng) : undefined,
      startMeterReading: Number(meterReading),
      startMeterPhoto: meterPhoto,
      notes: notes || '',
      status: status || 'Present',
    });
    res.status(201).json({ message: 'Punch-In marked with meter reading & GPS location', record });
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
      assignedSalesPerson: req.user._id,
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

    // If Sales Person reports directly to AGM (e.g. Ayodhya / Bundelkhand), route straight to AGM
    let initialStatus = 'pending_rm';
    let rmRemarks = '';
    if (req.user.reportingTo) {
      const manager = await User.findById(req.user.reportingTo).select('role name');
      if (manager?.role === 'agm') {
        initialStatus = 'forwarded_agm';
        rmRemarks = `Direct under AGM (${manager.name})`;
      }
    }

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
      status: initialStatus,
      rmRemarks,
    });

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.status(201).json({
      message: initialStatus === 'forwarded_agm' ? 'Order submitted directly to AGM' : 'Order submitted to Regional Manager',
      order: populated,
    });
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

// Collection Plan: list & create daily collection plan
router.get('/collection-plans', async (req, res) => {
  try {
    const plans = await CollectionPlan.find({ salesPerson: req.user._id })
      .populate('dealer', 'firmName name region pendingDues')
      .populate('verifiedBy', 'name role')
      .sort({ planDate: -1, createdAt: -1 });
    res.json({ plans });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/collection-plans', async (req, res) => {
  try {
    const { planDate, dealerId, plannedAmount, expectedMode, salesRemarks } = req.body;
    if (!dealerId || !plannedAmount || Number(plannedAmount) <= 0) {
      return res.status(400).json({ message: 'Dealer and valid planned collection amount are required' });
    }
    const plan = await CollectionPlan.create({
      planDate: planDate || new Date().toISOString().split('T')[0],
      salesPerson: req.user._id,
      dealer: dealerId,
      plannedAmount: Number(plannedAmount),
      expectedMode: expectedMode || 'NEFT/RTGS',
      salesRemarks: salesRemarks || '',
    });
    const populated = await CollectionPlan.findById(plan._id)
      .populate('dealer', 'firmName name region pendingDues')
      .populate('verifiedBy', 'name role');
    res.status(201).json({ message: 'Daily collection plan submitted to RM', plan: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;
