import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import Leave from '../models/Leave.js';

const router = express.Router();
router.use(protect);

// Any logged-in user (all 6 panels) can view their own leaves
router.get('/my', async (req, res) => {
  try {
    const leaves = await Leave.find({ user: req.user._id })
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json({ leaves });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Any logged-in user (all 6 panels) can apply for leave
router.post('/', async (req, res) => {
  try {
    const { leaveType, fromDate, toDate, reason } = req.body;
    if (!fromDate || !toDate || !reason || !reason.trim()) {
      return res.status(400).json({ message: 'From date, To date, and reason are required' });
    }
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      return res.status(400).json({ message: 'To Date must be on or after From Date' });
    }
    const totalDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;

    const leave = await Leave.create({
      user: req.user._id,
      leaveType: leaveType || 'Casual Leave',
      fromDate,
      toDate,
      totalDays,
      reason: reason.trim(),
    });

    res.status(201).json({ message: 'Leave application submitted', leave });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Admin can view all team leave requests
router.get('/all', authorize('admin'), async (req, res) => {
  try {
    const leaves = await Leave.find()
      .populate('user', 'name email role region employeeCode')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json({ leaves });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Admin can approve or reject leave
router.post('/:id/review', authorize('admin'), async (req, res) => {
  try {
    const { status, remarks } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }
    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewRemarks = remarks || '';
    leave.reviewedAt = new Date();
    await leave.save();

    const populated = await Leave.findById(leave._id)
      .populate('user', 'name email role region employeeCode')
      .populate('reviewedBy', 'name role');
    res.json({ message: `Leave ${status.toLowerCase()}`, leave: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
