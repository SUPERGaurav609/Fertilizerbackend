import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Dealer from '../models/Dealer.js';
import { ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('accountant'));

router.get('/dashboard', async (req, res) => {
  try {
    const [orders, dealers] = await Promise.all([
      Order.find({
        status: {
          $in: [
            'pending_accountant',
            'dues_hold',
            'accepted_invoiced',
            'partially_dispatched',
            'dispatched',
          ],
        },
      })
        .populate(ORDER_POPULATE)
        .sort({ createdAt: -1 }),
      Dealer.find().sort({ pendingDues: -1, firmName: 1 }),
    ]);

    const stats = {
      pendingCheck: orders.filter((o) => o.status === 'pending_accountant').length,
      duesHold: orders.filter((o) => o.status === 'dues_hold').length,
      invoiced: orders.filter((o) => ['accepted_invoiced', 'partially_dispatched', 'dispatched'].includes(o.status)).length,
      totalPendingDues: dealers.reduce((sum, d) => sum + (d.pendingDues || 0), 0),
    };

    res.json({ stats, orders, dealers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Raise dues prompt if dealer has pending/old dues
router.post('/orders/:id/raise-dues-prompt', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('dealer');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['pending_accountant', 'dues_hold'].includes(order.status)) {
      return res.status(400).json({ message: 'Dues check not applicable at this stage' });
    }

    const pendingAmount = order.dealer?.pendingDues || 0;
    if (pendingAmount <= 0) {
      return res.status(400).json({ message: 'Dealer has zero pending dues. You can accept & generate invoice.' });
    }

    order.status = 'dues_hold';
    order.duesPrompt = {
      flagged: true,
      pendingAmountAtCheck: pendingAmount,
      message:
        req.body.message ||
        `Pending old dues of ₹${pendingAmount.toLocaleString('en-IN')} detected. Please clear dues before order acceptance & delivery.`,
      raisedBy: req.user._id,
      raisedAt: new Date(),
    };
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Dues clearance prompt raised', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Accept order & generate Invoice/Bill (only when dues are clear)
router.post('/orders/:id/accept-invoice', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('dealer');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['pending_accountant', 'dues_hold'].includes(order.status)) {
      return res.status(400).json({ message: 'Order is not awaiting accountant acceptance' });
    }

    const pendingAmount = order.dealer?.pendingDues || 0;
    if (pendingAmount > 0) {
      return res.status(400).json({
        message: `Cannot accept order: Dealer still has ₹${pendingAmount.toLocaleString('en-IN')} in pending dues. Clear dues first.`,
      });
    }

    const invoicedCount = await Order.countDocuments({ invoiceNumber: { $ne: '' } });
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invoicedCount + 5001).padStart(4, '0')}`;

    order.status = 'accepted_invoiced';
    order.invoiceNumber = invoiceNumber;
    order.invoicedBy = req.user._id;
    order.invoicedAt = new Date();
    if (order.duesPrompt?.flagged) {
      order.duesPrompt.clearedAt = new Date();
    }
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: `Order accepted & Invoice ${invoiceNumber} generated`, order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Manage Payments: record payment against dealer dues
router.post('/dealers/:id/payment', async (req, res) => {
  try {
    const { amount, mode, reference, note } = req.body;
    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Valid payment amount is required' });
    }

    const dealer = await Dealer.findById(req.params.id);
    if (!dealer) return res.status(404).json({ message: 'Dealer not found' });

    dealer.pendingDues = Math.max(0, (dealer.pendingDues || 0) - payAmount);
    dealer.lastPaymentDate = new Date();
    dealer.paymentHistory.unshift({
      amount: payAmount,
      mode: mode || 'NEFT/RTGS',
      reference: reference || '',
      note: note || 'Dues clearance payment',
      recordedBy: req.user._id,
    });

    await dealer.save();
    res.json({ message: 'Payment recorded successfully', dealer });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Define / Update Distributor Credit Limit (Account Team only)
router.put('/dealers/:id/credit-limit', async (req, res) => {
  try {
    const limit = Number(req.body.creditLimit);
    if (isNaN(limit) || limit < 0) {
      return res.status(400).json({ message: 'Valid credit limit is required' });
    }
    const dealer = await Dealer.findByIdAndUpdate(
      req.params.id,
      { creditLimit: limit },
      { new: true }
    );
    if (!dealer) return res.status(404).json({ message: 'Dealer not found' });
    res.json({ message: `Credit limit updated to ₹${limit.toLocaleString('en-IN')}`, dealer });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Stop / Hold any order for credit or compliance issues
router.post('/orders/:id/stop-order', async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Reason for stopping order is required' });
    }
    const order = await Order.findById(req.params.id).populate('dealer');
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.status = 'dues_hold';
    order.duesPrompt = {
      flagged: true,
      pendingAmountAtCheck: order.dealer?.pendingDues || 0,
      message: `STOPPED BY ACCOUNTS: ${reason.trim()}`,
      raisedBy: req.user._id,
      raisedAt: new Date(),
    };
    await order.save();

    const populated = await Order.findById(order._id).populate(ORDER_POPULATE);
    res.json({ message: 'Order stopped / placed on hold by Accounts', order: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
