export function createUserId(platform: string, username: string): string {
  return `${platform}:${username}`;
}

export function normalizeUsername(username: string): string {
  return username.startsWith("@") ? username.substring(1) : username;
}

