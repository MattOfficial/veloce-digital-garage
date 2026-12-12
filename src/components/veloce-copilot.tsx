"use client";

import { useState, useRef, useEffect, type JSX } from "react";
import {
    MessageSquare,
    X,
    Send,
    Bot,
    User,
    Loader2,
    Link2,
    CheckCircle2,
    RotateCcw,
    Paperclip,
    Sparkles,
    Cpu,
    Cloud,
    ShieldX,
    BarChart3,
    type LucideIcon,
} from "lucide-react";
import { Button, Input } from "@mattofficial/veloce-ui";
import { useVehicleStore } from "@/store/vehicle-store";
import { toast } from "sonner";
import { submitFuelLog } from "@/app/actions/fuel";
import { submitMaintenanceLog } from "@/app/actions/maintenance";
import { useUserStore } from "@/store/user-store";
import { createClient } from "@/utils/supabase/client";
import dynamic from "next/dynamic";
import type {
    CopilotAnalyticsQuery,
    CopilotAttachment,
    CopilotIntent,
    CopilotRequestMessage,
    CopilotResponseBody,
    CopilotResponseSource,
    CopilotVehicleContext,
    PendingAction,
} from "@/types/ai";
import type { BadgeDefinition } from "@/lib/badges";
import { getErrorMessage } from "@/utils/errors";
import { brand } from "@/content/en/brand";
import { ui } from "@/content/en/ui";
import {
    getBrowserAiAvailability,
    type BrowserAiProvider,
    promptBrowserCopilot,
} from "@/utils/browser-ai";
import { getCopilotClientRoute } from "@/utils/copilot-routing";

const DynamicChatMarkdown = dynamic(() => import("./chat-markdown"), {
    ssr: false,
    loading: () => <div className="h-4 w-3/4 rounded-base border border-border bg-muted" />
});

interface ChatMessage extends CopilotRequestMessage {
    id: string;
    pendingAction?: PendingAction;
    source?: CopilotResponseSource;
    intent?: CopilotIntent;
    analyticsQuery?: CopilotAnalyticsQuery;
    isStreaming?: boolean;
}

type CopilotVisualState = {
    label: string;
    mark?: string;
    icon: LucideIcon;
    shellClassName: string;
    iconClassName: string;
    badgeClassName: string;
    subtitleClassName: string;
};

function getProviderLabel(preferredProvider: "gemini" | "openai" | "deepseek") {
    switch (preferredProvider) {
        case "gemini":
            return ui.copilot.providers.gemini;
        case "openai":
            return ui.copilot.providers.openai;
        case "deepseek":
            return ui.copilot.providers.deepseek;
    }
}

function getCopilotVisualState(source?: CopilotResponseSource): CopilotVisualState {
    switch (source) {
        case "edge-local":
            return {
                label: ui.copilot.sources.edgeLocal,
                mark: "Phi",
                icon: Cpu,
                shellClassName: "bg-emerald-200 text-black border-border dark:bg-emerald-900 dark:text-emerald-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-emerald-700 dark:text-emerald-300",
            };
        case "chrome-local":
            return {
                label: ui.copilot.sources.chromeLocal,
                mark: "G",
                icon: Sparkles,
                shellClassName: "bg-sky-200 text-black border-border dark:bg-sky-900 dark:text-sky-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-sky-700 dark:text-sky-300",
            };
        case "local-nlp":
            return {
                label: ui.copilot.sources.localNlp,
                mark: "NLP",
                icon: Cpu,
                shellClassName: "bg-amber-200 text-black border-border dark:bg-amber-900 dark:text-amber-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-amber-700 dark:text-amber-300",
            };
        case "server-gemini":
            return {
                label: ui.copilot.providers.gemini,
                mark: "G",
                icon: Sparkles,
                shellClassName: "bg-cyan-200 text-black border-border dark:bg-cyan-900 dark:text-cyan-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-cyan-700 dark:text-cyan-300",
            };
        case "server-openai":
            return {
                label: ui.copilot.providers.openai,
                mark: "O",
                icon: Sparkles,
                shellClassName: "bg-teal-200 text-black border-border dark:bg-teal-900 dark:text-teal-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-teal-700 dark:text-teal-300",
            };
        case "server-deepseek":
            return {
                label: ui.copilot.providers.deepseekFull,
                mark: "D",
                icon: Bot,
                shellClassName: "bg-indigo-200 text-black border-border dark:bg-indigo-900 dark:text-indigo-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-indigo-700 dark:text-indigo-300",
            };
        case "server-analytics":
            return {
                label: ui.copilot.sources.serverAnalytics,
                mark: "Σ",
                icon: BarChart3,
                shellClassName: "bg-blue-200 text-black border-border dark:bg-blue-900 dark:text-blue-100",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-blue-700 dark:text-blue-300",
            };
        case "guardrail-refusal":
            return {
                label: ui.copilot.sources.guardrailRefusal,
                mark: "X",
                icon: ShieldX,
                shellClassName: "bg-rose-200 text-black border-border dark:bg-rose-900 dark:text-rose-100",
                iconClassName: "text-current",
                badgeClassName: "bg-destructive text-destructive-foreground",
                subtitleClassName: "text-rose-700 dark:text-rose-300",
            };
        case "server":
            return {
                label: ui.copilot.sources.server,
                mark: "AI",
                icon: Cloud,
                shellClassName: "bg-muted text-foreground border-border",
                iconClassName: "text-current",
                badgeClassName: "bg-main text-main-foreground",
                subtitleClassName: "text-muted-foreground",
            };
        default:
            return {
                label: brand.ai.copilotName,
                mark: undefined,
                icon: Bot,
                shellClassName: "bg-main text-main-foreground border-border",
                iconClassName: "text-current",
                badgeClassName: "bg-secondary-background text-foreground",
                subtitleClassName: "text-muted-foreground",
            };
    }
}

function CopilotAvatar({
    source,
    size = "md",
    spinning = false,
}: {
    source?: CopilotResponseSource;
    size?: "sm" | "md" | "lg";
    spinning?: boolean;
}): JSX.Element {
    const visual = getCopilotVisualState(source);
    const Icon = spinning ? Loader2 : visual.icon;
    const sizeClasses = size === "lg"
        ? {
            shell: "h-12 w-12",
            icon: "h-6 w-6",
            badge: "text-[9px] px-1.5 py-0.5 -bottom-1.5 -right-2",
        }
        : size === "sm"
            ? {
                shell: "h-8 w-8",
                icon: "h-4 w-4",
                badge: "text-[8px] px-1 py-0.5 -bottom-1.5 -right-2",
            }
            : {
                shell: "h-9 w-9",
                icon: "h-5 w-5",
                badge: "text-[8px] px-1 py-0.5 -bottom-1.5 -right-2",
            };

    return (
        <div className={`relative flex shrink-0 items-center justify-center rounded-base border-2 shadow-shadow-sm ${sizeClasses.shell} ${visual.shellClassName}`}>
            <Icon className={`${sizeClasses.icon} ${visual.iconClassName} ${spinning ? "animate-spin" : ""}`} />
            {visual.mark && (
                <span className={`absolute rounded-base border-2 border-border font-heading leading-none ${sizeClasses.badge} ${visual.badgeClassName}`}>
                    {visual.mark}
                </span>
            )}
        </div>
    );
}

export function VeloceCopilot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [activeDraftIntent, setActiveDraftIntent] = useState<PendingAction["type"] | null>(null);
    const [browserAiProvider, setBrowserAiProvider] = useState<BrowserAiProvider | null>(null);
    const [browserAiAvailability, setBrowserAiAvailability] = useState<"available" | "downloadable" | "downloading" | "unavailable">("unavailable");
    const [pendingAttachments, setPendingAttachments] = useState<CopilotAttachment[]>([]);
    const [isUploadingFile, setIsUploadingFile] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { vehicles, fetchVehicles, selectedVehicleId } = useVehicleStore();
    const { profile } = useUserStore();
    const hasPreferredProviderKey =
        profile.preferredProvider === "gemini"
            ? profile.hasLlmKey
            : profile.preferredProvider === "openai"
                ? profile.hasOpenAiKey
                : profile.hasDeepseekKey;

    // Scroll to bottom on new message
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isTyping]);

    useEffect(() => {
        let isMounted = true;

        const checkBrowserAi = async () => {
            const { provider, availability } = await getBrowserAiAvailability();
            if (isMounted) {
                setBrowserAiProvider(provider);
                setBrowserAiAvailability(availability);
            }
        };

        void checkBrowserAi();

        return () => {
            isMounted = false;
        };
    }, []);

    const clearChat = () => {
        setMessages([]);
        setActiveDraftIntent(null);
    };

    const appendAssistantMessage = (message: Omit<ChatMessage, "id" | "role">) => {
        setMessages(prev => [...prev, {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            ...message,
        }]);
    };

    const handleSend = async () => {
        if (!input.trim() && pendingAttachments.length === 0) return;

        const userText = input;
        const currentAttachments = [...pendingAttachments];

        const userMsg: ChatMessage = {
            id: Date.now().toString(),
            role: "user",
            content: userText || (currentAttachments.length > 0 ? ui.copilot.messages.uploadedDocuments(currentAttachments.length) : ""),
            attachments: currentAttachments.length > 0 ? currentAttachments : undefined
        };

        setMessages(prev => [...prev, userMsg]);
        setInput("");
        setPendingAttachments([]);
        setIsTyping(true);

        try {
            const garageContext: CopilotVehicleContext[] = vehicles.map(v => ({
                id: v.id,
                make: v.make,
                model: v.model,
                year: v.year,
                nickname: v.nickname,
                odometer: v.baseline_odometer
            }));
            const nextMessages = [...messages, userMsg];
            const route = getCopilotClientRoute({
                messages: nextMessages,
                vehicles: garageContext,
                selectedVehicleId,
                hasAttachments: currentAttachments.length > 0,
                activeDraftIntent,
                browserAiAvailable: browserAiAvailability === "available",
            });

            const sendServerChat = async (intentHint: CopilotIntent = "app_scoped_chat") => {
                const res = await fetch("/api/copilot", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        messages: nextMessages,
                        vehicles: garageContext,
                        selectedVehicleId,
                        intentHint,
                    }),
                });

                if (!res.ok) throw new Error(ui.copilot.messages.failedResponse);
                return res.json() as Promise<CopilotResponseBody>;
            };

            if (route.kind === "cancel_draft") {
                setActiveDraftIntent(null);
                appendAssistantMessage({
                    content: ui.copilot.messages.draftCancelled,
                    source: "local-nlp",
                    intent: "app_scoped_chat",
                });
                setIsTyping(false);
                return;
            }

            if (route.kind === "local_nlp") {
                const { parseMessage } = await import("@/utils/nlp-engine");
                const nlpResult = parseMessage(nextMessages, vehicles, {
                    forcedIntent: route.draftIntent,
                });

                if (nlpResult.intent !== "unknown" && nlpResult.missingInfo) {
                    setActiveDraftIntent(nlpResult.intent);
                    appendAssistantMessage({
                        content: nlpResult.missingInfo || ui.copilot.messages.needsMoreInfo,
                        source: "local-nlp",
                    });
                    setIsTyping(false);
                    return;
                }

                if (nlpResult.intent !== "unknown" && nlpResult.payload) {
                    const pendingAction: PendingAction =
                        nlpResult.intent === "log_fuel_draft"
                            ? { type: "log_fuel_draft", payload: nlpResult.payload }
                            : { type: "log_maintenance_draft", payload: nlpResult.payload };

                    setActiveDraftIntent(null);
                    appendAssistantMessage({
                        content: ui.copilot.messages.preparedLog,
                        pendingAction,
                        source: "local-nlp",
                    });
                    setIsTyping(false);
                    return;
                }

                setActiveDraftIntent(null);
            } else {
                setActiveDraftIntent(null);
            }

            if (route.kind === "guardrail_refusal") {
                appendAssistantMessage({
                    content: route.refusalMessage || ui.copilot.messages.scopeRefusal,
                    source: "guardrail-refusal",
                    intent: "out_of_scope",
                });
                setIsTyping(false);
                return;
            }

            if (route.kind === "server_analytics") {
                const res = await fetch("/api/copilot", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        messages: nextMessages,
                        vehicles: garageContext,
                        selectedVehicleId,
                        intentHint: "analytics_query",
                        query: route.query,
                    }),
                });

                if (!res.ok) throw new Error(ui.copilot.messages.failedResponse);
                const data = await res.json() as CopilotResponseBody;

                appendAssistantMessage({
                    content: data.content,
                    pendingAction: data.pendingAction,
                    source: data.source,
                    intent: data.intent,
                    analyticsQuery: route.query,
                });
                setIsTyping(false);
                return;
            }

            if (route.kind === "browser_local_chat") {
                const streamingMessageId = (Date.now() + 1).toString();
                let hasReceivedPartialContent = false;

                const browserLocalResponse = await promptBrowserCopilot(
                    nextMessages,
                    garageContext,
                    {
                        onPartialContent: (content, source) => {
                            hasReceivedPartialContent = true;
                            setIsTyping(false);
                            setMessages(prev => {
                                const existingIndex = prev.findIndex(message => message.id === streamingMessageId);
                                const partialMessage: ChatMessage = {
                                    id: streamingMessageId,
                                    role: "assistant",
                                    content,
                                    source,
                                    intent: "app_scoped_chat",
                                    isStreaming: true,
                                };

                                if (existingIndex === -1) {
                                    return [...prev, partialMessage];
                                }

                                return prev.map(message => message.id === streamingMessageId ? { ...message, ...partialMessage } : message);
                            });
                        },
                    },
                );

                if (browserLocalResponse) {
                    setMessages(prev => {
                        const finalizedMessage: ChatMessage = {
                            id: streamingMessageId,
                            role: "assistant",
                            content: browserLocalResponse.content,
                            pendingAction: browserLocalResponse.pendingAction,
                            source: browserLocalResponse.source,
                            intent: browserLocalResponse.intent,
                            isStreaming: false,
                        };

                        return prev.some(message => message.id === streamingMessageId)
                            ? prev.map(message => message.id === streamingMessageId ? { ...message, ...finalizedMessage } : message)
                            : [...prev, finalizedMessage];
                    });
                    setIsTyping(false);
                    return;
                }

                if (hasReceivedPartialContent) {
                    setMessages(prev => prev.filter(message => message.id !== streamingMessageId));
                }
            }

            if (!hasPreferredProviderKey) {
                appendAssistantMessage({
                    content: ui.copilot.messages.missingKey(profile.preferredProvider === 'gemini' ? ui.copilot.providers.gemini : profile.preferredProvider === 'openai' ? ui.copilot.providers.openai : ui.copilot.providers.deepseekFull),
                    source: "server",
                    intent: "app_scoped_chat",
                });
                setIsTyping(false);
                return;
            }

            const data = await sendServerChat();

            const aiMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: data.content,
                pendingAction: data.pendingAction,
                source: data.source,
                intent: data.intent,
            };

            setMessages(prev => [...prev, aiMsg]);
            setIsTyping(false);

        } catch (error: unknown) {
            console.error(error);
            setMessages(prev => [...prev, {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: getErrorMessage(error, ui.copilot.messages.failedConnection)
            }]);
            setIsTyping(false);
        }
    };

    const handleConfirmAction = async (action: NonNullable<ChatMessage['pendingAction']>) => {
        if (action.type === 'log_fuel_draft') {
            const formData = new FormData();
            formData.append('vehicle_id', action.payload.vehicle_id);
            formData.append('date', action.payload.date || new Date().toISOString().split('T')[0]);
            formData.append('odometer', String(action.payload.odometer));
            formData.append('fuel_volume', String(action.payload.volume));
            formData.append('total_cost', String(action.payload.cost));

            const result = await submitFuelLog(formData);
            if (result.error) {
                toast.error(result.error);
            } else {
                toast.success(ui.copilot.messages.fuelSaved);
                if (result.newBadges?.length) {
                    result.newBadges.forEach((badge: BadgeDefinition) => setTimeout(() => toast.success(`🏆 Unlocked: ${badge.name}!`, { description: badge.description }), 500));
                }
                await fetchVehicles(); // Force a UI refresh to show the new log immediately

                // Easiest way to clear context is to reset the chat.
                // We'll reset it to empty so the NLP engine starts fresh for the next command.
                setTimeout(() => setMessages([]), 1500);
                setMessages(prev => prev.map(message => message.pendingAction === action ? { ...message, pendingAction: undefined, content: "✅ " + message.content } : message));
                setActiveDraftIntent(null);
            }
        } else if (action.type === 'log_maintenance_draft') {
            const formData = new FormData();
            formData.append('vehicle_id', action.payload.vehicle_id);
            formData.append('date', action.payload.date || new Date().toISOString().split('T')[0]);
            formData.append('service_type', action.payload.service_type);
            formData.append('cost', String(action.payload.cost));
            if (action.payload.notes) {
                formData.append('notes', action.payload.notes);
            }
            if (action.payload.receipt_url) {
                formData.append('receipt_url', action.payload.receipt_url);
            }

            const result = await submitMaintenanceLog(formData);
            if (result?.error) {
                toast.error(result.error);
            } else {
                toast.success(ui.copilot.messages.maintenanceSaved);
                if (result.newBadges?.length) {
                    result.newBadges.forEach((badge: BadgeDefinition) => setTimeout(() => toast.success(`🏆 Unlocked: ${badge.name}!`, { description: badge.description }), 500));
                }
                await fetchVehicles(); // Force a UI refresh to show the new log immediately

                setTimeout(() => setMessages([]), 1500);
                setMessages(prev => prev.map(message => message.pendingAction === action ? { ...message, pendingAction: undefined, content: "✅ " + message.content } : message));
                setActiveDraftIntent(null);
            }
        }
    };

    const handleDismissAction = () => {
        // We can just clear the chat context entirely to start fresh, 
        // or just clear the pending action. Let's clear the pending action and append a system message, 
        // but since the NLP uses the full array, resetting the entire history on dismiss prevents the bug.
        clearChat();
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        if (pendingAttachments.length + files.length > 5) {
            toast.error(ui.copilot.messages.fileLimit);
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        setIsUploadingFile(true);
        try {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error(ui.copilot.messages.notLoggedIn);

            const newAttachments: CopilotAttachment[] = [];

            for (const file of files) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
                const filePath = `${user.id}/chat/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('vehicle-documents')
                    .upload(filePath, file);

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage
                    .from('vehicle-documents')
                    .getPublicUrl(filePath);

                newAttachments.push({
                    url: publicUrl,
                    name: file.name,
                    mimeType: file.type
                });
            }

            setPendingAttachments(prev => [...prev, ...newAttachments]);

        } catch (error: unknown) {
            toast.error(getErrorMessage(error, ui.copilot.messages.fileUploadFailed));
        } finally {
            setIsUploadingFile(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const experimentalBrowserLabel = browserAiProvider === "chrome"
        ? ui.copilot.providers.chromeExperimental
        : browserAiProvider === "edge"
            ? ui.copilot.providers.edgeExperimental
            : null;
    const lastAssistantMessage = [...messages].reverse().find((message) => message.role === "assistant");
    const activeVisualState = getCopilotVisualState(lastAssistantMessage?.source);
    const browserExperimentalStatus = experimentalBrowserLabel && browserAiAvailability === "available"
        ? ui.copilot.header.experimentalReady(experimentalBrowserLabel)
        : experimentalBrowserLabel && (browserAiAvailability === "downloadable" || browserAiAvailability === "downloading")
            ? ui.copilot.header.experimentalNotReady(experimentalBrowserLabel)
            : null;
    const headerStatus = lastAssistantMessage?.source
        ? `${activeVisualState.label} handled the last reply`
        : browserExperimentalStatus
            ? browserExperimentalStatus
            : hasPreferredProviderKey
                ? `${getProviderLabel(profile.preferredProvider)} ready for cloud fallback`
                : ui.copilot.header.keyMissing;

    return (
        <>
            {/* Floating Action Button */}
            {!isOpen && (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="fixed bottom-[60px] right-6 z-50 flex h-14 w-14 cursor-pointer items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow transition-all hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none"
                    aria-label={brand.ai.copilotName}
                >
                    <MessageSquare className="h-6 w-6" />
                </button>
            )}

            {/* Chat Panel */}
            {isOpen && (
                <div className="fixed bottom-[60px] right-6 z-50 flex h-[600px] max-h-[85vh] w-[calc(100vw-2rem)] sm:w-[380px] flex-col overflow-hidden rounded-base border-2 border-border bg-secondary-background text-foreground shadow-shadow">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b-2 border-border bg-muted px-4 py-3">
                        <div className="flex items-center gap-2.5">
                            <CopilotAvatar source={lastAssistantMessage?.source} />
                            <div>
                                <h3 className="text-sm font-heading">{brand.ai.copilotName}</h3>
                                <p className={`text-[10px] font-heading ${lastAssistantMessage?.source ? activeVisualState.subtitleClassName : browserExperimentalStatus ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                                    {headerStatus}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            {messages.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={clearChat}
                                    title={ui.copilot.header.newChatTitle}
                                >
                                    <RotateCcw className="h-4 w-4" />
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setIsOpen(false)}
                                title={ui.copilot.titles.close}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>

                    {/* Chat Area */}
                    <div ref={scrollRef} className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
                        {messages.length === 0 && (
                            <div className="flex h-full flex-col items-center justify-center space-y-4 px-4 text-center text-muted-foreground">
                                <CopilotAvatar source={lastAssistantMessage?.source} size="lg" />
                                <div>
                                    <p className="font-heading text-foreground">{ui.copilot.emptyState.title}</p>
                                    <p className="mt-1 text-sm">{ui.copilot.emptyState.example}</p>
                                </div>
                            </div>
                        )}

                        {messages.map((msg) => (
                            <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <CopilotAvatar source={msg.source} size="sm" />
                                )}

                                <div className={`max-w-[78%] rounded-base border-2 border-border px-3.5 py-2.5 ${msg.role === 'user'
                                    ? 'bg-main text-main-foreground shadow-shadow-sm'
                                    : 'bg-muted text-foreground'
                                    }`}>
                                    {msg.attachments && msg.attachments.length > 0 && (
                                        <div className="mb-2 flex flex-wrap gap-2">
                                            {msg.attachments.map((att, i) => (
                                                <div key={i} className="flex items-center gap-2 rounded-base border-2 border-border bg-secondary-background px-2 py-1 text-xs font-heading text-foreground">
                                                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="max-w-[150px] truncate">{att.name}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <div className={`prose prose-sm max-w-none text-sm leading-relaxed prose-p:leading-relaxed prose-pre:p-0 ${msg.role === 'user' ? 'text-main-foreground prose-headings:text-main-foreground prose-strong:text-main-foreground' : 'dark:prose-invert'}`}>
                                        <DynamicChatMarkdown content={msg.content} />
                                    </div>
                                    {msg.isStreaming && (
                                        <p className="mt-2 text-[11px] font-heading text-muted-foreground">
                                            Streaming...
                                        </p>
                                    )}

                                    {/* Pending Action Card inside Chat */}
                                    {msg.pendingAction && (
                                        <div className="mt-3 rounded-base border-2 border-border bg-secondary-background p-3 text-sm text-foreground shadow-shadow-sm">
                                            <div className="mb-2 flex items-center font-heading">
                                                <Link2 className="mr-2 h-4 w-4" />
                                                {ui.copilot.actions.actionReady}: {msg.pendingAction.type === 'log_fuel_draft' ? ui.copilot.actions.logFuel : ui.copilot.actions.genericAction}
                                            </div>
                                            <ul className="mb-3 space-y-1 text-xs text-muted-foreground">
                                                {Object.entries(msg.pendingAction.payload || {}).map(([key, value]) => (
                                                    <li key={key} className="capitalize">
                                                        <span className="font-heading text-foreground">{key.replace('_', ' ')}:</span> {String(value)}
                                                    </li>
                                                ))}
                                            </ul>
                                            <div className="flex gap-2">
                                                <Button
                                                    size="xs"
                                                    className="w-full"
                                                    onClick={() => handleConfirmAction(msg.pendingAction!)}
                                                >
                                                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                    {ui.copilot.actions.confirm}
                                                </Button>
                                                <Button
                                                    size="xs"
                                                    variant="outline"
                                                    className="w-full"
                                                    onClick={() => handleDismissAction()}
                                                >
                                                    {ui.copilot.actions.dismiss}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {msg.role === 'user' && (
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-base border-2 border-border bg-secondary-background text-foreground shadow-shadow-sm">
                                        <User className="h-4 w-4" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {isTyping && (
                            <div className="flex gap-3 justify-start">
                                <CopilotAvatar source={lastAssistantMessage?.source} size="sm" spinning />
                                <div className="rounded-base border-2 border-border bg-muted px-4 py-2.5 text-xs font-heading text-muted-foreground">
                                    Thinking...
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Input Area */}
                    <div className="flex flex-col gap-2 border-t-2 border-border bg-muted p-3">
                        {pendingAttachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 px-1">
                                {pendingAttachments.map((att, i) => (
                                    <div key={i} className="flex w-fit max-w-full items-center gap-2 rounded-base border-2 border-border bg-main px-2.5 py-1 text-xs font-heading text-main-foreground">
                                        <Paperclip className="h-3.5 w-3.5 shrink-0" />
                                        <span className="max-w-[150px] truncate">{att.name}</span>
                                        <button
                                            type="button"
                                            onClick={() => setPendingAttachments(prev => prev.filter((_, idx) => idx !== i))}
                                            className="ml-1 shrink-0 cursor-pointer rounded-base p-0.5 hover:bg-secondary-background hover:text-foreground"
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="relative flex items-center gap-2">
                            {profile.hasLlmKey && (
                                <>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        accept="image/*,application/pdf"
                                        onChange={handleFileUpload}
                                        multiple
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingFile || isTyping}
                                        className="h-10 w-10 shrink-0"
                                        title={ui.copilot.composer.attachTitle}
                                    >
                                        {isUploadingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                                    </Button>
                                </>
                            )}
                            <Input
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={ui.copilot.composer.inputPlaceholder}
                                className="h-10 pr-11"
                            />
                            <button
                                type="submit"
                                disabled={(!input.trim() && pendingAttachments.length === 0) || isTyping || isUploadingFile}
                                className="absolute right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Send className="h-3.5 w-3.5" />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
