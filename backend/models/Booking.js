
import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    // Optional when customer uploads a problem photo instead
    repairType: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RepairType',
        default: null
    },

    bookingDate: {
        type: Date,
        required: true,
        validate: [
            {
                validator: function (value) {
                    return value instanceof Date && !isNaN(value);
                },
                message: 'Please provide a valid booking date'
            },
            {
                validator: function (value) {
                    return value > new Date();
                },
                message: 'Booking date must be in the future'
            }
        ]
    },

    address: {
        type: String,
        required: true,
        trim: true,
        minlength: 5,
        maxlength: 300
    },

    description: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ''
    },

    // Customer's uploaded appliance/problem photo
    issuePhoto: {
        url: {
            type: String,
            default: ''
        },
        filename: {
            type: String,
            default: ''
        }
    },

    status: {
        type: String,
        enum: [
            'pending',
            'assigned',
            'accepted',
            'rejected',
            'in-progress',
            'completed',
            'cancelled',
            'reassignment-needed'
        ],
        default: 'pending'
    },

    technician: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },


    // Technician live location tracking
    liveTracking: {
        isActive: {
            type: Boolean,
            default: false
        },
        latitude: {
            type: Number,
            default: null
        },
        longitude: {
            type: Number,
            default: null
        },
        lastUpdated: {
            type: Date,
            default: null
        },
        startedAt: {
            type: Date,
            default: null
        },
        stoppedAt: {
            type: Date,
            default: null
        }
    },


    // Four-digit OTP for physical job completion verification
    completionOtp: {
        type: String,
        select: false
    },

    // True only after successful technician OTP verification
    completionOtpVerified: {
        type: Boolean,
        default: false
    },

    declinedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],

    cancelledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },

    cancellationReason: {
        type: String,
        default: ''
    },

    cancellationDetails: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ''
    },

    cancelledAt: {
        type: Date,
        default: null
    },

}, {
    timestamps: true
});

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
