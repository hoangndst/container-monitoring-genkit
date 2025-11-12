import { UserRole } from "./userRoles";
import { getAllowedToolsForRole } from "../database/models/toolPermission";
import {
  // Portainer tools
  getContainersTool,
  getContainerTool,
  getContainerStatsTool,
  getVolumesTool,
  getVolumeTool,
  getNetworksTool,
  getNetworkTool,
  getImagesTool,
  getImageTool,
  startContainerTool,
  stopContainerTool,
  restartContainerTool,
  killContainerTool,
  pauseContainerTool,
  unpauseContainerTool,
  removeContainerTool,
  connectContainerToNetworkTool,
  removeVolumeTool,
  // User management tools
  addUserTool,
  removeUserTool,
  addSuperUserTool,
  removeSuperUserTool,
  listUsersTool,
  // Weather tools
  getCurrentWeatherTool,
  getForecastWeatherTool,
  getHistoryWeatherTool,
  getAstronomyTool,
  getWeatherMapTileUrlTool,
} from "../tools";

// Map tool names to tool instances
const TOOL_MAP: Record<string, any> = {
  getContainers: getContainersTool,
  getContainer: getContainerTool,
  getContainerStats: getContainerStatsTool,
  getVolumes: getVolumesTool,
  getVolume: getVolumeTool,
  getNetworks: getNetworksTool,
  getNetwork: getNetworkTool,
  getImages: getImagesTool,
  getImage: getImageTool,
  startContainer: startContainerTool,
  stopContainer: stopContainerTool,
  restartContainer: restartContainerTool,
  killContainer: killContainerTool,
  pauseContainer: pauseContainerTool,
  unpauseContainer: unpauseContainerTool,
  removeContainer: removeContainerTool,
  connectContainerToNetwork: connectContainerToNetworkTool,
  removeVolume: removeVolumeTool,
  addUser: addUserTool,
  removeUser: removeUserTool,
  addSuperUser: addSuperUserTool,
  removeSuperUser: removeSuperUserTool,
  listUsers: listUsersTool,
  getCurrentWeather: getCurrentWeatherTool,
  getForecastWeather: getForecastWeatherTool,
  getHistoryWeather: getHistoryWeatherTool,
  getAstronomy: getAstronomyTool,
  getWeatherMapTileUrl: getWeatherMapTileUrlTool,
};

/**
 * Get all allowed tools for a user role
 */
export function getAllowedTools(userRole: UserRole): any[] {
  const allowedToolNames = getAllowedToolsForRole(userRole);
  const allowedTools = allowedToolNames
    .map((toolName) => TOOL_MAP[toolName])
    .filter((tool) => tool !== undefined);

  return allowedTools;
}
