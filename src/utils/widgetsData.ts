export type WeatherIconKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'rain'
  | 'storm'
  | 'snow';

export interface WeatherCity {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface HourlySlot {
  hourLabel: string;
  temperature: number;
  weatherCode: number;
  icon: WeatherIconKind;
}

export interface WeatherSnapshot {
  city: WeatherCity;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windKmh: number;
  weatherCode: number;
  description: string;
  icon: WeatherIconKind;
  updatedAt: string;
  hourly: HourlySlot[];
}

export interface QuickNote {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

export const PRESET_CITIES: WeatherCity[] = [
  { id: 'nyc', name: 'New York', country: 'US', latitude: 40.7128, longitude: -74.006 },
  { id: 'london', name: 'London', country: 'GB', latitude: 51.5074, longitude: -0.1278 },
  { id: 'cdmx', name: 'Mexico City', country: 'MX', latitude: 19.4326, longitude: -99.1332 },
  { id: 'madrid', name: 'Madrid', country: 'ES', latitude: 40.4168, longitude: -3.7038 },
  { id: 'tokyo', name: 'Tokyo', country: 'JP', latitude: 35.6762, longitude: 139.6503 },
];

export const WEATHER_CITY_STORAGE_KEY = 'cursorlab-weather-city-v1';
export const QUICK_NOTES_STORAGE_KEY = 'cursorlab-quick-notes-v1';

export const DEFAULT_QUICK_NOTES: QuickNote[] = [
  {
    id: 'note-welcome-1',
    text: 'Check the main pointer hotspot against the crimson wallpaper',
    done: false,
    createdAt: 1700000000001,
  },
  {
    id: 'note-welcome-2',
    text: 'Add frames to animate the Working state (.ani)',
    done: false,
    createdAt: 1700000000002,
  },
];

export function mapWmoCode(code: number): {
  description: string;
  icon: WeatherIconKind;
} {
  if (code === 0) return { description: 'Clear sky', icon: 'sun' };
  if (code === 1 || code === 2) return { description: 'Partly cloudy', icon: 'partly-cloudy' };
  if (code === 3) return { description: 'Cloudy', icon: 'cloud' };
  if (code === 45 || code === 48) return { description: 'Fog', icon: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { description: 'Rain', icon: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { description: 'Snow', icon: 'snow' };
  }
  if (code >= 95 && code <= 99) return { description: 'Thunderstorm', icon: 'storm' };
  return { description: 'Variable', icon: 'partly-cloudy' };
}

export function parseQuickNotes(raw: string | null): QuickNote[] {
  if (!raw) return DEFAULT_QUICK_NOTES;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_QUICK_NOTES;
    const valid = parsed
      .filter(
        (item): item is QuickNote =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0 &&
          typeof item.done === 'boolean' &&
          typeof item.createdAt === 'number',
      )
      .slice(0, 40)
      .map((item) => ({ ...item, text: item.text.trim().slice(0, 220) }));
    return valid;
  } catch {
    return DEFAULT_QUICK_NOTES;
  }
}

export function loadQuickNotes(): QuickNote[] {
  if (typeof window === 'undefined') return DEFAULT_QUICK_NOTES;
  try {
    return parseQuickNotes(window.localStorage.getItem(QUICK_NOTES_STORAGE_KEY));
  } catch {
    return DEFAULT_QUICK_NOTES;
  }
}

export function saveQuickNotes(notes: QuickNote[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore quota errors
  }
}

export function parseSavedCity(raw: string | null): WeatherCity {
  if (!raw) return PRESET_CITIES[0];
  try {
    const parsed = JSON.parse(raw) as Partial<WeatherCity>;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      typeof parsed.country === 'string' &&
      typeof parsed.latitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.longitude)
    ) {
      return {
        id: typeof parsed.id === 'string' ? parsed.id : `${parsed.latitude},${parsed.longitude}`,
        name: parsed.name.slice(0, 60),
        country: parsed.country.slice(0, 12),
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      };
    }
    return PRESET_CITIES[0];
  } catch {
    return PRESET_CITIES[0];
  }
}

export function loadSavedCity(): WeatherCity {
  if (typeof window === 'undefined') return PRESET_CITIES[0];
  try {
    return parseSavedCity(window.localStorage.getItem(WEATHER_CITY_STORAGE_KEY));
  } catch {
    return PRESET_CITIES[0];
  }
}

export function saveCity(city: WeatherCity): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEATHER_CITY_STORAGE_KEY, JSON.stringify(city));
  } catch {
    // ignore quota errors
  }
}

export function createQuickNote(text: string): QuickNote | null {
  const cleaned = text.trim().slice(0, 220);
  if (!cleaned) return null;
  return {
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    text: cleaned,
    done: false,
    createdAt: Date.now(),
  };
}

export async function searchWeatherCities(query: string): Promise<WeatherCity[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed,
  )}&count=5&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not search cities');
  const data = (await res.json()) as {
    results?: {
      id: number;
      name: string;
      country_code?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }[];
  };
  return (data.results ?? []).map((r) => ({
    id: String(r.id),
    name: r.name,
    country: r.country_code || r.country || '',
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

export async function fetchCityWeather(city: WeatherCity): Promise<WeatherSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,weather_code&forecast_days=2&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not fetch weather');
  const data = (await res.json()) as {
    current: {
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
    };
    hourly?: {
      time: string[];
      temperature_2m: number[];
      weather_code: number[];
    };
  };

  const currentCode = Math.round(data.current.weather_code);
  const mapped = mapWmoCode(currentCode);

  const hourly: HourlySlot[] = [];
  if (data.hourly && Array.isArray(data.hourly.time)) {
    const currentHourPrefix = data.current.time.slice(0, 13);
    let startIdx = data.hourly.time.findIndex((t) => t.slice(0, 13) >= currentHourPrefix);
    if (startIdx < 0) startIdx = 0;
    for (let i = startIdx + 1; i <= startIdx + 4 && i < data.hourly.time.length; i++) {
      const hourStr = data.hourly.time[i].slice(11, 16);
      const code = Math.round(data.hourly.weather_code[i] ?? currentCode);
      hourly.push({
        hourLabel: hourStr,
        temperature: Math.round(data.hourly.temperature_2m[i] ?? data.current.temperature_2m),
        weatherCode: code,
        icon: mapWmoCode(code).icon,
      });
    }
  }

  return {
    city,
    temperature: Math.round(data.current.temperature_2m),
    feelsLike: Math.round(data.current.apparent_temperature),
    humidity: Math.round(data.current.relative_humidity_2m),
    windKmh: Math.round(data.current.wind_speed_10m),
    weatherCode: currentCode,
    description: mapped.description,
    icon: mapped.icon,
    updatedAt: data.current.time.slice(11, 16),
    hourly,
  };
}
