import React, { useEffect, useMemo, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Building2, MapPin, ShieldCheck } from 'lucide-react';

export interface GeofenceOfficePin {
  id: string;
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

interface GoogleGeofenceMapProps {
  officeLat: number;
  officeLng: number;
  officeName?: string;
  radiusMeters: number;
  employeeLat?: number | null;
  employeeLng?: number | null;
  employeeLabel?: string;
  isInsideRadius?: boolean;
  officesList?: GeofenceOfficePin[];
  onPickLocation?: (lat: number, lng: number) => void;
  heightClassName?: string;
  zoom?: number;
  className?: string;
}

const GeofenceCircleOverlay: React.FC<{
  lat: number;
  lng: number;
  radiusMeters: number;
  strokeColor?: string;
  fillColor?: string;
}> = ({
  lat,
  lng,
  radiusMeters,
  strokeColor = '#4f46e5',
  fillColor = '#4f46e5',
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const circle = new mapsLib.Circle({
      map,
      center: { lat, lng },
      radius: Math.max(10, radiusMeters || 100),
      strokeColor,
      strokeOpacity: 0.78,
      strokeWeight: 2,
      fillColor,
      fillOpacity: 0.14,
      clickable: false,
    });

    return () => {
      circle.setMap(null);
    };
  }, [map, mapsLib, lat, lng, radiusMeters, strokeColor, fillColor]);

  return null;
};

const MapCenterSync: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
};

export const GoogleGeofenceMap: React.FC<GoogleGeofenceMapProps> = ({
  officeLat,
  officeLng,
  officeName = 'Kantor Pusat',
  radiusMeters,
  employeeLat,
  employeeLng,
  employeeLabel = 'Titik Lokasi Pegawai',
  isInsideRadius = false,
  officesList,
  onPickLocation,
  heightClassName = 'h-56',
  zoom,
  className = '',
}) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [activeInfoKey, setActiveInfoKey] = useState<string | null>(null);

  const hasValidEmployeeCoords =
    typeof employeeLat === 'number' &&
    typeof employeeLng === 'number' &&
    Number.isFinite(employeeLat) &&
    Number.isFinite(employeeLng) &&
    (employeeLat !== 0 || employeeLng !== 0);

  const center = useMemo(() => {
    if (hasValidEmployeeCoords && !officesList?.length) {
      return {
        lat: (officeLat + (employeeLat as number)) / 2,
        lng: (officeLng + (employeeLng as number)) / 2,
      };
    }
    return {
      lat: Number.isFinite(officeLat) ? officeLat : -6.2246,
      lng: Number.isFinite(officeLng) ? officeLng : 106.8286,
    };
  }, [officeLat, officeLng, employeeLat, employeeLng, hasValidEmployeeCoords, officesList]);

  const computedZoom = useMemo(() => {
    if (typeof zoom === 'number') return zoom;
    if (officesList && officesList.length > 1) return 11;
    if (hasValidEmployeeCoords) {
      const dLat = Math.abs(officeLat - (employeeLat as number));
      const dLng = Math.abs(officeLng - (employeeLng as number));
      const maxDelta = Math.max(dLat, dLng);
      if (maxDelta > 0.15) return 10;
      if (maxDelta > 0.04) return 12;
      if (maxDelta > 0.01) return 14;
      return 16;
    }
    return 16;
  }, [zoom, officesList, hasValidEmployeeCoords, officeLat, officeLng, employeeLat, employeeLng]);

  if (!mapsApiKey) {
    return (
      <div
        className={`relative w-full ${heightClassName} rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <MapPin className="w-6 h-6 text-indigo-500 mb-2" />
        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
          Koordinat Geofence: {officeName}
        </p>
        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
          {officeLat.toFixed(6)}, {officeLng.toFixed(6)} • Radius {radiusMeters}m
        </p>
        {hasValidEmployeeCoords && (
          <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            Lokasi Pegawai: {employeeLat?.toFixed(6)}, {employeeLng?.toFixed(6)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs bg-slate-100 dark:bg-slate-900 ${className}`}
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={center}
        defaultZoom={computedZoom}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        onClick={(ev) => {
          if (onPickLocation && ev.detail?.latLng) {
            onPickLocation(ev.detail.latLng.lat, ev.detail.latLng.lng);
          }
        }}
        className="w-full h-full"
      >
        <MapCenterSync lat={center.lat} lng={center.lng} />
        {officesList && officesList.length > 0 ? (
          officesList.map((office) => (
            <React.Fragment key={office.id}>
              <GeofenceCircleOverlay
                lat={office.latitude}
                lng={office.longitude}
                radiusMeters={office.radiusMeters}
              />
              <AdvancedMarker
                position={{ lat: office.latitude, lng: office.longitude }}
                title={office.name}
                onClick={() => setActiveInfoKey(`office-${office.id}`)}
              >
                <Pin background="#4f46e5" glyphColor="#ffffff" borderColor="#312e81" />
              </AdvancedMarker>
              {activeInfoKey === `office-${office.id}` && (
                <InfoWindow
                  position={{ lat: office.latitude, lng: office.longitude }}
                  onCloseClick={() => setActiveInfoKey(null)}
                >
                  <div className="text-xs text-slate-800 max-w-[200px] space-y-0.5">
                    <p className="font-bold text-indigo-700">{office.name}</p>
                    {office.address && <p className="text-[11px] text-slate-600">{office.address}</p>}
                    <p className="text-[10px] font-mono text-slate-500">
                      Radius: {office.radiusMeters}m
                    </p>
                  </div>
                </InfoWindow>
              )}
            </React.Fragment>
          ))
        ) : (
          <>
            <GeofenceCircleOverlay
              lat={officeLat}
              lng={officeLng}
              radiusMeters={radiusMeters}
            />
            <AdvancedMarker
              position={{ lat: officeLat, lng: officeLng }}
              title={officeName}
              onClick={() => setActiveInfoKey('office-main')}
            >
              <Pin background="#4f46e5" glyphColor="#ffffff" borderColor="#312e81" />
            </AdvancedMarker>
            {activeInfoKey === 'office-main' && (
              <InfoWindow
                position={{ lat: officeLat, lng: officeLng }}
                onCloseClick={() => setActiveInfoKey(null)}
              >
                <div className="text-xs text-slate-800 space-y-0.5">
                  <p className="font-bold text-indigo-700">{officeName}</p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {officeLat.toFixed(6)}, {officeLng.toFixed(6)} • {radiusMeters}m
                  </p>
                </div>
              </InfoWindow>
            )}
          </>
        )}

        {hasValidEmployeeCoords && (
          <>
            <AdvancedMarker
              position={{ lat: employeeLat as number, lng: employeeLng as number }}
              title={employeeLabel}
              onClick={() => setActiveInfoKey('employee-pin')}
            >
              <Pin
                background={isInsideRadius ? '#10b981' : '#f43f5e'}
                glyphColor="#ffffff"
                borderColor={isInsideRadius ? '#065f46' : '#881337'}
              />
            </AdvancedMarker>
            {activeInfoKey === 'employee-pin' && (
              <InfoWindow
                position={{ lat: employeeLat as number, lng: employeeLng as number }}
                onCloseClick={() => setActiveInfoKey(null)}
              >
                <div className="text-xs text-slate-800 space-y-0.5">
                  <p className="font-bold">{employeeLabel}</p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {(employeeLat as number).toFixed(6)}, {(employeeLng as number).toFixed(6)}
                  </p>
                  <p
                    className={`text-[10px] font-bold ${
                      isInsideRadius ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isInsideRadius ? 'Di dalam radius kantor' : 'Di luar radius geofence'}
                  </p>
                </div>
              </InfoWindow>
            )}
          </>
        )}
      </GoogleMap>

      {/* Compact Legend Pill */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-900/95 text-[10px] font-bold text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 shadow-xs">
          <Building2 className="w-3 h-3 text-indigo-600" />
          <span>{officesList && officesList.length > 1 ? `${officesList.length} Kantor` : officeName}</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600/95 text-[10px] font-bold text-white shadow-xs">
          <ShieldCheck className="w-3 h-3" />
          <span>Radius {radiusMeters}m</span>
        </span>
        {onPickLocation && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/95 text-[10px] font-bold text-white shadow-xs">
            <span>Klik peta untuk pilih koordinat</span>
          </span>
        )}
      </div>
    </div>
  );
};
