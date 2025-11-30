import express from 'express';
import {
    getAuthors,
    getAuthor,
    createAuthor,
    updateAuthor,
    deleteAuthor,
    uploadAuthorPhoto,
    getAuthorBooks
} from '../controllers/authorController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';
import { handleFileUpload } from '../utils/fileHandler.js';

const router = express.Router();

// Public routes
router.get('/', getAuthors);
router.get('/:id', getAuthor);
router.get('/:id/books', getAuthorBooks);

// Protected routes (Admin only for author management)
router.use(authenticate);

router.post('/', authorize('admin', 'seller'), createAuthor);
router.put('/:id', authorize('admin', 'seller'), updateAuthor);
router.delete('/:id', authorize('admin'), deleteAuthor);
router.post('/:id/photo', authorize('admin', 'seller'), handleFileUpload('authorPhoto'), uploadAuthorPhoto);

export default router;