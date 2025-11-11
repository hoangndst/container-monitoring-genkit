import { UserRole } from "./userRoles";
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

// Read-only tools (available to all roles)
const READ_ONLY_TOOLS = [
  getContainersTool,
  getContainerTool,
  getContainerStatsTool,
  getVolumesTool,
  getVolumeTool,
  getNetworksTool,
  getNetworkTool,
  getImagesTool,
  getImageTool,
  listUsersTool,
  getCurrentWeatherTool,
  getForecastWeatherTool,
  getHistoryWeatherTool,
  getAstronomyTool,
  getWeatherMapTileUrlTool,
];

// Write tools (super_user and admin only)
const WRITE_TOOLS = [
  startContainerTool,
  stopContainerTool,
  restartContainerTool,
  killContainerTool,
  pauseContainerTool,
  unpauseContainerTool,
  removeContainerTool,
  connectContainerToNetworkTool,
  removeVolumeTool,
];

// User management tools (super_user and admin)
const USER_MANAGEMENT_TOOLS = [
  addUserTool,
  removeUserTool,
];

// Admin management tools (admin only)
const ADMIN_MANAGEMENT_TOOLS = [
  addSuperUserTool,
  removeSuperUserTool,
];

export function getAllowedTools(userRole: UserRole) {
  // userRole must not be null - caller should check before calling this function
  const allowedTools = [];

  // All roles (user, super_user, admin) get read-only tools (including list tools)
  allowedTools.push(...READ_ONLY_TOOLS);

  if (userRole === UserRole.SUPER_USER || userRole === UserRole.ADMIN) {
    // super_user and admin get write tools
    allowedTools.push(...WRITE_TOOLS);
    // super_user and admin get user management tools
    allowedTools.push(...USER_MANAGEMENT_TOOLS);
  }

  if (userRole === UserRole.ADMIN) {
    // Only admin gets admin management tools
    allowedTools.push(...ADMIN_MANAGEMENT_TOOLS);
  }
  return allowedTools;
}

