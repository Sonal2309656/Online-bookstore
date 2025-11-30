import express from 'express';
import {
    getBooks,
    getBook,
    createBook,
    updateBook,
    deleteBook,
    uploadBookCover,
    uploadBookPdf,
    getBooksByAuthor
} from '../controllers/bookController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';
import { handleFileUpload } from '../utils/fileHandler.js';
import { createBookLimiter } from '../middlewares/rateLimiter.js';
import appConfig from '../config/appConfig.js';

const router = express.Router();

// Public routes
router.get('/', getBooks);
router.get('/:id', getBook);
router.get('/author/:authorId', getBooksByAuthor);

// Protected routes
router.use(authenticate); // All routes below require authentication

// Seller and Admin routes for book management
router.post('/', authorize('seller', 'admin'), createBookLimiter, createBook);
router.put('/:id', authorize('seller', 'admin'), updateBook);
router.delete('/:id', authorize('seller', 'admin'), deleteBook);

// File upload routes
router.post('/:id/image', authorize('seller', 'admin'), handleFileUpload('coverImage'), uploadBookCover);
router.post('/:id/pdf', authorize('seller', 'admin'), handleFileUpload('pdfPreview'), uploadBookPdf);

export default router;