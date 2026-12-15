import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PaginatedWishesResponse } from "@my-wedding-invitation/shared";
import { getWishes } from "../../api/client";
import { useInviteContext } from "../../hooks/useInviteContext";
import Skeleton from "../Skeleton";

const WISHES_PER_PAGE = 3;

const formatWishTimestamp = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(date);

  const timePart = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);

  return `${datePart.toUpperCase()} | ${timePart}`;
};

const getVisiblePages = (currentPage: number, totalPages: number): number[] => {
  const maxButtons = 5;
  if (totalPages <= maxButtons) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const half = Math.floor(maxButtons / 2);
  let start = Math.max(1, currentPage - half);
  const end = Math.min(totalPages, start + maxButtons - 1);
  if (end - start + 1 < maxButtons) {
    start = Math.max(1, end - maxButtons + 1);
  }

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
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
};

const WishesFeed = ({
  page,
  refreshVersion,
  onPageChange,
  onRetry
}: WishesFeedProps) => {
  const { t } = useTranslation();
  const { guest, token } = useInviteContext();
  const [feedResult, setFeedResult] = useState<WishesFeedResult | null>(null);

  const feedRequestKey = `${token}:${page}:${refreshVersion}:${guest.wish?.updatedAt ?? ""}`;
  const isLoadingFeed = feedResult?.requestKey !== feedRequestKey;

  useEffect(() => {
    let isCancelled = false;
    const offset = (page - 1) * WISHES_PER_PAGE;

    getWishes(token, WISHES_PER_PAGE, offset)
      .then((data) => {
        if (!isCancelled) {
          setFeedResult({
            token,
            requestKey: feedRequestKey,
            status: "loaded",
            data
          });
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setFeedResult({ token, requestKey: feedRequestKey, status: "error" });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token, page, feedRequestKey]);

  const totalWishes =
    feedResult?.token === token && feedResult.status === "loaded"
      ? feedResult.data.total
      : 0;
  const totalPages = Math.max(1, Math.ceil(totalWishes / WISHES_PER_PAGE));
  const visiblePages = getVisiblePages(page, totalPages);
  const hasFeedError = !isLoadingFeed && feedResult?.status === "error";
  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;

  return (
    <>
      <h3 className="font-accent text-lg text-ink italic">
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
              type="button"
              onClick={onRetry}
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
                <p className="text-base font-bold text-ink">{wish.name}</p>
                <p className="mt-1.5 text-sm leading-relaxed font-medium wrap-break-word whitespace-pre-wrap text-muted">
                  {wish.message}
                </p>
                <p className="mt-3 text-[11px] font-medium tracking-wider text-muted/85 uppercase">
                  {formatWishTimestamp(wish.updatedAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!hasFeedError && totalPages > 1 && (
        <nav
          aria-label="Guest wishes pagination"
          className="mt-7 flex items-center justify-center gap-2"
        >
          <button
            type="button"
            aria-disabled={isFirstPage}
            aria-label={t("confirmed.previousPage")}
            onClick={() => {
              if (!isFirstPage) onPageChange(Math.max(1, page - 1));
            }}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-ink text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </button>

          {visiblePages.map((pageNumber) => {
            const isCurrent = pageNumber === page;
            return (
              <button
                key={pageNumber}
                type="button"
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => onPageChange(pageNumber)}
                className={`flex size-8 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  isCurrent
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                {pageNumber}
              </button>
            );
          })}

          <button
            type="button"
            aria-disabled={isLastPage}
            aria-label={t("confirmed.nextPage")}
            onClick={() => {
              if (!isLastPage) onPageChange(Math.min(totalPages, page + 1));
            }}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-ink text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
          >
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </nav>
      )}
    </>
  );
};

export default WishesFeed;
