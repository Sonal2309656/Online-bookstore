export default {
    pagination: {
        defaultLimit: 10,
        maxLimit: 100
    },
    roles: {
        ADMIN: 'admin',
        SELLER: 'seller',
        CUSTOMER: 'customer'
    },
    orderStatus: {
        PENDING: 'pending',
        CONFIRMED: 'confirmed',
        SHIPPED: 'shipped',
        DELIVERED: 'delivered',
        CANCELLED: 'cancelled'
    },
    fileUpload: {
        maxSize: process.env.MAX_FILE_SIZE || 5 * 1024 * 1024, // 5MB
        allowedTypes: process.env.ALLOWED_FILE_TYPES ? 
            process.env.ALLOWED_FILE_TYPES.split(',') : 
            ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
    }
};