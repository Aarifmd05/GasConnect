
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  MapPin,
  CalendarDays,
  Clock,
  Phone,
  UserRound,
  Wrench,
  CheckCircle2,
  ClipboardList,
  Navigation,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Camera,
  UserCheck
} from 'lucide-react';

import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

import './TrackTechnician.css';

const API_URL = 'http://localhost:3006/api';
const SERVER_URL = 'http://localhost:3006';

const technicianIcon = L.divIcon({
  className: 'technician-location-icon',
  html: '<div>🚐</div>',
  iconSize: [40, 40],
  iconAnchor: [20, 20]
});

const MapUpdater = ({ latitude, longitude }) => {
  const map = useMap();

  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom());
  }, [latitude, longitude, map]);

  return null;
};

const TechnicianLiveMap = ({ booking }) => {
  const tracking = booking.liveTracking || {};

  const latitude = tracking.latitude;
  const longitude = tracking.longitude;

  const validLocation =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  return (
    <div className="tracking-map-section">
      <div className="tracking-section-heading">
        <MapPin size={19} />
        <h4>Technician Live Location</h4>
      </div>

      {!validLocation ? (
        <div className="tracking-map-empty">
          <Navigation size={28} />
          <strong>Waiting for technician location</strong>
          <p>
            The map will appear when your technician starts sharing GPS location.
          </p>
        </div>
      ) : (
        <>
          <div className="tracking-map-status">
            <span className={tracking.isActive ? 'location-active' : 'location-inactive'} />
            {tracking.isActive
              ? 'Live location sharing is active'
              : 'Location sharing is paused. Showing last known location.'}
          </div>

          <MapContainer
            center={[latitude, longitude]}
            zoom={15}
            scrollWheelZoom={true}
            className="tracking-live-map"
            key={booking._id}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapUpdater
              latitude={latitude}
              longitude={longitude}
            />

            <Marker
              position={[latitude, longitude]}
              icon={technicianIcon}
            >
              <Popup>
                Your technician's location
              </Popup>
            </Marker>
          </MapContainer>

          <p className="tracking-map-updated">
            Last updated: {tracking.lastUpdated
              ? new Date(tracking.lastUpdated).toLocaleTimeString('en-IN')
              : 'Not available'}
          </p>
        </>
      )}
    </div>
  );
};

const TrackTechnician = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchBookings();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchBookings(false, true);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const fetchBookings = async (isRefresh = false, silent = false) => {
    try {
      if (isRefresh && !silent) {
        setRefreshing(true);
      } else if (!isRefresh && !silent) {
        setLoading(true);
      }

      setError('');

      const token = sessionStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/bookings/my-bookings`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const activeBookings = (response.data.bookings || []).filter(
        booking =>
          !['completed', 'cancelled'].includes(booking.status)
      );

      setBookings(activeBookings);

    } catch (err) {
      console.error('Failed to fetch tracking details:', err);

      setError(
        err.response?.data?.message ||
        'Unable to load tracking information.'
      );
    } finally {
      if (!silent) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Date unavailable';

    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const formatTime = (date) => {
    if (!date) return '';

    return new Date(date).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPhotoUrl = (photo) => {
    if (!photo) return '';

    const url = typeof photo === 'string' ? photo : photo.url;

    if (!url) return '';

    return url.startsWith('http')
      ? url
      : `${SERVER_URL}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // Seven progress stages
  const progressStages = [
    { label: 'Booking Received', icon: ClipboardList },
    { label: 'Technician Assigned', icon: UserRound },
    { label: 'Booking Accepted', icon: CheckCircle2 },
    { label: 'Technician On The Way', icon: Navigation },
    { label: 'Technician Arrived', icon: MapPin },
    { label: 'Repair In Progress', icon: Wrench },
    { label: 'Repair Completed', icon: ShieldCheck }
  ];

  // Get current progress based on booking status and live tracking
  const getCurrentProgressIndex = (booking) => {
    const status = booking.status;
    const tracking = booking.liveTracking || {};

    if (status === 'completed') return 6;

    if (status === 'in-progress') return 5;

    if (tracking.stoppedAt && !tracking.isActive) return 4;

    if (tracking.isActive || tracking.startedAt) return 3;

    if (status === 'accepted') return 2;

    if (status === 'assigned' && booking.technician) return 1;

    return 0;
  };

  const getProgressMessage = (booking) => {
    const status = booking.status;
    const tracking = booking.liveTracking || {};

    if (status === 'in-progress') {
      return 'Your technician is currently working on your repair.';
    }

    if (tracking.stoppedAt && !tracking.isActive) {
      return 'Your technician has arrived at your location.';
    }

    if (tracking.isActive) {
      return 'Your technician is on the way to your location.';
    }

    if (status === 'accepted') {
      return 'Your technician has accepted the repair request.';
    }

    if (status === 'assigned') {
      return 'A technician has been assigned to your booking.';
    }

    return 'Your booking is waiting for technician assignment.';
  };

  // Render the seven-stage progress timeline
  const renderTimeline = (booking) => {
    const currentIndex = getCurrentProgressIndex(booking);

    return (
      <div className="overview-progress-section">

        <div className="overview-progress-heading">
          <div>
            <h4>Repair Progress</h4>
            <p>Follow every step of your repair service.</p>
          </div>

          <span className="overview-progress-count">
            {currentIndex + 1}/7
          </span>
        </div>

        <div className="overview-progress-timeline">
          {progressStages.map((stage, index) => {
            const StepIcon = stage.icon;
            const completed = index <= currentIndex;
            const current = index === currentIndex;

            return (
              <div
                className={`overview-progress-step ${completed ? 'completed' : 'pending'
                  } ${current ? 'current' : ''}`}
                key={stage.label}
              >
                <div className="overview-progress-icon">
                  {completed ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <StepIcon size={19} />
                  )}
                </div>

                <span className="overview-progress-label">
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="overview-progress-footer">
          {getProgressMessage(booking)}
        </div>

      </div>
    );
  };

  return (
    <div className="track-technician-page">

      {/* Header */}
      <div className="tracking-header">
        <div>
          <h2>Track Technician</h2>
          <p>
            Follow your repair booking and technician assignment status.
          </p>
        </div>

        <button
          className="tracking-refresh-btn"
          onClick={() => fetchBookings(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? 'tracking-spinning' : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="tracking-empty">
          <div className="tracking-loader" />
          <p>Loading your repair tracking details...</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="tracking-error">
          <AlertCircle size={20} />
          <span>{error}</span>
          <button onClick={() => fetchBookings()}>
            Retry
          </button>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && bookings.length === 0 && (
        <div className="tracking-empty">
          <div className="tracking-empty-icon">
            <Wrench size={36} />
          </div>

          <h3>No Active Repair Bookings</h3>

          <p>
            Your active bookings and technician tracking details
            will appear here.
          </p>
        </div>
      )}

      {/* Active Bookings */}
      {!loading && !error && bookings.length > 0 && (
        <div className="tracking-bookings-list">

          {bookings.map((booking) => {
            const photoUrl = getPhotoUrl(booking.issuePhoto);
            const technician = booking.technician;

            return (
              <div
                className="tracking-booking-card"
                key={booking._id}
              >

                {/* Booking Header */}
                <div className="tracking-card-header">
                  <div>
                    <span className="tracking-booking-label">
                      REPAIR BOOKING
                    </span>

                    <h3>
                      {booking.repairType?.name ||
                        'Photo-based Repair Request'}
                    </h3>

                    <small>
                      ID: {booking._id.slice(-8).toUpperCase()}
                    </small>
                  </div>

                  <span className={`tracking-status ${booking.status}`}>
                    {booking.status}
                  </span>
                </div>

                {/* Status Message */}
                <div className="tracking-status-message">
                  <AlertCircle size={18} />
                  <span>{getProgressMessage(booking)}</span>
                </div>

                {/* Seven-Stage Progress */}
                {renderTimeline(booking)}

                {/* Technician Live Map */}
                <TechnicianLiveMap booking={booking} />

                {/* Technician Details */}
                <div className="tracking-technician-section">
                  <div className="tracking-section-heading">
                    <UserCheck size={19} />
                    <h4>Technician Details</h4>
                  </div>

                  {technician ? (
                    <div className="tracking-technician-card">
                      <div className="tracking-technician-avatar">
                        <UserRound size={28} />
                      </div>

                      <div className="tracking-technician-info">
                        <strong>{technician.name}</strong>

                        <span>
                          {technician.specialization ||
                            'Gas Appliance Technician'}
                        </span>

                        {technician.phone && (
                          <a href={`tel:${technician.phone}`}>
                            <Phone size={15} />
                            {technician.phone}
                          </a>
                        )}
                      </div>

                      {technician.phone && (
                        <a
                          href={`tel:${technician.phone}`}
                          className="tracking-call-btn"
                          aria-label="Call technician"
                        >
                          <Phone size={18} />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="tracking-unassigned">
                      <Clock size={19} />
                      <div>
                        <strong>Technician not assigned yet</strong>
                        <p>
                          We will display the technician's details
                          once one is assigned to your booking.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Service Information */}
                <div className="tracking-details-grid">

                  <div className="tracking-detail-item">
                    <CalendarDays size={18} />
                    <div>
                      <span>Service Date</span>
                      <strong>{formatDate(booking.bookingDate)}</strong>
                    </div>
                  </div>

                  <div className="tracking-detail-item">
                    <Clock size={18} />
                    <div>
                      <span>Preferred Time</span>
                      <strong>{formatTime(booking.bookingDate)}</strong>
                    </div>
                  </div>

                  <div className="tracking-detail-item address">
                    <MapPin size={18} />
                    <div>
                      <span>Service Address</span>
                      <strong>{booking.address}</strong>
                    </div>
                  </div>

                </div>

                {/* Problem Description */}
                {booking.description && (
                  <div className="tracking-problem">
                    <strong>Problem Description</strong>
                    <p>{booking.description}</p>
                  </div>
                )}

                {/* Uploaded Photo */}
                {photoUrl && (
                  <div className="tracking-photo">
                    <div>
                      <Camera size={17} />
                      <strong>Uploaded Problem Photo</strong>
                    </div>

                    <a
                      href={photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img
                        src={photoUrl}
                        alt="Customer repair problem"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    </a>
                  </div>
                )}

              </div>
            );
          })}

        </div>
      )}

    </div>
  );
};

export default TrackTechnician;
