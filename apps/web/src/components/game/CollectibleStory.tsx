import { useTranslation } from "react-i18next";
import camera from "../../assets/game/collectibles/camera.svg";
import laptop from "../../assets/game/collectibles/adrian.svg";
import hardHat from "../../assets/game/collectibles/josephine.svg";
import car from "../../assets/game/collectibles/car.svg";
import ticket from "../../assets/game/collectibles/concert.svg";
import ring from "../../assets/game/collectibles/proposal.svg";
import kiss from "../../assets/game/collectibles/kiss.svg";
import { mapItem } from "../../game/memoryArt";
import type { Memory } from "../../game/story";
import type { StoryPov } from "../../game/types";

const illustrations = { camera, laptop, hardHat, car, ticket, ring, kiss };

export function CollectibleStory({
  id,
  pov,
  inPanel = false
}: {
  id: Memory;
  pov: StoryPov;
  inPanel?: boolean;
}) {
  const { t } = useTranslation();
  // Chapter 2 has two illustrations but one story and one saved unlock.
  const item = mapItem(id, pov);
  return (
    <div className={`text-center wrap-anywhere ${inPanel ? "px-1.5" : ""}`}>
      {/* Leave room for the tabs, Back, title and first line in the game panel. */}
      <img
        src={illustrations[item]}
        alt={t(`game.${item}`)}
        width="794"
        height="514"
        className={`mx-auto h-auto w-auto object-contain ${inPanel ? "max-h-[clamp(64px,100dvh_-_16rem,45dvh)]" : "max-h-[45dvh]"}`}
      />
      <h2 className="mt-2 text-base font-extrabold tall:mt-4">
        {t(`game.collectibleStories.${id}.title`)}
      </h2>
      <p className="mt-1 text-sm leading-relaxed font-medium text-ink tall:mt-2">
        {t(`game.collectibleStories.${id}.body`)}
      </p>
    </div>
  );
}
