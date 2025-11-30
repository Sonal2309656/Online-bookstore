import mongoose from 'mongoose';

const authorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Author name is required'],
        trim: true,
        maxlength: [100, 'Author name cannot exceed 100 characters']
    },
    bio: {
        type: String,
        maxlength: [1000, 'Bio cannot exceed 1000 characters']
    },
    birthDate: {
        type: Date
    },
    nationality: {
        type: String,
        maxlength: [50, 'Nationality cannot exceed 50 characters']
    },
    website: {
        type: String,
        validate: {
            validator: function(url) {
                if (!url) return true;
                return /^https?:\/\/.+\..+/.test(url);
            },
            message: 'Please provide a valid website URL'
        }
    },
    photo: {
        type: String // URL to author photo
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Virtual for author's full name
authorSchema.virtual('fullName').get(function() {
    return this.name;
});

// Index for better query performance
authorSchema.index({ name: 1 });
authorSchema.index({ nationality: 1 });

// Static method to find active authors
authorSchema.statics.findActive = function() {
    return this.find({ isActive: true });
};

export default mongoose.model('Author', authorSchema);