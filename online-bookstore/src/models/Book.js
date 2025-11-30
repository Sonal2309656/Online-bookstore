import mongoose from 'mongoose';
import appConfig from '../config/appConfig.js';

const bookSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Book title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Author',
        required: [true, 'Author is required']
    },
    isbn: {
        type: String,
        unique: true,
        sparse: true,
        validate: {
            validator: function(isbn) {
                if (!isbn) return true;
                return /^(?:\d{10}|\d{13})$/.test(isbn.replace(/[-\s]/g, ''));
            },
            message: 'Please provide a valid ISBN (10 or 13 digits)'
        }
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
        min: [0, 'Price cannot be negative'],
        max: [10000, 'Price cannot exceed 10000']
    },
    stock: {
        type: Number,
        required: [true, 'Stock quantity is required'],
        min: [0, 'Stock cannot be negative'],
        default: 0
    },
    category: {
        type: String,
        required: [true, 'Category is required'],
        trim: true
    },
    description: {
        type: String,
        maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    coverImage: {
        type: String // URL to book cover image
    },
    pdfPreview: {
        type: String // URL to PDF preview
    },
    pages: {
        type: Number,
        min: [1, 'Page count must be at least 1']
    },
    publisher: {
        type: String,
        trim: true
    },
    publishedDate: {
        type: Date
    },
    language: {
        type: String,
        default: 'English'
    },
    averageRating: {
        type: Number,
        min: [0, 'Rating cannot be less than 0'],
        max: [5, 'Rating cannot exceed 5'],
        default: 0
    },
    reviewCount: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

// Indexes for better query performance
bookSchema.index({ title: 'text', description: 'text' });
bookSchema.index({ author: 1 });
bookSchema.index({ category: 1 });
bookSchema.index({ price: 1 });
bookSchema.index({ averageRating: -1 });
bookSchema.index({ createdAt: -1 });

// Virtual for book availability
bookSchema.virtual('isAvailable').get(function() {
    return this.stock > 0;
});

// Static method to find available books
bookSchema.statics.findAvailable = function() {
    return this.find({ stock: { $gt: 0 }, isActive: true });
};

// Static method for text search
bookSchema.statics.searchBooks = function(query) {
    return this.find({
        $text: { $search: query },
        isActive: true
    });
};

// Instance method to update stock
bookSchema.methods.updateStock = function(quantity) {
    if (this.stock + quantity < 0) {
        throw new Error('Insufficient stock');
    }
    this.stock += quantity;
    return this.save();
};

// Pre-save middleware to validate author exists
bookSchema.pre('save', async function(next) {
    try {
        const Author = mongoose.model('Author');
        const authorExists = await Author.findById(this.author);
        if (!authorExists) {
            throw new Error('Author not found');
        }
        next();
    } catch (error) {
        next(error);
    }
});

export default mongoose.model('Book', bookSchema);