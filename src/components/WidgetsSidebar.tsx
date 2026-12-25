import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  StickyNote,
  Sun,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { WALLPAPERS, WallpaperId } from '../data/wallpapers';
import {
  PRESET_CITIES,
  QuickNote,
  WeatherCity,
  WeatherIconKind,
  WeatherSnapshot,
  createQuickNote,
  fetchCityWeather,
  loadQuickNotes,
  loadSavedCity,
  saveCity,
  saveQuickNotes,
  searchWeatherCities,
} from '../utils/widgetsData';

interface WidgetsSidebarProps {
  open: boolean;
  onClose: () => void;
  wallpaperId: WallpaperId;
  onWallpaperChange: (id: WallpaperId) => void;
  customWallpaperUrl?: string;
  onClearCustomWallpaper: () => void;
  onSoundClick: () => void;
}

function WeatherIcon({
  kind,
  className = 'h-5 w-5',
}: {
  kind: WeatherIconKind;
  className?: string;
}) {
  switch (kind) {
    case 'sun':
      return <Sun className={className} />;
    case 'partly-cloudy':
      return <CloudSun className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    case 'snow':
      return <CloudSnow className={className} />;
  }
}

export const WidgetsSidebar: React.FC<WidgetsSidebarProps> = ({
  open,
  onClose,
  wallpaperId,
  onWallpaperChange,
  customWallpaperUrl,
  onClearCustomWallpaper,
  onSoundClick,
}) => {
  const [city, setCity] = useState<WeatherCity>(() => loadSavedCity());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<WeatherCity[]>([]);
  const [searchingCities, setSearchingCities] = useState(false);

  const [notes, setNotes] = useState<QuickNote[]>(() => loadQuickNotes());
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    saveQuickNotes(notes);
  }, [notes]);

  const lastFetchedCityIdRef = useRef<string | null>(null);

  const loadWeatherFor = useCallback(async (target: WeatherCity) => {
    lastFetchedCityIdRef.current = target.id;
    setWeatherLoading(true);
    setWeatherError('');
    try {
      const snap = await fetchCityWeather(target);
      setWeather(snap);
    } catch {
      setWeatherError('Could not load live weather. Please check your connection.');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (lastFetchedCityIdRef.current !== city.id) {
      void loadWeatherFor(city);
    }
  }, [open, city, loadWeatherFor]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSelectCity = (next: WeatherCity) => {
    onSoundClick();
    setCity(next);
    saveCity(next);
    setSearchOpen(false);
    setCityQuery('');
    setCityResults([]);
    void loadWeatherFor(next);
  };

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cityQuery.trim().length < 2) return;
    setSearchingCities(true);
    setWeatherError('');
    try {
      const list = await searchWeatherCities(cityQuery);
      setCityResults(list);
      if (list.length === 0) {
        setWeatherError('City not found. Try a different name.');
      }
    } catch {
      setWeatherError('Error searching for that city.');
    } finally {
      setSearchingCities(false);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createQuickNote(noteDraft);
    if (!created) return;
    onSoundClick();
    setNotes((prev) => [created, ...prev]);
    setNoteDraft('');
  };

  const toggleNoteDone = (id: string) => {
    onSoundClick();
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, done: !n.done } : n)),
    );
  };

  const removeNote = (id: string) => {
    onSoundClick();
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const clearCompletedNotes = () => {
    onSoundClick();
    setNotes((prev) => prev.filter((n) => !n.done));
  };

  const pendingCount = notes.filter((n) => !n.done).length;
  const completedCount = notes.length - pendingCount;

  return (
    <>
      {/* Subtle scrim on click outside */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/25 transition-opacity duration-200 ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        aria-label="Windows 11 Widgets side drawer"
        aria-hidden={!open}
        className={`acrylic-panel fixed top-3 right-3 bottom-14 z-50 flex w-[calc(100vw-24px)] max-w-[356px] flex-col overflow-hidden rounded-2xl text-white transition-[transform,opacity] duration-250 ease-out will-change-transform ${
          open
            ? 'pointer-events-auto translate-x-0 opacity-100'
            : 'pointer-events-none translate-x-[108%] opacity-0'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-white">
              Widgets
            </h2>
            <p className="text-[11px] text-white/55">
              Live weather · Quick notes
            </p>
          </div>
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              onSoundClick();
              onClose();
            }}
            aria-label="Close Widgets panel"
            className="rounded-lg p-1.5 text-white/65 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Widgets body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
          {/* Weather Widget (Real Open-Meteo API) */}
          <section
            aria-label="Weather widget"
            className="rounded-xl border border-white/12 bg-white/[0.05] p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  style={{ color: 'var(--acrylic-accent-text)' }}
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {city.name}
                    {city.country ? `, ${city.country}` : ''}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-white/55">
                  {weather ? `${weather.description} · ${weather.updatedAt}` : 'Querying Open-Meteo'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => {
                    onSoundClick();
                    setSearchOpen((prev) => !prev);
                  }}
                  aria-label="Change city"
                  title="Search city"
                  className="rounded-md p-1.5 text-white/65 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={() => {
                    onSoundClick();
                    void loadWeatherFor(city);
                  }}
                  aria-label="Refresh weather"
                  title="Refresh"
                  className="rounded-md p-1.5 text-white/65 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {searchOpen && (
              <div className="mt-3 space-y-2 rounded-lg border border-white/10 bg-[#0F0A0E]/80 p-2.5">
                <form onSubmit={handleCitySearch} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-cursor-state="text"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    placeholder="Search city..."
                    className="acrylic-input min-w-0 flex-1 rounded-md px-2.5 py-1.5 text-xs text-white placeholder-white/40"
                  />
                  <button
                    type="submit"
                    data-cursor-state="link"
                    disabled={searchingCities}
                    className="acrylic-accent-btn rounded-md px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-60"
                  >
                    {searchingCities ? '...' : 'Go'}
                  </button>
                </form>

                {cityResults.length > 0 && (
                  <div className="space-y-1">
                    {cityResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        data-cursor-state="link"
                        onClick={() => handleSelectCity(res)}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] text-white/85 hover:bg-white/10"
                      >
                        <span className="truncate">{res.name}</span>
                        <span className="font-mono text-[10px] text-white/45">{res.country}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {PRESET_CITIES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-cursor-state="link"
                      onClick={() => handleSelectCity(preset)}
                      className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                        city.id === preset.id
                          ? 'acrylic-accent-btn'
                          : 'bg-white/8 text-white/75 hover:bg-white/14'
                      }`}
                    >
                      {preset.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {weatherError ? (
              <div
                style={{
                  borderColor: 'var(--acrylic-accent-border)',
                  backgroundColor: 'var(--acrylic-accent-soft)',
                  color: 'var(--acrylic-accent-text)',
                }}
                className="mt-3 rounded-lg border px-3 py-2 text-[11px]"
              >
                {weatherError}
              </div>
            ) : weather ? (
              <>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      style={{
                        backgroundColor: 'var(--acrylic-accent-soft)',
                        color: 'var(--acrylic-accent-text)',
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200"
                    >
                      <WeatherIcon kind={weather.icon} className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-mono text-3xl leading-none font-semibold tabular-nums text-white">
                        {weather.temperature}°
                      </p>
                      <p className="mt-1 text-[11px] text-white/55">
                        Feels like {weather.feelsLike}°
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1 text-right font-mono text-[11px] tabular-nums text-white/70">
                    <p className="inline-flex items-center gap-1">
                      <Droplets
                        className="h-3 w-3"
                        style={{ color: 'var(--acrylic-accent-text)' }}
                      />
                      {weather.humidity}%
                    </p>
                    <p className="flex items-center justify-end gap-1">
                      <Wind
                        className="h-3 w-3"
                        style={{ color: 'var(--acrylic-accent-text)' }}
                      />
                      {weather.windKmh} km/h
                    </p>
                  </div>
                </div>

                {weather.hourly.length > 0 && (
                  <div className="mt-3.5 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-3">
                    {weather.hourly.map((slot) => (
                      <div
                        key={slot.hourLabel}
                        className="flex flex-col items-center rounded-lg bg-white/[0.04] px-1.5 py-2 text-center"
                      >
                        <span className="font-mono text-[10px] text-white/50">
                          {slot.hourLabel}
                        </span>
                        <WeatherIcon
                          kind={slot.icon}
                          className="my-1 h-4 w-4 text-white/85"
                        />
                        <span className="font-mono text-xs font-medium tabular-nums text-white">
                          {slot.temperature}°
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4 flex h-20 items-center justify-center text-xs text-white/50">
                Loading live forecast...
              </div>
            )}
          </section>

          {/* Quick Notes Widget */}
          <section
            aria-label="Quick notes widget"
            className="rounded-xl border border-white/12 bg-white/[0.05] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <StickyNote
                  className="h-3.5 w-3.5"
                  style={{ color: 'var(--acrylic-accent-text)' }}
                />
                <span>Quick Notes</span>
                <span className="font-mono text-[10px] font-normal tabular-nums text-white/50">
                  · {pendingCount} left
                </span>
              </div>
              {completedCount > 0 && (
                <button
                  type="button"
                  data-cursor-state="link"
                  onClick={clearCompletedNotes}
                  style={{ color: 'var(--acrylic-accent-text)' }}
                  className="text-[10px] font-medium transition-opacity hover:opacity-80"
                >
                  Clear done
                </button>
              )}
            </div>

            <form onSubmit={handleAddNote} className="mt-3 flex items-center gap-1.5">
              <input
                type="text"
                data-cursor-state="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a quick note..."
                aria-label="New quick note"
                className="acrylic-input min-w-0 flex-1 rounded-lg px-2.5 py-2 text-xs text-white placeholder-white/40"
              />
              <button
                type="submit"
                data-cursor-state="link"
                aria-label="Add note"
                className="acrylic-accent-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
              {notes.length === 0 ? (
                <li className="py-4 text-center text-xs text-white/45">
                  No notes yet. Type above to add one.
                </li>
              ) : (
                notes.map((note) => (
                  <li
                    key={note.id}
                    className="group flex items-start gap-2 rounded-lg bg-white/[0.04] px-2.5 py-2 transition-colors hover:bg-white/[0.08]"
                  >
                    <button
                      type="button"
                      data-cursor-state="link"
                      onClick={() => toggleNoteDone(note.id)}
                      aria-label={note.done ? 'Mark as pending' : 'Mark as completed'}
                      style={
                        note.done
                          ? {
                              borderColor: 'var(--acrylic-accent)',
                              backgroundColor: 'var(--acrylic-accent)',
                            }
                          : undefined
                      }
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        note.done
                          ? 'text-white'
                          : 'border-white/30 bg-transparent hover:border-white/60'
                      }`}
                    >
                      {note.done && <Check className="h-2.5 w-2.5" />}
                    </button>
                    <span
                      className={`min-w-0 flex-1 text-xs leading-snug break-words ${
                        note.done ? 'text-white/40 line-through' : 'text-white/90'
                      }`}
                    >
                      {note.text}
                    </span>
                    <button
                      type="button"
                      data-cursor-state="link"
                      onClick={() => removeNote(note.id)}
                      aria-label="Delete note"
                      className="rounded p-0.5 text-white/35 opacity-70 transition-colors hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>

          {/* Quick Theme / Wallpaper row */}
          <section
            aria-label="Quick wallpapers"
            className="rounded-xl border border-white/12 bg-white/[0.05] p-3.5"
          >
            <p className="text-xs font-semibold text-white">Desktop wallpaper</p>
            <div className="mt-2.5 grid grid-cols-5 gap-1.5">
              {WALLPAPERS.map((wp) => {
                const selected = !customWallpaperUrl && wallpaperId === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    data-cursor-state="link"
                    onClick={() => {
                      onSoundClick();
                      onClearCustomWallpaper();
                      onWallpaperChange(wp.id);
                    }}
                    title={wp.name}
                    aria-label={`Switch wallpaper to ${wp.name}`}
                    style={{ background: wp.swatchCss }}
                    className={`relative h-8 overflow-hidden rounded-lg border transition-transform ${
                      selected
                        ? 'acrylic-swatch-active'
                        : 'border-white/20 hover:scale-[1.04]'
                    }`}
                  >
                    {wp.imageUrl && (
                      <img
                        src={wp.imageUrl}
                        alt=""
                        className="h-full w-full object-cover object-[center_20%]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </>
  );
};
