import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import marketRoutes from './routes/marketRoutes.js';
import portfolioRoutes from './routes/portfolioRoutes.js';
import netWorthRoutes from './routes/netWorthRoutes.js';
import savingsRoutes from './routes/savingsRoutes.js';
import aiAdvisorRoutes from './routes/aiAdvisorRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import debtRoutes from './routes/debtRoutes.js';

const app = express();
const PORT = process.env.PORT || 8000;

app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  process.env.FRONTEND_URL,
].filter(Boolean);

const isLocalOrigin = (origin) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

app.use(cors({
  origin: (origin, callback) => {
    // Logging origin for debugging in deployment
    if (origin) console.log(`Incoming request from origin: ${origin}`);
    
    if (
      !origin ||
      isLocalOrigin(origin) ||
      allowedOrigins.includes(origin) ||
      allowedOrigins.some(o => origin.startsWith(o)) ||
      origin.endsWith('.vercel.app') ||
      origin.endsWith('.onrender.com')
    ) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked for origin: ${origin}`);
      callback(null, false); // Deny but don't throw error to avoid 500
    }
  },
  credentials: true,
}));
app.use(express.json());

// Database Connection Helper
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/finwiseai';

let isConnected = false;
const connectDB = async () => {
  if (isConnected || mongoose.connection.readyState >= 1) {
    isConnected = true;
    return;
  }
  await mongoose.connect(MONGO_URI);
  isConnected = true;
  console.log('Connected to MongoDB Successfully');
};

app.get('/health', (req, res) => res.status(200).send('OK'));

// Ensure DB is connected before handling API routes (important for Vercel serverless)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Failed to connect to MongoDB', err);
    res.status(500).json({ error: 'Database connection failed' });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/networth', netWorthRoutes);
app.use('/api/savings', savingsRoutes);
app.use('/api/ai-advisor', aiAdvisorRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api', portfolioRoutes);
app.use('/api/debts', debtRoutes);


if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to connect to MongoDB', err);
    });
}

export default app;
