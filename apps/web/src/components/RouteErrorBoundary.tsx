import { Component, type ReactNode } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

type RouteErrorFallbackProps = {
  homeTo: string;
  onReload: () => void;
};

const RouteErrorFallback = ({ homeTo, onReload }: RouteErrorFallbackProps) => {
  const { t } = useTranslation();

  return (
    <section
      role="alert"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center bg-surface px-8 py-12 text-center"
    >
      <h1 className="font-display text-2xl text-ink">
        {t("errors.genericTitle")}
      </h1>
      <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
        {t("errors.routeLoadBody")}
      </p>
      <div className="mt-7 flex w-full max-w-xs flex-col gap-3">
        <button
          type="button"
          onClick={onReload}
          className="w-full cursor-pointer rounded-2xl border-2 border-ink bg-ink px-6 py-3.5 text-xs font-extrabold tracking-[0.15em] text-surface uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {t("errors.reload")}
        </button>
        <Link
          to={homeTo}
          className="block w-full rounded-2xl border-2 border-ink bg-surface px-6 py-3.5 text-center text-xs font-extrabold tracking-[0.15em] text-ink uppercase transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {t("placeholders.backHome")}
        </Link>
      </div>
    </section>
  );
};

type RouteErrorBoundaryProps = {
  homeTo: string;
  resetKey: string;
  onReload?: () => void;
  children: ReactNode;
};

type RouteErrorBoundaryState = {
  hasError: boolean;
};

class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    // if there the resetKey changes, the error boundary will flip hasError back to false, unmounting the fallback UI,
    if (this.state.hasError) {
      const handleReload =
        this.props.onReload ?? (() => window.location.reload());
      return (
        <RouteErrorFallback
          homeTo={this.props.homeTo}
          onReload={handleReload}
        />
      );
    }
    // allowing the children to re-render
    return this.props.children;
  }
}

export default RouteErrorBoundary;
