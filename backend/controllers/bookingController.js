
// Business logic for booking API routes.

import mongoose from 'mongoose';
import multer from 'multer';
import { randomInt } from 'crypto';

import User from '../models/User.js';
import Booking from '../models/Booking.js';
import RepairType from '../models/RepairType.js';

// ==========================================
// POST - Customer creates a booking
// ==========================================

export const createBooking = async (req, res) => {
    try {
        if (req.user.role !== 'customer') {
            return res.status(403).json({
                message: 'Only customers can create bookings'
            });
        }

        const {
            repairType,
            bookingDate,
            address,
            description
        } = req.body;

        if (!repairType && !req.file) {
            return res.status(400).json({
                message: 'Please select a repair service or upload a photo.'
            });
        }

        if (!bookingDate || !address) {
            return res.status(400).json({
                message: 'Booking date and address are required'
            });
        }

        if (repairType) {
            if (!mongoose.isValidObjectId(repairType)) {
                return res.status(400).json({
                    message: 'Invalid repair type ID'
                });
            }

            const selectedRepair = await RepairType.findById(repairType);

            if (!selectedRepair) {
                return res.status(404).json({
                    message: 'Repair type not found'
                });
            }
        }

        if (
            typeof address !== 'string' ||
            address.trim().length < 5 ||
            address.trim().length > 300
        ) {
            return res.status(400).json({
                message: 'Address must contain 5 to 300 characters'
            });
        }

        if (
            description !== undefined &&
            (
                typeof description !== 'string' ||
                description.length > 500
            )
        ) {
            return res.status(400).json({
                message: 'Description cannot exceed 500 characters'
            });
        }

        const selectedDate = new Date(bookingDate);

        if (
            isNaN(selectedDate.getTime()) ||
            selectedDate <= new Date()
        ) {
            return res.status(400).json({
                message: 'Please provide a valid future booking date'
            });
        }

        const photoUrl = req.file
            ? `/uploads/bookings/${req.file.filename}`
            : '';

        const newBooking = new Booking({
            customer: req.user.id,
            repairType: repairType || null,
            bookingDate: selectedDate,
            address: address.trim(),
            description: description?.trim() || '',
            issuePhoto: {
                url: photoUrl,
                filename: req.file?.filename || ''
            }
        });

        const savedBooking = await newBooking.save();

        return res.status(201).json({
            message: 'Repair booking created successfully',
            booking: savedBooking
        });

    } catch (error) {
        console.error('Create booking error:', error);

        if (req.file) {
            const fs = await import('fs/promises');
            const path = await import('path');

            await fs.unlink(
                path.join(
                    process.cwd(),
                    'uploads',
                    'bookings',
                    req.file.filename
                )
            ).catch(() => { });
        }

        return res.status(
            error instanceof multer.MulterError ? 400 : 500
        ).json({
            message: error.message || 'Failed to create booking'
        });
    }
};


// ==========================================
// GET - Customer's bookings
// ==========================================

export const getMyBookings = async (req, res) => {
    try {
        if (req.user.role !== 'customer') {
            return res.status(403).json({
                message: 'Only customers can view their bookings'
            });
        }

        const bookings = await Booking.find({
            customer: req.user.id
        })
            .select('+completionOtp')
            .populate('repairType', 'name price')
            .populate('technician', 'name phone specialization averageRating totalReviews completedWorks')
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'Customer bookings fetched successfully',
            bookings
        });

    } catch (error) {
        console.error('Customer bookings error:', error);

        return res.status(500).json({
            message: 'Failed to fetch bookings'
        });
    }
};


// ==========================================
// GET - Admin views all bookings
// ==========================================

export const getAllBookingsForAdmin = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                message: 'Only admins can view all bookings'
            });
        }

        const bookings = await Booking.find()
            .populate('customer', 'name email phone')
            .populate('repairType', 'name price')
            .populate('technician', 'name phone specialization')
            .populate('cancelledBy', 'name phone')
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'All bookings fetched successfully',
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error('Admin bookings error:', error);

        return res.status(500).json({
            message: 'Failed to fetch bookings'
        });
    }
};


// ==========================================
// PUT - Admin assigns booking to technician
// ==========================================


export const assignBookingToTechnician = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                message: 'Only admins can assign bookings'
            });
        }

        const { technicianId } = req.body;
        const bookingId = req.params.id;

        if (!mongoose.isValidObjectId(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const existingBooking = await Booking.findById(bookingId);

        if (!existingBooking) {
            return res.status(404).json({
                message: 'Booking not found'
            });
        }

        const isReassignment =
            existingBooking.status === 'reassignment-needed';

        if (
            !['pending', 'rejected', 'reassignment-needed']
                .includes(existingBooking.status)
        ) {
            return res.status(409).json({
                message: 'This booking cannot be assigned in its current status'
            });
        }

        // Reassignment must always select a new technician.
        if (isReassignment && !technicianId) {
            return res.status(400).json({
                message: 'Please select a technician for reassignment'
            });
        }

        if (technicianId) {
            if (!mongoose.isValidObjectId(technicianId)) {
                return res.status(400).json({
                    message: 'Invalid technician ID'
                });
            }

            const technician = await User.findOne({
                _id: technicianId,
                role: 'technician',
                approvalStatus: 'approved'
            });

            if (!technician) {
                return res.status(404).json({
                    message: 'Approved technician not found'
                });
            }

            // Do not assign the job to the technician who cancelled it.
            const previousTechnicianId =
                existingBooking.cancelledBy || existingBooking.technician;

            if (
                isReassignment &&
                previousTechnicianId &&
                previousTechnicianId.toString() === technicianId.toString()
            ) {
                return res.status(400).json({
                    message: 'Please select a different technician'
                });
            }
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: bookingId,
                status: isReassignment
                    ? 'reassignment-needed'
                    : { $in: ['pending', 'rejected'] }
            },
            {
                $set: {
                    technician: technicianId || null,
                    status: 'assigned',
                    completionOtpVerified: false,

                    // Reset previous technician's location tracking
                    'liveTracking.isActive': false,
                    'liveTracking.latitude': null,
                    'liveTracking.longitude': null,
                    'liveTracking.lastUpdated': null,
                    'liveTracking.startedAt': null,
                    'liveTracking.stoppedAt': null
                },
                $unset: {
                    completionOtp: 1
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        )
            .populate('customer', 'name email phone')
            .populate('repairType', 'name price')
            .populate('technician', 'name phone specialization')
            .populate('cancelledBy', 'name phone');

        if (!booking) {
            return res.status(409).json({
                message: 'Booking status changed. Please refresh and try again.'
            });
        }

        return res.status(200).json({
            message: isReassignment
                ? 'Booking reassigned to a new technician successfully'
                : technicianId
                    ? 'Booking directly assigned to technician successfully'
                    : 'Booking published to all approved technicians successfully',
            booking
        });

    } catch (error) {
        console.error('Admin assignment error:', error);

        return res.status(500).json({
            message: 'Failed to assign booking'
        });
    }
};


// ==========================================
// PUT - Technician accepts or rejects booking
// ==========================================

export const respondToBookingAsTechnician = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can respond to bookings'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const { response } = req.body;
        const technicianId = req.user.id;
        const bookingId = req.params.id;

        if (!['accepted', 'rejected'].includes(response)) {
            return res.status(400).json({
                message: 'Response must be accepted or rejected'
            });
        }

        // ----------------------------------
        // REJECT BOOKING
        // ----------------------------------

        if (response === 'rejected') {

            // Case 1: Directly assigned booking.
            let rejectedBooking = await Booking.findOneAndUpdate(
                {
                    _id: bookingId,
                    technician: technicianId,
                    status: 'assigned'
                },
                {
                    $set: {
                        technician: null,
                        completionOtpVerified: false
                    },
                    $unset: {
                        completionOtp: 1
                    },
                    $addToSet: {
                        declinedBy: technicianId
                    }
                },
                {
                    returnDocument: 'after'
                }
            );

            // Case 2: Shared-pool booking.
            if (!rejectedBooking) {
                rejectedBooking = await Booking.findOneAndUpdate(
                    {
                        _id: bookingId,
                        technician: null,
                        status: 'assigned',
                        declinedBy: { $ne: technicianId }
                    },
                    {
                        $set: {
                            completionOtpVerified: false
                        },
                        $unset: {
                            completionOtp: 1
                        },
                        $addToSet: {
                            declinedBy: technicianId
                        }
                    },
                    {
                        returnDocument: 'after'
                    }
                );
            }

            if (!rejectedBooking) {
                return res.status(409).json({
                    message: 'This booking is no longer available to reject.'
                });
            }

            return res.status(200).json({
                message: 'Booking rejected successfully. It is available to other technicians.',
                booking: rejectedBooking
            });
        }


        // ----------------------------------
        // ACCEPT BOOKING
        // ----------------------------------

        // Generate a random 4-digit OTP.
        // Stored as a string to preserve leading zeros.
        const completionOtp = randomInt(0, 10000)
            .toString()
            .padStart(4, '0');

        // Case 1: Accept shared-pool job.
        // Atomic operation ensures only one technician wins.
        let acceptedBooking = await Booking.findOneAndUpdate(
            {
                _id: bookingId,
                technician: null,
                status: 'assigned',
                declinedBy: { $ne: technicianId }
            },
            {
                $set: {
                    technician: technicianId,
                    status: 'accepted',
                    completionOtp,
                    completionOtpVerified: false
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        // Case 2: Accept directly assigned job.
        if (!acceptedBooking) {
            acceptedBooking = await Booking.findOneAndUpdate(
                {
                    _id: bookingId,
                    technician: technicianId,
                    status: 'assigned'
                },
                {
                    $set: {
                        status: 'accepted',
                        completionOtp,
                        completionOtpVerified: false
                    }
                },
                {
                    returnDocument: 'after',
                    runValidators: true
                }
            );
        }

        if (!acceptedBooking) {
            const existingBooking = await Booking.findById(bookingId)
                .populate('technician', 'name phone');

            if (!existingBooking) {
                return res.status(404).json({
                    message: 'Booking not found'
                });
            }

            if (existingBooking.technician) {
                return res.status(409).json({
                    message: existingBooking.technician._id.toString() === technicianId.toString()
                        ? 'This booking is no longer available.'
                        : `Already accepted by ${existingBooking.technician.name || 'another technician'}`,
                    alreadyAccepted: true,
                    technician: existingBooking.technician.name
                });
            }

            return res.status(409).json({
                message: 'This job is no longer available.',
                alreadyAccepted: false
            });
        }

        await acceptedBooking.populate('customer', 'name email phone');
        await acceptedBooking.populate('repairType', 'name description price');
        await acceptedBooking.populate('technician', 'name phone specialization');

        // completionOtp is select:false, so it is not returned
        // to the technician in this response.
        return res.status(200).json({
            message: 'Congratulations! You accepted this job.',
            booking: acceptedBooking
        });

    } catch (error) {
        console.error('Technician response error:', error);

        return res.status(500).json({
            message: 'Failed to respond to booking'
        });
    }
};


// ==========================================
// GET - Technician's bookings
// ==========================================

export const getTechnicianBookings = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can view bookings'
            });
        }

        const technician = await User.findOne({
            _id: req.user.id,
            role: 'technician',
            approvalStatus: 'approved'
        });

        if (!technician) {
            return res.status(403).json({
                message: 'Your technician account is not approved'
            });
        }

        const bookings = await Booking.find({
            $or: [
                // Shared jobs not yet accepted or rejected.
                {
                    technician: null,
                    status: 'assigned',
                    declinedBy: { $ne: req.user.id }
                },

                // Directly assigned jobs and accepted jobs.
                {
                    technician: req.user.id
                }
            ]
        })
            .populate('customer', 'name email phone')
            .populate('repairType', 'name description price')
            .populate('technician', 'name phone specialization')
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'Technician bookings fetched successfully',
            bookings
        });

    } catch (error) {
        console.error('Technician bookings error:', error);

        return res.status(500).json({
            message: 'Failed to fetch technician bookings'
        });
    }
};


// ==========================================
// PUT - Technician starts repair
// ==========================================

export const updateBookingStatusAsTechnician = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can update repair status'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const { status } = req.body;

        // Completion is no longer allowed through this endpoint.
        // It must use the OTP verification endpoint.
        if (status !== 'in-progress') {
            return res.status(400).json({
                message: 'Only starting a repair is allowed here. Use OTP verification to complete a job.'
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                technician: req.user.id,
                status: 'accepted'
            },
            {
                $set: {
                    status: 'in-progress'
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                message: 'Booking not found or status transition is not allowed'
            });
        }

        return res.status(200).json({
            message: 'Repair started successfully',
            booking
        });

    } catch (error) {
        console.error('Repair status error:', error);

        return res.status(500).json({
            message: 'Failed to update repair status'
        });
    }
};

// Handles PUT /technician/cancel/:id
export const cancelBookingAsTechnician = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can cancel their assigned services'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const { reason, details } = req.body;

        const allowedReasons = [
            'Taking longer than expected',
            'Unable to reach customer',
            'Emergency / Personal reason',
            'Vehicle or equipment problem',
            'Other'
        ];

        if (!allowedReasons.includes(reason)) {
            return res.status(400).json({
                message: 'Please select a valid cancellation reason'
            });
        }

        if (reason === 'Other') {
            if (
                typeof details !== 'string' ||
                details.trim().length < 5 ||
                details.trim().length > 500
            ) {
                return res.status(400).json({
                    message: 'Please provide a reason between 5 and 500 characters'
                });
            }
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                technician: req.user.id,
                status: { $in: ['accepted', 'in-progress'] }
            },
            {
                $set: {
                    status: 'reassignment-needed',
                    cancellationReason: reason,
                    cancellationDetails:
                        reason === 'Other' ? details.trim() : '',
                    cancelledBy: req.user.id,
                    cancelledAt: new Date(),
                    'liveTracking.isActive': false,
                    'liveTracking.stoppedAt': new Date()
                },
                $addToSet: {
                    declinedBy: req.user.id
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        )
            .populate('customer', 'name email phone')
            .populate('technician', 'name phone specialization')
            .populate('repairType', 'name price');

        if (!booking) {
            return res.status(409).json({
                message: 'Booking not found, not assigned to you, or cannot be cancelled'
            });
        }

        return res.status(200).json({
            message: 'Service cancelled successfully. Waiting for admin reassignment.',
            booking
        });

    } catch (error) {
        console.error('Technician cancellation error:', error);

        return res.status(500).json({
            message: 'Failed to cancel service'
        });
    }
};


// ==========================================
// PUT - Technician verifies completion OTP
// ==========================================

export const verifyBookingCompletion = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can verify job completion'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const { otp } = req.body;

        if (!/^\d{4}$/.test(String(otp || ''))) {
            return res.status(400).json({
                message: 'Please enter a valid 4-digit OTP'
            });
        }

        // Only the assigned technician can complete an in-progress job.
        const completedBooking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                technician: req.user.id,
                status: 'in-progress',
                completionOtp: String(otp)
            },
            {
                $set: {
                    status: 'completed',
                    completionOtpVerified: true,
                    'liveTracking.isActive': false,
                    'liveTracking.stoppedAt': new Date()
                },
                $unset: {
                    completionOtp: 1
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!completedBooking) {
            return res.status(400).json({
                message: 'Incorrect OTP or booking is not eligible for completion'
            });
        }

        // Update technician's completed works count.
        const completedWorks = await Booking.countDocuments({
            technician: req.user.id,
            status: 'completed'
        });

        await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: 'technician'
            },
            {
                $set: {
                    completedWorks
                }
            }
        );

        return res.status(200).json({
            message: 'OTP verified successfully. Job marked as completed.',
            booking: completedBooking
        });

    } catch (error) {
        console.error('OTP verification error:', error);

        return res.status(500).json({
            message: 'Failed to verify job completion'
        });
    }
};


// ==========================================
// PUT - Customer cancels booking
// ==========================================

export const cancelBookingAsCustomer = async (req, res) => {
    try {
        if (req.user.role !== 'customer') {
            return res.status(403).json({
                message: 'Only customers can cancel bookings'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                customer: req.user.id,
                status: { $in: ['pending', 'assigned'] }
            },
            {
                $set: {
                    status: 'cancelled',
                    completionOtpVerified: false,
                    'liveTracking.isActive': false,
                    'liveTracking.stoppedAt': new Date()
                },
                $unset: {
                    completionOtp: 1
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                message: 'Booking not found or cannot be cancelled'
            });
        }

        return res.status(200).json({
            message: 'Booking cancelled successfully',
            booking
        });

    } catch (error) {
        console.error('Booking cancellation error:', error);

        return res.status(500).json({
            message: 'Failed to cancel booking'
        });
    }
};


// ==========================================
// PUT - Technician starts live location sharing
// ==========================================

export const startTechnicianLocationTracking = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can share their location'
            });
        }

        const { latitude, longitude } = req.body;
        const bookingId = req.params.id;

        if (!mongoose.isValidObjectId(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        if (
            typeof latitude !== 'number' ||
            typeof longitude !== 'number' ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                message: 'Please provide valid GPS coordinates'
            });
        }

        const technician = await User.findOne({
            _id: req.user.id,
            role: 'technician',
            approvalStatus: 'approved'
        });

        if (!technician) {
            return res.status(403).json({
                message: 'Your technician account is not approved'
            });
        }

        const booking = await Booking.findOne({
            _id: bookingId,
            technician: req.user.id,
            status: 'accepted'
        });

        if (!booking) {
            return res.status(404).json({
                message: 'Accepted booking not found or not assigned to you'
            });
        }

        const now = new Date();

        console.log('Live tracking data:', booking.liveTracking);

        const wasTrackingActive = booking.liveTracking?.isActive || false;

        booking.liveTracking.isActive = true;
        booking.liveTracking.latitude = latitude;
        booking.liveTracking.longitude = longitude;
        booking.liveTracking.lastUpdated = now;

        if (!wasTrackingActive) {
            booking.liveTracking.startedAt = now;
        }

        booking.liveTracking.stoppedAt = null;

        console.log('Booking before save:', booking.liveTracking);

        await booking.save({ validateModifiedOnly: true });

        return res.status(200).json({
            message: 'Live location sharing started',
            liveTracking: booking.liveTracking
        });

    } catch (error) {
        console.error('Start location tracking error:', error);

        return res.status(500).json({
            message: 'Failed to start location sharing'
        });
    }
};


// ==========================================
// PUT - Technician updates live location
// ==========================================

export const updateTechnicianLocation = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can update their location'
            });
        }

        const { latitude, longitude } = req.body;
        const bookingId = req.params.id;

        if (!mongoose.isValidObjectId(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        if (
            typeof latitude !== 'number' ||
            typeof longitude !== 'number' ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                message: 'Please provide valid GPS coordinates'
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: bookingId,
                technician: req.user.id,
                status: 'accepted',
                'liveTracking.isActive': true
            },
            {
                $set: {
                    'liveTracking.latitude': latitude,
                    'liveTracking.longitude': longitude,
                    'liveTracking.lastUpdated': new Date()
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                message: 'Active location tracking not found for this booking'
            });
        }

        return res.status(200).json({
            message: 'Location updated successfully',
            liveTracking: booking.liveTracking
        });

    } catch (error) {
        console.error('Update technician location error:', error);

        return res.status(500).json({
            message: 'Failed to update location'
        });
    }
};


// ==========================================
// PUT - Technician stops live location sharing
// ==========================================

export const stopTechnicianLocationTracking = async (req, res) => {
    try {
        if (req.user.role !== 'technician') {
            return res.status(403).json({
                message: 'Only technicians can stop location sharing'
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID'
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                technician: req.user.id,
                status: 'accepted',
                'liveTracking.isActive': true
            },
            {
                $set: {
                    'liveTracking.isActive': false,
                    'liveTracking.stoppedAt': new Date()
                }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                message: 'Active tracking not found for this booking'
            });
        }

        return res.status(200).json({
            message: 'Location sharing stopped successfully',
            liveTracking: booking.liveTracking
        });

    } catch (error) {
        console.error('Stop location tracking error:', error);

        return res.status(500).json({
            message: 'Failed to stop location sharing'
        });
    }
};
