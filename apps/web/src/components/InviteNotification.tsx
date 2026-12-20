import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { SubmissionNotice } from "../hooks/useSubmission";
import type { InviteOutletContext } from "../hooks/useInviteContext";

type Props = {
  notices: SubmissionNotice[];
  gameHost: HTMLDivElement | null;
  onDismiss: (notice: SubmissionNotice) => void;
  paths: InviteOutletContext["paths"];
};

export default function InviteNotification({
  notices,
  gameHost,
  paths,
  onDismiss
}: Props) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const destinations = {
    rsvp: paths.details + "#rsvp",
    wish: paths.confirmed + "#wishes",
    avatar: paths.avatar
  };
  const isCurrentPage = (to: string) =>
    to.split(/[?#]/)[0] === pathname.replace(/\/$/, "");
  const onFormPage = (notice: SubmissionNotice) =>
    isCurrentPage(destinations[notice.source]);

  const notice =
    notices.find((n) => !n.error) ?? notices.find(onFormPage) ?? notices[0];
  const footer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = footer.current;
    if (!bar || !notice || gameHost) return;
    const main = document.getElementById("main-content");
    const viewport = window.visualViewport;

    let inset = 0;

    const keepActionVisible = (event?: FocusEvent) => {
      const focused = main?.querySelector(":is(a, button, textarea):focus");
      if (event && !focused) return;
      const action =
        focused ??
        main?.querySelector(`#${notice.source}-form button[type="submit"]`);
      const rect = action?.getBoundingClientRect();
      if (!rect?.height || rect.top >= window.innerHeight) return;
      // WebKit can report the previous sticky position until the next frame.
      const top = window.innerHeight - inset - bar.offsetHeight;
      const overlap = rect.bottom - top;
      if (overlap > 0)
        window.scrollBy({ top: overlap + 4, behavior: "instant" });
    };

    const position = () => {
      // Mobile keyboards can shrink and pan the visual viewport without
      // resizing the layout viewport that sticky positioning uses.
      inset = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      bar.style.setProperty("--keyboard-inset", inset + "px");
      main?.style.setProperty(
        "--notice-clearance",
        bar.offsetHeight + inset + 4 + "px"
      );
      keepActionVisible();
    };

    position();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(position)
        : null;
    observer?.observe(bar);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    main?.addEventListener("focusin", keepActionVisible);
    return () => {
      observer?.disconnect();
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      main?.removeEventListener("focusin", keepActionVisible);
      main?.style.removeProperty("--notice-clearance");
    };
  }, [gameHost, notice, pathname]);

  if (!notice) return null;
  const { source, error } = notice;
  const Icon = error ? CircleAlert : CircleCheck;
  const tone = error
    ? "border-[#bf4933] bg-[#ffe1d3] text-[#952e1d]"
    : "border-emerald-700 bg-emerald-100 text-emerald-800";
  const actionClass =
    "flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl px-[6px] whitespace-nowrap shrink-0 @max-[14rem]:col-start-2 @max-[14rem]:row-start-2 @max-[14rem]:justify-self-start @max-[14rem]:px-0 font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:-outline-offset-2";
  const content = (
    <div
      key={source + (error ? "-error" : "-success")}
      className={`invite-notice ${tone} pointer-events-auto mx-auto flex w-fit max-w-[min(26rem,100%)] items-center gap-x-[6px] overflow-y-auto rounded-2xl border py-[4px] pr-[4px] pl-[12px] @max-[14rem]:grid @max-[14rem]:grid-cols-[auto_1fr_auto] @max-[14rem]:items-start text-sm font-semibold shadow-lg`}
      data-error={error}
    >
      <Icon
        aria-hidden="true"
        stroke="white"
        strokeWidth={2.75}
        className="size-[20px] shrink-0 @max-[14rem]:mt-[10px] [&_circle]:fill-current [&_circle]:stroke-current"
      />
      <p
        role={error ? "alert" : "status"}
        className="min-w-0 text-ink wrap-anywhere @max-[14rem]:col-start-2 @max-[14rem]:row-start-1"
      >
        {t(
          error
            ? `notifications.${source}Error`
            : `notifications.${source}Saved`
        )}
      </p>
      {error &&
        (onFormPage(notice) ? (
          <button type="submit" form={source + "-form"} className={actionClass}>
            {t("errors.retry")}
          </button>
        ) : (
          <Link className={actionClass} to={destinations[source]}>
            {t("notifications.review")}
          </Link>
        ))}
      <button
        type="button"
        onClick={() => onDismiss(notice)}
        aria-label={t("notifications.dismiss")}
        className="grid @max-[14rem]:row-start-1 @max-[14rem]:col-start-3 size-[44px] shrink-0 cursor-pointer place-items-center rounded-xl text-ink hover:bg-ink/10 focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <X aria-hidden="true" className="size-[20px]" />
      </button>
    </div>
  );

  if (gameHost) {
    return createPortal(
      <div className="@container mx-3 mb-3">{content}</div>,
      gameHost
    );
  }

  return (
    <div
      ref={footer}
      className={`invite-footer z-15 order-last mx-auto w-full max-w-md @container ${
        isCurrentPage(paths.home)
          ? "bg-surface"
          : isCurrentPage(paths.play)
            ? "bg-[#353548]"
            : "bg-ink"
      }`}
    >
      {content}
    </div>
  );
}
