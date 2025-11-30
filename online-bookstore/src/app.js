import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/authRoutes.js';
import bookRoutes from './routes/bookRoutes.js';
import authorRoutes from './routes/authorRoutes.js';
import orderRoutes from './routes/orderRoutes.js';

import errorHandler from './middlewares/errorHandler.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import logger from './config/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Security middleware
app.use(helmet());
app.use(cors());

// Compression middleware
app.use(compression());

// Logging middleware
app.use(morgan('combined', { 
    stream: { write: (message) => logger.info(message.trim()) } 
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use('/api/', apiLimiter);

// Serve static files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check route
app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is healthy',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV
    });
});

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/books', bookRoutes);
app.use('/api/v1/authors', authorRoutes);
app.use('/api/v1/orders', orderRoutes);

// API documentation route
app.get('/api/v1/docs', (req, res) => {
    res.json({
        success: true,
        message: 'Online Bookstore API Documentation',
        version: '1.0.0',
        endpoints: {
            auth: {
                'POST /api/v1/auth/register': 'Register new user',
                'POST /api/v1/auth/login': 'User login',
                'POST /api/v1/auth/refresh-token': 'Refresh access token',
                'POST /api/v1/auth/logout': 'User logout',
                'GET /api/v1/auth/profile': 'Get user profile',
                'PUT /api/v1/auth/profile': 'Update user profile'
            },
            books: {
                'GET /api/v1/books': 'Get all books (with filters)',
                'GET /api/v1/books/:id': 'Get single book',
                'GET /api/v1/books/author/:authorId': 'Get books by author',
                'POST /api/v1/books': 'Create new book (Seller/Admin)',
                'PUT /api/v1/books/:id': 'Update book (Seller/Admin)',
                'DELETE /api/v1/books/:id': 'Delete book (Seller/Admin)',
                'POST /api/v1/books/:id/image': 'Upload book cover (Seller/Admin)',
                'POST /api/v1/books/:id/pdf': 'Upload book PDF (Seller/Admin)'
            },
            authors: {
                'GET /api/v1/authors': 'Get all authors',
                'GET /api/v1/authors/:id': 'Get single author',
                'GET /api/v1/authors/:id/books': 'Get author books',
                'POST /api/v1/authors': 'Create author (Admin/Seller)',
                'PUT /api/v1/authors/:id': 'Update author (Admin/Seller)',
                'DELETE /api/v1/authors/:id': 'Delete author (Admin)',
                'POST /api/v1/authors/:id/photo': 'Upload author photo (Admin/Seller)'
            },
            orders: {
                'GET /api/v1/orders': 'Get orders',
                'GET /api/v1/orders/stats': 'Get order statistics (Admin/Seller)',
                'GET /api/v1/orders/:id': 'Get single order',
                'POST /api/v1/orders': 'Create new order',
                'PUT /api/v1/orders/:id/cancel': 'Cancel order',
                'PUT /api/v1/orders/:id/status': 'Update order status (Admin/Seller)'
            }
        }
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.originalUrl} not found`
    });
});

// Error handling middleware
app.use(errorHandler);

export default app;