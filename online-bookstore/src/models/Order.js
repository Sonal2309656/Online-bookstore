import mongoose from 'mongoose';
import appConfig from '../config/appConfig.js';

const orderItemSchema = new mongoose.Schema({
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        min: [1, 'Quantity must be at least 1']
    },
    price: {
        type: Number,
        required: true,
        min: [0, 'Price cannot be negative']
    }
});

const orderSchema = new mongoose.Schema({
    orderNumber: {
        type: String,
        unique: true
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    books: [orderItemSchema],
    totalAmount: {
        type: Number,
        required: true,
        min: [0, 'Total amount cannot be negative']
    },
    status: {
        type: String,
        enum: Object.values(appConfig.orderStatus),
        default: appConfig.orderStatus.PENDING
    },
    shippingAddress: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },
    paymentMethod: {
        type: String,
        required: true,
        enum: ['Credit Card', 'Debit Card', 'PayPal', 'Bank Transfer', 'Cash on Delivery']
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'paid', 'failed', 'refunded'],
        default: 'pending'
    },
    transactionId: {
        type: String
    },
    notes: {
        type: String,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    },
    estimatedDelivery: {
        type: Date
    },
    shippedAt: {
        type: Date
    },
    deliveredAt: {
        type: Date
    }
}, {
    timestamps: true
});

// Indexes for better query performance
orderSchema.index({ customer: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderNumber: 1 });

// Pre-save middleware to generate order number
orderSchema.pre('save', async function(next) {
    if (this.isNew && !this.orderNumber) {
        const Order = mongoose.model('Order');
        const count = await Order.countDocuments();
        this.orderNumber = `ORD${String(count + 1).padStart(6, '0')}`;
    }
    next();
});

// Virtual for order status timeline
orderSchema.virtual('statusHistory').get(function() {
    const history = [];
    if (this.createdAt) history.push({ status: 'created', timestamp: this.createdAt });
    if (this.shippedAt) history.push({ status: 'shipped', timestamp: this.shippedAt });
    if (this.deliveredAt) history.push({ status: 'delivered', timestamp: this.deliveredAt });
    return history;
});

// Instance method to calculate total
orderSchema.methods.calculateTotal = function() {
    return this.books.reduce((total, item) => total + (item.price * item.quantity), 0);
};

// Static method to get orders by status
orderSchema.statics.findByStatus = function(status) {
    return this.find({ status }).populate('customer').populate('books.book');
};

// Static method for sales aggregation
orderSchema.statics.getSalesData = function(startDate, endDate) {
    return this.aggregate([
        {
            $match: {
                createdAt: { $gte: startDate, $lte: endDate },
                status: { $in: ['confirmed', 'shipped', 'delivered'] }
            }
        },
        {
            $unwind: '$books'
        },
        {
            $group: {
                _id: '$books.book',
                totalQuantity: { $sum: '$books.quantity' },
                totalRevenue: { $sum: { $multiply: ['$books.quantity', '$books.price'] } }
            }
        },
        {
            $lookup: {
                from: 'books',
                localField: '_id',
                foreignField: '_id',
                as: 'bookDetails'
            }
        },
        {
            $sort: { totalRevenue: -1 }
        }
    ]);
};

export default mongoose.model('Order', orderSchema);