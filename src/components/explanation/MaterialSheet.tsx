import { useEffect, useState } from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { getExplanationMaterial } from "@/lib/service";
import { MathMarkdown, PROSE_CLASSES } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/** The concept's material — the written article or the uploaded document — to read in full. */
export function MaterialSheet({
  explanationId,
  title,
  trigger,
}: {
  explanationId: number;
  title: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [material, setMaterial] = useState<string | null>(null);

  useEffect(() => {
    if (!open || material !== null) return;
    getExplanationMaterial(explanationId)
      .then((m) => setMaterial(m.replace(/<!-- PAGE \d+ -->/g, "")))
      .catch(() => setMaterial(""));
  }, [open, material, explanationId]);

  return (
    <SheetPrimitive.Root open={open} onOpenChange={setOpen}>
      <SheetPrimitive.Trigger asChild>{trigger}</SheetPrimitive.Trigger>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/[0.08] backdrop-blur-[1px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <SheetPrimitive.Content
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-border/40 bg-background/95 shadow-large backdrop-blur-xl sm:max-w-[44rem]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=closed]:duration-300 data-[state=open]:duration-500",
          )}
        >
          <header className="relative px-8 pt-7 pb-5">
            <p className="label-whisper mb-2 text-text-tertiary">The material</p>
            <SheetPrimitive.Title className="font-display text-2xl italic text-foreground">{title}</SheetPrimitive.Title>
            <div
              className="mt-3 h-px w-10 animate-reveal-line"
              style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
            />
            <SheetPrimitive.Description className="sr-only">
              The article or document the lessons are drawn from.
            </SheetPrimitive.Description>
            <SheetPrimitive.Close
              className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full text-text-tertiary transition-colors hover:text-foreground focus:outline-none"
              aria-label="Close"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </SheetPrimitive.Close>
          </header>

          <div className="flex-1 overflow-y-auto px-8 pb-16">
            {material === null ? (
              <div className="flex items-center gap-1 pt-6 text-text-tertiary">
                <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
                <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
                <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
              </div>
            ) : material.trim() ? (
              <article className={cn(PROSE_CLASSES, "animate-fade-in")}>
                <MathMarkdown>{material}</MathMarkdown>
              </article>
            ) : (
              <p className="pt-6 font-display text-sm italic text-text-tertiary">The material could not be found.</p>
            )}
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
