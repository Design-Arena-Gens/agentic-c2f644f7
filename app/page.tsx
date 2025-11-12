import Dashboard from "@/components/dashboard";
import { dataset } from "@/lib/sample-data";

export default function HomePage() {
  return (
    <main className="flex min-h-screen justify-center">
      <Dashboard data={dataset} />
    </main>
  );
}
