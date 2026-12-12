export const APP_NAME = "my-wedding-invitation";

export type HealthResponse =
  | {
      status: "ok";
      db: "connected";
      appName: string;
    }
  | {
      status: "error";
      db: "disconnected";
      appName: string;
    };

export * from "./invites.js";
export * from "./rsvps.js";
export * from "./wishes.js";
export * from "./characters.js";
