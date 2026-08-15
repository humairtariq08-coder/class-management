"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

type Theme = "light" | "dark";

function currentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function ThemeToggle() {
  function toggleTheme() {
    const nextTheme: Theme = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    document.documentElement.style.colorScheme = nextTheme;
    try {
      window.localStorage.setItem("classsync-theme", nextTheme);
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }
  }

  return (
    <Button
      className="icon-button"
      variant="outline"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      title="Toggle color theme"
    >
      <Moon
        className="theme-icon theme-icon--light"
        aria-hidden="true"
        size={18}
      />
      <Sun
        className="theme-icon theme-icon--dark"
        aria-hidden="true"
        size={18}
      />
    </Button>
  );
}
