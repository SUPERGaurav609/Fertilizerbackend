import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import User from '../models/User.js';
import ProductCategory from '../models/ProductCategory.js';
import Product from '../models/Product.js';
import Dealer from '../models/Dealer.js';
import Order from '../models/Order.js';
import Attendance from '../models/Attendance.js';
import CollectionPlan from '../models/CollectionPlan.js';
import { ORDER_POPULATE } from '../utils/orderHelpers.js';

const router = express.Router();
router.use(protect, authorize('admin'));

// Central Oversight Dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const [users, categories, products, dealers, orders, attendance, collectionPlans] = await Promise.all([
      User.find().select('-password').populate('reportingTo', 'name role').sort({ createdAt: -1 }),
      ProductCategory.find().sort({ name: 1 }),
      Product.find().populate('category', 'name').sort({ sku: 1 }),
      Dealer.find().populate('assignedSalesPerson', 'name email region').sort({ firmName: 1 }),
      Order.find().populate(ORDER_POPULATE).sort({ createdAt: -1 }),
      Attendance.find().populate('user', 'name role region').sort({ date: -1 }).limit(100),
      CollectionPlan.find()
        .populate('salesPerson', 'name email role region')
        .populate('dealer', 'firmName name region')
        .populate('verifiedBy', 'name role')
        .sort({ planDate: -1, createdAt: -1 }),
    ]);

    const stats = {
      totalOrders: orders.length,
      totalRevenue: orders
        .filter((o) => o.status !== 'rejected')
        .reduce((s, o) => s + (o.totalAmount || 0), 0),
      pendingDues: dealers.reduce((s, d) => s + (d.pendingDues || 0), 0),
      totalUsers: users.length,
      totalProducts: products.length,
      dispatchedOrders: orders.filter((o) => o.status === 'dispatched').length,
      duesHoldOrders: orders.filter((o) => o.status === 'dues_hold').length,
      rejectedOrders: orders.filter((o) => o.status === 'rejected').length,
    };

    res.json({ stats, users, categories, products, dealers, orders, attendance, collectionPlans });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Manage Users (Sales Executive, RM, AGM, Account Team, Factory, Admin)
router.post('/users', async (req, res) => {
  try {
    const { name, email, phone, password, role, region, employeeCode, reportingTo } = req.body;
    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) return res.status(400).json({ message: 'Email already registered' });

    const user = await User.create({
      name,
      email,
      phone,
      password: password || 'AgriFlow@2026',
      role,
      region: region || 'Central Zone',
      employeeCode: employeeCode || `EMP-${Math.floor(100 + Math.random() * 900)}`,
      reportingTo: reportingTo || null,
    });
    const safeUser = await User.findById(user._id).select('-password').populate('reportingTo', 'name role');
    res.status(201).json({ message: 'User created successfully', user: safeUser });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/users/:id', async (req, res) => {
  try {
    const { name, email, phone, role, designation, region, employeeCode, isActive, reportingTo, password } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email.toLowerCase().trim();
    if (phone !== undefined) user.phone = phone;
    if (role !== undefined) user.role = role;
    if (designation !== undefined) user.designation = designation;
    if (region !== undefined) user.region = region;
    if (employeeCode !== undefined) user.employeeCode = employeeCode;
    if (reportingTo !== undefined) user.reportingTo = reportingTo || null;
    if (isActive !== undefined) user.isActive = isActive;
    if (password && password.trim().length >= 6) user.password = password.trim();

    await user.save();
    const safeUser = await User.findById(user._id).select('-password').populate('reportingTo', 'name role');
    res.json({ message: 'User updated', user: safeUser });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'Cannot delete your own Admin account' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Employee removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Manage Product Categories
router.post('/categories', async (req, res) => {
  try {
    const category = await ProductCategory.create(req.body);
    res.status(201).json({ message: 'Category created', category });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const category = await ProductCategory.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.json({ message: 'Category updated', category });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    await ProductCategory.findByIdAndDelete(req.params.id);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Manage Products & Amounts
router.post('/products', async (req, res) => {
  try {
    const product = await Product.create(req.body);
    const populated = await Product.findById(product._id).populate('category', 'name');
    res.status(201).json({ message: 'Product added', product: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('category', 'name');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product updated', product });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Manage Dealers & Amounts/Dues
router.post('/dealers', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (!payload.assignedSalesPerson) payload.assignedSalesPerson = null;
    const dealer = await Dealer.create(payload);
    const populated = await Dealer.findById(dealer._id).populate('assignedSalesPerson', 'name email region');
    res.status(201).json({ message: 'Dealer added', dealer: populated });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/dealers/:id', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.assignedSalesPerson === '') payload.assignedSalesPerson = null;
    const dealer = await Dealer.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate('assignedSalesPerson', 'name email region');
    if (!dealer) return res.status(404).json({ message: 'Dealer not found' });
    res.json({ message: 'Dealer updated', dealer });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete('/dealers/:id', async (req, res) => {
  try {
    await Dealer.findByIdAndDelete(req.params.id);
    res.json({ message: 'Distributor deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
