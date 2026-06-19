import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function MapComponent({ userLocation, recommended, facilities, onMapReady }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // Initialize map
    mapInstance.current = L.map(mapRef.current).setView(
      [userLocation.lat, userLocation.lng],
      13
    );

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapInstance.current);

    // User location marker (blue)
    L.circleMarker([userLocation.lat, userLocation.lng], {
      radius: 8,
      fillColor: '#3B82F6',
      color: '#1E40AF',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.8
    })
      .bindPopup('Your Location')
      .addTo(mapInstance.current);

    // Recommended hospital marker (green)
    if (recommended) {
      L.marker([recommended.lat, recommended.lng], {
        icon: L.icon({
          iconUrl: `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 41" width="25" height="41"><path fill="#22C55E" d="M12.5 0C5.6 0 0 5.6 0 12.5 0 24.1 12.5 41 12.5 41s12.5-16.9 12.5-28.5C25 5.6 19.4 0 12.5 0z"/></svg>`)}`,
          iconSize: [25, 41],
          iconAnchor: [12, 41]
        })
      })
        .bindPopup(
          `<div class="font-bold">${recommended.name}</div><div class="text-sm">${recommended.estimated_travel_time} min away</div>`
        )
        .addTo(mapInstance.current);

      // Draw route line
      L.polyline(
        [
          [userLocation.lat, userLocation.lng],
          [recommended.lat, recommended.lng]
        ],
        {
          color: '#22C55E',
          weight: 3,
          opacity: 0.7,
          dashArray: '5, 10'
        }
      ).addTo(mapInstance.current);

      // Fit bounds
      const group = L.featureGroup([
        L.latLng(userLocation.lat, userLocation.lng),
        L.latLng(recommended.lat, recommended.lng)
      ]);
      mapInstance.current.fitBounds(group.getBounds(), { padding: [50, 50] });
    }

    // Show other facilities as gray markers
    facilities.forEach(f => {
      if (f.id !== recommended?.id) {
        L.circleMarker([f.lat, f.lng], {
          radius: 5,
          fillColor: '#9CA3AF',
          color: '#6B7280',
          weight: 1,
          opacity: 0.6,
          fillOpacity: 0.5
        })
          .bindPopup(
            `<div class="font-bold">${f.name}</div><div class="text-sm">${f.estimated_travel_time} min</div>`
          )
          .addTo(mapInstance.current);
      }
    });

    if (onMapReady) onMapReady();

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
      }
    };
  }, [userLocation, recommended, facilities]);

  return <div ref={mapRef} className="w-full h-96 rounded-lg border border-gray-300" />;
}
