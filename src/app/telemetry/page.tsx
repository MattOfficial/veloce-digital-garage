"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Zap } from "lucide-react";
import { ui } from "@/content/en/ui";
import { Button } from "@mattofficial/veloce-ui";

export default function TelemetryHud() {
  const [state, setState] = useState({
    speed: 0,
    targetSpeed: 0,
    rpm: 800,
    gear: 1,
    throttle: 0,
    brake: 0,
    gForce: { x: 0, y: 0 },
    temp: 90,
  });

  const [speedHistory, setSpeedHistory] = useState<number[]>(Array(24).fill(5));
  const [rpmHistory, setRpmHistory] = useState<number[]>(Array(24).fill(5));
  const [logs, setLogs] = useState<string[]>(() => [...ui.telemetry.initialLogs]);

  const maxSpeed = 320;
  const maxRpm = 9000;
  const idleRpm = 800;

  useEffect(() => {
    const simMessages = ui.telemetry.rotatingMessages;

    const logInterval = setInterval(() => {
      setLogs((prev) => {
        const newLogs = [...prev];
        newLogs.shift();
        newLogs.push(
          `> ${simMessages[Math.floor(Math.random() * simMessages.length)]}`,
        );
        return newLogs;
      });
    }, 3000);

    const logicInterval = setInterval(() => {
      setState((prev) => {
        let newTargetSpeed = prev.targetSpeed;
        if (Math.random() < 0.08) {
          newTargetSpeed = Math.floor(Math.random() * 280);
        }

        const diff = newTargetSpeed - prev.speed;
        const newSpeed = prev.speed + diff * 0.08;

        let targetGear = Math.max(1, Math.ceil((newSpeed / maxSpeed) * 7));
        if (newSpeed < 5) targetGear = 1;

        const gearSpeedRange = maxSpeed / 7;
        const speedInCurrentGear =
          newSpeed - (targetGear - 1) * gearSpeedRange;
        const rpmPercentage = speedInCurrentGear / gearSpeedRange;

        let newRpm = idleRpm + rpmPercentage * (maxRpm - idleRpm);
        newRpm += Math.random() * 200 - 100;
        if (newRpm > maxRpm) newRpm = maxRpm;
        if (newRpm < idleRpm) newRpm = idleRpm;

        const acceleration = diff;
        const newGY = -(acceleration * 0.05);
        let newGX = prev.gForce.x;
        if (newSpeed > 50) {
          newGX += Math.random() * 0.4 - 0.2;
          newGX *= 0.9;
        } else {
          newGX = 0;
        }

        let newTemp = prev.temp + (newRpm > 6000 ? 0.08 : -0.05);
        if (newTemp < 85) newTemp = 85;
        if (newTemp > 115) newTemp = 115;

        setSpeedHistory((history) => {
          const newHist = [...history];
          newHist.shift();
          newHist.push((newSpeed / maxSpeed) * 100);
          return newHist;
        });
        setRpmHistory((history) => {
          const newHist = [...history];
          newHist.shift();
          newHist.push((newRpm / maxRpm) * 100);
          return newHist;
        });

        return {
          speed: newSpeed,
          targetSpeed: newTargetSpeed,
          rpm: newRpm,
          gear: targetGear,
          throttle: 0,
          brake: 0,
          gForce: { x: newGX, y: newGY },
          temp: newTemp,
        };
      });
    }, 150);

    return () => {
      clearInterval(logInterval);
      clearInterval(logicInterval);
    };
  }, []);

  const isRedline = state.rpm > 8000;
  const colorRpm = isRedline ? "text-destructive" : "text-foreground";
  const bgRpm = isRedline ? "bg-destructive" : "bg-main";

  const tempPerc = Math.max(0, Math.min(100, ((state.temp - 80) / 40) * 100));
  const tempColor =
    state.temp > 105
      ? "bg-destructive"
      : state.temp > 95
        ? "bg-amber-400"
        : "bg-main";

  const gX = Math.max(-72, Math.min(72, state.gForce.x * 40));
  const gY = Math.max(-72, Math.min(72, state.gForce.y * 40));

  return (
    <div className="min-h-screen bg-background p-4 font-mono text-foreground sm:p-8 select-none">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                {ui.telemetry.exit}
              </Link>
            </Button>
            <div className="flex items-center gap-2 text-lg font-heading uppercase tracking-wider sm:text-xl">
              <span className="flex h-8 w-8 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground">
                <Zap className="h-4 w-4" />
              </span>
              {ui.telemetry.title}
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-base border-2 border-border bg-emerald-200 px-3 py-1 text-xs font-heading text-black dark:bg-emerald-900 dark:text-emerald-100">
            <span className="h-2 w-2 rounded-full bg-current" />
            {ui.telemetry.liveLink}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[300px_1fr_300px]">
          {/* Left Panel */}
          <div className="flex flex-col gap-6 rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow">
            <div>
              <div className="mb-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.currentSpeed}
              </div>
              <div className="flex items-baseline gap-2 text-5xl font-heading tabular-nums">
                {Math.floor(state.speed).toString().padStart(3, "0")}
                <span className="text-base text-muted-foreground">
                  {ui.telemetry.labels.speedUnit}
                </span>
              </div>
              <div className="mt-3 flex h-[60px] w-full items-end gap-[3px] border-b-2 border-border pb-1">
                {speedHistory.map((val, i) => (
                  <div
                    key={i}
                    className="min-h-[4px] flex-1 border border-border bg-main"
                    style={{ height: `${Math.max(6, val)}%` }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.engineRpm}
              </div>
              <div
                className={`flex items-baseline gap-2 text-5xl font-heading tabular-nums ${colorRpm}`}
              >
                {Math.floor(state.rpm).toString().padStart(4, "0")}
                <span className="text-base text-muted-foreground">
                  {ui.telemetry.labels.rpmUnit}
                </span>
              </div>
              <div className="mt-3 flex h-[60px] w-full items-end gap-[3px] border-b-2 border-border pb-1">
                {rpmHistory.map((val, i) => (
                  <div
                    key={i}
                    className={`min-h-[4px] flex-1 border border-border ${bgRpm}`}
                    style={{ height: `${Math.max(6, val)}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-auto rounded-base border-2 border-border bg-muted p-4 text-center">
              <div className="mb-1 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.gear}
              </div>
              <div className="text-6xl font-heading text-foreground">
                {state.speed < 2 ? "N" : state.gear}
              </div>
            </div>
          </div>

          {/* Center Panel */}
          <div className="flex flex-col items-center justify-center gap-8 rounded-base border-2 border-border bg-secondary-background p-8 shadow-shadow">
            <div className="w-full max-w-sm rounded-base border-2 border-border bg-muted p-6 text-center">
              <p className="mb-4 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                Chassis Telemetry
              </p>
              <div className="mx-auto flex h-24 w-48 items-center justify-center rounded-base border-2 border-border bg-secondary-background shadow-shadow-sm">
                <span className="text-sm font-heading tracking-widest uppercase">
                  {state.speed < 2 ? "IDLE" : `GEAR ${state.gear}`}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center">
              <div className="mb-5 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.gForceVector}
              </div>
              <div className="relative flex h-[200px] w-[200px] items-center justify-center rounded-base border-2 border-border bg-muted">
                <div className="absolute h-[2px] w-full bg-border/40" />
                <div className="absolute h-full w-[2px] bg-border/40" />
                <div
                  className="absolute z-10 h-4 w-4 rounded-base border-2 border-border bg-main"
                  style={{ transform: `translate(${gX}px, ${gY}px)` }}
                />
                <span className="absolute top-1.5 text-[10px] font-heading text-muted-foreground">
                  {ui.telemetry.labels.accelG}
                </span>
                <span className="absolute bottom-1.5 text-[10px] font-heading text-muted-foreground">
                  {ui.telemetry.labels.brakeG}
                </span>
                <span className="absolute left-1.5 text-[10px] font-heading text-muted-foreground">
                  {ui.telemetry.labels.leftG}
                </span>
                <span className="absolute right-1.5 text-[10px] font-heading text-muted-foreground">
                  {ui.telemetry.labels.rightG}
                </span>
              </div>
            </div>
          </div>

          {/* Right Panel */}
          <div className="flex flex-col gap-6 rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow">
            <div>
              <div className="mb-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.coreTemp}
              </div>
              <div className="mb-3 flex items-baseline gap-2 text-5xl font-heading tabular-nums">
                {state.temp.toFixed(1)}
                <span className="text-base text-muted-foreground">
                  {ui.telemetry.labels.tempUnit}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-base border-2 border-border bg-muted">
                <div
                  className={`h-full ${tempColor}`}
                  style={{ width: `${tempPerc}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.oilPressure}
              </div>
              <div className="flex items-baseline gap-2 text-5xl font-heading tabular-nums">
                4.2
                <span className="text-base text-muted-foreground">
                  {ui.telemetry.labels.oilPressureUnit}
                </span>
              </div>
            </div>

            <div className="mt-auto rounded-base border-2 border-border bg-muted p-4">
              <div className="mb-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                {ui.telemetry.labels.diagnostics}
              </div>
              <div className="flex h-[110px] flex-col justify-end space-y-1 text-xs font-base text-foreground">
                {logs.map((log, i) => (
                  <div key={i} className="truncate">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
