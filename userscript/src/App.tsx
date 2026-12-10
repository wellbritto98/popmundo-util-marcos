import { RouterProvider } from "react-router/dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { getAppRouter } from "@/router/router";

/** Só monta quando o Dialog abre: é aí que o roteador é criado (veja `getAppRouter`). */
function AppRouter() {
  return <RouterProvider router={getAppRouter()} />;
}

function App() {
  return (
    <Card className="fixed bottom-4 right-4 z-[2147483647] w-72">
      <CardHeader>
        <CardTitle>React Userscript</CardTitle>
      </CardHeader>
      <CardContent>
        <Dialog>
          <DialogTrigger asChild>
            <Button>Abrir</Button>
          </DialogTrigger>
          {/* O título vem do AppShell (DialogTitle com o título da rota). */}
          <DialogContent className="flex h-[85vh] flex-col sm:max-w-3xl" aria-describedby={undefined}>
            <AppRouter />
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export default App;
