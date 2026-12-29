import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';
import ProductCategory from './models/ProductCategory.js';
import Product from './models/Product.js';
import Dealer from './models/Dealer.js';
import Order from './models/Order.js';
import Attendance from './models/Attendance.js';

dotenv.config();

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas for seeding...');

    await Promise.all([
      User.deleteMany({}),
      ProductCategory.deleteMany({}),
      Product.deleteMany({}),
      Dealer.deleteMany({}),
      Order.deleteMany({}),
      Attendance.deleteMany({}),
    ]);

    const usersData = [
      {
        name: 'Rahul Verma',
        email: 'sales@fertilizer.com',
        phone: '9876543210',
        password: 'AgriFlow@2026',
        role: 'sales',
        region: 'Lucknow North',
        employeeCode: 'SE-101',
      },
      {
        name: 'Vikram Singh',
        email: 'rm@fertilizer.com',
        phone: '9876543211',
        password: 'AgriFlow@2026',
        role: 'rm',
        region: 'Central UP',
        employeeCode: 'RM-201',
      },
      {
        name: 'Anil Sharma',
        email: 'agm@pknavratanaagritech.com',
        phone: '9876543212',
        password: 'AgriFlow@2026',
        role: 'agm',
        region: 'State Head',
        employeeCode: 'AGM-301',
      },
      {
        name: 'Priya Gupta',
        email: 'accountant@pknavratanaagritech.com',
        phone: '9876543213',
        password: 'AgriFlow@2026',
        role: 'accountant',
        region: 'Head Office',
        employeeCode: 'ACC-401',
      },
      {
        name: 'Kamlesh Kumar',
        email: 'factory@pknavratanaagritech.com',
        phone: '9876543214',
        password: 'AgriFlow@2026',
        role: 'factory',
        region: 'Plant Unit 1',
        employeeCode: 'FAC-501',
      },
      {
        name: 'Pankaj Kumar',
        email: 'admin@pknavratanaagritech.com',
        phone: '9876543215',
        password: 'AgriFlow@2026',
        role: 'admin',
        designation: 'MD - Head Office',
        region: 'Head Office',
        employeeCode: 'ADM-001',
      },
    ];

    const users = [];
    for (const u of usersData) {
      users.push(await User.create(u));
    }
    const [salesUser, rmUser, agmUser, accUser, factoryUser] = users;

    const categories = await ProductCategory.insertMany([
      { name: 'Nitrogenous (Urea)', description: 'High-nitrogen soil & foliar fertilizers' },
      { name: 'Phosphatic (DAP/SSP)', description: 'Root development & flowering nutrients' },
      { name: 'Complex NPK', description: 'Balanced NPK blends for all crops' },
      { name: 'Micronutrients & Bio', description: 'Zinc, Sulphur, Boron & Bio-fertilizers' },
    ]);

    const products = await Product.insertMany([
      {
        name: 'Neem Coated Urea (46% N)',
        sku: 'FRT-UREA-50',
        category: categories[0]._id,
        unit: '45 Kg Bag',
        unitPrice: 266,
        gstPercent: 5,
        availabilityStatus: 'Available',
        materialNote: 'Bay A1 - Ready for dispatch',
      },
      {
        name: 'DAP Gold (18-46-0)',
        sku: 'FRT-DAP-50',
        category: categories[1]._id,
        unit: '50 Kg Bag',
        unitPrice: 1350,
        gstPercent: 5,
        availabilityStatus: 'Available',
        materialNote: 'Bay B2 - Fresh lot',
      },
      {
        name: 'NPK 12:32:16 Balanced',
        sku: 'FRT-NPK-1232',
        category: categories[2]._id,
        unit: '50 Kg Bag',
        unitPrice: 1470,
        gstPercent: 5,
        availabilityStatus: 'Available',
        materialNote: 'Bay C1 - Standard stock',
      },
      {
        name: 'NPK 19:19:19 Water Soluble',
        sku: 'FRT-NPK-1919',
        category: categories[2]._id,
        unit: '25 Kg Bag',
        unitPrice: 1850,
        gstPercent: 5,
        availabilityStatus: 'Low Stock',
        materialNote: 'Bay C4 - Limited batch',
      },
      {
        name: 'Zinc Sulphate Monohydrate 33%',
        sku: 'FRT-ZINC-10',
        category: categories[3]._id,
        unit: '10 Kg Pouch',
        unitPrice: 680,
        gstPercent: 12,
        availabilityStatus: 'Available',
        materialNote: 'Bay D1 - Packed cartons',
      },
      {
        name: 'Bio-Potash Granules',
        sku: 'FRT-BPOT-50',
        category: categories[3]._id,
        unit: '50 Kg Bag',
        unitPrice: 790,
        gstPercent: 5,
        availabilityStatus: 'Available',
        materialNote: 'Bay D3 - Ready',
      },
    ]);

    const dealers = await Dealer.insertMany([
      {
        name: 'Ramesh Agro',
        firmName: 'Kisan Seva Kendra, Sitapur',
        phone: '9839001122',
        gstNumber: '09AABCU9603R1ZM',
        address: 'Plot 14, Mandi Samiti Road, Sitapur, UP',
        region: 'Lucknow North',
        pendingDues: 0,
        creditLimit: 300000,
      },
      {
        name: 'Suresh Mishra',
        firmName: 'Mishra Krishi Bhandar, Barabanki',
        phone: '9839003344',
        gstNumber: '09AACFM4412K1Z5',
        address: 'Station Road, Barabanki, UP',
        region: 'Central UP',
        pendingDues: 42500,
        creditLimit: 250000,
      },
      {
        name: 'Harish Patel',
        firmName: 'Jai Jawan Agro Agencies, Hardoi',
        phone: '9839005566',
        gstNumber: '09AADFJ8821P1Z2',
        address: 'Sugar Mill Chauraha, Hardoi, UP',
        region: 'Lucknow North',
        pendingDues: 0,
        creditLimit: 400000,
      },
      {
        name: 'Dinesh Yadav',
        firmName: 'Annapurna Fertilizers, Unnao',
        phone: '9839007788',
        gstNumber: '09AAEFA1190B1Z9',
        address: 'Kanpur Highway, Unnao, UP',
        region: 'Central UP',
        pendingDues: 18000,
        creditLimit: 200000,
      },
    ]);

    const calcOrder = (prods) => {
      let subtotal = 0;
      let gstAmount = 0;
      const items = prods.map(({ p, qty }) => {
        const base = p.unitPrice * qty;
        const gst = (base * p.gstPercent) / 100;
        subtotal += base;
        gstAmount += gst;
        return {
          product: p._id,
          productName: p.name,
          sku: p.sku,
          unit: p.unit,
          quantity: qty,
          unitPrice: p.unitPrice,
          gstPercent: p.gstPercent,
          lineTotal: Math.round((base + gst) * 100) / 100,
        };
      });
      return {
        items,
        subtotal: Math.round(subtotal * 100) / 100,
        gstAmount: Math.round(gstAmount * 100) / 100,
        totalAmount: Math.round((subtotal + gstAmount) * 100) / 100,
      };
    };

    const o1 = calcOrder([{ p: products[0], qty: 100 }, { p: products[1], qty: 40 }]);
    const o2 = calcOrder([{ p: products[2], qty: 60 }, { p: products[4], qty: 20 }]);
    const o3 = calcOrder([{ p: products[1], qty: 50 }, { p: products[5], qty: 30 }]);
    const o4 = calcOrder([{ p: products[0], qty: 120 }, { p: products[2], qty: 40 }]);
    const o5 = calcOrder([{ p: products[1], qty: 80 }]);

    await Order.insertMany([
      {
        orderNumber: 'ORD-2026-1001',
        dealer: dealers[0]._id,
        salesPerson: salesUser._id,
        region: dealers[0].region,
        ...o1,
        deliveryAddress: dealers[0].address,
        notes: 'Urgent Rabi season requirement',
        status: 'pending_rm',
      },
      {
        orderNumber: 'ORD-2026-1002',
        dealer: dealers[1]._id,
        salesPerson: salesUser._id,
        region: dealers[1].region,
        ...o2,
        deliveryAddress: dealers[1].address,
        notes: 'Check old dues before dispatch',
        status: 'dues_hold',
        rmReviewedBy: rmUser._id,
        rmReviewedAt: new Date(Date.now() - 86400000 * 2),
        rmRemarks: 'Verified dealer demand',
        agmReviewedBy: agmUser._id,
        agmReviewedAt: new Date(Date.now() - 86400000),
        agmRemarks: 'Approved for accounts check',
        duesPrompt: {
          flagged: true,
          pendingAmountAtCheck: 42500,
          message: 'Pending old dues of ₹42,500 detected. Clear dues before order acceptance & delivery.',
          raisedBy: accUser._id,
          raisedAt: new Date(Date.now() - 43200000),
        },
      },
      {
        orderNumber: 'ORD-2026-1003',
        dealer: dealers[2]._id,
        salesPerson: salesUser._id,
        region: dealers[2].region,
        ...o3,
        deliveryAddress: dealers[2].address,
        notes: 'Send in 2 truck lots if needed',
        status: 'partially_dispatched',
        rmReviewedBy: rmUser._id,
        rmReviewedAt: new Date(Date.now() - 86400000 * 3),
        rmRemarks: 'Approved',
        agmReviewedBy: agmUser._id,
        agmReviewedAt: new Date(Date.now() - 86400000 * 2),
        agmRemarks: 'Cleared',
        invoiceNumber: 'INV-2026-5001',
        invoicedBy: accUser._id,
        invoicedAt: new Date(Date.now() - 86400000),
        dispatchSlips: [
          {
            slipNumber: 'DSP-2026-1003-01',
            vehicleNumber: 'UP32-KT-4490',
            driverName: 'Suresh Yadav',
            driverPhone: '9811223344',
            batchNumber: 'BATCH-DEC-09',
            itemsSummary: 'DAP Gold (18-46-0) - 50 Bags',
            dispatchedQty: 50,
            remarks: 'Lot 1 dispatched',
            dispatchedBy: factoryUser._id,
          },
        ],
      },
      {
        orderNumber: 'ORD-2026-1004',
        dealer: dealers[0]._id,
        salesPerson: salesUser._id,
        region: dealers[0].region,
        ...o4,
        deliveryAddress: dealers[0].address,
        notes: 'Standard delivery',
        status: 'forwarded_agm',
        rmReviewedBy: rmUser._id,
        rmReviewedAt: new Date(Date.now() - 3600000 * 5),
        rmRemarks: 'Quantities verified by RM',
      },
      {
        orderNumber: 'ORD-2026-1005',
        dealer: dealers[3]._id,
        salesPerson: salesUser._id,
        region: dealers[3].region,
        ...o5,
        deliveryAddress: dealers[3].address,
        notes: 'Priority billing',
        status: 'pending_accountant',
        rmReviewedBy: rmUser._id,
        rmReviewedAt: new Date(Date.now() - 3600000 * 10),
        rmRemarks: 'Forwarded',
        agmReviewedBy: agmUser._id,
        agmReviewedAt: new Date(Date.now() - 3600000 * 4),
        agmRemarks: 'Approved by AGM',
      },
    ]);

    const today = new Date().toISOString().split('T')[0];
    await Attendance.create({
      user: salesUser._id,
      date: today,
      location: 'Sitapur & Lucknow North Route',
      notes: 'Visited 3 dealers for Rabi booking',
      status: 'Present',
    });

    console.log('Seed completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seed Error:', error);
    process.exit(1);
  }
}

seed();
