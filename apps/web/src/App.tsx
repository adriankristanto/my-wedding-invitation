import { APP_NAME } from "@my-wedding-invitation/shared";
import type { HealthResponse } from "@my-wedding-invitation/shared";

const App = () => {
  const healthCheck: HealthResponse = {
    status: "ok",
    appName: APP_NAME,
    db: "connected"
  };

  return (
    <main>
      <h1 className="text-3xl font-bold underline">
        {healthCheck.appName} is {healthCheck.status}
      </h1>
    </main>
  );
};

export default App;
