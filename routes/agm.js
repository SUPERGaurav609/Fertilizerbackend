import express from 'express';
import { protect, authorize, authorizeOrderEditor } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Dealer from '../models/Dealer.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import CollectionPlan from '../models/CollectionPlan.js';
import { buildOrderItemsAndTotals, ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('agm'));

router.get('/dashboard', async (req, res) => {
  try {
    // AGM sees: (1) Orders from Sales Persons under RMs reporting to this AGM,
    // (2) Orders placed by RMs themselves, and (3) Direct-report Sales Persons (Ayodhya & Bundelkhand)
    const directReports = await User.find({ reportingTo: req.user._id })
      .select('-password')
      .sort({ region: 1, name: 1 });
    const myRms = directReports.filter((u) => u.role === 'rm');
    const myRmIds = myRms.map((r) => r._id);
    const directIds = directReports.map((u) => u._id);

    const teamUnderRms = await User.find({ role: 'sales', reportingTo: { $in: myRmIds } })
      .select('-password')
      .populate('reportingTo', 'name role region')
      .sort({ region: 1, name: 1 });

    const allVisibleUserIds = [...directIds, ...teamUnderRms.map((s) => s._id)];

    const [orders, products, dealerCounts, myDealers, allDealers] = await Promise.all([
      Order.find({ status: { $ne: 'pending_rm' }, salesPerson: { $in: [...allVisibleUserIds, req.user._id] } })
        .populate(ORDER_POPULATE)
        .sort({ createdAt: -1 }),
      Product.find({ isActive: true }).populate('category', 'name').sort({ sku: 1 }),
      Dealer.aggregate([
        { $match: { assignedSalesPerson: { $in: allVisibleUserIds } } },
        { $group: { _id: '$assignedSalesPerson', count: { $sum: 1 }, totalDues: { $sum: '$pendingDues' } } },
      ]),
      Dealer.find({ assignedSalesPerson: req.user._id }).sort({ firmName: 1 }),
      Dealer.find({ assignedSalesPerson: { $in: [...allVisibleUserIds, req.user._id] } })
        .populate('assignedSalesPerson', 'name email region')
        .sort({ firmName: 1 }),
    ]);

    const countMap = new Map(dealerCounts.map((d) => [String(d._id), d]));

    const directSales = directReports
      .filter((u) => u.role === 'sales')
      .map((s) => ({
        _id: s._id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        region: s.region,
        designation: s.designation || 'Sales Executive',
        managerName: `${req.user.name} (AGM - Direct)`,
        managerRole: 'AGM',
        distributorCount: countMap.get(String(s._id))?.count || 0,
        pendingDues: countMap.get(String(s._id))?.totalDues || 0,
      }));

    const rmSales = teamUnderRms.map((s) => ({
      _id: s._id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      region: s.region,
      designation: s.designation || 'Sales Executive',
      managerName: s.reportingTo?.name || 'RM',
      managerRole: 'RM',
      distributorCount: countMap.get(String(s._id))?.count || 0,
      pendingDues: countMap.get(String(s._id))?.totalDues || 0,
    }));

    const rmsSummary = myRms.map((r) => ({
      _id: r._id,
      name: r.name,
      email: r.email,
      region: r.region,
      designation: r.designation || 'Regional Manager',
      teamCount: teamUnderRms.filter((s) => String(s.reportingTo?._id) === String(r._id)).length,
      ownDistributorCount: countMap.get(String(r._id))?.count || 0,
    }));

    const stats = {
      awaitingAgm: orders.filter((o) => o.status === 'forwarded_agm').length,
      sentToAccountant: orders.filter((o) => ['pending_accountant', 'dues_hold', 'accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(o.status)).length,
      rejectedByAgm: orders.filter((o) => o.status === 'rejected' && o.rejectedByRole === 'agm').length,
      totalVisible: orders.length,
    };

    res.json({ stats, orders, products, dealers: myDealers, allDealers, rms: rmsSummary, salesTeam: [...directSales, ...rmSales] });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// AGM punches order for own distributors with self-approval (straight to Accountant)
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
      status: 'pending_accountant',
      agmReviewedBy: req.user._id,
      agmReviewedAt: new Date(),
      agmRemarks: `Self-approved by AGM (${req.user.name})`,
    });

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.status(201).json({ message: 'Order self-approved by AGM & sent to Accountant', order: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// AGM views & modifies RM / Direct Team Attendance
router.get('/team-attendance', async (req, res) => {
  try {
    const directReports = await User.find({ reportingTo: req.user._id }).select('_id');
    const ids = directReports.map((u) => u._id);
    const records = await Attendance.find({ user: { $in: ids } })
      .populate('user', 'name email role region designation')
      .sort({ date: -1 })
      .limit(100);
    res.json({ records });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/team-attendance/:id', async (req, res) => {
  try {
    const { status, notes } = req.body;
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Attendance record not found' });
    if (status) record.status = status;
    if (notes !== undefined) record.notes = notes;
    await record.save();
    const populated = await Attendance.findById(record._id).populate('user', 'name email role region designation');
    res.json({ message: 'Attendance updated by AGM', record: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// AGM views & approves/rejects RM / Direct Team Leaves
router.get('/team-leaves', async (req, res) => {
  try {
    const directReports = await User.find({ reportingTo: req.user._id }).select('_id');
    const ids = directReports.map((u) => u._id);
    const leaves = await Leave.find({ user: { $in: ids } })
      .populate('user', 'name email role region designation')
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
    leave.reviewRemarks = remarks || `${status} by AGM (${req.user.name})`;
    leave.reviewedAt = new Date();
    await leave.save();
    const populated = await Leave.findById(leave._id)
      .populate('user', 'name email role region designation')
      .populate('reviewedBy', 'name role');
    res.json({ message: `Leave ${status.toLowerCase()} by AGM`, leave: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// AGM views & verifies RM Collection Plans
router.get('/collection-plans', async (req, res) => {
  try {
    const directReports = await User.find({ reportingTo: req.user._id }).select('_id');
    const ids = directReports.map((u) => u._id);
    const plans = await CollectionPlan.find({ salesPerson: { $in: ids } })
      .populate('salesPerson', 'name email role region')
      .populate('dealer', 'firmName name region')
      .populate('verifiedBy', 'name role')
      .sort({ planDate: -1, createdAt: -1 });
    res.json({ plans });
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
