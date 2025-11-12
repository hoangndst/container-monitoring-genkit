import { z } from "zod";
import { ai } from "../config/ai";
import {
  getUserRoleByPlatform,
  setUserRole,
  removeUser,
  listUsers,
  UserRole,
  withAuthorization,
} from "../config/userRoles";
import { normalizeUsername } from "../schemas/auth";
import { countUsersByRole } from "../database/models/user";

export const addUserTool = ai.defineTool(
  {
    name: "addUser",
    description: "Add a new user with 'user' role. Only super_user and admin can add users. If targetPlatform is not specified, it defaults to the same platform as the requester.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord') of the requester"),
      username: z.string().describe("Username on the platform (without @ symbol) of the requester"),
      targetPlatform: z.string().optional().describe("Platform identifier (e.g., 'telegram', 'discord') of the user to add. If not specified, defaults to the same platform as the requester."),
      targetUsername: z.string().describe("Username of the user to add (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedRequesterUsername = normalizeUsername(input.username);
      // Check permission
      const hasPermission = await withAuthorization(input.platform, normalizedRequesterUsername, UserRole.SUPER_USER);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only super_user and admin can add users.",
        };
      }

      // Use requester's platform if targetPlatform is not specified
      const targetPlatform = input.targetPlatform || input.platform;
      // Normalize username (remove @ if present)
      const normalizedTargetUsername = normalizeUsername(input.targetUsername);

      // Check if user already exists
      const existingRole = await getUserRoleByPlatform(targetPlatform, normalizedTargetUsername);
      if (existingRole) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} already exists with role: ${existingRole}`,
        };
      }

      await setUserRole(targetPlatform, normalizedTargetUsername, UserRole.USER, `${input.platform}:${normalizedRequesterUsername}`);

      return {
        success: true,
        message: `User ${targetPlatform}:@${normalizedTargetUsername} added successfully with role: user`,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Error adding user: ${errorMsg}`,
      };
    }
  }
);

export const removeUserTool = ai.defineTool(
  {
    name: "removeUser",
    description: "Remove a user. Only super_user and admin can remove users. Cannot remove admin users. If targetPlatform is not specified, it defaults to the same platform as the requester.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord') of the requester"),
      username: z.string().describe("Username on the platform (without @ symbol) of the requester"),
      targetPlatform: z.string().optional().describe("Platform identifier (e.g., 'telegram', 'discord') of the user to remove. If not specified, defaults to the same platform as the requester."),
      targetUsername: z.string().describe("Username of the user to remove (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedRequesterUsername = normalizeUsername(input.username);
      // Check permission
      const hasPermission = await withAuthorization(input.platform, normalizedRequesterUsername, UserRole.SUPER_USER);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only super_user and admin can remove users.",
        };
      }

      // Use requester's platform if targetPlatform is not specified
      const targetPlatform = input.targetPlatform || input.platform;
      // Normalize username (remove @ if present)
      const normalizedTargetUsername = normalizeUsername(input.targetUsername);

      // Check if target user exists
      const targetRole = await getUserRoleByPlatform(targetPlatform, normalizedTargetUsername);
      if (!targetRole) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} not found.`,
        };
      }

      // Prevent removing admin users (only admin can remove admin, and we'll handle that separately)
      if (targetRole === UserRole.ADMIN) {
        // Only admin can remove admin, and we need to check if it's the last admin
        const requesterRole = await getUserRoleByPlatform(input.platform, normalizedRequesterUsername);
        if (requesterRole !== UserRole.ADMIN) {
          return { success: false, error: "PERMISSION_DENIED: Only admin can remove admin users." };
        }

        // Check if this is the last admin
        const adminCount = countUsersByRole(UserRole.ADMIN);
        if (adminCount <= 1) {
          return { success: false, error: "Cannot remove the last admin user. At least one admin must exist." };
        }
      }

      // Prevent removing super_user (only admin can do that via removeSuperUserTool)
      if (targetRole === UserRole.SUPER_USER) {
        const requesterRole = await getUserRoleByPlatform(input.platform, normalizedRequesterUsername);
        if (requesterRole !== UserRole.ADMIN) {
          return { success: false, error: "PERMISSION_DENIED: Only admin can remove super_user. Use removeSuperUser tool instead." };
        }
      }

      await removeUser(targetPlatform, normalizedTargetUsername);

      return {
        success: true,
        message: `User ${targetPlatform}:@${normalizedTargetUsername} removed successfully.`,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Error removing user: ${errorMsg}`,
      };
    }
  }
);

export const addSuperUserTool = ai.defineTool(
  {
    name: "addSuperUser",
    description: "Add a new super_user. Only admin can add super_users. If targetPlatform is not specified, it defaults to the same platform as the requester.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord') of the requester (must be admin)"),
      username: z.string().describe("Username on the platform (without @ symbol) of the requester"),
      targetPlatform: z.string().optional().describe("Platform identifier (e.g., 'telegram', 'discord') of the user to promote. If not specified, defaults to the same platform as the requester."),
      targetUsername: z.string().describe("Username of the user to promote to super_user (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedRequesterUsername = normalizeUsername(input.username);
      // Check permission (admin only)
      const hasPermission = await withAuthorization(input.platform, normalizedRequesterUsername, UserRole.ADMIN);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only admin can add super_users.",
        };
      }

      // Use requester's platform if targetPlatform is not specified
      const targetPlatform = input.targetPlatform || input.platform;
      // Normalize username (remove @ if present)
      const normalizedTargetUsername = normalizeUsername(input.targetUsername);

      // Check if user exists
      const existingRole = await getUserRoleByPlatform(targetPlatform, normalizedTargetUsername);
      if (!existingRole) {
        // User doesn't exist, create as super_user
        await setUserRole(targetPlatform, normalizedTargetUsername, UserRole.SUPER_USER, `${input.platform}:${normalizedRequesterUsername}`);
        return {
          success: true,
          message: `User ${targetPlatform}:@${normalizedTargetUsername} added as super_user successfully.`,
        };
      }

      // User exists, check current role
      if (existingRole === UserRole.SUPER_USER) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} is already a super_user.`,
        };
      }

      if (existingRole === UserRole.ADMIN) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} is already an admin. Cannot downgrade to super_user.`,
        };
      }

      // Upgrade user to super_user
      await setUserRole(targetPlatform, normalizedTargetUsername, UserRole.SUPER_USER, `${input.platform}:${normalizedRequesterUsername}`);

      return {
        success: true,
        message: `User ${targetPlatform}:@${normalizedTargetUsername} promoted to super_user successfully.`,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Error adding super_user: ${errorMsg}`,
      };
    }
  }
);

export const removeSuperUserTool = ai.defineTool(
  {
    name: "removeSuperUser",
    description: "Remove a super_user (downgrade to user). Only admin can remove super_users. If targetPlatform is not specified, it defaults to the same platform as the requester.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord') of the requester (must be admin)"),
      username: z.string().describe("Username on the platform (without @ symbol) of the requester"),
      targetPlatform: z.string().optional().describe("Platform identifier (e.g., 'telegram', 'discord') of the super_user to downgrade. If not specified, defaults to the same platform as the requester."),
      targetUsername: z.string().describe("Username of the super_user to downgrade (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedRequesterUsername = normalizeUsername(input.username);
      // Check permission (admin only)
      const hasPermission = await withAuthorization(input.platform, normalizedRequesterUsername, UserRole.ADMIN);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only admin can remove super_users.",
        };
      }

      // Use requester's platform if targetPlatform is not specified
      const targetPlatform = input.targetPlatform || input.platform;
      // Normalize username (remove @ if present)
      const normalizedTargetUsername = normalizeUsername(input.targetUsername);

      // Check if target user exists and is super_user
      const targetRole = await getUserRoleByPlatform(targetPlatform, normalizedTargetUsername);
      if (!targetRole) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} not found.`,
        };
      }

      if (targetRole !== UserRole.SUPER_USER) {
        return {
          success: false,
          error: `User ${targetPlatform}:@${normalizedTargetUsername} is not a super_user. Current role: ${targetRole}`,
        };
      }

      // Downgrade to user
      await setUserRole(targetPlatform, normalizedTargetUsername, UserRole.USER, `${input.platform}:${normalizedRequesterUsername}`);

      return {
        success: true,
        message: `Super_user ${targetPlatform}:@${normalizedTargetUsername} downgraded to user successfully.`,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Error removing super_user: ${errorMsg}`,
      };
    }
  }
);

export const listUsersTool = ai.defineTool(
  {
    name: "listUsers",
    description: "List users by role. All authenticated users can use this tool to see all users in the system.",
    inputSchema: z.object({
      platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord') of the requester"),
      username: z.string().describe("Username on the platform (without @ symbol) of the requester"),
      role: z.string().optional().describe("Optional: filter by role (user, super_user, admin). If not specified, returns all users."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const normalizedUsername = normalizeUsername(input.username);
      const requesterRole = await getUserRoleByPlatform(input.platform, normalizedUsername);

      // Check if user exists
      if (!requesterRole) {
        return {
          success: false,
          error: "PERMISSION_DENIED: User not found in system. You must be added to the system first.",
        };
      }

      // All authenticated users can see all users (with optional role filter)
      const users = input.role ? await listUsers(input.role as UserRole) : await listUsers();
      // Format users for display
      const formattedUsers = users.map((u) => ({
        platform: u.platform,
        username: `@${u.username}`,
        role: u.role,
      }));
      return {
        success: true,
        users: formattedUsers,
        count: formattedUsers.length,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Error listing users: ${errorMsg}`,
      };
    }
  }
);
