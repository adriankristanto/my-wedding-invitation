import { Route, Routes } from "react-router";
import InviteFallback from "./components/InviteFallback";
import InviteLayout from "./pages/InviteLayout";
import PlaceholderPage from "./pages/PlaceholderPage";
import HeroPage from "./pages/HeroPage";
import DetailsPage from "./pages/DetailsPage";
import ConfirmedPage from "./pages/ConfirmedPage";

const App = () => {
  return (
    <Routes>
      <Route path="/" element={<InviteFallback variant="missing-token" />} />
      <Route path="/i/:token" element={<InviteLayout />}>
        <Route index element={<HeroPage />} />
        <Route path="details" element={<DetailsPage />} />
        <Route path="confirmed" element={<ConfirmedPage />} />
        <Route path="avatar" element={<PlaceholderPage variant="avatar" />} />
        <Route path="play" element={<PlaceholderPage variant="play" />} />
      </Route>
      <Route path="*" element={<InviteFallback variant="not-found" />} />
    </Routes>
  );
};

export default App;
