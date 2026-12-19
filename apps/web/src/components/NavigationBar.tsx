import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import WeddingLogo from "../assets/wedding-logo.svg?react";
import InvitationControls from "./InvitationControls";
import LanguageSelector from "./LanguageSelector";

export default function NavigationBar({ homeTo }: { homeTo?: string }) {
  const { t } = useTranslation();
  const logo = <WeddingLogo aria-hidden="true" className="h-7 w-auto" />;
  return (
    <header className="sticky top-0 z-20 bg-surface">
      <div className="@container relative mx-auto flex h-14 max-w-md items-center justify-between px-[min(1.25rem,6.25vw)]">
        {homeTo ? (
          <>
            <Link
              to={homeTo}
              aria-label={t("nav.homeLinkLabel")}
              className="press-icon flex min-h-11 min-w-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              {logo}
            </Link>
            <InvitationControls />
          </>
        ) : (
          <>
            {logo}
            <LanguageSelector />
          </>
        )}
      </div>
    </header>
  );
}
