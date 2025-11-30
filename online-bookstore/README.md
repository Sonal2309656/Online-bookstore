# Online Bookstore Platform

A full-stack Node.js online bookstore platform with RESTful API, JWT authentication, role-based access control, and MongoDB integration.

## Features

-  User Management : Registration, authentication, and profile management
-  Role-Based Access : Admin, Seller, and Customer roles
-  Book Management : CRUD operations for books with file uploads
-  Author Management : Author information and book associations
-  Order Processing : Complete order lifecycle management
-  Payment Integration : Simulated payment processing
-  File Uploads : Book covers and PDF previews
-  API Documentation : Built-in API documentation
-  Testing : Comprehensive unit and integration tests
-  Error Handling : Centralized error handling with logging
-  Security : JWT authentication, rate limiting, and input validation

## Tech Stack

-  Backend : Node.js, Express.js
-  Database : MongoDB with Mongoose
-  Authentication : JWT with refresh tokens
-  File Upload : Multer
-  Testing : Jest, Supertest
-  Logging : Winston
-  Security : Helmet, CORS, bcryptjs

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd online-bookstore