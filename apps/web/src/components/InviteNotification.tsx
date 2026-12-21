import { useLayoutEffect, useRef } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { SubmissionNotice } from "../hooks/useSubmission";
import type { InviteOutletContext } from "../hooks/useInviteContext";
import { useRepeatedTapGuard } from "../hooks/useRepeatedTapGuard";

type Props = {
  notices: SubmissionNotice[];
  onDismiss: (notice: SubmissionNotice) => void;
  paths: InviteOutletContext["paths"];
};

export default function InviteNotification({
  notices,
  paths,
  onDismiss
}: Props) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { rememberTap, guardRepeatedTap } = useRepeatedTapGuard();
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
  const clearance = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const space = clearance.current;
    if (!space) return;
    const bar = footer.current;
    if (!bar || !notice) {
      // Removing visible space at the page end would clamp scrollY and move
      // the actions under a guest's finger. Release it once it's off screen.
      if (!space.offsetHeight) return;
      const release = () => {
        if (space.getBoundingClientRect().top < window.innerHeight) return;
        space.style.removeProperty("height");
        window.removeEventListener("scroll", release);
      };
      window.addEventListener("scroll", release, { passive: true });
      release();
      return () => window.removeEventListener("scroll", release);
    }
    const main = document.getElementById("main-content");
    const viewport = window.visualViewport;

    const position = (checkSubmit = true) => {
      // Mobile keyboards can shrink and pan the visual viewport without
      // resizing the layout viewport that fixed positioning uses.
      const inset = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      bar.style.setProperty("--keyboard-inset", inset + "px");
      const height = bar.offsetHeight;
      space.style.height = height + "px";
      const focused = main?.querySelector(
        ":is(a, button, textarea, select):focus"
      );
      const bottom = window.innerHeight - inset;
      const top = Math.max(
        viewport?.offsetTop ?? 0,
        document.querySelector("header")?.getBoundingClientRect().bottom ?? 0
      );
      // Give the field priority when space is tight. Keep the notice queued.
      const hide =
        focused instanceof HTMLTextAreaElement &&
        focused.offsetHeight + height + 8 > bottom - top;
      const wasHidden = bar.style.visibility === "hidden";
      bar.style.visibility = hide ? "hidden" : "";
      main?.style.setProperty(
        "--notice-clearance",
        (hide ? 0 : height) + inset + 4 + "px"
      );
      if (hide) {
        const rect = focused.getBoundingClientRect();
        // Align the start of an oversized field once, then let the browser
        // follow the caret as the user types or pans the visual viewport.
        if (!wasHidden || rect.height + 8 <= bottom - top) {
          const delta = Math.min(
            rect.top - top - 4,
            Math.max(0, rect.bottom - bottom + 4)
          );
          if (delta) window.scrollBy({ top: delta, behavior: "instant" });
        }
        return;
      }

      if (!focused && !checkSubmit) return;
      const action =
        focused ??
        main?.querySelector(`#${notice.source}-form button[type="submit"]`);
      const rect = action?.getBoundingClientRect();
      if (!rect?.height || rect.top >= window.innerHeight) return;
      const overlap = rect.bottom - (bottom - height);
      if (overlap > 0)
        window.scrollBy({ top: overlap + 4, behavior: "instant" });
    };

    position();
    const onResize = () => position();
    const onFocusChange = () => position(false);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(onResize)
        : null;
    observer?.observe(bar);
    viewport?.addEventListener("resize", onResize);
    viewport?.addEventListener("scroll", onResize);
    main?.addEventListener("focusin", onFocusChange);
    main?.addEventListener("focusout", onFocusChange);
    return () => {
      observer?.disconnect();
      viewport?.removeEventListener("resize", onResize);
      viewport?.removeEventListener("scroll", onResize);
      main?.removeEventListener("focusin", onFocusChange);
      main?.removeEventListener("focusout", onFocusChange);
      main?.style.removeProperty("--notice-clearance");
    };
  }, [notice, pathname]);

  const background = isCurrentPage(paths.home)
    ? "bg-surface"
    : isCurrentPage(paths.play)
      ? "bg-[#353548]"
      : "bg-ink";
  const spacer = (
    <div
      key={pathname}
      ref={clearance}
      aria-hidden="true"
      className={`invite-clearance order-last mx-auto w-full max-w-md shrink-0 ${background}`}
    />
  );
  if (!notice) return <>{spacer}</>;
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
          notice.conflict
            ? "notifications.rsvpConflict"
            : error
              ? `notifications.${source}Error`
              : `notifications.${source}Saved`
        )}
      </p>
      {error &&
        !(notice.conflict && onFormPage(notice)) &&
        (onFormPage(notice) ? (
          <button
            type="submit"
            form={source + "-form"}
            className={actionClass}
            onClick={guardRepeatedTap}
          >
            {t("errors.retry")}
          </button>
        ) : (
          <Link
            className={actionClass}
            to={destinations[source]}
            onClick={rememberTap}
          >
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

  return (
    <>
      {spacer}
      <div
        ref={footer}
        className={`invite-footer fixed inset-x-0 z-15 mx-auto w-full max-w-md @container ${background}`}
      >
        {content}
      </div>
    </>
  );
}
