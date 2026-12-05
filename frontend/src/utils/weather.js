import axios from 'axios';

export function isWeatherEnabled(settings) {
  return Boolean(settings?.openWeatherApiKey && String(settings.openWeatherApiKey).trim().length > 10);
}

function getCoords() {
  return new Promise((resolve) => {
    if (!navigator?.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 4000 }
    );
  });
}

export async function fetchWeather(apiKey, city = '') {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, error: 'OpenWeather API key is missing' };

  try {
    const params = { units: 'metric', appid: key };
    const cleanCity = String(city || '').trim();

    if (cleanCity) {
      params.q = cleanCity;
    } else {
      const coords = await getCoords();
      if (coords) {
        params.lat = coords.lat;
        params.lon = coords.lon;
      } else {
        params.q = 'New Delhi';
      }
    }

    const res = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params,
      timeout: 8000,
    });

    const d = res.data;
    return {
      ok: true,
      temp: Math.round(d.main?.temp ?? 0),
      condition: d.weather?.[0]?.main || 'Clear',
      city: d.name || cleanCity || 'Local',
    };
  } catch (err) {
    return {
      ok: false,
      error: err.response?.data?.message || err.message || 'Weather fetch failed',
    };
  }
}
