"use client";

export interface GpsAddressResult {
  latitude: number;
  longitude: number;
  streetAddress: string;
  city?: string;
  state?: string;
}

async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<Pick<GpsAddressResult, "streetAddress" | "city" | "state">> {
  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (googleKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
          `${latitude},${longitude}`
        )}&key=${encodeURIComponent(googleKey)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        const first = data.results?.[0];
        if (first?.formatted_address) {
          const components = first.address_components || [];
          const findComp = (type: string) =>
            components.find((c) => c.types.includes(type))?.long_name;
          return {
            streetAddress: first.formatted_address,
            city:
              findComp("locality") ||
              findComp("administrative_area_level_2") ||
              findComp("sublocality"),
            state: findComp("administrative_area_level_1"),
          };
        }
      }
    } catch {
      // Fall through to Nominatim fallback
    }
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        String(latitude)
      )}&lon=${encodeURIComponent(String(longitude))}`,
      { headers: { Accept: "application/json" } }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          road?: string;
          house_number?: string;
          suburb?: string;
          city?: string;
          town?: string;
          county?: string;
          state?: string;
        };
      };
      const addr = data.address;
      const parts = [
        [addr?.house_number, addr?.road].filter(Boolean).join(" "),
        addr?.suburb,
        addr?.city || addr?.town || addr?.county,
        addr?.state,
      ].filter(Boolean);
      return {
        streetAddress:
          parts.length > 0
            ? parts.join(", ")
            : data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        city: addr?.city || addr?.town || addr?.suburb || addr?.county,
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

/**
 * Resolve the user's current browser GPS coordinates and reverse-geocode them into a street address.
 */
export function getCurrentAddressFromGps(): Promise<GpsAddressResult> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Geolocation is not supported in this browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        const geo = await reverseGeocode(latitude, longitude);
        resolve({
          latitude,
          longitude,
          streetAddress: geo.streetAddress,
          city: geo.city,
          state: geo.state,
        });
      },
      (err) => {
        reject(new Error(err?.message || "Could not fetch your current GPS location."));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}
