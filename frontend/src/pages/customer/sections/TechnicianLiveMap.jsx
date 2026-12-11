
import { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap
} from 'react-leaflet';
import L from 'leaflet';

const technicianIcon = L.divIcon({
  className: 'technician-location-marker',
  html: '<div class="technician-marker-pulse"><div class="technician-marker-dot"></div></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});

const MapUpdater = ({ latitude, longitude }) => {
  const map = useMap();

  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom());
  }, [latitude, longitude, map]);

  return null;
};

const TechnicianLiveMap = ({ latitude, longitude }) => {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number'
  ) {
    return <p>Waiting for technician's location...</p>;
  }

  return (
    <div className="technician-live-map">
      <MapContainer
        center={[latitude, longitude]}
        zoom={16}
        scrollWheelZoom={true}
        style={{ height: '300px', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapUpdater
          latitude={latitude}
          longitude={longitude}
        />

        <Marker position={[latitude, longitude]} icon={technicianIcon}>
          <Popup>Technician's current location</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
};

export default TechnicianLiveMap;
