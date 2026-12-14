import dotenv from 'dotenv';
import mongoose from 'mongoose';
import ProductCategory from './models/ProductCategory.js';
import Product from './models/Product.js';
import Order from './models/Order.js';

dotenv.config();

const PRICE_LIST_DATA = [
  {
    category: '1. Multimicronutrient',
    items: [
      ['I', 'Navratana Balwan', 'Pouch', '1Kgx25', 52.39, '55', '199'],
      ['II', 'Navratana Shakti', 'Pouch', '1Kgx25', 42.86, '45', '185'],
      ['III', 'Navratana Shakti', 'Bag', '5Kgx10', 38.10, '40', '600'],
      ['IV', 'Navratana Shakti', 'Bag', '10Kgx5', 36.20, '38', '1099'],
      ['V', 'Power Micro', 'Bag', '5Kgx10', 33.34, '35', '490'],
      ['VI', 'Navratana High zinc', 'Pouch', '1Kgx25', 34.29, '36', '180'],
      ['VII', 'Navratana High zinc', 'Bag', '5Kgx50', 33.34, '35', '650'],
      ['VIII', 'Navratana Mentha Spl.', 'Case', '500gmx40', 62.86, '66', '140'],
      ['IX', 'Navratana Mentha Spl.', 'Case', '1Kgx20', 55.24, '58', '210'],
      ['X', 'Navratana Paddy Special', 'Case', '1Kgx20', 54.29, '57', '210'],
      ['XI', 'Sanjaveni (Sugarcan Special)', 'Bag', '5 Kgx10', 41.91, '44', '699'],
      ['XII', 'Sanjaveni (Sugarcan Special)', 'Bag', '10 Kgx5', 40.96, '43', '1099'],
      ['XIII', 'Navratana Wheat Special', 'Case', '1Kgx20', 54.29, '57', '210'],
      ['XIV', 'Navratana Paddy/Wheat Special', 'Bag', '5 Kgx10', 41.91, '44', '899'],
      ['XV', 'Navratana Phasal Kranti', 'Pouch', '500gmx40', 58.10, '61', '150'],
      ['XVI', 'Navratana Ph.Chakra (Chilated)', 'Pouch (Bucket)', '250gmx40', 109.53, '115', '110'],
      ['XVII', 'Tejas (Chilated)', 'Pouch', '1Kgx25', 66.67, '70', '215'],
      ['XVIII', 'Tejas (Chilated)', 'Pouch', '500gmx50', 68.58, '72', '149'],
      ['XIX', 'Mono Bahar', 'Pouch', '1Kgx25', 27.62, '29', '175'],
      ['XX', 'Monoking 33% E.Y.', 'Bag', '5Kgx10', 30.48, '32', '599'],
      ['XXI', 'Monoking 33% E.Y.', 'Pouch', '1Kgx25', 31.43, '33', '185'],
      ['XXII', 'Aloo Sanjivani', 'Bag', '5 Kgx10', 34.29, '36', '599'],
      ['XXIII', 'Navratana Yoddha', 'Bag', '5 Kgx10', 39.05, '41', '699'],
      ['XXIV', 'Navratana Yoddha', 'Bag', '10 Kgx5', 38.10, '40', '999'],
    ],
  },
  {
    category: '2. Navratana Mono Zn',
    items: [
      ['I', 'Navratana Mono Zn 33%', 'Pouch (Bucket)', '100gmx100', 152.39, '160', '90'],
      ['II', 'Navratana Gold Mono Zn 33%', 'Pouch (Bucket)', '250gmx40', 142.86, '150', '175'],
      ['III', 'Navratana Mono 33% Zn', 'Pouch', '1Kgx25', 104.77, '110', '245'],
      ['IV', 'Mono Gold 33% Zn', 'Bag', '5Kgx10', 100.00, '105', '999'],
    ],
  },
  {
    category: '3. Magnsium',
    items: [
      ['I', 'Magnsium sulphate', 'Pouch', '1Kgx25', 40.00, '42', '199'],
      ['II', 'Magnsium sulphate', 'Bag', '5Kgx10', 38.10, '40', '649'],
      ['III', 'Magnsium sulphate', 'Bag', '25Kgx1', 32.39, '34', '1799'],
    ],
  },
  {
    category: '4. Ferrous Sulphate',
    items: [
      ['I', 'Navratana Ferrous (chilated)', 'Pouch', '1Kgx 25', 33.34, '35', '175'],
      ['II', 'Navratana Ferrous', 'Bag', '5Kgx10', 24.77, '26', '425'],
      ['III', 'Navratana Ferrous', 'Bag', '10kgx5', 23.81, '25', '625'],
      ['IV', 'Navratana Ferrous', 'Bag', '25kgx1', 21.91, '23', '1350'],
      ['V', 'Hariyali Magic (Ferrous)', 'Pouch', '1Kgx 25', 32.39, '34', '210'],
      ['VI', 'Hariyali Magic (Ferrous)', 'Bag', '5Kgx10', 23.81, '25', '550'],
      ['VII', 'Navratana Iron', 'Box', '1Kgx 20', 45.72, '48', '215'],
    ],
  },
  {
    category: '5. Grunulated Fertilizers',
    items: [
      ['I', 'Ratan Gold', 'Balti', '10Kgx1', 27.62, '29', '580'],
      ['II', 'Dhoom Gold', 'Balti', '10Kgx1', 23.81, '25', '545'],
      ['III', 'Dhoom Gold', 'Balti', '20Kgx1', 21.91, '23', '960'],
      ['IV', 'Bhu-Dhara', 'Balti', '10Kgx1', 20.96, '22', '490'],
      ['V', 'Dhoom Gold (Drum)', 'Drum', '50Kgx1', 20.00, '21', '2100'],
      ['VI', 'Dhoom Gold (Bag)', 'Bag', '50Kgx1', 16.20, '17', '1750'],
      ['VII', 'Navratana Poshak', 'Bag', '25Kgx1', 11.43, '300 (12)', '899'],
      ['VIII', 'Navratana Calcium', 'Bag', '30Kgx1', 11.43, '360 (12)', '1050'],
      ['IX', 'Navratana Amrit (Powder)', 'Bag', '25Kg', 12.39, '325 (13)', '799'],
    ],
  },
  {
    category: '6. PGR',
    items: [
      ['I', 'Ratan Boom Flower', 'Pouch', '1Kgx25', 75.24, '79', '270'],
      ['II', 'Vita Gold', 'Pouch', '1Kgx25', 56.20, '59', '250'],
      ['III', 'Vita Gold', 'Pouch', '4Kgx10', 53.34, '56', '899'],
      ['IV', 'Navratana Taqat', 'Bag', '5Kgx10', 37.15, '39', '699'],
      ['V', 'Navratana Taqat', 'Bag', '10Kgx5', 34.29, '36', '1095'],
      ['VI', 'Dabang', 'Pouch', '1Kgx 25', 54.29, '57', '230'],
      ['VII', 'Navratana Humic Gold', 'Pouch', '1Kgx25', 54.29, '57', '240'],
      ['VIII', 'Navratana Humi Gold', 'Jar', '500gmx20', 285.72, '300', '499'],
      ['IX', 'Super Magic Ultra', 'Pouch', '500gmx20', 285.72, '300', '685'],
      ['X', 'Super Magic Ultra', 'Pouch', '250gmx40', 295.24, '310', '355'],
      ['XI', 'Super Magic Ultra', 'Pouch', '100gm', 428.58, '450', '125'],
      ['X', 'Suraksha Gard', 'Bag', '1Kgx25', 43.81, '46', '150'],
    ],
  },
  {
    category: '7. Organic Fertilizer',
    items: [
      ['I', 'Vermi Compost', 'Bag', '25Kgx1', 7.24, '190 (7.60)', '450'],
      ['II', 'Navratana Vasundhra', 'Bag', '40Kg', 6.67, '280 (7)', '690'],
      ['III', 'Navratana Calciphos (PROM)', 'Bag', '50Kgx1', 12.39, '650 (13)', '1410'],
      ['IV', 'Navratana Diamond (PROM)', 'Bag', '50Kgx1', 12.86, '675 (13.50)', '1450'],
      ['V', 'Navratana Bio Potash (G)- PDM', 'Pouch', '5Kgx10', 20.96, '22', '499'],
      ['VI', 'Navratana Bio Potash (G)- PDM', 'Bag', '50Kgx1', 11.81, '620 (12.40)', '1365'],
      ['VII', 'Navratana Bio Potash (B)- PDM', 'Bag', '50Kgx1', 10.48, '550 (11)', '1365'],
    ],
  },
  {
    category: '8. Navratana NPK 19:19:19',
    items: [['8', 'Navratana NPK 19:19:19', 'Pouch', '1Kgx25', 104.77, '110', '299']],
  },
  {
    category: '9. Navratana Boran',
    items: [
      ['I', 'Navratana Boran 20%', 'Pouch', '1kgx25', 219.05, '230', '599'],
      ['II', 'Navratana Boran 20%', 'Pouch', '500gmx20', 238.10, '250', '299'],
      ['III', 'Navratana Boran 10.5%', 'Pouch', '1kgx25', 109.53, '115', '310'],
    ],
  },
  {
    category: '10. Sulphur',
    items: [
      ['I', 'Ratansulf 90% DP', 'Bag', '5Kgx10', 31.43, '33', '460'],
      ['II', 'Power Sulf - Gold', 'Pouch', '1Kgx20', 35.24, '37', '160'],
      ['III', 'Power Sulf - Gold', 'Box', '1Kgx20', 37.15, '39', '170'],
      ['IV', 'Shakti Sulphar', 'Bag', '5Kgx10', 31.43, '33', '699'],
      ['V', 'Navratana Sulf 90 P', 'Pouch', '1Kgx20', 31.43, '33', '150'],
      ['VI', 'Navratana Sulf 90 P', 'Box', '1Kgx20', 33.34, '35', '160'],
      ['VII', 'Navratana Sulf WDG', 'Case', '1Kgx20', 119.05, '125', '325'],
      ['VIII', 'Navratana Chetak WDG', 'Case', '1Kgx25', 123.81, '130', '330'],
    ],
  },
  {
    category: '11. Liquid Fertilizers',
    items: [
      ['I', 'Navratana Tahalka', 'Bottle', '1LtrX10', 238.10, '250', '610'],
      ['II', 'Navratana Tahalka', 'Bottle', '500mlx20', 257.15, '270', '320'],
      ['III', 'Navratana Tahalka', 'Bottle', '250mlx40', 285.72, '300', '230'],
      ['IV', 'Navratana Tahalka', 'Bottle', '100mlx50', 304.77, '320', '115'],
      ['V', 'Navratana shakti GoldTonic', 'Bottle', '500mlx20', 238.10, '250', '309'],
      ['VI', 'Navratana shakti GoldTonic', 'Bottle', '250mlx40', 257.15, '270', '190'],
      ['VII', 'Navratana shakti GoldTonic', 'Bottle', '100mlx50', 314.29, '330', '105'],
    ],
  },
  {
    category: '12. Nitrobenzen Liquid',
    items: [
      ['I', 'Navratana Brahmastra', 'Bottle', '1LtrX10', 323.81, '340', '700'],
      ['II', 'Navratana Brahmastra', 'Bottle', '500mlx20', 352.39, '370', '415'],
      ['III', 'Navratana Brahmastra', 'Bottle', '250mlx40', 371.43, '390', '360'],
      ['IV', 'Navratana Brahmastra', 'Bottle', '100mlx50', 390.48, '410', '120'],
      ['V', 'Navratana Boom GoldTonic', 'Bottle', '500mlx20', 314.29, '330', '370'],
      ['VI', 'Navratana Boom GoldTonic', 'Bottle', '250mlx40', 333.34, '350', '220'],
      ['VII', 'Navratana Boom GoldTonic', 'Bottle', '100mlx50', 352.39, '370', '125'],
    ],
  },
  {
    category: '13. Humic Liquid',
    items: [
      ['I', 'Navratana Humic GoldTonic', 'Bottle', '500mlx20', 247.62, '260', '249'],
      ['II', 'Navratana Humic GoldTonic', 'Bottle', '250mlx40', 266.67, '280', '200'],
      ['III', 'Navratana Humic GoldTonic', 'Bottle', '100mlx50', 323.81, '340', '130'],
    ],
  },
  {
    category: '14. Seaweed Liquid',
    items: [
      ['I', 'Navratana Chamatkar', 'Bottle', '1LtrX10', 361.91, '380', '840'],
      ['II', 'Navratana Chamatkar', 'Bottle', '500mlx20', 390.48, '410', '490'],
      ['III', 'Navratana Chamatkar', 'Bottle', '250mlx40', 409.53, '430', '370'],
      ['IV', 'Navratana Chamatkar', 'Bottle', '100mlx50', 428.58, '450', '225'],
    ],
  },
  {
    category: '15. Ratan Win',
    items: [['15', 'Ratan Win', 'Drop', '5mlx200', 4000.00, '4200', '105/Drop']],
  },
  {
    category: '16. Sarthi Stikar',
    items: [['16', 'Sarthi Stikar', 'Bottle', '50mlx120', 856.20, '899', '150/Bottle']],
  },
  {
    category: '17. Phasal Suraksha Liquid',
    items: [
      ['I', 'Navratana Suraksha Gard', 'Bottle', '1LtrX10', 180.96, '190', '670'],
      ['II', 'Navratana Suraksha Gard', 'Bottle', '500mlx20', 190.48, '200', '360'],
      ['III', 'Navratana Suraksha Gard', 'Bottle', '250mlx40', 247.62, '260', '220'],
      ['IV', 'Navratana Suraksha Gard', 'Bottle', '100mlx50', 285.72, '300', '120'],
    ],
  },
  {
    category: '18. Navratana Trichoderma - 1 Kg',
    items: [['18', 'Navratana Trichoderma - 1 Kg', 'Box', '1Kgx10', 114.29, '120', '350']],
  },
  {
    category: '19. Navratana Fort- 10G',
    items: [['19', 'Navratana Fort- 10G', 'Pouch', '1kgX25', 42.86, '45', '180']],
  },
];

async function importPriceList() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas...');

    // Clear all duplicate/old categories, products, and old dummy orders
    await Promise.all([
      ProductCategory.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
    console.log('Cleared old duplicate categories, products, and dummy orders.');

    let prodIndex = 1;
    for (const group of PRICE_LIST_DATA) {
      const cat = await ProductCategory.create({
        name: group.category,
        description: 'PK Navratana Distributor Price List 2026-27',
      });

      const docs = group.items.map(([srNo, name, packType, outerBag, unitPrice, includeGst, mrp]) => {
        const sku = `PKN-${String(prodIndex++).padStart(3, '0')}`;
        return {
          srNo,
          name,
          sku,
          category: cat._id,
          packType,
          outerBag,
          unit: `${packType} (${outerBag})`,
          unitPrice,
          includeGst,
          mrp,
          gstPercent: 5,
          availabilityStatus: 'Available',
          materialNote: 'Distributor Price List 2026-27',
        };
      });

      await Product.insertMany(docs);
    }

    const totalCats = await ProductCategory.countDocuments();
    const totalProds = await Product.countDocuments();
    console.log(`Imported ${totalCats} Categories and ${totalProds} Products cleanly!`);
    process.exit(0);
  } catch (err) {
    console.error('Import error:', err);
    process.exit(1);
  }
}

importPriceList();
