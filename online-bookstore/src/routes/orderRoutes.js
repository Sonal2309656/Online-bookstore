import express from 'express';
import {
    getOrders,
    getOrder,
    createOrder,
    updateOrderStatus,
    cancelOrder,
    getOrderStats
} from '../controllers/orderController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

// All order routes require authentication
router.use(authenticate);

// Customer and Admin/Seller routes
router.get('/', getOrders);
router.get('/stats', authorize('admin', 'seller'), getOrderStats);
router.get('/:id', getOrder);
router.post('/', createOrder);
router.put('/:id/cancel', cancelOrder);

// Admin/Seller only routes
router.put('/:id/status', authorize('admin', 'seller'), updateOrderStatus);

export default router;