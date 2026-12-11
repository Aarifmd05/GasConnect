
import { useState } from 'react';
import './BookingsSection.css';

import {
    CalendarCheck,
    Clock,
    HardHat,
    RefreshCw,
    CheckCircle,
    AlertCircle,
    Search,
    ChevronDown
} from 'lucide-react';

function BookingsSection({
    bookings,
    bookingsLoading,
    bookingsError,
    filteredBookings,
    approvedTechnicians,
    selectedTechnicians,
    assigningBooking,
    setSelectedTechnicians,
    handleAssignTechnician,
    fetchBookings,
    formatDateTime,
    getBookingStatusClass,
    searchTerm
}) {
    const [technicianDropdowns, setTechnicianDropdowns] = useState({});
    const [technicianSearches, setTechnicianSearches] = useState({});

    return (
        <div className="admin-bookings-page">

            {/* Welcome Section */}
            <div className="admin-welcome">
                <div>
                    <h1>Booking Management</h1>
                    <p>
                        View customer service requests and assign approved technicians.
                    </p>
                </div>

                <span className="admin-role-label">
                    <CalendarCheck size={17} />
                    {bookings.length} Bookings
                </span>
            </div>

            {/* Booking Summary */}
            <div className="admin-booking-summary">

                <div>
                    <Clock size={19} />
                    <span>
                        Pending: {
                            bookings.filter(b => b.status === 'pending').length
                        }
                    </span>
                </div>

                <div>
                    <HardHat size={19} />
                    <span>
                        Assigned: {
                            bookings.filter(b => b.status === 'assigned').length
                        }
                    </span>
                </div>

                <div>
                    <RefreshCw size={19} />
                    <span>
                        In Progress: {
                            bookings.filter(b => b.status === 'in-progress').length
                        }
                    </span>
                </div>

                <div>
                    <CheckCircle size={19} />
                    <span>
                        Completed: {
                            bookings.filter(b => b.status === 'completed').length
                        }
                    </span>
                </div>

            </div>

            {/* Toolbar */}
            <div className="admin-technician-toolbar">
                <h3>All Service Bookings</h3>

                <button
                    onClick={fetchBookings}
                    disabled={bookingsLoading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {bookingsError && (
                <p className="admin-stat-error">
                    {bookingsError}
                </p>
            )}

            {/* Loading State */}
            {bookingsLoading ? (

                <div className="admin-customer-message">
                    <RefreshCw size={25} />
                    <p>Loading bookings...</p>
                </div>

            ) : bookingsError ? (

                <div className="admin-customer-message">
                    <AlertCircle size={30} />
                    <p>Booking records could not be loaded.</p>
                </div>

            ) : filteredBookings.length === 0 ? (

                <div className="admin-customer-message">
                    <CalendarCheck size={35} />

                    <h3>No bookings found</h3>

                    <p>
                        {searchTerm
                            ? 'Try another search term.'
                            : 'Customer bookings will appear here.'}
                    </p>
                </div>

            ) : (

                /* Booking Table */
                <div className="admin-customer-table-wrapper">
                    <table className="admin-booking-table">

                        <thead>
                            <tr>
                                <th>S.No</th>
                                <th>Customer</th>
                                <th>Repair Service</th>
                                <th>Booking Date</th>
                                <th>Address & Description</th>
                                <th>Technician</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredBookings.map((booking, index) => {

                                const isReassignment =
                                    booking.status === 'reassignment-needed';

                                const previousTechnicianId =
                                    booking.cancelledBy?._id ||
                                    booking.technician?._id;

                                const isDropdownOpen =
                                    !!technicianDropdowns[booking._id];

                                const selectedTechnician =
                                    approvedTechnicians.find(
                                        technician =>
                                            technician._id === selectedTechnicians[booking._id]
                                    );

                                // Filter technicians for reassignment.
                                const eligibleTechnicians =
                                    approvedTechnicians.filter(technician => {
                                        if (
                                            isReassignment &&
                                            technician._id === previousTechnicianId
                                        ) {
                                            return false;
                                        }

                                        return true;
                                    });

                                // Search technicians by name, email or phone.
                                const search =
                                    (technicianSearches[booking._id] || '')
                                        .toLowerCase()
                                        .trim();

                                const availableTechnicians =
                                    eligibleTechnicians.filter(technician => {
                                        if (!search) {
                                            return true;
                                        }

                                        return (
                                            technician.name?.toLowerCase().includes(search) ||
                                            technician.email?.toLowerCase().includes(search) ||
                                            technician.phone?.toLowerCase().includes(search)
                                        );
                                    });

                                const isSelectedTechnicianValid =
                                    eligibleTechnicians.some(
                                        technician =>
                                            technician._id === selectedTechnicians[booking._id]
                                    );

                                return (
                                    <tr key={booking._id}>

                                        <td>{index + 1}</td>

                                        {/* Customer */}
                                        <td>
                                            <strong>
                                                {booking.customer?.name || 'N/A'}
                                            </strong>
                                            <small>
                                                {booking.customer?.email || 'N/A'}
                                            </small>
                                            <small>
                                                {booking.customer?.phone || 'N/A'}
                                            </small>
                                        </td>

                                        {/* Repair Service */}
                                        <td>
                                            <strong>
                                                {booking.repairType?.name || 'N/A'}
                                            </strong>
                                            <small>
                                                ₹{booking.repairType?.price ?? 'N/A'}
                                            </small>
                                        </td>

                                        {/* Booking Date */}
                                        <td>
                                            {formatDateTime(booking.bookingDate)}
                                        </td>

                                        {/* Address */}
                                        <td className="admin-booking-address">
                                            <span>
                                                {booking.address || 'N/A'}
                                            </span>

                                            {booking.description && (
                                                <small>
                                                    {booking.description}
                                                </small>
                                            )}
                                        </td>

                                        {/* Technician */}
                                        <td>
                                            {booking.technician ? (
                                                <>
                                                    <strong>
                                                        {booking.technician.name || 'N/A'}
                                                    </strong>
                                                    <small>
                                                        {booking.technician.phone || ''}
                                                    </small>
                                                </>
                                            ) : (
                                                'Not assigned'
                                            )}
                                        </td>

                                        {/* Status */}
                                        <td>
                                            <span
                                                className={`admin-status-badge ${getBookingStatusClass(booking.status)}`}
                                            >
                                                {booking.status || 'pending'}
                                            </span>
                                        </td>

                                        {/* Action */}
                                        <td>
                                            {['pending', 'rejected', 'reassignment-needed'].includes(booking.status) ? (

                                                <div className="admin-booking-assign">

                                                    {/* Searchable Technician Dropdown */}
                                                    <div className="admin-technician-dropdown">

                                                        <button
                                                            type="button"
                                                            className={`admin-technician-select ${isDropdownOpen ? 'active' : ''}`}
                                                            onClick={() => {
                                                                setTechnicianDropdowns(prev => ({
                                                                    ...prev,
                                                                    [booking._id]: !prev[booking._id]
                                                                }));

                                                                setTechnicianSearches(prev => ({
                                                                    ...prev,
                                                                    [booking._id]: ''
                                                                }));
                                                            }}
                                                        >
                                                            <span>
                                                                {selectedTechnician
                                                                    ? selectedTechnician.name
                                                                    : 'Select Technician'}
                                                            </span>

                                                            <ChevronDown size={17} />
                                                        </button>

                                                        {isDropdownOpen && (
                                                            <div className="admin-technician-dropdown-menu">

                                                                {/* Search Input */}
                                                                <div className="admin-technician-dropdown-search">
                                                                    <Search size={16} />

                                                                    <input
                                                                        type="text"
                                                                        autoFocus
                                                                        placeholder="Search name, email or phone..."
                                                                        value={technicianSearches[booking._id] || ''}
                                                                        onChange={e =>
                                                                            setTechnicianSearches(prev => ({
                                                                                ...prev,
                                                                                [booking._id]: e.target.value
                                                                            }))
                                                                        }
                                                                    />
                                                                </div>

                                                                {/* Technician Results */}
                                                                <div className="admin-technician-options">

                                                                    {availableTechnicians.length > 0 ? (

                                                                        availableTechnicians.map(technician => (
                                                                            <button
                                                                                type="button"
                                                                                key={technician._id}
                                                                                className={`admin-technician-option ${
                                                                                    selectedTechnicians[booking._id] === technician._id
                                                                                        ? 'selected'
                                                                                        : ''
                                                                                }`}
                                                                                onClick={() => {
                                                                                    setSelectedTechnicians(prev => ({
                                                                                        ...prev,
                                                                                        [booking._id]: technician._id
                                                                                    }));

                                                                                    setTechnicianDropdowns(prev => ({
                                                                                        ...prev,
                                                                                        [booking._id]: false
                                                                                    }));

                                                                                    setTechnicianSearches(prev => ({
                                                                                        ...prev,
                                                                                        [booking._id]: ''
                                                                                    }));
                                                                                }}
                                                                            >
                                                                                <span className="admin-technician-option-icon">
                                                                                    <HardHat size={17} />
                                                                                </span>

                                                                                <span className="admin-technician-option-info">
                                                                                    <strong>
                                                                                        {technician.name}
                                                                                    </strong>
                                                                                    <small>
                                                                                        {technician.email || 'No email'}
                                                                                    </small>
                                                                                    <small>
                                                                                        {technician.phone || 'No phone'}
                                                                                    </small>
                                                                                </span>

                                                                                {selectedTechnicians[booking._id] === technician._id && (
                                                                                    <CheckCircle size={17} />
                                                                                )}
                                                                            </button>
                                                                        ))

                                                                    ) : (

                                                                        <p className="admin-no-technicians">
                                                                            No matching technicians found.
                                                                        </p>

                                                                    )}

                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Assign Selected */}
                                                    <button
                                                        onClick={() =>
                                                            handleAssignTechnician(
                                                                booking._id,
                                                                selectedTechnicians[booking._id]
                                                            )
                                                        }
                                                        disabled={
                                                            assigningBooking === booking._id ||
                                                            !isSelectedTechnicianValid
                                                        }
                                                    >
                                                        {assigningBooking === booking._id
                                                            ? 'Assigning...'
                                                            : isReassignment
                                                                ? 'Reassign Technician'
                                                                : 'Assign Selected'}
                                                    </button>

                                                    {/* Assign to All */}
                                                    {!isReassignment && (
                                                        <button
                                                            className="admin-publish-all-button"
                                                            onClick={() =>
                                                                handleAssignTechnician(booking._id, null)
                                                            }
                                                            disabled={
                                                                assigningBooking === booking._id ||
                                                                approvedTechnicians.length === 0
                                                            }
                                                        >
                                                            {assigningBooking === booking._id
                                                                ? 'Publishing...'
                                                                : 'Assign to All'}
                                                        </button>
                                                    )}

                                                </div>

                                            ) : (

                                                <span className="admin-action-completed">
                                                    No action
                                                </span>

                                            )}
                                        </td>

                                    </tr>
                                );
                            })}
                        </tbody>

                    </table>
                </div>
            )}

        </div>
    );
}

export default BookingsSection;
