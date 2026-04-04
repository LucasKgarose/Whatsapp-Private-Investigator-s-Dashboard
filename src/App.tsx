import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CasePage } from "@/pages/CasePage";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CasePage />
    </QueryClientProvider>
  );
}
