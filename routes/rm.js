import express from 'express';
import { protect, authorize, authorizeOrderEditor } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import CollectionPlan from '../models/CollectionPlan.js';
import User from '../models/User.js';
import Dealer from '../models/Dealer.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import { buildOrderItemsAndTotals, ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('rm'));

router.get('/dashboard', async (req, res) => {
  try {
    // RM sees orders from Sales Persons under this RM + their own direct-distributor orders
    const mySalesUsers = await User.find({ role: 'sales', reportingTo: req.user._id })
      .select('-password')
      .sort({ name: 1 });
    const mySalesIds = [...mySalesUsers.map((u) => u._id), req.user._id];

    const [orders, products, myDealers, teamDealers, dealerCounts] = await Promise.all([
      Order.find({ salesPerson: { $in: mySalesIds } }).populate(ORDER_POPULATE).sort({ createdAt: -1 }),
      Product.find({ isActive: true }).populate('category', 'name').sort({ sku: 1 }),
      Dealer.find({ assignedSalesPerson: req.user._id }).sort({ firmName: 1 }),
      Dealer.find({ assignedSalesPerson: { $in: mySalesIds } }).populate('assignedSalesPerson', 'name email').sort({ firmName: 1 }),
      Dealer.aggregate([
        { $match: { assignedSalesPerson: { $in: mySalesIds } } },
        { $group: { _id: '$assignedSalesPerson', count: { $sum: 1 }, totalDues: { $sum: '$pendingDues' } } },
      ]),
    ]);

    const countMap = new Map(dealerCounts.map((d) => [String(d._id), d]));
    const salesTeam = mySalesUsers.map((s) => ({
      _id: s._id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      region: s.region,
      designation: s.designation || 'Sales Executive',
      distributorCount: countMap.get(String(s._id))?.count || 0,
      pendingDues: countMap.get(String(s._id))?.totalDues || 0,
    }));

    const stats = {
      pendingReview: orders.filter((o) => o.status === 'pending_rm').length,
      forwardedToAgm: orders.filter((o) => ['forwarded_agm', 'pending_accountant', 'dues_hold', 'accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(o.status)).length,
      rejectedByRm: orders.filter((o) => o.status === 'rejected' && o.rejectedByRole === 'rm').length,
      totalOrders: orders.length,
    };

    res.json({ stats, orders, products, dealers: myDealers, teamDealers, salesTeam });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// RM can also place orders for their own assigned distributors (goes straight to AGM)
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
      status: 'forwarded_agm',
      rmReviewedBy: req.user._id,
      rmReviewedAt: new Date(),
      rmRemarks: `Submitted by RM (${req.user.name})`,
    });

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.status(201).json({ message: 'Order submitted to AGM', order: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// RM can edit orders (strictly RM & AGM)
router.put('/orders/:id', authorizeOrderEditor, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['pending_rm', 'forwarded_agm'].includes(order.status)) {
      return res.status(400).json({ message: 'Order can no longer be edited at this stage' });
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
      editedByRole: 'rm',
      summary: editSummary || 'Order items/details updated by Regional Manager',
    });

    await order.save();
    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order updated by RM', order: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// RM passes valid order forward to AGM
router.post('/orders/:id/forward', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'pending_rm') {
      return res.status(400).json({ message: 'Only pending RM orders can be forwarded' });
    }
    order.status = 'forwarded_agm';
    order.rmReviewedBy = req.user._id;
    order.rmReviewedAt = new Date();
    order.rmRemarks = req.body.remarks || 'Verified & forwarded to AGM';
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order forwarded to AGM', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// RM rejects order with a mandatory reason
router.post('/orders/:id/reject', async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'pending_rm') {
      return res.status(400).json({ message: 'Only pending RM orders can be rejected here' });
    }
    order.status = 'rejected';
    order.rejectionReason = reason.trim();
    order.rejectedBy = req.user._id;
    order.rejectedByRole = 'rm';
    order.rmReviewedBy = req.user._id;
    order.rmReviewedAt = new Date();
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order rejected', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Collection Plans: RM views & verifies with actual collected amount (scoped to Sales Persons under this RM)
router.get('/collection-plans', async (req, res) => {
  try {
    const mySalesUsers = await User.find({ role: 'sales', reportingTo: req.user._id }).select('_id');
    const mySalesIds = mySalesUsers.map((u) => u._id);

    const plans = await CollectionPlan.find({ salesPerson: { $in: mySalesIds } })
      .populate('salesPerson', 'name email region employeeCode')
      .populate('dealer', 'firmName name region pendingDues')
      .populate('verifiedBy', 'name role')
      .sort({ planDate: -1, createdAt: -1 });
    res.json({ plans });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/collection-plans/:id/verify', async (req, res) => {
  try {
    const { actualCollectedAmount, status, rmRemarks } = req.body;
    const plan = await CollectionPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ message: 'Collection plan not found' });

    const collected = Number(actualCollectedAmount);
    if (isNaN(collected) || collected < 0) {
      return res.status(400).json({ message: 'Valid actual collected amount is required' });
    }

    plan.actualCollectedAmount = collected;
    plan.status = status || (collected >= plan.plannedAmount ? 'Verified' : collected > 0 ? 'Partial Collected' : 'Not Collected');
    plan.verifiedBy = req.user._id;
    plan.verifiedAt = new Date();
    plan.rmRemarks = rmRemarks || '';
    await plan.save();

    const populated = await CollectionPlan.findById(plan._id)
      .populate('salesPerson', 'name email region employeeCode')
      .populate('dealer', 'firmName name region pendingDues')
      .populate('verifiedBy', 'name role');
    res.json({ message: 'Collection plan verified & updated', plan: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// RM's own Collection Plans (reported to AGM)
router.get('/my-collection-plans', async (req, res) => {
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

router.post('/my-collection-plans', async (req, res) => {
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
      .populate('dealer', 'firmName name region pendingDues');
    res.status(201).json({ message: 'RM collection plan submitted to AGM', plan: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// RM's own Attendance (reported to AGM)
router.get('/my-attendance', async (req, res) => {
  try {
    const records = await Attendance.find({ user: req.user._id }).sort({ date: -1 }).limit(30);
    res.json({ records });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/my-attendance', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { location, lat, lng, meterReading, meterPhoto, notes, status } = req.body;
    let record = await Attendance.findOne({ user: req.user._id, date: today });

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
        message: `RM Check-Out marked! Distance: ${record.distanceKm || 0} km`,
        record,
      });
    }

    if (meterReading === undefined || meterReading === '') {
      return res.status(400).json({ message: 'Start meter reading is required for Punch-In' });
    }
    if (!meterPhoto) {
      return res.status(400).json({ message: 'Meter photo is required for Punch-In' });
    }

    record = await Attendance.create({
      user: req.user._id,
      date: today,
      location: location || req.user.region || 'Region HQ',
      checkInLat: lat !== undefined ? Number(lat) : undefined,
      checkInLng: lng !== undefined ? Number(lng) : undefined,
      startMeterReading: Number(meterReading),
      startMeterPhoto: meterPhoto,
      notes: notes || '',
      status: status || 'Present',
    });
    res.status(201).json({ message: 'RM Punch-In marked with meter reading & GPS (visible to AGM)', record });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Sales Team Attendance (visible & modifiable by RM)
router.get('/team-attendance', async (req, res) => {
  try {
    const mySalesUsers = await User.find({ role: 'sales', reportingTo: req.user._id }).select('_id');
    const ids = mySalesUsers.map((u) => u._id);
    const records = await Attendance.find({ user: { $in: ids } })
      .populate('user', 'name email region designation')
      .sort({ date: -1 })
      .limit(100);
    res.json({ records });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/team-attendance/:id', async (req, res) => {
  try {
    const { status, notes, location } = req.body;
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Attendance record not found' });
    if (status) record.status = status;
    if (notes !== undefined) record.notes = notes;
    if (location !== undefined) record.location = location;
    await record.save();
    const populated = await Attendance.findById(record._id).populate('user', 'name email region designation');
    res.json({ message: 'Team attendance updated by RM', record: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Sales Team Leaves (visible & approvable by RM)
router.get('/team-leaves', async (req, res) => {
  try {
    const mySalesUsers = await User.find({ role: 'sales', reportingTo: req.user._id }).select('_id');
    const ids = mySalesUsers.map((u) => u._id);
    const leaves = await Leave.find({ user: { $in: ids } })
      .populate('user', 'name email region designation')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json({ leaves });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/team-leaves/:id/review', async (req, res) => {
  try {
    const { status, remarks } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave not found' });
    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewRemarks = remarks || `${status} by RM (${req.user.name})`;
    leave.reviewedAt = new Date();
    await leave.save();
    const populated = await Leave.findById(leave._id)
      .populate('user', 'name email region designation')
      .populate('reviewedBy', 'name role');
    res.json({ message: `Leave ${status.toLowerCase()} by RM`, leave: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
