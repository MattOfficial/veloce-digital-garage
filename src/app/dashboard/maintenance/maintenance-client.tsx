"use client";

import { useVehicleStore } from "@/store/vehicle-store";
import { useUserStore } from "@/store/user-store";
import { CustomLogCategory } from "@/types/database";
import {
  Wrench,
  DollarSign,
  Activity,
  FileText,
  Sparkles,
  BellRing,
  CalendarDays,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@mattofficial/veloce-ui";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { AddMaintenanceModal } from "@/components/add-maintenance-modal";
import { AddTrackerModal } from "@/components/add-tracker-modal";
import { CustomTrackerWidget } from "@/components/custom-tracker-widget";
import { TyreTrackerWidget } from "@/components/tyre-tracker-widget";
import { MaintenanceLogActions } from "@/components/maintenance-log-actions";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { DocumentUploader } from "@/components/document-uploader";
import { OcrReviewModal } from "@/components/ocr-review-modal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ui } from "@/content/en/ui";
import {
  getServiceReminderStatus,
  getVehicleCurrentOdometer,
  getVehicleServiceInterval,
} from "@/utils/vehicle-metrics";
import {
  formatMoneyExact,
  formatNumber,
  getCurrencySymbol,
} from "@/utils/formatting";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@mattofficial/veloce-ui";

const COLORS = [
  "#3b82f6",
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#f43f5e",
  "#64748b",
];

export default function MaintenanceClient({
  categories,
}: {
  categories: CustomLogCategory[];
}) {
  const { vehicles, selectedVehicleId, fetchVehicles } = useVehicleStore();
  const { profile } = useUserStore();
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);

  const router = useRouter();

  const [ocrModalOpen, setOcrModalOpen] = useState(false);
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);

  const handleUploadSuccess = (url: string, path: string) => {
    setUploadedFileUrl(url);
    setUploadedFilePath(path);
    setOcrModalOpen(true);
  };

  const handleOcrSuccess = async () => {
    await fetchVehicles();
    router.refresh();
  };

  if (!selectedVehicle) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">
            {ui.maintenance.noVehicleSelectedTitle}
          </h2>
          <p className="text-muted-foreground">
            {ui.maintenance.noVehicleSelectedDescription}
          </p>
        </div>
      </div>
    );
  }

  const vehicleCategories = categories.filter(
    (c) => c.vehicle_id === selectedVehicle.id,
  );

  const { distanceUnit, currency } = profile;
  const currencySymbol = getCurrencySymbol(currency);
  const formatCurrency = (val: number) => formatMoneyExact(val, currency);
  const formatDistance = (val: number) => formatNumber(val);

  const logs = [...(selectedVehicle.maintenance_logs || [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  const hasLogs = logs.length > 0;

  // --- Analytics Calculations ---
  let totalSpend = 0;
  let thirtyDaySpend = 0;

  // Categorize spend for donut chart
  const spendByCategory: Record<string, number> = {};

  // Aggregate by month for the bar chart
  const spendByMonth: Record<string, number> = {};

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  logs.forEach((log) => {
    totalSpend += log.cost;

    // Calculate 30-day spend
    const logDate = new Date(log.date);
    if (logDate >= thirtyDaysAgo) {
      thirtyDaySpend += log.cost;
    }

    // Extract a simplified category name (e.g., "Engine Oil Change" -> "Engine Oil")
    const catName = log.service_type.split(" - ")[0] || log.service_type;
    spendByCategory[catName] = (spendByCategory[catName] || 0) + log.cost;

    const monthKey = new Date(log.date).toLocaleDateString(undefined, {
      month: "short",
      year: "2-digit",
    });
    spendByMonth[monthKey] = (spendByMonth[monthKey] || 0) + log.cost;
  });

  const categoryData = Object.entries(spendByCategory)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value); // sort largest to smallest

  const barChartData = Object.entries(spendByMonth).map(([date, cost]) => ({
    date,
    cost,
  }));

  // --- Distance & Cost Metrics ---
  const currentOdometer = getVehicleCurrentOdometer(selectedVehicle);
  const distanceTracked =
    currentOdometer - (selectedVehicle.baseline_odometer || 0);
  const costPerDistance =
    distanceTracked > 0 ? totalSpend / distanceTracked : 0;
  const serviceInterval = getVehicleServiceInterval(
    selectedVehicle.service_reminders || [],
  );
  const serviceIntervalStatus = serviceInterval
    ? getServiceReminderStatus(serviceInterval, currentOdometer)
    : null;

  const tableLogs = [...logs].reverse();

  const nextServicePill = (() => {
    if (!serviceInterval || !serviceIntervalStatus) {
      return {
        className: "border-border bg-muted text-foreground",
        label: ui.maintenance.reminders.emptyTitle,
      };
    }

    if (serviceIntervalStatus.status === "overdue") {
      return {
        className: "border-border bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100",
        label: `${ui.maintenance.reminders.titleList}: ${ui.maintenance.reminders.statusOverdue}`,
      };
    }

    if (serviceIntervalStatus.status === "due-soon") {
      return {
        className: "border-border bg-amber-300 text-black dark:bg-amber-900 dark:text-amber-100",
        label: `${ui.maintenance.reminders.titleList}: ${ui.maintenance.reminders.statusDueSoon}`,
      };
    }

    if (serviceIntervalStatus.status === "needs-baseline") {
      return {
        className: "border-border bg-muted text-foreground",
        label: ui.maintenance.reminders.statusNeedsBaseline,
      };
    }

    return {
      className: "border-border bg-emerald-300 text-black dark:bg-emerald-900 dark:text-emerald-100",
      label: `${ui.maintenance.reminders.titleList}: ${ui.maintenance.reminders.statusHealthy}`,
    };
  })();

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      <PageHeader
        title={ui.maintenance.pageTitle}
        description={ui.maintenance.pageDescription(
          `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`,
        )}
        icon={Wrench}
      >
        <div className="flex flex-wrap gap-2">
          <div
            className={`inline-flex h-10 items-center gap-2 rounded-base border-2 px-4 text-sm font-heading shadow-shadow-sm ${nextServicePill.className}`}
          >
            <BellRing className="h-4 w-4" />
            <span>{nextServicePill.label}</span>
          </div>
          <AddMaintenanceModal vehicleId={selectedVehicle.id} />
        </div>
      </PageHeader>

      <Tabs defaultValue="overview" className="w-full space-y-6">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px]">
          <TabsTrigger value="overview">
            {ui.maintenance.tabs.overview}
          </TabsTrigger>
          <TabsTrigger value="invoices">
            {ui.maintenance.tabs.invoices}
          </TabsTrigger>
          <TabsTrigger value="trackers">
            {ui.maintenance.tabs.trackers}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Vitals Row */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 grid-auto-rows-[1fr] items-stretch">
            <div className="h-full">
              <MetricCard
                tone="rose"
                icon={<DollarSign className="h-4 w-4" />}
                label={ui.maintenance.lifetimeMaintenanceCost}
                value={formatCurrency(totalSpend)}
                hint={ui.maintenance.lifetimeMaintenanceCostDescription}
              />
            </div>

            <div className="h-full">
              <MetricCard
                tone="violet"
                icon={<CalendarDays className="h-4 w-4" />}
                label={ui.maintenance.thirtyDayMaintenanceSpend}
                value={formatCurrency(thirtyDaySpend)}
                hint={ui.maintenance.thirtyDayMaintenanceSpendDescription}
              />
            </div>

            <div className="h-full">
              <MetricCard
                tone="amber"
                icon={<Activity className="h-4 w-4" />}
                label={ui.maintenance.maintenanceCostPerDistance(distanceUnit)}
                value={
                  costPerDistance > 0
                    ? formatCurrency(costPerDistance)
                    : ui.common.emptyValue
                }
                hint={ui.maintenance.maintenanceCostPerDistanceDescription}
              />
            </div>

            <div className="h-full">
              <MetricCard
                tone="blue"
                icon={<FileText className="h-4 w-4" />}
                label={ui.maintenance.servicesLogged}
                value={String(logs.length)}
                hint={ui.maintenance.totalServiceRecords}
              />
            </div>
          </div>

          {!hasLogs ? (
              <Card className="border-2 border-dashed border-border bg-secondary-background">
                <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                  <Wrench className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-xl font-heading tracking-tight">
                    {ui.maintenance.noMaintenanceLoggedTitle}
                  </h3>
                  <p className="text-muted-foreground mt-2 max-w-sm">
                    {ui.maintenance.noMaintenanceLoggedDescription}
                  </p>
                </CardContent>
              </Card>
          ) : (
            <>
              {/* Analytics Charts */}
              <div className="grid gap-6 md:grid-cols-5">
                <div className="md:col-span-2">
                  <Card className="h-full overflow-hidden">
                    <CardHeader className="border-b-2 border-border">
                      <CardTitle>{ui.maintenance.spendByCategory}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[250px] w-full pb-4 pt-6">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={4}
                            dataKey="value"
                            stroke="var(--border)"
                            strokeWidth={2}
                          >
                            {categoryData.map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={COLORS[index % COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            formatter={(value: number) => formatCurrency(value)}
                            contentStyle={{
                              borderRadius: "5px",
                              border: "2px solid var(--border)",
                              background: "var(--secondary-background)",
                              color: "var(--foreground)",
                              boxShadow: "4px 4px 0px 0px var(--border)",
                            }}
                          />
                          <Legend
                            layout="vertical"
                            verticalAlign="middle"
                            align="right"
                            iconType="square"
                            wrapperStyle={{ fontSize: "12px" }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <div className="md:col-span-3">
                  <Card className="h-full overflow-hidden">
                    <CardHeader className="border-b-2 border-border">
                      <CardTitle>
                        {ui.maintenance.maintenanceTimeline}
                      </CardTitle>
                      <CardDescription>
                        {ui.maintenance.maintenanceTimelineDescription}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="h-[250px] w-full pt-6">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={barChartData}
                          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="var(--border)"
                            opacity={0.25}
                          />
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                          />
                          <RechartsTooltip
                            formatter={(value: number) => formatCurrency(value)}
                            cursor={{ fill: "var(--main)", opacity: 0.15 }}
                            contentStyle={{
                              borderRadius: "5px",
                              border: "2px solid var(--border)",
                              background: "var(--secondary-background)",
                              color: "var(--foreground)",
                              boxShadow: "4px 4px 0px 0px var(--border)",
                            }}
                          />
                          <Bar
                            dataKey="cost"
                            fill="var(--main)"
                            stroke="var(--border)"
                            strokeWidth={1.5}
                            radius={[0, 0, 0, 0]}
                            name={ui.maintenance.addMaintenance.labels.totalCost(
                              currencySymbol,
                            )}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="invoices" className="mt-6 space-y-6">
          {/* Document Upload Widget */}
          <DocumentUploader
            vehicleId={selectedVehicle.id}
            onUploadSuccess={handleUploadSuccess}
          />

          {/* Service History Table */}
          <Card className="overflow-hidden">
              <CardHeader className="border-b-2 border-border bg-muted pb-4">
                <CardTitle>{ui.maintenance.serviceLogTitle}</CardTitle>
                <CardDescription>
                  {ui.maintenance.serviceLogDescription}
                </CardDescription>
              </CardHeader>
              <div className="overflow-x-auto">
                {tableLogs.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center">
                    <FileText className="h-10 w-10 mb-4 opacity-40" />
                    <p className="font-heading text-foreground">
                      {ui.maintenance.noServiceRecordsTitle}
                    </p>
                    <p className="text-sm mt-1">
                      {ui.maintenance.noServiceRecordsDescription}
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="border-b-2 border-border bg-muted text-xs font-heading uppercase tracking-wider text-foreground">
                      <tr>
                        <th className="px-6 py-3.5 font-heading">
                          {ui.maintenance.columns.date}
                        </th>
                        <th className="px-6 py-3.5 font-heading">
                          {ui.maintenance.columns.servicePerformed}
                        </th>
                        <th className="px-6 py-3.5 font-heading">
                          {ui.vehicle.columns.odometer}
                        </th>
                        <th className="px-6 py-3.5 font-heading">
                          {ui.maintenance.columns.additionalNotes}
                        </th>
                        <th className="px-6 py-3.5 font-heading text-right">
                          {ui.maintenance.columns.invoiceCost}
                        </th>
                        <th className="px-6 py-3.5 font-heading text-right">
                          {ui.maintenance.columns.actions}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {tableLogs.map((log) => (
                        <tr
                          key={log.id}
                          className="group even:bg-muted/35 hover:bg-main/15"
                        >
                          <td className="px-6 py-4 font-medium whitespace-nowrap">
                            {new Date(log.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 font-semibold text-primary">
                            {log.service_type}
                          </td>
                          <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                            {log.odometer != null
                              ? `${formatDistance(log.odometer)} ${distanceUnit}`
                              : ui.common.emptyValue}
                          </td>
                          <td className="px-6 py-4 text-muted-foreground max-w-md truncate">
                            {log.notes || "--"}
                          </td>
                          <td className="px-6 py-4 text-right font-bold text-foreground">
                            {formatCurrency(log.cost)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <MaintenanceLogActions
                              log={log}
                              vehicleId={selectedVehicle.id}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
        </TabsContent>

        <TabsContent value="trackers" className="mt-6 space-y-8">
          {/* The Permanent Tyre Tracker Block */}
          <div className="relative z-20 mt-8 mb-6">
            <TyreTrackerWidget
              vehicle={selectedVehicle}
              latestOdometer={currentOdometer}
            />
          </div>

          {/* Custom Time-Series Trackers Section */}
          <div
            className="relative z-20 space-y-4 pt-6 mt-6 border-t-2 border-border"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-xl font-heading tracking-tight text-foreground flex items-center">
                <Sparkles className="h-5 w-5 mr-2 text-primary" />
                {ui.maintenance.trackersTitle}
              </h2>
              <p className="text-sm text-muted-foreground mr-auto ml-4">
                {ui.maintenance.trackersDescription}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {vehicleCategories.map((category) => (
                <div
                  key={category.id}
                  className="min-h-[300px]"
                >
                  <CustomTrackerWidget
                    category={category}
                    logs={
                      selectedVehicle.custom_logs
                        ? selectedVehicle.custom_logs.filter(
                            (l) => l.category_id === category.id,
                          )
                        : []
                    }
                    vehicleId={selectedVehicle.id}
                  />
                </div>
              ))}
              <div className="min-h-[300px]">
                <AddTrackerModal />
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <OcrReviewModal
        vehicleId={selectedVehicle.id}
        fileUrl={uploadedFileUrl}
        filePath={uploadedFilePath}
        isOpen={ocrModalOpen}
        onClose={() => setOcrModalOpen(false)}
        onSuccess={handleOcrSuccess}
      />
    </div>
  );
}
