import Order from '../models/Order.js';
import Book from '../models/Book.js';
import User from '../models/User.js';
import paymentService from '../utils/paymentService.js';
import logger from '../config/logger.js';

export const getOrders = async (req, res, next) => {
    try {
        const { 
            page = 1, 
            limit = 10, 
            status, 
            customerId,
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = {};
        
        if (status) filter.status = status;
        
        // Customers can only see their own orders
        if (req.user.role === 'customer') {
            filter.customer = req.user.id;
        } else if (customerId) {
            filter.customer = customerId;
        }

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        const orders = await Order.find(filter)
            .populate('customer', 'name email')
            .populate('books.book', 'title author coverImage price')
            .sort(sort)
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .exec();

        const total = await Order.countDocuments(filter);

        res.json({
            success: true,
            data: orders,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total
            }
        });

    } catch (error) {
        next(error);
    }
};

export const getOrder = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('customer', 'name email phone address')
            .populate('books.book', 'title author isbn coverImage price');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Check if user owns the order or is admin/seller
        if (req.user.role === 'customer' && order.customer._id.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to view this order'
            });
        }

        res.json({
            success: true,
            data: order
        });

    } catch (error) {
        next(error);
    }
};

export const createOrder = async (req, res, next) => {
    const session = await Order.startSession();
    
    try {
        session.startTransaction();

        const { books, paymentMethod, shippingAddress, notes } = req.body;

        // Validate payment method
        if (!paymentService.validatePaymentMethod(paymentMethod)) {
            await session.abortTransaction();
            return res.status(400).json({
                success: false,
                message: 'Invalid payment method'
            });
        }

        // Process books and calculate total
        let totalAmount = 0;
        const orderItems = [];

        for (const item of books) {
            const book = await Book.findById(item.bookId).session(session);
            
            if (!book || !book.isActive) {
                await session.abortTransaction();
                return res.status(404).json({
                    success: false,
                    message: `Book not found: ${item.bookId}`
                });
            }

            if (book.stock < item.quantity) {
                await session.abortTransaction();
                return res.status(400).json({
                    success: false,
                    message: `Insufficient stock for: ${book.title}`
                });
            }

            const itemTotal = book.price * item.quantity;
            totalAmount += itemTotal;

            orderItems.push({
                book: book._id,
                quantity: item.quantity,
                price: book.price
            });

            // Reserve stock (will be updated after payment)
            book.stock -= item.quantity;
            await book.save({ session });
        }

        // Create order
        const order = await Order.create([{
            customer: req.user.id,
            books: orderItems,
            totalAmount,
            paymentMethod,
            shippingAddress: shippingAddress || req.user.address,
            notes
        }], { session });

        // Process payment
        try {
            const paymentResult = await paymentService.processPayment(
                { totalAmount },
                paymentMethod
            );

            // Update order with payment details
            order[0].paymentStatus = 'paid';
            order[0].transactionId = paymentResult.transactionId;
            await order[0].save({ session });

            await session.commitTransaction();

            logger.info(`Order created successfully: ${order[0].orderNumber} for customer ${req.user.email}`);

            // Populate the order before sending response
            await order[0].populate('books.book', 'title author coverImage price');

            res.status(201).json({
                success: true,
                message: 'Order created successfully',
                data: order[0]
            });

        } catch (paymentError) {
            // Payment failed - rollback stock
            await session.abortTransaction();

            logger.error(`Payment failed for order: ${paymentError.message}`);

            res.status(400).json({
                success: false,
                message: `Payment failed: ${paymentError.message}`
            });
        }

    } catch (error) {
        await session.abortTransaction();
        next(error);
    } finally {
        session.endSession();
    }
};

export const updateOrderStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Validate status transition
        const validTransitions = {
            pending: ['confirmed', 'cancelled'],
            confirmed: ['shipped', 'cancelled'],
            shipped: ['delivered'],
            delivered: [],
            cancelled: []
        };

        if (!validTransitions[order.status].includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status transition from ${order.status} to ${status}`
            });
        }

        // Update status and timestamps
        order.status = status;
        
        if (status === 'shipped') {
            order.shippedAt = new Date();
            // Set estimated delivery (7 days from shipping)
            order.estimatedDelivery = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        } else if (status === 'delivered') {
            order.deliveredAt = new Date();
        }

        await order.save();

        logger.info(`Order status updated: ${order.orderNumber} -> ${status} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Order status updated successfully',
            data: order
        });

    } catch (error) {
        next(error);
    }
};

export const cancelOrder = async (req, res, next) => {
    const session = await Order.startSession();
    
    try {
        session.startTransaction();

        const order = await Order.findById(req.params.id).session(session);

        if (!order) {
            await session.abortTransaction();
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Check if user owns the order or is admin/seller
        if (req.user.role === 'customer' && order.customer.toString() !== req.user.id) {
            await session.abortTransaction();
            return res.status(403).json({
                success: false,
                message: 'Not authorized to cancel this order'
            });
        }

        // Check if order can be cancelled
        if (!['pending', 'confirmed'].includes(order.status)) {
            await session.abortTransaction();
            return res.status(400).json({
                success: false,
                message: `Order cannot be cancelled in ${order.status} status`
            });
        }

        // Restore stock
        for (const item of order.books) {
            const book = await Book.findById(item.book._id).session(session);
            if (book) {
                book.stock += item.quantity;
                await book.save({ session });
            }
        }

        // Update order status
        order.status = 'cancelled';
        await order.save({ session });

        // Process refund if payment was made
        if (order.paymentStatus === 'paid' && order.transactionId) {
            await paymentService.refundPayment(order.transactionId, order.totalAmount);
            order.paymentStatus = 'refunded';
            await order.save({ session });
        }

        await session.commitTransaction();

        logger.info(`Order cancelled: ${order.orderNumber} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Order cancelled successfully',
            data: order
        });

    } catch (error) {
        await session.abortTransaction();
        next(error);
    } finally {
        session.endSession();
    }
};

export const getOrderStats = async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;

        const dateFilter = {};
        if (startDate || endDate) {
            dateFilter.createdAt = {};
            if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
            if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
        }

        // Basic stats
        const totalOrders = await Order.countDocuments(dateFilter);
        const totalRevenue = await Order.aggregate([
            { $match: { ...dateFilter, status: { $in: ['confirmed', 'shipped', 'delivered'] } } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
        ]);
        
        const statusCounts = await Order.aggregate([
            { $match: dateFilter },
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]);

        // Recent orders
        const recentOrders = await Order.find(dateFilter)
            .populate('customer', 'name email')
            .sort({ createdAt: -1 })
            .limit(5);

        const stats = {
            totalOrders,
            totalRevenue: totalRevenue[0]?.total || 0,
            statusCounts: statusCounts.reduce((acc, curr) => {
                acc[curr._id] = curr.count;
                return acc;
            }, {}),
            recentOrders
        };

        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        next(error);
    }
};