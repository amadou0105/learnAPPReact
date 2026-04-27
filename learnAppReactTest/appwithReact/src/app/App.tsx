import { AppShell } from "./AppShell";
import { AppProvider } from "./state/AppProvider";

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
