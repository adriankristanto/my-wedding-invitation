import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PaginatedWishesResponse } from "@my-wedding-invitation/shared";
import { getWishes } from "../../api/client";
import { useInviteContext } from "../../hooks/useInviteContext";
import Skeleton from "../Skeleton";

const WISHES_PER_PAGE = 3;

const formatWishTimestamp = (isoString: string, language: string): string => {
  const locale = language === "en" ? "en-GB" : language;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const datePart = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(date);

  const timePart = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);

  return `${datePart.toUpperCase()} | ${timePart}`;
};

const getVisiblePages = (
  currentPage: number,
  totalPages: number,
  limit: number
) => {
  const count = Math.min(totalPages, limit);
  const centered = currentPage - Math.floor(count / 2);
  const start = Math.max(1, Math.min(centered, totalPages - count + 1));
  return Array.from({ length: count }, (_, index) => start + index);
};

type WishesFeedResult =
  | {
      token: string;
      requestKey: string;
      status: "loaded";
      data: PaginatedWishesResponse;
    }
  | { token: string; requestKey: string; status: "error" };

type WishesFeedProps = {
  page: number;
  refreshVersion: number;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onInitialSettle?: () => void;
};

const WishesFeed = ({
  page,
  refreshVersion,
  onPageChange,
  onRetry,
  onInitialSettle
}: WishesFeedProps) => {
  const { t, i18n } = useTranslation();
  const { guest, token } = useInviteContext();
  const [feedResult, setFeedResult] = useState<WishesFeedResult | null>(null);
  const feedContainerRef = useRef<HTMLDivElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusRetryRef = useRef(false);
  const shouldFocusHeadingOnSuccessRef = useRef(false);
  const settledTokenRef = useRef<string | null>(null);
  const onInitialSettleRef = useRef(onInitialSettle);

  useEffect(() => {
    // initialSettleRef so that the useEffect below that calls onInitialSettleRef.current() doesn't have to depend on onInitialSettle, which would cause it to run again if the parent re-renders and passes a new function reference.
    // although it already has a guard to only run once per token, so this is much less critical when compared to the loading screen ref trick (to avoid resetting the loading timer)
    onInitialSettleRef.current = onInitialSettle;
  }, [onInitialSettle]);

  const feedRequestKey = `${token}:${page}:${refreshVersion}:${guest.wish?.updatedAt ?? ""}`;
  const isLoadingFeed = feedResult?.requestKey !== feedRequestKey;

  useEffect(() => {
    let isCancelled = false;
    const offset = (page - 1) * WISHES_PER_PAGE;

    getWishes(token, WISHES_PER_PAGE, offset)
      .then((data) => {
        if (isCancelled) return;
        // Moderation can remove the last page between navigation and the response.
        const lastPage = Math.max(1, Math.ceil(data.total / WISHES_PER_PAGE));
        if (page > lastPage) {
          // Discard the previous result even if its key matches the fallback page.
          setFeedResult(null);
          onPageChange(lastPage);
          return;
        }
        setFeedResult({
          token,
          requestKey: feedRequestKey,
          status: "loaded",
          data
        });
      })
      .catch(() => {
        if (!isCancelled) {
          setFeedResult({ token, requestKey: feedRequestKey, status: "error" });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token, page, feedRequestKey, onPageChange]);

  const totalWishes =
    feedResult?.token === token && feedResult.status === "loaded"
      ? feedResult.data.total
      : 0;
  const totalPages = Math.max(1, Math.ceil(totalWishes / WISHES_PER_PAGE));
  const visiblePages = getVisiblePages(page, totalPages, 5);
  const compactPages = getVisiblePages(page, totalPages, 3);
  const hasFeedError = !isLoadingFeed && feedResult?.status === "error";
  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;

  useEffect(() => {
    if (isLoadingFeed || settledTokenRef.current === token) return;
    // settled here means when we go to the character customisation page, wishes feed and confirmed page will be unmounted (wiping settledToken and settledTokenRef)
    // when we go back after saving our character, the wishes feed will remount, and initial settle will be called again.
    settledTokenRef.current = token;
    onInitialSettleRef.current?.();
  }, [isLoadingFeed, token]);

  useEffect(() => {
    const activeEl = document.activeElement;
    // While typing in the wish <textarea> (inside WishForm, outside feedContainerRef), document.activeElement is that <textarea>, so isFocusLostOrInFeed is false and we leave their focus completely undisturbed.
    const isFocusLostOrInFeed =
      !activeEl ||
      activeEl === document.body ||
      (feedContainerRef.current?.contains(activeEl) ?? false);

    if (hasFeedError && shouldFocusRetryRef.current) {
      shouldFocusRetryRef.current = false;
      shouldFocusHeadingOnSuccessRef.current = false;
      if (isFocusLostOrInFeed) {
        retryButtonRef.current?.focus();
      }
    } else if (!isLoadingFeed && !hasFeedError) {
      /**
       * And why we need !isLoadingFeed in else if (!isLoadingFeed && !hasFeedError):
       * Right after clicking Next page, while the API call is still flying, isLoadingFeed is true and hasFeedError is false.
       * Without !isLoadingFeed, that else if would immediately wipe shouldFocusRetryRef.current = false while loading — so when the HTTP 500 arrived 200ms later, Try again wouldn't get focused!
       * !isLoadingFeed && !hasFeedError means "only clear the flags once the request has finished and succeeded."
       * Before clicking Retry: hasFeedError is true, isLoadingFeed is false.
       * You click Retry: isLoadingFeed flips to true, which makes hasFeedError flip true → false immediately while still loading!
       */
      shouldFocusRetryRef.current = false;
      if (shouldFocusHeadingOnSuccessRef.current) {
        shouldFocusHeadingOnSuccessRef.current = false;
        if (isFocusLostOrInFeed) {
          headingRef.current?.focus({ preventScroll: true });
        }
      }
    }
  }, [hasFeedError, isLoadingFeed]);

  const handlePageSelect = (nextPage: number) => {
    // when we move to a new page, if we succeed, then keep focus on the next page arrow
    // if we fail, then focus on the retry button -> we prep for this by setting shouldFocusRetryRef to true here, and then in the effect above we will focus on the retry button if we fail
    shouldFocusRetryRef.current = true;
    onPageChange(nextPage);
  };

  const handleRetryClick = () => {
    // if the retry fails, then we want to focus on the retry button again, so we set shouldFocusRetryRef to true here, and then in the effect above we will focus on the retry button if we fail
    shouldFocusRetryRef.current = true;
    // If clicking Try again succeeds, focus moves cleanly onto the guest wishes heading right above the reloaded wishes.
    shouldFocusHeadingOnSuccessRef.current = true;
    onRetry();
  };

  return (
    <div ref={feedContainerRef}>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="font-accent text-lg text-ink italic focus:outline-none"
      >
        {t("confirmed.guestsHeading")}
      </h3>

      <div className="mx-auto mt-5 max-w-sm space-y-4 text-left">
        {isLoadingFeed ? (
          <div role="status" className="space-y-3.5">
            <span className="sr-only">{t("confirmed.wishesLoading")}</span>
            {Array.from({ length: WISHES_PER_PAGE }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="rounded-2xl border border-[#e5e5e5] bg-surface px-5 py-4 shadow-2xs"
              >
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-3 h-3.5 w-full opacity-70" />
                <Skeleton className="mt-2 h-3.5 w-4/5 opacity-70" />
                <Skeleton className="mt-4 h-3 w-28 opacity-70" />
              </div>
            ))}
          </div>
        ) : feedResult.status === "error" ? (
          <div className="rounded-2xl border border-ink/15 bg-surface p-5 text-center">
            <p className="text-sm text-muted">
              {t("confirmed.wishesLoadError")}
            </p>
            <button
              ref={retryButtonRef}
              type="button"
              onClick={handleRetryClick}
              className="mt-3 cursor-pointer rounded-xl border border-ink px-4 py-2 text-xs font-bold tracking-wider text-ink uppercase hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {t("errors.retry")}
            </button>
          </div>
        ) : feedResult.data.wishes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            {t("confirmed.wishesEmpty")}
          </p>
        ) : (
          <ul className="space-y-3.5">
            {feedResult.data.wishes.map((wish, index) => (
              <li
                key={`${wish.name}-${wish.updatedAt}-${index}`}
                className="rounded-2xl border border-[#e5e5e5] bg-surface px-5 py-4 shadow-2xs"
              >
                <p className="text-base font-bold wrap-anywhere text-ink">
                  {wish.name}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed font-medium wrap-break-word whitespace-pre-wrap text-muted">
                  {wish.message}
                </p>
                <p className="mt-3 text-[11px] font-medium tracking-wider text-muted/85 uppercase">
                  {formatWishTimestamp(wish.updatedAt, i18n.language)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!hasFeedError && totalPages > 1 && (
        <nav
          aria-label={t("confirmed.pagination")}
          className="@container mt-7 flex flex-wrap items-center justify-center gap-1"
        >
          <button
            type="button"
            aria-disabled={isFirstPage}
            aria-label={t("confirmed.previousPage")}
            onClick={() => {
              if (!isFirstPage) handlePageSelect(Math.max(1, page - 1));
            }}
            className="press-icon flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </button>

          {/* Seven 2.75rem controls and six 0.25rem gaps need 20.75rem. */}
          {visiblePages.map((pageNumber) => {
            const isCurrent = pageNumber === page;
            return (
              <button
                key={pageNumber}
                type="button"
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => handlePageSelect(pageNumber)}
                className={`press-icon ${compactPages.includes(pageNumber) ? "flex" : "hidden @[20.75rem]:flex"} size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  isCurrent
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                <span>{pageNumber}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-disabled={isLastPage}
            aria-label={t("confirmed.nextPage")}
            onClick={() => {
              if (!isLastPage) handlePageSelect(Math.min(totalPages, page + 1));
            }}
            className="press-icon flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
          >
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
};

export default WishesFeed;
