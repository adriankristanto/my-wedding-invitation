import { lazy } from "react";
import { Route, Routes } from "react-router";
import InviteFallback from "./components/InviteFallback";
import InviteLayout from "./pages/InviteLayout";
import PlaceholderPage from "./pages/PlaceholderPage";
import HeroPage from "./pages/HeroPage";

const ConfirmedPage = lazy(() => import("./pages/ConfirmedPage"));
const AvatarPage = lazy(() => import("./pages/AvatarPage"));
const DetailsPage = lazy(() => import("./pages/DetailsPage"));

const App = () => {
  return (
    <Routes>
      <Route path="/" element={<InviteFallback variant="missing-token" />} />
      <Route path="/i/:token" element={<InviteLayout />}>
        <Route index element={<HeroPage />} />
        <Route path="details" element={<DetailsPage />} />
        <Route path="confirmed" element={<ConfirmedPage />} />
        <Route path="avatar" element={<AvatarPage />} />
        <Route path="play" element={<PlaceholderPage variant="play" />} />
      </Route>
      <Route path="*" element={<InviteFallback variant="not-found" />} />
    </Routes>
  );
};

export default App;
