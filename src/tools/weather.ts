import { z } from "zod";
import { WeatherConfig, getWeatherConfig } from "../config/weatherConfig";
import { logger } from "../utils/logger";
import { ai } from "../config/ai";
import { UserRole, withAuthorization } from "../config/userRoles";
import { normalizeUsername } from "../schemas/auth";

export class WeatherClient {
  private apiKey: string;
  private apiHost: string;

  constructor(config: WeatherConfig) {
    this.apiKey = config.apiKey;
    this.apiHost = config.apiHost;
  }

  private async makeGetRequest(endpoint: string, params: Record<string, string | number>): Promise<any> {
    const baseUrl = this.apiHost || "https://api.weatherapi.com";
    const url = new URL(`${baseUrl}${endpoint}`);

    // Add API key and all params to URL
    url.searchParams.append("key", this.apiKey);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        url.searchParams.append(key, String(value));
      }
    });

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          "accept": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();

        if (response.status === 401 || response.status === 403) {
          logger.error("WeatherClient", `Authentication failed: ${endpoint}`, { status: response.status });
          throw new Error(`AUTHENTICATION_ERROR: Weather API authentication failed. Please check your API key. Status: ${response.status}`);
        }

        if (response.status === 400) {
          logger.error("WeatherClient", `Bad request: ${endpoint}`, { status: response.status, response: errorText.substring(0, 200) });
          throw new Error(`BAD_REQUEST_ERROR: Invalid request parameters. ${errorText.substring(0, 200)}`);
        }

        logger.error("WeatherClient", `API Error: ${endpoint}`, { status: response.status, response: errorText.substring(0, 200) });
        throw new Error(`Weather API Error: ${response.status} ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      if (error instanceof Error && (error.message.includes("AUTHENTICATION_ERROR") || error.message.includes("BAD_REQUEST_ERROR"))) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        logger.error("WeatherClient", `Network error: Cannot connect to ${baseUrl}`);
        throw new Error(`NETWORK_ERROR: Cannot connect to Weather API server at ${baseUrl}. Please check your network connection.`);
      }

      logger.error("WeatherClient", `Request error: ${endpoint}`, error);
      throw error;
    }
  }

  // WeatherAPI.com Search or Autocomplete API returns matching cities and towns as an array of Location object.
  // curl -X 'GET' \
  // 'https://api.weatherapi.com/v1/search.json?q=hanoi&key=1231232132132132133212312' \
  // -H 'accept: application/json'
  async searchLocation(city: string): Promise<any> {
    return this.makeGetRequest("/v1/search.json", { q: city });
  }

  // Current weather or realtime weather API method allows a user to get up to date current weather information in json and xml. The data is returned as a Current Object.
  // Current object contains current or realtime weather information for a given city.
  // curl -X 'GET' \
  // 'https://api.weatherapi.com/v1/current.json?q=hanoi&key=1231232132132132133212312' \
  // -H 'accept: application/json'
  async getCurrentWeather(city: string, language: string): Promise<any> {
    return this.makeGetRequest("/v1/current.json", {
      q: city,
      lang: language || "en",
    });
  }

  // Forecast object contains astronomy data, day weather forecast and hourly interval weather information for a given city.
  // curl -X 'GET' \
  // 'https://api.weatherapi.com/v1/forecast.json?q=hanoi&days=3&key=123213123213123' \
  // -H 'accept: application/json'
  async getForecastWeather(city: string): Promise<any> {
    return this.makeGetRequest("/v1/forecast.json", {
      q: city,
      days: 3,
    });
  }

  // History weather API method returns historical weather for a date on or after 1st Jan, 2010 as json. The data is returned as a Forecast Object.
  // curl -X 'GET' \
  // 'https://api.weatherapi.com/v1/history.json?q=hanoi&dt=2025-01-01&key=123213123213123' \
  // -H 'accept: application/json'
  // The date parameter should be in the format YYYY-MM-DD.
  async getHistoryWeather(city: string, date: Date): Promise<any> {
    return this.makeGetRequest("/v1/history.json", { q: city, dt: date.toISOString().split("T")[0] as string });
  }

  // Astronomy API method allows a user to get up to date information for sunrise, sunset, moonrise, moonset, moon phase and illumination in json and xml.
  // Return Location and Astronomy Object
  // curl -X 'GET' \
  // 'https://api.weatherapi.com/v1/astronomy.json?q=hanoi&dt=2025-01-01&key=123213123213123' \
  // -H 'accept: application/json'
  async getAstronomy(city: string, date: Date): Promise<any> {
    return this.makeGetRequest("/v1/astronomy.json", { q: city, dt: date.toISOString().split("T")[0] as string });
  }

  // Weather Maps available for next 3 days in 1 hour interval. No API Key required and free to use.
  // Map types: tmp2m (Temperature at 2m), precip (Precipitation), pressure (Pressure), wind (Wind speed)
  // Tile path template: https://weathermaps.weatherapi.com/{type}/tiles/{date}{hour}/{z}/{x}/{y}.png
  // {date} is UTC Date in yyyyMMdd format. E.g: 1st Nov 2025 will be 20251101.
  // {hour} is UTC hour in 24 format. E.g:- 1 am will be 01. 6 pm will be 18.
  // {z} is zoom level, {x} is x-tile coordinate, {y} is y-tile coordinate
  getWeatherMapTileUrl(
    type: "tmp2m" | "precip" | "pressure" | "wind",
    date: Date,
    hour: number,
    z: number,
    x: number,
    y: number
  ): string {
    // Format date as yyyyMMdd (UTC)
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const dateStr = `${year}${month}${day}`;

    // Format hour as 24-hour format with leading zero (00-23)
    if (hour < 0 || hour > 23) {
      throw new Error("BAD_REQUEST_ERROR: Hour must be between 0 and 23");
    }
    const hourStr = String(hour).padStart(2, "0");

    return `https://weathermaps.weatherapi.com/${type}/tiles/${dateStr}${hourStr}/${z}/${x}/${y}.png`;
  }

  // Helper function to get weather map tile URL for current time
  getCurrentWeatherMapTileUrl(
    type: "tmp2m" | "precip" | "pressure" | "wind",
    z: number,
    x: number,
    y: number
  ): string {
    const now = new Date();
    const hour = now.getUTCHours();
    return this.getWeatherMapTileUrl(type, now, hour, z, x, y);
  }
}


// Tools

function formatToolError(error: unknown): { success: boolean, error: string } {
  const errorMsg = error instanceof Error ? error.message : String(error);

  if (errorMsg.includes("AUTHENTICATION_ERROR")) {
    return { success: false, error: "ERROR: Weather API authentication failed. The user needs to check their Weather API key configuration in the app settings." };
  }
  if (errorMsg.includes("NETWORK_ERROR")) {
    return { success: false, error: "ERROR: Cannot connect to Weather API server. The user needs to check their Weather API host configuration and network connection." };
  }
  return { success: false, error: `ERROR: ${errorMsg}` };
}

export const searchLocationTool = ai.defineTool(
  {
    name: "searchLocation",
    description: "Search for a location by city name. Use this when user asks about weather of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      city: z.string().describe("The city name to search for"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return await client.searchLocation(input.city);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getCurrentWeatherTool = ai.defineTool(
  {
    name: "getCurrentWeather",
    description: "Get the current weather for a specific city. Use this when user asks about weather of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      city: z.string().describe("The city name to get current weather for"),
      language: z.string().describe("The language to get current weather in. If not provided, use en (English) as default.").optional(),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return await client.getCurrentWeather(input.city, input.language ?? "en");
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getForecastWeatherTool = ai.defineTool(
  {
    name: "getForecastWeather",
    description: "Get the forecast weather for a specific city. Use this when user asks about weather of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      city: z.string().describe("The city name to get forecast weather for"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return await client.getForecastWeather(input.city);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getHistoryWeatherTool = ai.defineTool(
  {
    name: "getHistoryWeather",
    description: "Get the history weather for a specific city. Use this when user asks about weather of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      city: z.string().describe("The city name to get history weather for"),
      date: z.string().describe("The date to get history weather for. The date should be in the format YYYY-MM-DD. If not provided, use today's date as default.").optional(),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return await client.getHistoryWeather(input.city, new Date(input.date ?? new Date().toISOString().split("T")[0]));
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getAstronomyTool = ai.defineTool(
  {
    name: "getAstronomy",
    description: "Get the astronomy for a specific city. Use this when user asks about astronomy of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      city: z.string().describe("The city name to get astronomy for"),
      date: z.string().describe("The date to get astronomy for. The date should be in the format YYYY-MM-DD. If not provided, use today's date as default.").optional(),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return await client.getAstronomy(input.city, new Date(input.date ?? new Date().toISOString().split("T")[0]));
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getWeatherMapTileUrlTool = ai.defineTool(
  {
    name: "getWeatherMapTileUrl",
    description: "Get the weather map tile URL for a specific city. Use this when user asks about weather map of a specific city.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
      username: z.string().describe("Username on the platform (without @ symbol)"),
      type: z.enum(["tmp2m", "precip", "pressure", "wind"]).describe("The type of weather map tile to get"),
      date: z.string().describe("The date to get weather map tile URL for. The date should be in the format YYYY-MM-DD. If not provided, use today's date as default.").optional(),
      hour: z.number().describe("The hour to get weather map tile URL for. The hour should be in the 24-hour format. If not provided, use current hour as default.").optional(),
      z: z.number().describe("The zoom level to get weather map tile URL for. If not provided, use 10 as default.").optional(),
      x: z.number().describe("The x-tile coordinate to get weather map tile URL for. If not provided, use 0 as default.").optional(),
      y: z.number().describe("The y-tile coordinate to get weather map tile URL for. If not provided, use 0 as default.").optional(),
    }),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const permission = await withAuthorization(input.platform, normalizedUsername, UserRole.USER);
      if (!permission) return formatToolError(new Error("PERMISSION_DENIED: User not found in system. You must be added to the system first."));
      const client = new WeatherClient(getWeatherConfig());
      return client.getWeatherMapTileUrl(input.type, new Date(input.date ?? new Date().toISOString().split("T")[0]), input.hour ?? new Date().getUTCHours(), input.z ?? 10, input.x ?? 0, input.y ?? 0);
    } catch (error) {
      return formatToolError(error);
    }
  }
);
