"use client";

import { useVehicleStore } from "@/store/vehicle-store";
import {
  BarChart2,
  BatteryCharging,
  Car,
  FileText,
  Fuel,
  LayoutDashboard,
  LogOut,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";
import { logout } from "@/app/login/actions";

import { useUserStore } from "@/store/user-store";
import { brand } from "@/content/en/brand";
import { ui } from "@/content/en/ui";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@mattofficial/veloce-ui";

function buildNavigation(isEv: boolean) {
  return [
    {
      name: ui.sidebar.items.dashboard,
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    isEv
      ? {
          name: ui.sidebar.items.energyBattery,
          href: "/dashboard/fuel",
          icon: BatteryCharging,
        }
      : {
          name: ui.sidebar.items.fuelHistory,
          href: "/dashboard/fuel",
          icon: Fuel,
        },
    {
      name: ui.sidebar.items.maintenance,
      href: "/dashboard/maintenance",
      icon: Wrench,
    },
    {
      name: ui.sidebar.items.insights,
      href: "/dashboard/insights",
      icon: BarChart2,
    },
    {
      name: ui.sidebar.items.reports,
      href: "/dashboard/reports",
      icon: FileText,
    },
  ];
}

export function AppSidebar() {
  const pathname = usePathname();
  const { profile, fetchProfile } = useUserStore();
  const { fetchVehicles } = useVehicleStore();
  const selectedVehicle = useVehicleStore((state) => state.getSelectedVehicle());
  const navigation = useMemo(
    () => buildNavigation(selectedVehicle?.powertrain === "ev"),
    [selectedVehicle?.powertrain],
  );

  useEffect(() => {
    fetchProfile();
    fetchVehicles();
  }, [fetchProfile, fetchVehicles]);

  const isNavigationItemActive = (href: string) => {
    if (href === "/dashboard") {
      return (
        pathname === href || pathname.startsWith("/dashboard/vehicles/")
      );
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const displayName =
    profile.displayName || profile.email?.split("@")[0] || brand.app.shortName;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex w-full items-center justify-center overflow-hidden border-b-2 border-border p-3 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:py-3">
          <div className="flex w-full items-center gap-2.5 overflow-hidden group-data-[collapsible=icon]:justify-center">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
              <Car className="h-4 w-4" />
            </div>
            <h1 className="truncate text-base font-heading tracking-tight group-data-[collapsible=icon]:hidden">
              {brand.app.compactName}
            </h1>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-heading uppercase tracking-[0.18em] text-muted-foreground group-data-[collapsible=icon]:hidden">
            {ui.sidebar.sectionTitle}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map((item) => (
                <SidebarMenuItem key={item.name}>
                  <SidebarMenuButton
                    asChild
                    isActive={isNavigationItemActive(item.href)}
                    tooltip={item.name}
                    className="mx-auto group-data-[collapsible=icon]:justify-center"
                  >
                    <Link href={item.href} className="flex w-full items-center">
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="group-data-[collapsible=icon]:hidden">
                        {item.name}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex flex-col gap-2 border-t-2 border-border p-3 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:py-3">
          <Link
            href="/dashboard/profile"
            className="group mb-1 flex w-full cursor-pointer items-center gap-3 rounded-base border-2 border-transparent p-2 transition-colors hover:border-border hover:bg-main hover:text-main-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
          >
            <Avatar className="h-9 w-9 shrink-0 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8">
              <AvatarImage
                src={profile.avatarUrl || undefined}
                className="object-cover"
              />
              <AvatarFallback className="bg-main text-main-foreground font-heading">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col overflow-hidden text-left group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-heading leading-tight">
                {displayName}
              </span>
              <span className="truncate text-xs text-muted-foreground group-hover:text-main-foreground/80 leading-tight">
                {ui.common.profile.viewProfile}
              </span>
            </div>
          </Link>
          <form action={logout} className="flex w-full justify-center">
            <SidebarMenuButton
              type="submit"
              tooltip={ui.common.profile.logOut}
              className="mx-auto w-full justify-start text-foreground hover:border-border hover:bg-destructive hover:text-destructive-foreground group-data-[collapsible=icon]:justify-center"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">
                {ui.common.profile.logOut}
              </span>
            </SidebarMenuButton>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
