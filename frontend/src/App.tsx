import { BrowserRouter, Routes, Route } from "react-router-dom";
import { StudioPage } from "./ui/StudioPage";
import { AstPage } from "./ui/AstPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudioPage />} />
        <Route path="/ast" element={<AstPage />} />
      </Routes>
    </BrowserRouter>
  );
}
