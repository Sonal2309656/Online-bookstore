import Book from '../models/Book.js';
import Author from '../models/Author.js';
import { getFileUrl } from '../utils/fileHandler.js';
import logger from '../config/logger.js';

export const getBooks = async (req, res, next) => {
    try {
        const {
            page = 1,
            limit = 10,
            category,
            author,
            minPrice,
            maxPrice,
            search,
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build filter object
        const filter = { isActive: true };
        
        if (category) filter.category = new RegExp(category, 'i');
        if (author) filter.author = author;
        if (minPrice || maxPrice) {
            filter.price = {};
            if (minPrice) filter.price.$gte = parseFloat(minPrice);
            if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
        }
        if (search) {
            filter.$text = { $search: search };
        }

        // Build sort object
        const sort = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        // Execute query with population
        const books = await Book.find(filter)
            .populate('author', 'name bio nationality')
            .sort(sort)
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .exec();

        // Get total count for pagination
        const total = await Book.countDocuments(filter);

        logger.info(`Fetched ${books.length} books`);

        res.json({
            success: true,
            data: books,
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

export const getBook = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id)
            .populate('author', 'name bio nationality website')
            .populate('addedBy', 'name email');

        if (!book || !book.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Book not found'
            });
        }

        res.json({
            success: true,
            data: book
        });

    } catch (error) {
        next(error);
    }
};

export const createBook = async (req, res, next) => {
    try {
        const {
            title,
            authorId,
            isbn,
            price,
            stock,
            category,
            description,
            pages,
            publisher,
            publishedDate,
            language
        } = req.body;

        // Check if author exists
        const author = await Author.findById(authorId);
        if (!author) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        // Check if ISBN already exists
        if (isbn) {
            const existingBook = await Book.findOne({ isbn });
            if (existingBook) {
                return res.status(400).json({
                    success: false,
                    message: 'Book with this ISBN already exists'
                });
            }
        }

        const book = await Book.create({
            title,
            author: authorId,
            isbn,
            price: parseFloat(price),
            stock: parseInt(stock),
            category,
            description,
            pages: pages ? parseInt(pages) : undefined,
            publisher,
            publishedDate: publishedDate ? new Date(publishedDate) : undefined,
            language,
            addedBy: req.user.id
        });

        await book.populate('author', 'name bio nationality');

        logger.info(`New book created: ${book.title} by ${req.user.email}`);

        res.status(201).json({
            success: true,
            message: 'Book created successfully',
            data: book
        });

    } catch (error) {
        next(error);
    }
};

export const updateBook = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);

        if (!book) {
            return res.status(404).json({
                success: false,
                message: 'Book not found'
            });
        }

        // Check if user owns the book or is admin
        if (book.addedBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this book'
            });
        }

        const updates = req.body;
        
        // Handle price and stock conversion
        if (updates.price) updates.price = parseFloat(updates.price);
        if (updates.stock) updates.stock = parseInt(updates.stock);
        if (updates.pages) updates.pages = parseInt(updates.pages);
        if (updates.publishedDate) updates.publishedDate = new Date(updates.publishedDate);

        const updatedBook = await Book.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        ).populate('author', 'name bio nationality');

        logger.info(`Book updated: ${updatedBook.title} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Book updated successfully',
            data: updatedBook
        });

    } catch (error) {
        next(error);
    }
};

export const deleteBook = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);

        if (!book) {
            return res.status(404).json({
                success: false,
                message: 'Book not found'
            });
        }

        // Check if user owns the book or is admin
        if (book.addedBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this book'
            });
        }

        // Soft delete by setting isActive to false
        book.isActive = false;
        await book.save();

        logger.info(`Book deleted (soft): ${book.title} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Book deleted successfully'
        });

    } catch (error) {
        next(error);
    }
};

export const uploadBookCover = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        const book = await Book.findById(req.params.id);

        if (!book) {
            return res.status(404).json({
                success: false,
                message: 'Book not found'
            });
        }

        // Check if user owns the book or is admin
        if (book.addedBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this book'
            });
        }

        // Update book with cover image URL
        book.coverImage = getFileUrl(req, req.file.filename);
        await book.save();

        logger.info(`Cover image uploaded for book: ${book.title}`);

        res.json({
            success: true,
            message: 'Book cover uploaded successfully',
            data: {
                fileName: req.file.filename,
                filePath: req.file.path,
                coverImageUrl: book.coverImage,
                uploadedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        next(error);
    }
};

export const uploadBookPdf = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        const book = await Book.findById(req.params.id);

        if (!book) {
            return res.status(404).json({
                success: false,
                message: 'Book not found'
            });
        }

        // Check if user owns the book or is admin
        if (book.addedBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this book'
            });
        }

        // Update book with PDF preview URL
        book.pdfPreview = getFileUrl(req, req.file.filename);
        await book.save();

        logger.info(`PDF preview uploaded for book: ${book.title}`);

        res.json({
            success: true,
            message: 'Book PDF uploaded successfully',
            data: {
                fileName: req.file.filename,
                filePath: req.file.path,
                pdfPreviewUrl: book.pdfPreview,
                uploadedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        next(error);
    }
};

export const getBooksByAuthor = async (req, res, next) => {
    try {
        const { page = 1, limit = 10 } = req.query;

        const books = await Book.find({ 
            author: req.params.authorId,
            isActive: true 
        })
        .populate('author', 'name bio')
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .sort({ createdAt: -1 });

        const total = await Book.countDocuments({ 
            author: req.params.authorId,
            isActive: true 
        });

        res.json({
            success: true,
            data: books,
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