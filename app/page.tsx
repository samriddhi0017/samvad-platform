import { DataProvider } from "@/components/DataProvider";
import { Dashboard } from "@/components/shell/Dashboard";

export default function Home() {
  return (
    <DataProvider>
      <Dashboard />
    </DataProvider>
  );
}
