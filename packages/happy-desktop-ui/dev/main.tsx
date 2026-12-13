import { createRoot } from "react-dom/client";
import { ThemeProvider } from "shadcn-theme-provider";
import { themeOptions } from "../src/themes";
import "./workbenchDocument.css";
import { Workbench } from "./Workbench";

createRoot(document.getElementById("root")!).render(
    <ThemeProvider {...themeOptions}>
        <Workbench />
    </ThemeProvider>,
);
