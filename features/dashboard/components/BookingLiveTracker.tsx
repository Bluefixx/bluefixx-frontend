"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import "leaflet/dist/leaflet.css";
import type L from "leaflet";
import {
  advanceBookingStatusApi,
  getBookingTrackingApi,
  updateBookingLocationApi,
  type BookingTrackingSnapshot,
} from "@/lib/api/bookings";
import { emitWithAck, getSocket } from "@/lib/realtime/socket";

interface BookingLiveTrackerProps {
  bookingId: string;
  role: "customer" | "artisan";
  onStatusChanged?: () => void;
}

type GoogleMapsApi = {
  maps: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
      setCenter: (pos: { lat: number; lng: number }) => void;
      panTo?: (pos: { lat: number; lng: number }) => void;
      setZoom: (z: number) => void;
      getZoom?: () => number;
      setMapTypeId: (id: string) => void;
      fitBounds: (bounds: unknown, padding?: number) => void;
      addListener: (event: string, cb: (e: { latLng?: { lat: () => number; lng: () => number } }) => void) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      setPosition: (pos: { lat: number; lng: number }) => void;
      setIcon: (icon: unknown) => void;
      setMap: (map: unknown) => void;
    };
    Polyline: new (opts: Record<string, unknown>) => {
      setPath: (path: Array<{ lat: number; lng: number }>) => void;
      setOptions: (opts: Record<string, unknown>) => void;
      setMap: (map: unknown) => void;
      addListener?: (event: string, cb: () => void) => void;
    };
    LatLngBounds: new () => {
      extend: (pos: { lat: number; lng: number }) => void;
    };
    SymbolPath: {
      FORWARD_CLOSED_ARROW: unknown;
      CIRCLE: unknown;
    };
  };
};

let googleMapsPromise: Promise<GoogleMapsApi> | null = null;

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  const existing = (window as unknown as { google?: GoogleMapsApi }).google;
  if (existing?.maps?.Map) return Promise.resolve(existing);
  if (googleMapsPromise) return googleMapsPromise;

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const loaded = (window as unknown as { google?: GoogleMapsApi }).google;
      if (loaded?.maps?.Map) resolve(loaded);
      else reject(new Error("Google Maps failed to initialize"));
    };
    script.onerror = () => reject(new Error("Failed to load Google Maps script"));
    document.head.appendChild(script);
  });
  return googleMapsPromise;
}

function decodePolyline(encoded: string): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

function distanceToRouteMeters(
  lat: number,
  lng: number,
  polylinePoints: Array<[number, number]>
): number {
  if (polylinePoints.length === 0) return 0;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const metersPerDegLat = 111_320;
  const metersPerDegLng = 111_320 * cosLat;
  const px = lng * metersPerDegLng;
  const py = lat * metersPerDegLat;

  if (polylinePoints.length === 1) {
    const dx = polylinePoints[0][1] * metersPerDegLng - px;
    const dy = polylinePoints[0][0] * metersPerDegLat - py;
    return Math.hypot(dx, dy);
  }

  let minDist = Infinity;
  for (let i = 0; i < polylinePoints.length - 1; i++) {
    const ax = polylinePoints[i][1] * metersPerDegLng;
    const ay = polylinePoints[i][0] * metersPerDegLat;
    const bx = polylinePoints[i + 1][1] * metersPerDegLng;
    const by = polylinePoints[i + 1][0] * metersPerDegLat;
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq)) : 0;
    const cx = ax + t * vx;
    const cy = ay + t * vy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";

interface NavigationStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  type: string;
  modifier?: string;
}

interface RouteOption {
  geometry: string;
  distanceKm: number;
  etaMinutes: number;
  steps: NavigationStep[];
}

function formatStepDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(1, Math.round(meters))} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatOsrmStepInstruction(step: {
  name?: string;
  maneuver?: { type?: string; modifier?: string };
}): string {
  const type = step.maneuver?.type || "continue";
  const modifier = step.maneuver?.modifier ? step.maneuver.modifier.replaceAll("_", " ") : "";
  const road = step.name?.trim();
  if (type === "arrive") return "Arrive at customer destination";
  if (type === "depart") {
    return road ? `Head ${modifier || "forward"} on ${road}` : `Head ${modifier || "forward"}`;
  }
  if (type === "roundabout" || type === "rotary") {
    return road ? `Take the roundabout onto ${road}` : "Take the roundabout";
  }
  if (type === "turn" || type === "end of road" || type === "fork" || type === "new name") {
    const action = modifier ? `Turn ${modifier}` : "Continue";
    return road ? `${action} onto ${road}` : action;
  }
  return road ? `Continue onto ${road}` : "Continue straight";
}

export default function BookingLiveTracker({
  bookingId,
  role,
  onStatusChanged,
}: BookingLiveTrackerProps) {
  const [snapshot, setSnapshot] = useState<BookingTrackingSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [sharingGps, setSharingGps] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [coarseHint, setCoarseHint] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [mapType, setMapType] = useState<"roadmap" | "hybrid">("roadmap");
  const [usingGoogleMaps, setUsingGoogleMaps] = useState<boolean>(Boolean(GOOGLE_MAPS_KEY));
  const [navigating, setNavigating] = useState(false);
  const [navSteps, setNavSteps] = useState<NavigationStep[]>([]);
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [clientPolyline, setClientPolyline] = useState<string | null>(null);
  const [clientRouteMeta, setClientRouteMeta] = useState<{ distanceKm: number; etaMinutes: number } | null>(null);
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState<number>(0);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [followUser, setFollowUser] = useState<boolean>(true);
  const [rerouting, setRerouting] = useState<boolean>(false);
  const [rerouteNonce, setRerouteNonce] = useState<number>(0);
  const lastNavOriginRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastSpokenKeyRef = useRef<string | null>(null);
  const lastRerouteAtRef = useRef<number>(0);
  const hasZoomedNavRef = useRef<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const autoStartedRef = useRef(false);
  const lastSentAtRef = useRef<number>(0);

  // Google Maps refs
  const gMapRef = useRef<InstanceType<GoogleMapsApi["maps"]["Map"]> | null>(null);
  const gArtisanMarkerRef = useRef<InstanceType<GoogleMapsApi["maps"]["Marker"]> | null>(null);
  const gDestMarkerRef = useRef<InstanceType<GoogleMapsApi["maps"]["Marker"]> | null>(null);
  const gRouteLineRef = useRef<InstanceType<GoogleMapsApi["maps"]["Polyline"]> | null>(null);
  const gAltLinesRef = useRef<Array<InstanceType<GoogleMapsApi["maps"]["Polyline"]>>>([]);

  // Leaflet fallback refs
  const lMapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const lArtisanMarkerRef = useRef<L.Marker | null>(null);
  const lDestMarkerRef = useRef<L.Marker | null>(null);
  const lRouteLineRef = useRef<L.Polyline | null>(null);
  const lAltLinesRef = useRef<L.Polyline[]>([]);

  const speakPrompt = useCallback(
    (text: string) => {
      if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1;
        utterance.pitch = 1;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore browser speech synthesis blocks
      }
    },
    [voiceEnabled]
  );

  const triggerRecalibrate = useCallback(
    (spokenText?: string) => {
      lastNavOriginRef.current = null;
      lastRerouteAtRef.current = Date.now();
      setRerouting(true);
      setRerouteNonce((n) => n + 1);
      if (spokenText) speakPrompt(spokenText);
    },
    [speakPrompt]
  );

  const handleZoom = useCallback((delta: number) => {
    setFollowUser(false);
    if (gMapRef.current) {
      const curr = gMapRef.current.getZoom?.() ?? 15;
      gMapRef.current.setZoom(Math.max(3, Math.min(20, curr + delta)));
    } else if (lMapRef.current) {
      const curr = lMapRef.current.getZoom();
      lMapRef.current.setZoom(Math.max(3, Math.min(19, curr + delta)));
    }
  }, []);

  const handleRecenter = useCallback(() => {
    setFollowUser(true);
    const art = snapshot?.artisan;
    if (art) {
      if (gMapRef.current) {
        gMapRef.current.panTo?.({ lat: art.latitude, lng: art.longitude });
        gMapRef.current.setCenter({ lat: art.latitude, lng: art.longitude });
        gMapRef.current.setZoom(navigating ? 17 : 15);
      } else if (lMapRef.current) {
        lMapRef.current.setView([art.latitude, art.longitude], navigating ? 17 : 15);
      }
    }
  }, [navigating, snapshot?.artisan]);

  const selectRoute = useCallback((idx: number, optionsList?: RouteOption[]) => {
    const list = optionsList ?? routeOptions;
    const opt = list[idx];
    if (!opt) return;
    setSelectedRouteIdx(idx);
    setClientPolyline(opt.geometry);
    setClientRouteMeta({ distanceKm: opt.distanceKm, etaMinutes: opt.etaMinutes });
    setNavSteps(opt.steps);
    lastSpokenKeyRef.current = null;
  }, [routeOptions]);

  const loadSnapshot = useCallback(async () => {
    try {
      const data = await getBookingTrackingApi(bookingId);
      setSnapshot(data);
    } catch {
      // Ignore transient load errors
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    let active = true;
    getBookingTrackingApi(bookingId)
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        if (
          data.trackingActive &&
          !autoStartedRef.current &&
          (role === "customer" || (role === "artisan" && data.status === "ON_THE_WAY"))
        ) {
          autoStartedRef.current = true;
          setSharingGps(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId, role]);

  // Socket.IO subscription using shared socket client
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const joinRoom = () => {
      void emitWithAck<BookingTrackingSnapshot>(socket, "booking.tracking.join", { bookingId })
        .then((data) => {
          if (data?.bookingId === bookingId) setSnapshot(data);
        })
        .catch(() => {});
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on("connect", joinRoom);

    const onLocationUpdated = (data: BookingTrackingSnapshot) => {
      if (data?.bookingId === bookingId) setSnapshot(data);
    };

    const onTrackingEnded = (payload: { bookingId?: string }) => {
      if (payload?.bookingId === bookingId) {
        setSharingGps(false);
        void loadSnapshot();
        onStatusChanged?.();
      }
    };

    socket.on("booking.location.updated", onLocationUpdated);
    socket.on("booking.tracking.ended", onTrackingEnded);

    return () => {
      socket.emit("booking.tracking.leave", { bookingId });
      socket.off("connect", joinRoom);
      socket.off("booking.location.updated", onLocationUpdated);
      socket.off("booking.tracking.ended", onTrackingEnded);
    };
  }, [bookingId, loadSnapshot, onStatusChanged]);

  const sendLocationPayload = useCallback(
    async (
      payload: {
        latitude: number;
        longitude: number;
        accuracyMeters: number;
        source?: "GPS" | "MAP_PIN";
        heading?: number;
        speedMps?: number;
        capturedAt: string;
      },
      keepHint = false
    ) => {
      if (!keepHint) setCoarseHint(null);
      const socket = getSocket();
      if (socket?.connected) {
        try {
          const updated = await emitWithAck<BookingTrackingSnapshot>(
            socket,
            "booking.location.update",
            { bookingId, ...payload }
          );
          if (updated?.bookingId === bookingId) setSnapshot(updated);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to send location.");
        }
      } else {
        try {
          const updated = await updateBookingLocationApi(bookingId, payload);
          setSnapshot(updated);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to update location.");
        }
      }
    },
    [bookingId]
  );

  // Device GPS watchPosition stream
  useEffect(() => {
    if (!sharingGps) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return;
    }

    const sendCoords = async (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy, heading, speed } = pos.coords;
      setGpsAccuracy(Math.round(accuracy));
      const isCoarse = accuracy > 150;
      if (isCoarse) {
        setCoarseHint(
          `Browser location is approximate (±${Math.round(accuracy)}m). Using it to show routes — click your exact spot on the map to refine your pin.`
        );
      }

      const now = Date.now();
      if (now - lastSentAtRef.current < 4500) return;
      lastSentAtRef.current = now;
      const capturedMs =
        pos.timestamp && Math.abs(now - pos.timestamp) < 60_000 ? pos.timestamp : now;

      await sendLocationPayload(
        {
          latitude,
          longitude,
          accuracyMeters: Math.min(Math.round(accuracy), 5000),
          source: isCoarse ? "MAP_PIN" : "GPS",
          ...(typeof heading === "number" && Number.isFinite(heading) && heading >= 0
            ? { heading }
            : {}),
          ...(typeof speed === "number" && Number.isFinite(speed) && speed >= 0 ? { speedMps: speed } : {}),
          capturedAt: new Date(capturedMs).toISOString(),
        },
        isCoarse
      );
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void sendCoords(pos);
      },
      (err) => {
        setCoarseHint(err.message || "Enable location access or click on the map to set your pin.");
        setSharingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [bookingId, sendLocationPayload, sharingGps]);

  // Toggle Google Maps satellite / roadmap view
  useEffect(() => {
    if (gMapRef.current) {
      gMapRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  // Fetch turn-by-turn navigation steps, primary route, & alternate routes whenever artisan & destination are available
  useEffect(() => {
    const art = snapshot?.artisan;
    const dest = snapshot?.destination;
    if (!art || !dest) return;
    if (!navigating && snapshot?.encodedPolyline) return;

    const prev = lastNavOriginRef.current;
    if (
      prev &&
      Math.abs(prev.lat - art.latitude) < 0.0002 &&
      Math.abs(prev.lng - art.longitude) < 0.0002 &&
      (routeOptions.length > 0 || clientPolyline || navSteps.length > 0)
    ) {
      return;
    }
    lastNavOriginRef.current = { lat: art.latitude, lng: art.longitude };

    let cancelled = false;
    const url = `https://router.project-osrm.org/route/v1/driving/${art.longitude},${art.latitude};${dest.longitude},${dest.latitude}?overview=full&geometries=polyline&steps=true&alternatives=true`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: string;
          legs?: Array<{
            steps?: Array<{
              distance?: number;
              duration?: number;
              name?: string;
              maneuver?: { type?: string; modifier?: string };
            }>;
          }>;
        }>;
      } | null) => {
        if (cancelled || !data?.routes?.length) return;
        const parsedOptions: RouteOption[] = data.routes
          .filter((r) => Boolean(r.geometry))
          .map((r) => ({
            geometry: r.geometry as string,
            distanceKm:
              typeof r.distance === "number"
                ? Math.round((r.distance / 1000) * 100) / 100
                : 0,
            etaMinutes:
              typeof r.duration === "number"
                ? Math.max(1, Math.ceil(r.duration / 60))
                : 1,
            steps: (r.legs?.[0]?.steps || []).map((s) => ({
              instruction: formatOsrmStepInstruction(s),
              distanceMeters: s.distance ?? 0,
              durationSeconds: s.duration ?? 0,
              type: s.maneuver?.type || "continue",
              modifier: s.maneuver?.modifier,
            })),
          }));
        if (parsedOptions.length === 0) return;
        setRouteOptions(parsedOptions);
        setSelectedRouteIdx(0);
        setClientPolyline(parsedOptions[0].geometry);
        setClientRouteMeta({
          distanceKm: parsedOptions[0].distanceKm,
          etaMinutes: parsedOptions[0].etaMinutes,
        });
        setNavSteps(parsedOptions[0].steps);
        setRerouting(false);
      })
      .catch(() => {
        setRerouting(false);
        // Keep straight-line fallback if OSRM is unreachable
      });

    return () => {
      cancelled = true;
    };
  }, [
    snapshot?.artisan?.latitude,
    snapshot?.artisan?.longitude,
    snapshot?.destination?.latitude,
    snapshot?.destination?.longitude,
    snapshot?.encodedPolyline,
    navigating,
    clientPolyline,
    navSteps.length,
    routeOptions.length,
    rerouteNonce,
  ]);

  // Speak turn-by-turn driving voice prompts when navigation is active
  useEffect(() => {
    if (!navigating || role !== "artisan" || !voiceEnabled) return;
    if (navSteps.length === 0) return;
    const step = navSteps[0];
    const key = `${selectedRouteIdx}:${step.instruction}:${Math.round(step.distanceMeters / 50)}`;
    if (lastSpokenKeyRef.current === key) return;
    const isInitial = lastSpokenKeyRef.current === null;
    lastSpokenKeyRef.current = key;
    const prefix = isInitial ? "Starting navigation. " : "";
    speakPrompt(`${prefix}In ${formatStepDistance(step.distanceMeters)}, ${step.instruction}`);
  }, [navigating, role, voiceEnabled, navSteps, selectedRouteIdx, speakPrompt]);

  // Auto-recalibrate route if artisan deviates > 60m off the active driving route
  useEffect(() => {
    if (!navigating || role !== "artisan" || rerouting) return;
    const art = snapshot?.artisan;
    const activePolyline =
      routeOptions[selectedRouteIdx]?.geometry ||
      clientPolyline ||
      snapshot?.encodedPolyline;
    if (!art || !activePolyline) return;

    const decoded = decodePolyline(activePolyline);
    if (decoded.length < 2) return;
    const offRouteMeters = distanceToRouteMeters(art.latitude, art.longitude, decoded);
    if (offRouteMeters > 60 && Date.now() - lastRerouteAtRef.current > 8000) {
      triggerRecalibrate("Off route. Recalculating route.");
    }
  }, [
    navigating,
    role,
    rerouting,
    snapshot?.artisan?.latitude,
    snapshot?.artisan?.longitude,
    routeOptions,
    selectedRouteIdx,
    clientPolyline,
    snapshot?.encodedPolyline,
    triggerRecalibrate,
  ]);

  // Cancel any active speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Render Google Maps (primary) or Leaflet (fallback)
  useEffect(() => {
    let cancelled = false;
    if (!mapContainerRef.current || !snapshot?.destination) return;
    const dest = snapshot.destination;

    const renderGoogle = async () => {
      const google = await loadGoogleMaps(GOOGLE_MAPS_KEY);
      if (cancelled || !mapContainerRef.current) return;

      if (!gMapRef.current) {
        gMapRef.current = new google.maps.Map(mapContainerRef.current, {
          center: { lat: dest.latitude, lng: dest.longitude },
          zoom: 15,
          mapTypeId: mapType,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
          scrollwheel: true,
          gestureHandling: "greedy",
        });
        gMapRef.current.addListener("dragstart", () => {
          setFollowUser(false);
        });
        gMapRef.current.addListener("click", (e) => {
          if (!e.latLng) return;
          void sendLocationPayload({
            latitude: e.latLng.lat(),
            longitude: e.latLng.lng(),
            accuracyMeters: 5,
            source: "MAP_PIN",
            capturedAt: new Date().toISOString(),
          }).then(() => {
            toast.success(
              role === "customer" ? "Customer pin updated on map." : "Artisan pin updated on map."
            );
          });
        });
      }

      const map = gMapRef.current;
      const destPos = { lat: dest.latitude, lng: dest.longitude };
      const destIcon = {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: "#001B40",
        fillOpacity: 1,
        strokeColor: "#FFFFFF",
        strokeWeight: 3,
      };

      if (!gDestMarkerRef.current) {
        gDestMarkerRef.current = new google.maps.Marker({
          position: destPos,
          map,
          icon: destIcon,
          title: "Customer Destination",
          label: { text: "C", color: "#FFFFFF", fontWeight: "700", fontSize: "11px" },
        });
      } else {
        gDestMarkerRef.current.setPosition(destPos);
      }

      if (snapshot.artisan) {
        const art = snapshot.artisan;
        const artPos = { lat: art.latitude, lng: art.longitude };
        // Bolt/Uber-style rotating directional arrow pointer
        const artIcon = {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 6,
          rotation: art.heading ?? 0,
          fillColor: "#059669",
          fillOpacity: 1,
          strokeColor: "#FFFFFF",
          strokeWeight: 2,
        };

        if (!gArtisanMarkerRef.current) {
          gArtisanMarkerRef.current = new google.maps.Marker({
            position: artPos,
            map,
            icon: artIcon,
            title: "Artisan Live Location",
          });
        } else {
          gArtisanMarkerRef.current.setPosition(artPos);
          gArtisanMarkerRef.current.setIcon(artIcon);
        }

        const activePolyline =
          routeOptions[selectedRouteIdx]?.geometry ||
          clientPolyline ||
          snapshot.encodedPolyline;
        const decoded = activePolyline ? decodePolyline(activePolyline) : [];
        const path =
          decoded.length > 1
            ? decoded.map(([lat, lng]) => ({ lat, lng }))
            : [artPos, destPos];

        // Clear and render alternate driving routes in muted slate (Google Maps style)
        for (const altLine of gAltLinesRef.current) {
          altLine.setMap(null);
        }
        gAltLinesRef.current = [];
        const bounds = new google.maps.LatLngBounds();

        routeOptions.forEach((opt, idx) => {
          if (idx === selectedRouteIdx) return;
          const altDecoded = decodePolyline(opt.geometry);
          if (altDecoded.length <= 1) return;
          const altPath = altDecoded.map(([lat, lng]) => ({ lat, lng }));
          for (const p of altPath) bounds.extend(p);
          const altLine = new google.maps.Polyline({
            path: altPath,
            map,
            strokeColor: "#64748B",
            strokeOpacity: 0.75,
            strokeWeight: 5,
            clickable: true,
            zIndex: 5,
          });
          altLine.addListener?.("click", () => selectRoute(idx, routeOptions));
          gAltLinesRef.current.push(altLine);
        });

        const lineIcons = [
          {
            icon: {
              path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 3,
              strokeColor: "#FFFFFF",
              fillColor: "#FFFFFF",
              fillOpacity: 1,
            },
            offset: "24px",
            repeat: "64px",
          },
        ];

        if (!gRouteLineRef.current) {
          gRouteLineRef.current = new google.maps.Polyline({
            path,
            map,
            strokeColor: "#DC2626",
            strokeOpacity: 1,
            strokeWeight: navigating ? 7 : 6,
            icons: lineIcons,
            zIndex: 10,
          });
        } else {
          gRouteLineRef.current.setPath(path);
          gRouteLineRef.current.setOptions({
            strokeColor: "#DC2626",
            strokeOpacity: 1,
            strokeWeight: navigating ? 7 : 6,
            icons: lineIcons,
            zIndex: 10,
          });
        }

        for (const p of path) bounds.extend(p);
        if (navigating && followUser) {
          map.panTo?.(artPos);
          map.setCenter(artPos);
          if (!hasZoomedNavRef.current) {
            hasZoomedNavRef.current = true;
            map.setZoom(17);
          }
        } else if (followUser) {
          map.fitBounds(bounds, 50);
        }
      } else if (followUser) {
        map.setCenter(destPos);
      }
    };

    const renderLeaflet = async () => {
      if (!leafletRef.current) {
        const mod = await import("leaflet");
        if (cancelled) return;
        leafletRef.current = mod.default ?? mod;
      }
      const leaflet = leafletRef.current;
      if (!mapContainerRef.current) return;

      if (!lMapRef.current) {
        lMapRef.current = leaflet.map(mapContainerRef.current, {
          center: [dest.latitude, dest.longitude],
          zoom: 15,
          zoomControl: true,
          scrollWheelZoom: true,
        });
        lMapRef.current.on("dragstart", () => {
          setFollowUser(false);
        });
        leaflet
          .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
          })
          .addTo(lMapRef.current);
        lMapRef.current.on("click", (e: L.LeafletMouseEvent) => {
          void sendLocationPayload({
            latitude: e.latlng.lat,
            longitude: e.latlng.lng,
            accuracyMeters: 5,
            source: "MAP_PIN",
            capturedAt: new Date().toISOString(),
          }).then(() => {
            toast.success(
              role === "customer" ? "Customer pin updated on map." : "Artisan pin updated on map."
            );
          });
        });
      }

      const map = lMapRef.current;
      const destIcon = leaflet.divIcon({
        className: "",
        html: `<div style="background:#001B40;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">Customer</div>`,
        iconSize: [78, 24],
        iconAnchor: [39, 12],
      });

      if (!lDestMarkerRef.current) {
        lDestMarkerRef.current = leaflet
          .marker([dest.latitude, dest.longitude], { icon: destIcon })
          .addTo(map);
      } else {
        lDestMarkerRef.current.setLatLng([dest.latitude, dest.longitude]);
      }

      if (snapshot.artisan) {
        const art = snapshot.artisan;
        const artIcon = leaflet.divIcon({
          className: "",
          html: `<div style="background:#059669;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">Artisan</div>`,
          iconSize: [68, 24],
          iconAnchor: [34, 12],
        });
        if (!lArtisanMarkerRef.current) {
          lArtisanMarkerRef.current = leaflet
            .marker([art.latitude, art.longitude], { icon: artIcon })
            .addTo(map);
        } else {
          lArtisanMarkerRef.current.setLatLng([art.latitude, art.longitude]);
        }

        const activePolyline =
          routeOptions[selectedRouteIdx]?.geometry ||
          clientPolyline ||
          snapshot.encodedPolyline;
        const decoded = activePolyline ? decodePolyline(activePolyline) : [];
        const latLngs: L.LatLngExpression[] =
          decoded.length > 1
            ? decoded
            : [
                [art.latitude, art.longitude],
                [dest.latitude, dest.longitude],
              ];

        for (const altLine of lAltLinesRef.current) {
          altLine.remove();
        }
        lAltLinesRef.current = [];
        const allLatLngs: L.LatLngExpression[] = [...latLngs];
        routeOptions.forEach((opt, idx) => {
          if (idx === selectedRouteIdx) return;
          const altDecoded = decodePolyline(opt.geometry);
          if (altDecoded.length <= 1) return;
          allLatLngs.push(...altDecoded);
          const altLine = leaflet
            .polyline(altDecoded, {
              color: "#64748B",
              weight: 5,
              opacity: 0.75,
            })
            .addTo(map);
          altLine.on("click", () => selectRoute(idx, routeOptions));
          lAltLinesRef.current.push(altLine);
        });

        if (!lRouteLineRef.current) {
          lRouteLineRef.current = leaflet
            .polyline(latLngs, {
              color: "#DC2626",
              weight: navigating ? 7 : 6,
              opacity: 0.95,
              dashArray: decoded.length > 1 ? undefined : "6 6",
            })
            .addTo(map);
        } else {
          lRouteLineRef.current.setLatLngs(latLngs);
          lRouteLineRef.current.setStyle({
            color: "#DC2626",
            weight: navigating ? 7 : 6,
            opacity: 0.95,
            dashArray: decoded.length > 1 ? undefined : "6 6",
          });
        }
        lRouteLineRef.current.bringToFront();
        if (navigating && followUser) {
          if (!hasZoomedNavRef.current) {
            hasZoomedNavRef.current = true;
            map.setView([art.latitude, art.longitude], 17);
          } else {
            map.panTo([art.latitude, art.longitude]);
          }
        } else if (followUser) {
          map.fitBounds(leaflet.latLngBounds(allLatLngs), { padding: [45, 45], maxZoom: 16 });
        }
      } else if (followUser) {
        map.setView([dest.latitude, dest.longitude], 15);
      }
    };

    if (GOOGLE_MAPS_KEY && usingGoogleMaps) {
      renderGoogle().catch(() => {
        if (!cancelled) {
          setUsingGoogleMaps(false);
          void renderLeaflet();
        }
      });
    } else {
      void renderLeaflet();
    }

    return () => {
      cancelled = true;
    };
  }, [mapType, role, sendLocationPayload, snapshot, usingGoogleMaps, clientPolyline, navigating, routeOptions, selectedRouteIdx, selectRoute, followUser]);

  useEffect(() => {
    return () => {
      lMapRef.current?.remove();
      lMapRef.current = null;
      lArtisanMarkerRef.current = null;
      lDestMarkerRef.current = null;
      lRouteLineRef.current = null;
      gArtisanMarkerRef.current?.setMap(null);
      gDestMarkerRef.current?.setMap(null);
      gRouteLineRef.current?.setMap(null);
      gMapRef.current = null;
    };
  }, []);

  const handleAdvanceStatus = async (nextStatus: "ON_THE_WAY" | "ARRIVED") => {
    setUpdatingStatus(true);
    try {
      await advanceBookingStatusApi(bookingId, nextStatus);
      toast.success(nextStatus === "ON_THE_WAY" ? "Marked as on the way." : "Marked as arrived.");
      if (nextStatus === "ON_THE_WAY") setSharingGps(true);
      if (nextStatus === "ARRIVED") setSharingGps(false);
      await loadSnapshot();
      onStatusChanged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update booking status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading || !snapshot || !snapshot.trackingActive) return null;

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-200/80 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="font-heading font-bold text-base sm:text-lg text-[#0F1115]">
              Live Location Tracker
            </h3>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
              {snapshot.destination?.source === "LIVE_GPS" ? "Customer Live GPS" : "Saved Address"}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {snapshot.destination?.address || "Customer destination ready"}
            {snapshot.destination?.instructions ? ` · ${snapshot.destination.instructions}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {snapshot.distanceKm !== null && (
            <span className="px-3 py-1 rounded-xl bg-neutral-100 text-xs font-semibold text-neutral-800">
              {snapshot.distanceKm} km away · ~{snapshot.etaMinutes ?? 1} min
              {snapshot.etaSource === "GOOGLE_ROUTES" ? " (live traffic)" : ""}
            </span>
          )}
          {usingGoogleMaps && (
            <button
              type="button"
              onClick={() => setMapType((m) => (m === "roadmap" ? "hybrid" : "roadmap"))}
              className="px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-neutral-800 cursor-pointer"
            >
              {mapType === "roadmap" ? "Satellite View" : "Map View"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSharingGps((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              sharingGps
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "bg-[#001B40] text-white hover:bg-[#052F5F]"
            }`}
          >
            {sharingGps
              ? `Sharing GPS${gpsAccuracy !== null ? ` (±${gpsAccuracy}m)` : ""}`
              : role === "customer"
              ? "Share My Exact GPS"
              : "Start Live GPS"}
          </button>
          {role === "artisan" && (
            <button
              type="button"
              onClick={() => {
                setNavigating((prev) => {
                  const next = !prev;
                  if (next) {
                    setSharingGps(true);
                    setFollowUser(true);
                    hasZoomedNavRef.current = false;
                    lastSpokenKeyRef.current = null;
                  } else {
                    setRerouting(false);
                    if (typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                  }
                  return next;
                });
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-colors ${
                navigating
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              {navigating ? "Stop Navigation" : "Start Navigation"}
            </button>
          )}
          {role === "artisan" && snapshot.navigationUrl && (
            <a
              href={snapshot.navigationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-neutral-700"
            >
              Google Maps ↗
            </a>
          )}
        </div>
      </div>

      {coarseHint && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
          {coarseHint}
        </div>
      )}

      {role === "artisan" && (
        <div className="flex items-center gap-2 flex-wrap">
          {snapshot.status === "ACCEPTED" && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => void handleAdvanceStatus("ON_THE_WAY")}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              I&apos;m On The Way
            </button>
          )}
          {snapshot.status === "ON_THE_WAY" && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() => void handleAdvanceStatus("ARRIVED")}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Mark as Arrived
            </button>
          )}
        </div>
      )}

      {navigating && role === "artisan" && (
        <div className="rounded-2xl bg-[#001B40] text-white p-4 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wide text-emerald-300 font-bold">
                {rerouting ? "Recalibrating Route..." : "Turn-by-Turn Navigation Active"}
              </div>
              <div className="text-sm sm:text-base font-bold truncate mt-0.5">
                {navSteps[0]?.instruction ||
                  (snapshot.artisan
                    ? "Follow the red route line to customer destination"
                    : "Waiting for your GPS signal or click the map to set your start point...")}
              </div>
              {navSteps[0] && (
                <div className="text-xs text-blue-200 mt-0.5">
                  In {formatStepDistance(navSteps[0].distanceMeters)}
                  {clientRouteMeta
                    ? ` · ${clientRouteMeta.distanceKm} km total (~${clientRouteMeta.etaMinutes} min)`
                    : snapshot.distanceKm !== null
                    ? ` · ${snapshot.distanceKm} km total (~${snapshot.etaMinutes ?? 1} min)`
                    : ""}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setVoiceEnabled((v) => {
                    const next = !v;
                    if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                    return next;
                  });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
              >
                {voiceEnabled ? "Voice On" : "Muted"}
              </button>
              {snapshot.artisan && (
                <button
                  type="button"
                  onClick={() => triggerRecalibrate("Recalculating route.")}
                  className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
                >
                  Recalibrate
                </button>
              )}
              {!followUser && snapshot.artisan && (
                <button
                  type="button"
                  onClick={handleRecenter}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Re-center
                </button>
              )}
              {navSteps.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowAllSteps((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
                >
                  {showAllSteps ? "Hide steps" : `Steps (${navSteps.length})`}
                </button>
              )}
            </div>
          </div>

          {routeOptions.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap pt-1">
              {routeOptions.map((opt, idx) => {
                const isSelected = idx === selectedRouteIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectRoute(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-red-600 text-white"
                        : "bg-white/15 text-blue-100 hover:bg-white/25"
                    }`}
                  >
                    {idx === 0 ? "Fastest" : `Alt ${idx}`} · {opt.distanceKm} km ({opt.etaMinutes} min)
                  </button>
                );
              })}
            </div>
          )}

          {showAllSteps && navSteps.length > 0 && (
            <ol className="max-h-40 overflow-y-auto space-y-1.5 pt-2 border-t border-white/15 text-xs">
              {navSteps.map((step, idx) => (
                <li key={idx} className="flex items-center justify-between gap-3 text-blue-100">
                  <span className="truncate">
                    {idx + 1}. {step.instruction}
                  </span>
                  <span className="shrink-0 font-semibold text-white">
                    {formatStepDistance(step.distanceMeters)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      <div className="relative w-full h-72 sm:h-80 rounded-2xl border border-neutral-200 overflow-hidden z-0">
        <div ref={mapContainerRef} className="w-full h-full" />
        <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
          {snapshot.artisan && (
            <button
              type="button"
              onClick={handleRecenter}
              title="Re-center on my location"
              className="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-[#001B40] border border-neutral-200 shadow-sm flex items-center justify-center text-sm font-bold cursor-pointer"
            >
              ⌖
            </button>
          )}
          <button
            type="button"
            onClick={() => handleZoom(1)}
            title="Zoom in"
            className="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-neutral-800 border border-neutral-200 shadow-sm flex items-center justify-center text-base font-bold cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            title="Zoom out"
            className="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-neutral-800 border border-neutral-200 shadow-sm flex items-center justify-center text-base font-bold cursor-pointer"
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}
