"use client";

import { useEffect } from "react";
import { useThemeStore, type Theme } from "@/store/theme-store";
import { useVehicleStore } from "@/store/vehicle-store";
import { getEnergyTheme } from "@/utils/energy-theme";

interface ThemeProviderProps {
    children: React.ReactNode;
    defaultTheme?: Theme;
}

export function ThemeProvider({ children, defaultTheme = "dark" }: ThemeProviderProps) {
    const { theme } = useThemeStore();
    const selectedVehicle = useVehicleStore((state) => state.getSelectedVehicle());
    const energyTheme = getEnergyTheme(selectedVehicle);

    useEffect(() => {
        const root = document.documentElement;
        root.classList.remove("light", "dark");
        const currentTheme = theme || defaultTheme;
        root.classList.add(currentTheme);
        root.setAttribute("data-energy-theme", energyTheme);
    }, [theme, defaultTheme, energyTheme]);

    return <>{children}</>;
}
