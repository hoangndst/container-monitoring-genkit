import { weatherApiHost, weatherApiKey } from "./secrets";

export interface WeatherConfig {
  apiKey: string;
  apiHost: string;
}

export function getWeatherConfig(): WeatherConfig {
  return {
    apiKey: weatherApiKey,
    apiHost: weatherApiHost,
  };
}
