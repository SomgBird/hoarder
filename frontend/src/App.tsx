import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "@components";
import { routes } from "./config/navigation";
import { AppearanceProvider } from "@components/AppearanceProvider";

const BarcodePrint = lazy(() => import("@pages/BarcodePrint/BarcodePrint"));

function App() {
  return (
    <AppearanceProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/print-barcodes" element={<Suspense fallback="Loading…"><BarcodePrint /></Suspense>} />
          <Route element={<Layout />}>
            {routes.map(({ path, Component }) => (
              <Route key={path} path={path} element={<Component />} />
            ))}
          </Route>
        </Routes>
      </BrowserRouter>
    </AppearanceProvider>
  );
}

export default App;
