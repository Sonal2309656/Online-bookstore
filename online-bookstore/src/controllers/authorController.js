import Author from '../models/Author.js';
import Book from '../models/Book.js';
import { getFileUrl } from '../utils/fileHandler.js';
import logger from '../config/logger.js';

export const getAuthors = async (req, res, next) => {
    try {
        const { page = 1, limit = 10, search, nationality } = req.query;

        // Build filter object
        const filter = { isActive: true };
        
        if (search) {
            filter.name = new RegExp(search, 'i');
        }
        if (nationality) {
            filter.nationality = new RegExp(nationality, 'i');
        }

        const authors = await Author.find(filter)
            .sort({ name: 1 })
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .exec();

        const total = await Author.countDocuments(filter);

        res.json({
            success: true,
            data: authors,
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

export const getAuthor = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);

        if (!author || !author.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        // Get author's books count
        const booksCount = await Book.countDocuments({ 
            author: author._id,
            isActive: true 
        });

        const authorWithStats = {
            ...author.toObject(),
            booksCount
        };

        res.json({
            success: true,
            data: authorWithStats
        });

    } catch (error) {
        next(error);
    }
};

export const createAuthor = async (req, res, next) => {
    try {
        const { name, bio, birthDate, nationality, website } = req.body;

        // Check if author already exists
        const existingAuthor = await Author.findOne({ 
            name: new RegExp(`^${name}$`, 'i') 
        });
        
        if (existingAuthor) {
            return res.status(400).json({
                success: false,
                message: 'Author with this name already exists'
            });
        }

        const author = await Author.create({
            name,
            bio,
            birthDate: birthDate ? new Date(birthDate) : undefined,
            nationality,
            website
        });

        logger.info(`New author created: ${author.name} by ${req.user.email}`);

        res.status(201).json({
            success: true,
            message: 'Author created successfully',
            data: author
        });

    } catch (error) {
        next(error);
    }
};

export const updateAuthor = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);

        if (!author) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        const updatedAuthor = await Author.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        logger.info(`Author updated: ${updatedAuthor.name} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Author updated successfully',
            data: updatedAuthor
        });

    } catch (error) {
        next(error);
    }
};

export const deleteAuthor = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);

        if (!author) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        // Check if author has books
        const booksCount = await Book.countDocuments({ 
            author: author._id,
            isActive: true 
        });

        if (booksCount > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete author with existing books'
            });
        }

        // Soft delete
        author.isActive = false;
        await author.save();

        logger.info(`Author deleted (soft): ${author.name} by ${req.user.email}`);

        res.json({
            success: true,
            message: 'Author deleted successfully'
        });

    } catch (error) {
        next(error);
    }
};

export const uploadAuthorPhoto = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        const author = await Author.findById(req.params.id);

        if (!author) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        // Update author with photo URL
        author.photo = getFileUrl(req, req.file.filename);
        await author.save();

        logger.info(`Photo uploaded for author: ${author.name}`);

        res.json({
            success: true,
            message: 'Author photo uploaded successfully',
            data: {
                fileName: req.file.filename,
                filePath: req.file.path,
                photoUrl: author.photo,
                uploadedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        next(error);
    }
};

export const getAuthorBooks = async (req, res, next) => {
    try {
        const { page = 1, limit = 10 } = req.query;

        const author = await Author.findById(req.params.id);
        
        if (!author) {
            return res.status(404).json({
                success: false,
                message: 'Author not found'
            });
        }

        const books = await Book.find({ 
            author: req.params.id,
            isActive: true 
        })
        .populate('author', 'name bio')
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .sort({ createdAt: -1 });

        const total = await Book.countDocuments({ 
            author: req.params.id,
            isActive: true 
        });

        res.json({
            success: true,
            data: {
                author: author.name,
                books: books,
                pagination: {
                    current: parseInt(page),
                    pages: Math.ceil(total / limit),
                    total
                }
            }
        });

    } catch (error) {
        next(error);
    }
};