import { useCallback, useState } from "react";
import { deleteTask, retryTask } from "@/lib/service";
import { useTasks } from "@/context/TasksContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface DeleteTarget {
  id: string;
  title: string;
}

/** Retry and delete, with the confirmation dialog state they share. */
export function useTaskActions(onDeleted?: (id: string) => void) {
  const { refresh } = useTasks();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null);

  const run = useCallback(
    async (id: string, action: () => Promise<void>) => {
      setBusy(id);
      setError(null);
      try {
        await action();
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return false;
      } finally {
        setBusy(null);
      }
    },
    [refresh],
  );

  const retry = useCallback((id: string) => run(id, () => retryTask(id)), [run]);

  const confirmDelete = useCallback(async () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target) return;
    if (await run(target.id, () => deleteTask(target.id))) onDeleted?.(target.id);
  }, [pendingDelete, run, onDeleted]);

  const dialog = (
    <AlertDialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
      <AlertDialogContent className="max-w-sm border-border/60 bg-background">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display italic text-base font-normal text-foreground">
            Strike this from the record?
          </AlertDialogTitle>
          <AlertDialogDescription className="font-display text-sm italic text-text-secondary leading-relaxed">
            The account of <span className="text-foreground/80">{pendingDelete?.title}</span> will be
            removed. Whatever it produced stays where it is.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2">
          <AlertDialogCancel className="font-display italic text-sm border-border/50 bg-transparent text-text-secondary hover:bg-surface-hover/40 hover:text-foreground">
            Keep it
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => void confirmDelete()}
            className="font-display italic text-sm bg-foreground/90 text-background hover:bg-foreground"
          >
            Strike it
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { busy, error, clearError: () => setError(null), retry, askDelete: setPendingDelete, dialog };
}
