import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import salesRoutes from './routes/sales.js';
import rmRoutes from './routes/rm.js';
import agmRoutes from './routes/agm.js';
import accountantRoutes from './routes/accountant.js';
import factoryRoutes from './routes/factory.js';
import adminRoutes from './routes/admin.js';
import leaveRoutes from './routes/leave.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Fertilizer Management System API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/rm', rmRoutes);
app.use('/api/agm', agmRoutes);
app.use('/api/accountant', accountantRoutes);
app.use('/api/factory', factoryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaves', leaveRoutes);

const PORT = process.env.PORT || 5001;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
