import React from "react";
import { createRoot } from "react-dom/client";
import WebApp from "./WebApp.jsx";
import "../styles.css";

const root = document.getElementById("root");
createRoot(root).render(<WebApp />);
