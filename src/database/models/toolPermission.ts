import { getDatabase } from "../db";
import { UserRole } from "../../config/userRoles";

export interface ToolPermission {
  tool_name: string;
  role: UserRole;
  allowed: number; // 0 or 1
}

export function isToolAllowed(toolName: string, role: UserRole): boolean {
  const db = getDatabase();
  const permission = db
    .prepare(
      "SELECT allowed FROM tool_permissions WHERE tool_name = ? AND role = ?"
    )
    .get(toolName, role) as { allowed: number } | undefined;

  if (!permission) {
    return false;
  }

  return permission.allowed === 1;
}

export function getAllowedToolsForRole(role: UserRole): string[] {
  const db = getDatabase();
  const permissions = db
    .prepare(
      "SELECT tool_name FROM tool_permissions WHERE role = ? AND allowed = 1"
    )
    .all(role) as { tool_name: string }[];

  return permissions.map((p) => p.tool_name);
}


