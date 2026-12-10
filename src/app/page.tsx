import { AppShell } from "@/components/layout/AppShell";
import { StoreProvider } from "@/components/StoreProvider";

export default function Home() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
