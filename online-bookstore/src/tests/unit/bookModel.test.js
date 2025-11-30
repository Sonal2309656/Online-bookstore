import mongoose from 'mongoose';
import Book from '../../models/Book.js';

describe('Book Model', () => {
    beforeAll(async () => {
        await mongoose.connect(process.env.MONGODB_URI_TEST, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
    });

    afterAll(async () => {
        await mongoose.connection.close();
    });

    afterEach(async () => {
        await Book.deleteMany({});
    });

    it('should require title and price', async () => {
        const book = new Book({
            author: new mongoose.Types.ObjectId(),
            stock: 10,
            category: 'Fiction'
        });

        let error = book.validateSync();
        expect(error.errors['title']).toBeDefined();
        expect(error.errors['price']).toBeDefined();
    });

    it('should create a book with valid data', async () => {
        const bookData = {
            title: 'Test Book',
            author: new mongoose.Types.ObjectId(),
            price: 29.99,
            stock: 10,
            category: 'Fiction',
            description: 'A test book description',
            addedBy: new mongoose.Types.ObjectId()
        };

        const book = await Book.create(bookData);
        expect(book.title).toBe(bookData.title);
        expect(book.price).toBe(bookData.price);
        expect(book.isAvailable).toBe(true);
    });

    it('should validate price is non-negative', async () => {
        const book = new Book({
            title: 'Test Book',
            author: new mongoose.Types.ObjectId(),
            price: -10,
            stock: 10,
            category: 'Fiction',
            addedBy: new mongoose.Types.ObjectId()
        });

        let error = book.validateSync();
        expect(error.errors['price']).toBeDefined();
    });

    it('should update stock correctly', async () => {
        const book = await Book.create({
            title: 'Test Book',
            author: new mongoose.Types.ObjectId(),
            price: 29.99,
            stock: 10,
            category: 'Fiction',
            addedBy: new mongoose.Types.ObjectId()
        });

        await book.updateStock(-2);
        expect(book.stock).toBe(8);

        await expect(book.updateStock(-10)).rejects.toThrow('Insufficient stock');
    });
});