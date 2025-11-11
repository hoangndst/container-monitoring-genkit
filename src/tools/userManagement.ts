import { z } from "zod";
import { ai } from "../config/ai";
import {
  getUserRole,
  setUserRole,
  removeUser,
  listUsers,
  UserRole,
  withAuthorization,
} from "../config/userRoles";

// Helper function to normalize username (remove @ if present)
function normalizeUsername(username: string): string {
  return username.startsWith("@") ? username.substring(1) : username;
}


export const addUserTool = ai.defineTool(
  {
    name: "addUser",
    description: "Add a new user with 'user' role. Only super_user and admin can add users. User can be specified by Telegram username (e.g., @hoangndst or hoangndst).",
    inputSchema: z.object({
      userId: z.string().describe("The user ID (telegramId or username) of the requester performing this action"),
      targetUserId: z.string().describe("The Telegram username of the user to add (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission
      const hasPermission = await withAuthorization(input.userId, UserRole.SUPER_USER);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only super_user and admin can add users.",
        };
      }

      // Normalize username (remove @ if present)
      const normalizedUsername = normalizeUsername(input.targetUserId);

      // Check if user already exists
      const existingRole = await getUserRole(normalizedUsername);
      if (existingRole) {
        return {
          success: false,
          error: `User @${normalizedUsername} already exists with role: ${existingRole}`,
        };
      }

      await setUserRole(normalizedUsername, UserRole.USER, input.userId);

      return {
        success: true,
        message: `User @${normalizedUsername} added successfully with role: user`,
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
    description: "Remove a user. Only super_user and admin can remove users. Cannot remove admin users. User can be specified by Telegram username (e.g., @hoangndst or hoangndst).",
    inputSchema: z.object({
      userId: z.string().describe("The user ID (telegramId or username) of the requester performing this action"),
      targetUserId: z.string().describe("The Telegram username of the user to remove (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission
      const hasPermission = await withAuthorization(input.userId, UserRole.SUPER_USER);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only super_user and admin can remove users.",
        };
      }

      // Normalize username (remove @ if present)
      const normalizedUsername = normalizeUsername(input.targetUserId);

      // Check if target user exists
      const targetRole = await getUserRole(normalizedUsername);
      if (!targetRole) {
        return {
          success: false,
          error: `User @${normalizedUsername} not found.`,
        };
      }

      // Prevent removing admin users (only admin can remove admin, and we'll handle that separately)
      if (targetRole === UserRole.ADMIN) {
        // Only admin can remove admin, and we need to check if it's the last admin
        const requesterRole = await getUserRole(input.userId);
        if (requesterRole !== UserRole.ADMIN) return { success: false, error: "PERMISSION_DENIED: Only admin can remove admin users." };

        // Check if this is the last admin
        const allAdmins = await listUsers(UserRole.ADMIN);
        if (allAdmins.length <= 1) return { success: false, error: "Cannot remove the last admin user. At least one admin must exist." };
      }

      // Prevent removing super_user (only admin can do that via removeSuperUserTool)
      if (targetRole === UserRole.SUPER_USER) {
        const requesterRole = await getUserRole(input.userId);
        if (requesterRole !== UserRole.ADMIN) return { success: false, error: "PERMISSION_DENIED: Only admin can remove super_user. Use removeSuperUser tool instead." };
      }

      await removeUser(normalizedUsername);

      return {
        success: true,
        message: `User @${normalizedUsername} removed successfully.`,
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
    description: "Add a new super_user. Only admin can add super_users. User can be specified by Telegram username (e.g., @hoangndst or hoangndst).",
    inputSchema: z.object({
      userId: z.string().describe("The user ID (telegramId or username) of the requester performing this action (must be admin)"),
      targetUserId: z.string().describe("The Telegram username of the user to promote to super_user (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission (admin only)
      const hasPermission = await withAuthorization(input.userId, UserRole.ADMIN);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only admin can add super_users.",
        };
      }

      // Normalize username (remove @ if present)
      const normalizedUsername = normalizeUsername(input.targetUserId);

      // Check if user exists
      const existingRole = await getUserRole(normalizedUsername);
      if (!existingRole) {
        // User doesn't exist, create as super_user
        await setUserRole(normalizedUsername, UserRole.SUPER_USER, input.userId);
        return {
          success: true,
          message: `User @${normalizedUsername} added as super_user successfully.`,
        };
      }

      // User exists, check current role
      if (existingRole === UserRole.SUPER_USER) {
        return {
          success: false,
          error: `User @${normalizedUsername} is already a super_user.`,
        };
      }

      if (existingRole === UserRole.ADMIN) {
        return {
          success: false,
          error: `User @${normalizedUsername} is already an admin. Cannot downgrade to super_user.`,
        };
      }

      // Upgrade user to super_user
      await setUserRole(normalizedUsername, UserRole.SUPER_USER, input.userId);

      return {
        success: true,
        message: `User @${normalizedUsername} promoted to super_user successfully.`,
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
    description: "Remove a super_user (downgrade to user or remove). Only admin can remove super_users. User can be specified by Telegram username (e.g., @hoangndst or hoangndst).",
    inputSchema: z.object({
      userId: z.string().describe("The user ID (telegramId or username) of the requester performing this action (must be admin)"),
      targetUserId: z.string().describe("The Telegram username of the super_user to remove or downgrade (e.g., @hoangndst or hoangndst). The @ symbol will be automatically removed if present."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission (admin only)
      const hasPermission = await withAuthorization(input.userId, UserRole.ADMIN);
      if (!hasPermission) {
        return {
          success: false,
          error: "PERMISSION_DENIED: Only admin can remove super_users.",
        };
      }

      // Normalize username (remove @ if present)
      const normalizedUsername = normalizeUsername(input.targetUserId);

      // Check if target user exists and is super_user
      const targetRole = await getUserRole(normalizedUsername);
      if (!targetRole) {
        return {
          success: false,
          error: `User @${normalizedUsername} not found.`,
        };
      }

      if (targetRole !== UserRole.SUPER_USER) {
        return {
          success: false,
          error: `User @${normalizedUsername} is not a super_user. Current role: ${targetRole}`,
        };
      }

      // Downgrade to user
      await setUserRole(normalizedUsername, UserRole.USER, input.userId);

      return {
        success: true,
        message: `Super_user @${normalizedUsername} downgraded to user successfully.`,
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
      userId: z.string().describe("The user ID (telegramId) of the requester performing this action"),
      role: z.string().optional().describe("Optional: filter by role (user, super_user, admin). If not specified, returns all users."),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      const requesterRole = await getUserRole(input.userId);

      // Check if user exists
      if (!requesterRole) {
        return {
          success: false,
          error: "PERMISSION_DENIED: User not found in system. You must be added to the system first.",
        };
      }

      // All authenticated users can see all users (with optional role filter)
      const users = input.role ? await listUsers(input.role as UserRole) : await listUsers();
      // Format usernames with @ symbol for display
      const formattedUsers = users.map((u) => ({ userId: `@${u.userId}`, role: u.role }));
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
