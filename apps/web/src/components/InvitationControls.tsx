import { Volume2, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAudioStore } from "../stores/useAudioStore";
import LanguageSelector from "./LanguageSelector";

export default function InvitationControls({
  onCover = false
}: {
  onCover?: boolean;
}) {
  const { t } = useTranslation();
  const { isMuted, toggleMute } = useAudioStore();
  const Icon = isMuted ? VolumeX : Volume2;
  return (
    <div className="flex items-center gap-3 @max-[16rem]:gap-1">
      <LanguageSelector onCover={onCover} />
      <span aria-hidden="true" className="h-6 w-px bg-current opacity-30" />
      <button
        type="button"
        aria-label={isMuted ? t("nav.unmuteLabel") : t("nav.muteLabel")}
        onClick={toggleMute}
        className="press-icon relative flex size-11 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      >
        <Icon aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
