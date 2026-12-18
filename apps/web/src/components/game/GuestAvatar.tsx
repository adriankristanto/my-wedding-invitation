import { memo } from "react";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import AvatarRenderer from "../avatar/AvatarRenderer";
import {
  generateRandomAvatarConfig,
  parseAvatarConfig
} from "../avatar/avatarConfig";

// A wish-only guest needs a consistent outfit across the world and panels.
// Seed a small PRNG locally. Never save this as their chosen avatar.
function fallbackAvatar(name: string) {
  let seed = 2166136261;
  for (let i = 0; i < name.length; i++) {
    seed = Math.imul(seed ^ name.charCodeAt(i), 16777619);
  }
  return generateRandomAvatarConfig(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
}

export const GuestAvatar = memo(function GuestAvatar({
  guest,
  className
}: {
  guest: PublicCharacterDto;
  className?: string;
}) {
  const config = guest.customisations
    ? parseAvatarConfig(guest.customisations)
    : fallbackAvatar(guest.name);
  return <AvatarRenderer config={config} className={className} />;
});
