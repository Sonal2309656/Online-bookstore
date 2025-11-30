import logger from '../config/logger.js';

class PaymentService {
    constructor() {
        this.transactionCounter = 1000;
    }

    async processPayment(orderData, paymentMethod) {
        return new Promise((resolve, reject) => {
            // Simulate payment processing delay
            setTimeout(() => {
                try {
                    // Simulate random payment failures (5% failure rate)
                    if (Math.random() < 0.05) {
                        throw new Error('Payment declined by bank');
                    }

                    this.transactionCounter++;
                    const transactionId = `TXN${this.transactionCounter}${Date.now()}`;

                    const paymentResult = {
                        success: true,
                        transactionId: transactionId,
                        amount: orderData.totalAmount,
                        paymentMethod: paymentMethod,
                        status: 'paid',
                        processedAt: new Date().toISOString()
                    };

                    logger.info(`Payment processed successfully: ${transactionId}`);
                    resolve(paymentResult);
                } catch (error) {
                    logger.error(`Payment processing failed: ${error.message}`);
                    reject(error);
                }
            }, 2000); // 2 second delay to simulate payment processing
        });
    }

    async refundPayment(transactionId, amount) {
        return new Promise((resolve) => {
            setTimeout(() => {
                const refundResult = {
                    success: true,
                    refundId: `REF${transactionId}`,
                    transactionId: transactionId,
                    amount: amount,
                    refundedAt: new Date().toISOString()
                };

                logger.info(`Payment refunded: ${transactionId}`);
                resolve(refundResult);
            }, 1000);
        });
    }

    validatePaymentMethod(method) {
        const allowedMethods = ['Credit Card', 'Debit Card', 'PayPal', 'Bank Transfer', 'Cash on Delivery'];
        return allowedMethods.includes(method);
    }
}

export default new PaymentService();