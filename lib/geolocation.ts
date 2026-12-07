"use client";

export interface GpsAddressResult {
  latitude: number;
  longitude: number;
  streetAddress: string;
  city?: string;
  area?: string;
  state?: string;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<Pick<GpsAddressResult, "streetAddress" | "city" | "area" | "state">> {
  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (googleKey) {
    try {
      const res = await fetchWithTimeout(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
          `${latitude},${longitude}`
        )}&key=${encodeURIComponent(googleKey)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        const first = data.status === "OK" ? data.results?.[0] : undefined;
        if (first?.formatted_address) {
          const components = first.address_components || [];
          const findComp = (type: string) =>
            components.find((c) => c.types.includes(type))?.long_name;
          const area =
            findComp("neighborhood") ||
            findComp("sublocality_level_1") ||
            findComp("sublocality");
          const city =
            findComp("locality") ||
            findComp("administrative_area_level_2") ||
            area;
          return {
            streetAddress: first.formatted_address,
            city,
            area,
            state: findComp("administrative_area_level_1"),
          };
        }
      }
    } catch {
      // Fall through to Nominatim fallback
    }
  }

  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${encodeURIComponent(
        String(latitude)
      )}&lon=${encodeURIComponent(String(longitude))}`,
      { headers: { Accept: "application/json", "Accept-Language": "en" } }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          road?: string;
          house_number?: string;
          neighbourhood?: string;
          suburb?: string;
          city_district?: string;
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          county?: string;
          state_district?: string;
          state?: string;
        };
      };
      const addr = data.address;
      const streetPart = [addr?.house_number, addr?.road].filter(Boolean).join(" ");
      const areaPart = addr?.neighbourhood || addr?.suburb || addr?.city_district;
      const cityPart =
        addr?.city ||
        addr?.town ||
        addr?.village ||
        addr?.municipality ||
        addr?.suburb ||
        addr?.city_district ||
        addr?.county ||
        addr?.state_district;

      const parts = [streetPart, areaPart, cityPart !== areaPart ? cityPart : undefined].filter(
        Boolean
      );

      return {
        streetAddress:
          parts.length > 0
            ? parts.join(", ")
            : data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        city: cityPart,
        area: areaPart,
        state: addr?.state,
      };
    }
  } catch {
    // Fall back to formatted coordinates
  }

  return {
    streetAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
  };
}

function getBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function formatGeolocationError(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    const geoErr = err as GeolocationPositionError;
    if (geoErr.code === 1) {
      return "Location access was denied. Please enable location permissions in your browser or select your state and city below.";
    }
    if (geoErr.code === 2) {
      return "Unable to determine your GPS position right now. Please select your state and city manually.";
    }
    if (geoErr.code === 3) {
      return "Location request timed out. Please try again or select your state and city manually.";
    }
  }
  return err instanceof Error && err.message
    ? err.message
    : "Could not fetch your current location.";
}

/**
 * Resolve the user's current browser GPS coordinates and reverse-geocode them into a street address.
 * Tries high-accuracy GPS first, then falls back to network/Wi-Fi positioning on timeout or unavailable GPS.
 */
export async function getCurrentAddressFromGps(): Promise<GpsAddressResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Geolocation is not supported in this browser.");
  }

  if (typeof window !== "undefined" && !window.isSecureContext) {
    throw new Error("Location detection requires HTTPS (or localhost). Please enter your address manually.");
  }

  let pos: GeolocationPosition;
  try {
    pos = await getBrowserPosition({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? (err as GeolocationPositionError).code
        : 0;
    // Retry with lower-accuracy network/Wi-Fi positioning if high-accuracy GPS failed/timed out
    if (code === 2 || code === 3) {
      try {
        pos = await getBrowserPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
      } catch (fallbackErr) {
        throw new Error(formatGeolocationError(fallbackErr));
      }
    } else {
      throw new Error(formatGeolocationError(err));
    }
  }

  const { latitude, longitude } = pos.coords;
  const geo = await reverseGeocode(latitude, longitude);
  return {
    latitude,
    longitude,
    streetAddress: geo.streetAddress,
    city: geo.city,
    area: geo.area,
    state: geo.state,
  };
}
