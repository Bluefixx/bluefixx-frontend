export interface NigerianCityOption {
  name: string;
  latitude: number;
  longitude: number;
}

export interface NigerianStateOption {
  name: string;
  aliases?: string[];
  latitude: number;
  longitude: number;
  cities: NigerianCityOption[];
}

/**
 * All 36 Nigerian states + Abuja (FCT) with correlated major cities/areas
 * and approximate coordinates for address geocoding fallback.
 */
export const NIGERIAN_STATES_DATA: NigerianStateOption[] = [
  {
    name: "Lagos",
    aliases: ["Lagos State"],
    latitude: 6.5244,
    longitude: 3.3792,
    cities: [
      { name: "Ikeja", latitude: 6.6018, longitude: 3.3515 },
      { name: "Lekki", latitude: 6.4698, longitude: 3.5852 },
      { name: "Victoria Island", latitude: 6.4281, longitude: 3.4219 },
      { name: "Ikoyi", latitude: 6.4549, longitude: 3.4347 },
      { name: "Yaba", latitude: 6.5095, longitude: 3.3711 },
      { name: "Surulere", latitude: 6.4969, longitude: 3.3541 },
      { name: "Gbagada", latitude: 6.5544, longitude: 3.3887 },
      { name: "Magodo", latitude: 6.6212, longitude: 3.3831 },
      { name: "Maryland", latitude: 6.5744, longitude: 3.3664 },
      { name: "Festac Town", latitude: 6.4678, longitude: 3.2833 },
      { name: "Ajah", latitude: 6.4664, longitude: 3.5754 },
      { name: "Ikorodu", latitude: 6.6194, longitude: 3.5105 },
      { name: "Alimosho", latitude: 6.6169, longitude: 3.2831 },
      { name: "Apapa", latitude: 6.4488, longitude: 3.359 },
      { name: "Badagry", latitude: 6.415, longitude: 2.8813 },
      { name: "Epe", latitude: 6.5841, longitude: 3.9834 },
    ],
  },
  {
    name: "Abuja (FCT)",
    aliases: ["Abuja", "FCT", "Federal Capital Territory", "F.C.T"],
    latitude: 9.0765,
    longitude: 7.3986,
    cities: [
      { name: "Maitama", latitude: 9.0882, longitude: 7.4934 },
      { name: "Wuse II", latitude: 9.0765, longitude: 7.4722 },
      { name: "Wuse", latitude: 9.0579, longitude: 7.4694 },
      { name: "Garki", latitude: 9.0339, longitude: 7.4892 },
      { name: "Gwarinpa", latitude: 9.1098, longitude: 7.4042 },
      { name: "Asokoro", latitude: 9.0472, longitude: 7.5236 },
      { name: "Jabi", latitude: 9.0647, longitude: 7.4258 },
      { name: "Utako", latitude: 9.0686, longitude: 7.4418 },
      { name: "Kubwa", latitude: 9.1538, longitude: 7.322 },
      { name: "Lugbe", latitude: 8.9833, longitude: 7.3667 },
      { name: "Life Camp", latitude: 9.0748, longitude: 7.3958 },
      { name: "Central Business District", latitude: 9.0579, longitude: 7.4951 },
    ],
  },
  {
    name: "Enugu",
    aliases: ["Enugu State"],
    latitude: 6.4584,
    longitude: 7.5464,
    cities: [
      { name: "Independence Layout", latitude: 6.4375, longitude: 7.5293 },
      { name: "New Haven", latitude: 6.4586, longitude: 7.5243 },
      { name: "GRA", latitude: 6.4588, longitude: 7.4963 },
      { name: "Ogui", latitude: 6.4472, longitude: 7.4981 },
      { name: "Trans-Ekulu", latitude: 6.4766, longitude: 7.5038 },
      { name: "Achara Layout", latitude: 6.425, longitude: 7.4946 },
      { name: "Abakpa Nike", latitude: 6.4848, longitude: 7.5223 },
      { name: "Uwani", latitude: 6.4307, longitude: 7.4926 },
      { name: "Nsukka", latitude: 6.8567, longitude: 7.3958 },
      { name: "Agbani", latitude: 6.3075, longitude: 7.5481 },
    ],
  },
  {
    name: "Rivers",
    aliases: ["Rivers State"],
    latitude: 4.8156,
    longitude: 7.0498,
    cities: [
      { name: "Port Harcourt", latitude: 4.8156, longitude: 7.0498 },
      { name: "New GRA", latitude: 4.8242, longitude: 7.0029 },
      { name: "Old GRA", latitude: 4.7897, longitude: 7.0124 },
      { name: "Rumuokoro", latitude: 4.8673, longitude: 6.9996 },
      { name: "Trans-Amadi", latitude: 4.8104, longitude: 7.0398 },
      { name: "Woji", latitude: 4.8266, longitude: 7.0581 },
      { name: "Eleme", latitude: 4.7997, longitude: 7.125 },
      { name: "Obio-Akpor", latitude: 4.8531, longitude: 6.989 },
      { name: "Bonny", latitude: 4.4516, longitude: 7.1707 },
    ],
  },
  {
    name: "Oyo",
    aliases: ["Oyo State"],
    latitude: 7.3775,
    longitude: 3.947,
    cities: [
      { name: "Ibadan", latitude: 7.3775, longitude: 3.947 },
      { name: "Bodija", latitude: 7.4207, longitude: 3.9087 },
      { name: "Ring Road", latitude: 7.3627, longitude: 3.8669 },
      { name: "Dugbe", latitude: 7.3887, longitude: 3.8806 },
      { name: "Akobo", latitude: 7.4342, longitude: 3.9453 },
      { name: "Jericho", latitude: 7.3924, longitude: 3.8628 },
      { name: "Ogbomosho", latitude: 8.1333, longitude: 4.25 },
      { name: "Oyo", latitude: 7.8526, longitude: 3.9313 },
    ],
  },
  {
    name: "Anambra",
    aliases: ["Anambra State"],
    latitude: 6.2209,
    longitude: 7.0676,
    cities: [
      { name: "Awka", latitude: 6.2105, longitude: 7.0723 },
      { name: "Onitsha", latitude: 6.1498, longitude: 6.7857 },
      { name: "Nnewi", latitude: 6.0199, longitude: 6.9103 },
      { name: "Ekwulobia", latitude: 6.0333, longitude: 7.0833 },
      { name: "Ihiala", latitude: 5.8548, longitude: 6.8594 },
    ],
  },
  {
    name: "Delta",
    aliases: ["Delta State"],
    latitude: 5.704,
    longitude: 5.9339,
    cities: [
      { name: "Asaba", latitude: 6.1982, longitude: 6.7319 },
      { name: "Warri", latitude: 5.5167, longitude: 5.75 },
      { name: "Effurun", latitude: 5.5681, longitude: 5.7834 },
      { name: "Ughelli", latitude: 5.4896, longitude: 6.0041 },
      { name: "Sapele", latitude: 5.8941, longitude: 5.6767 },
      { name: "Agbor", latitude: 6.2537, longitude: 6.1942 },
    ],
  },
  {
    name: "Kaduna",
    aliases: ["Kaduna State"],
    latitude: 10.5105,
    longitude: 7.4165,
    cities: [
      { name: "Kaduna", latitude: 10.5105, longitude: 7.4165 },
      { name: "Barnawa", latitude: 10.4833, longitude: 7.4167 },
      { name: "Ungwan Rimi", latitude: 10.5333, longitude: 7.45 },
      { name: "Zaria", latitude: 11.0855, longitude: 7.7199 },
      { name: "Kafanchan", latitude: 9.5813, longitude: 8.2926 },
    ],
  },
  {
    name: "Kano",
    aliases: ["Kano State"],
    latitude: 12.0022,
    longitude: 8.592,
    cities: [
      { name: "Kano", latitude: 12.0022, longitude: 8.592 },
      { name: "Nassarawa GRA", latitude: 11.9964, longitude: 8.5453 },
      { name: "Sabon Gari", latitude: 12.0125, longitude: 8.5322 },
      { name: "Tarauni", latitude: 11.9647, longitude: 8.5503 },
      { name: "Fagge", latitude: 12.0031, longitude: 8.5236 },
      { name: "Wudil", latitude: 11.8094, longitude: 8.8442 },
    ],
  },
  {
    name: "Abia",
    aliases: ["Abia State"],
    latitude: 5.4527,
    longitude: 7.5248,
    cities: [
      { name: "Umuahia", latitude: 5.5249, longitude: 7.4946 },
      { name: "Aba", latitude: 5.1066, longitude: 7.3667 },
      { name: "Ohafia", latitude: 5.6146, longitude: 7.8119 },
    ],
  },
  {
    name: "Adamawa",
    aliases: ["Adamawa State"],
    latitude: 9.3265,
    longitude: 12.3984,
    cities: [
      { name: "Yola", latitude: 9.2035, longitude: 12.4954 },
      { name: "Jimeta", latitude: 9.2795, longitude: 12.4582 },
      { name: "Mubi", latitude: 10.2686, longitude: 13.267 },
    ],
  },
  {
    name: "Akwa Ibom",
    aliases: ["Akwa Ibom State", "Akwa-Ibom"],
    latitude: 5.0377,
    longitude: 7.9128,
    cities: [
      { name: "Uyo", latitude: 5.0377, longitude: 7.9128 },
      { name: "Eket", latitude: 4.6423, longitude: 7.9244 },
      { name: "Ikot Ekpene", latitude: 5.1819, longitude: 7.7148 },
      { name: "Oron", latitude: 4.8217, longitude: 8.235 },
    ],
  },
  {
    name: "Bauchi",
    aliases: ["Bauchi State"],
    latitude: 10.3158,
    longitude: 9.8442,
    cities: [
      { name: "Bauchi", latitude: 10.3158, longitude: 9.8442 },
      { name: "Azare", latitude: 11.6748, longitude: 10.1907 },
    ],
  },
  {
    name: "Bayelsa",
    aliases: ["Bayelsa State"],
    latitude: 4.9267,
    longitude: 6.2676,
    cities: [
      { name: "Yenagoa", latitude: 4.9267, longitude: 6.2676 },
      { name: "Ogbia", latitude: 4.6889, longitude: 6.3222 },
      { name: "Sagbama", latitude: 5.1525, longitude: 6.1925 },
    ],
  },
  {
    name: "Benue",
    aliases: ["Benue State"],
    latitude: 7.7337,
    longitude: 8.5214,
    cities: [
      { name: "Makurdi", latitude: 7.7337, longitude: 8.5214 },
      { name: "Gboko", latitude: 7.3228, longitude: 9.0011 },
      { name: "Otukpo", latitude: 7.1933, longitude: 8.1336 },
    ],
  },
  {
    name: "Borno",
    aliases: ["Borno State"],
    latitude: 11.8311,
    longitude: 13.151,
    cities: [
      { name: "Maiduguri", latitude: 11.8311, longitude: 13.151 },
      { name: "Biu", latitude: 10.6129, longitude: 12.1946 },
    ],
  },
  {
    name: "Cross River",
    aliases: ["Cross River State"],
    latitude: 4.9757,
    longitude: 8.3417,
    cities: [
      { name: "Calabar", latitude: 4.9757, longitude: 8.3417 },
      { name: "Ikom", latitude: 5.9629, longitude: 8.7082 },
      { name: "Ogoja", latitude: 6.6584, longitude: 8.7992 },
    ],
  },
  {
    name: "Ebonyi",
    aliases: ["Ebonyi State"],
    latitude: 6.3249,
    longitude: 8.1137,
    cities: [
      { name: "Abakaliki", latitude: 6.3249, longitude: 8.1137 },
      { name: "Afikpo", latitude: 5.8926, longitude: 7.9353 },
    ],
  },
  {
    name: "Edo",
    aliases: ["Edo State"],
    latitude: 6.335,
    longitude: 5.6037,
    cities: [
      { name: "Benin City", latitude: 6.335, longitude: 5.6037 },
      { name: "GRA Benin", latitude: 6.3176, longitude: 5.6145 },
      { name: "Ugbowo", latitude: 6.3958, longitude: 5.6119 },
      { name: "Ekpoma", latitude: 6.743, longitude: 6.1403 },
      { name: "Auchi", latitude: 7.0676, longitude: 6.2636 },
    ],
  },
  {
    name: "Ekiti",
    aliases: ["Ekiti State"],
    latitude: 7.6211,
    longitude: 5.2215,
    cities: [
      { name: "Ado-Ekiti", latitude: 7.6211, longitude: 5.2215 },
      { name: "Ikere-Ekiti", latitude: 7.4975, longitude: 5.2304 },
      { name: "Ikole-Ekiti", latitude: 7.7915, longitude: 5.5085 },
    ],
  },
  {
    name: "Gombe",
    aliases: ["Gombe State"],
    latitude: 10.2897,
    longitude: 11.1673,
    cities: [
      { name: "Gombe", latitude: 10.2897, longitude: 11.1673 },
      { name: "Kaltungo", latitude: 9.8199, longitude: 11.3087 },
    ],
  },
  {
    name: "Imo",
    aliases: ["Imo State"],
    latitude: 5.484,
    longitude: 7.0351,
    cities: [
      { name: "Owerri", latitude: 5.484, longitude: 7.0351 },
      { name: "New Owerri", latitude: 5.4754, longitude: 7.0114 },
      { name: "Orlu", latitude: 5.7957, longitude: 7.0351 },
      { name: "Okigwe", latitude: 5.8292, longitude: 7.3506 },
    ],
  },
  {
    name: "Jigawa",
    aliases: ["Jigawa State"],
    latitude: 11.7562,
    longitude: 9.3389,
    cities: [
      { name: "Dutse", latitude: 11.7562, longitude: 9.3389 },
      { name: "Hadejia", latitude: 12.4535, longitude: 10.0412 },
    ],
  },
  {
    name: "Katsina",
    aliases: ["Katsina State"],
    latitude: 12.9908,
    longitude: 7.6018,
    cities: [
      { name: "Katsina", latitude: 12.9908, longitude: 7.6018 },
      { name: "Funtua", latitude: 11.5235, longitude: 7.3117 },
      { name: "Daura", latitude: 13.033, longitude: 8.3235 },
    ],
  },
  {
    name: "Kebbi",
    aliases: ["Kebbi State"],
    latitude: 12.4539,
    longitude: 4.1975,
    cities: [
      { name: "Birnin Kebbi", latitude: 12.4539, longitude: 4.1975 },
      { name: "Argungu", latitude: 12.7448, longitude: 4.5251 },
    ],
  },
  {
    name: "Kogi",
    aliases: ["Kogi State"],
    latitude: 7.7969,
    longitude: 6.7405,
    cities: [
      { name: "Lokoja", latitude: 7.7969, longitude: 6.7405 },
      { name: "Okene", latitude: 7.5512, longitude: 6.2359 },
      { name: "Idah", latitude: 7.1135, longitude: 6.7387 },
    ],
  },
  {
    name: "Kwara",
    aliases: ["Kwara State"],
    latitude: 8.4966,
    longitude: 4.5421,
    cities: [
      { name: "Ilorin", latitude: 8.4966, longitude: 4.5421 },
      { name: "Offa", latitude: 8.1491, longitude: 4.7207 },
    ],
  },
  {
    name: "Nasarawa",
    aliases: ["Nasarawa State"],
    latitude: 8.4939,
    longitude: 8.5153,
    cities: [
      { name: "Lafia", latitude: 8.4939, longitude: 8.5153 },
      { name: "Karu", latitude: 9.0072, longitude: 7.6194 },
      { name: "Keffi", latitude: 8.8486, longitude: 7.8736 },
    ],
  },
  {
    name: "Niger",
    aliases: ["Niger State"],
    latitude: 9.6152,
    longitude: 6.5478,
    cities: [
      { name: "Minna", latitude: 9.6152, longitude: 6.5478 },
      { name: "Suleja", latitude: 9.1806, longitude: 7.1794 },
      { name: "Bida", latitude: 9.0804, longitude: 6.0099 },
    ],
  },
  {
    name: "Ogun",
    aliases: ["Ogun State"],
    latitude: 7.1475,
    longitude: 3.3619,
    cities: [
      { name: "Abeokuta", latitude: 7.1475, longitude: 3.3619 },
      { name: "Sango Ota", latitude: 6.7077, longitude: 3.2494 },
      { name: "Ijebu-Ode", latitude: 6.8194, longitude: 3.9173 },
      { name: "Sagamu", latitude: 6.8485, longitude: 3.6463 },
      { name: "Mowe / Ibafo", latitude: 6.7947, longitude: 3.4375 },
    ],
  },
  {
    name: "Ondo",
    aliases: ["Ondo State"],
    latitude: 7.2571,
    longitude: 5.2058,
    cities: [
      { name: "Akure", latitude: 7.2571, longitude: 5.2058 },
      { name: "Ondo Town", latitude: 7.0932, longitude: 4.8353 },
      { name: "Owo", latitude: 7.1962, longitude: 5.5868 },
    ],
  },
  {
    name: "Osun",
    aliases: ["Osun State"],
    latitude: 7.7827,
    longitude: 4.5418,
    cities: [
      { name: "Osogbo", latitude: 7.7827, longitude: 4.5418 },
      { name: "Ile-Ife", latitude: 7.4905, longitude: 4.5521 },
      { name: "Ilesa", latitude: 7.6279, longitude: 4.7416 },
    ],
  },
  {
    name: "Plateau",
    aliases: ["Plateau State"],
    latitude: 9.8965,
    longitude: 8.8583,
    cities: [
      { name: "Jos", latitude: 9.8965, longitude: 8.8583 },
      { name: "Bukuru", latitude: 9.7939, longitude: 8.8642 },
      { name: "Pankshin", latitude: 9.3254, longitude: 9.4352 },
    ],
  },
  {
    name: "Sokoto",
    aliases: ["Sokoto State"],
    latitude: 13.0059,
    longitude: 5.2476,
    cities: [
      { name: "Sokoto", latitude: 13.0059, longitude: 5.2476 },
      { name: "Tambuwal", latitude: 12.4008, longitude: 4.6458 },
    ],
  },
  {
    name: "Taraba",
    aliases: ["Taraba State"],
    latitude: 8.8937,
    longitude: 11.3596,
    cities: [
      { name: "Jalingo", latitude: 8.8937, longitude: 11.3596 },
      { name: "Wukari", latitude: 7.8714, longitude: 9.7779 },
    ],
  },
  {
    name: "Yobe",
    aliases: ["Yobe State"],
    latitude: 11.747,
    longitude: 11.9608,
    cities: [
      { name: "Damaturu", latitude: 11.747, longitude: 11.9608 },
      { name: "Potiskum", latitude: 11.7139, longitude: 11.0811 },
    ],
  },
  {
    name: "Zamfara",
    aliases: ["Zamfara State"],
    latitude: 12.1628,
    longitude: 6.6614,
    cities: [
      { name: "Gusau", latitude: 12.1628, longitude: 6.6614 },
      { name: "Kaura Namoda", latitude: 12.5937, longitude: 6.5865 },
    ],
  },
];

/**
 * Normalize a reverse-geocoded state name (e.g. "Lagos State", "Federal Capital Territory")
 * into the canonical state name used in NIGERIAN_STATES_DATA.
 */
export function normalizeNigerianState(rawState?: string): string | null {
  if (!rawState) return null;
  const cleaned = rawState.trim().toLowerCase();
  if (!cleaned) return null;

  for (const state of NIGERIAN_STATES_DATA) {
    if (state.name.toLowerCase() === cleaned) return state.name;
    if (state.aliases?.some((alias) => alias.toLowerCase() === cleaned)) {
      return state.name;
    }
  }

  // Try stripping trailing " state"
  const withoutState = cleaned.replace(/\s+state$/i, "").trim();
  for (const state of NIGERIAN_STATES_DATA) {
    if (state.name.toLowerCase() === withoutState) return state.name;
    if (state.aliases?.some((alias) => alias.toLowerCase().includes(withoutState))) {
      return state.name;
    }
  }

  return null;
}

/**
 * Return the list of cities/areas belonging to a Nigerian state.
 */
export function getCitiesForState(stateName: string): NigerianCityOption[] {
  const found = NIGERIAN_STATES_DATA.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase()
  );
  return found ? found.cities : [];
}

/**
 * Resolve representative coordinates for a selected state & city/area.
 */
export function resolveCoordinatesForLocation(
  stateName: string,
  cityName: string
): { latitude: number; longitude: number } {
  const state = NIGERIAN_STATES_DATA.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase()
  );
  if (!state) {
    return { latitude: 6.5244, longitude: 3.3792 }; // Lagos fallback
  }
  const city = state.cities.find(
    (c) => c.name.toLowerCase() === cityName.trim().toLowerCase()
  );
  return city
    ? { latitude: city.latitude, longitude: city.longitude }
    : { latitude: state.latitude, longitude: state.longitude };
}
