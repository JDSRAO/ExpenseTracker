import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SqliteFinanceRepository } from "../data/sqliteRepository";
import type { FinanceRepository, WorkspaceView } from "../data/types";

type FinanceContextValue = {
  repository: FinanceRepository;
  workspaces: readonly WorkspaceView[];
  workspaceId: string;
  workspace: WorkspaceView;
  loading: boolean;
  error: string;
  retry: () => void;
  selectWorkspace: (id: string) => Promise<void>;
  createWorkspace: (name: string) => Promise<void>;
  refreshToken: number;
  refresh: () => void;
  reload: () => Promise<void>;
};

const FinanceContext = createContext<FinanceContextValue | null>(null);
const repository = new SqliteFinanceRepository();

export function FinanceProvider({
  children,
}: PropsWithChildren): React.JSX.Element {
  const [workspaces, setWorkspaces] = useState<readonly WorkspaceView[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await repository.initialize();
      const [available, selected] = await Promise.all([
        repository.workspaces(),
        repository.activeWorkspaceId(),
      ]);
      const selectedWorkspace =
        available.find((workspace) => workspace.id === selected) ??
        available[0];
      if (selectedWorkspace !== undefined && selectedWorkspace.id !== selected) {
        await repository.selectWorkspace(selectedWorkspace.id);
      }
      setWorkspaces(available);
      setWorkspaceId(selectedWorkspace?.id ?? "");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The local database could not be opened.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = useCallback(() => {
    void load();
  }, [load]);

  const reload = useCallback(async () => {
    setError("");
    try {
      await repository.initialize();
      const [available, selected] = await Promise.all([
        repository.workspaces(),
        repository.activeWorkspaceId(),
      ]);
      const selectedWorkspace =
        available.find((workspace) => workspace.id === selected) ??
        available[0];
      if (selectedWorkspace !== undefined && selectedWorkspace.id !== selected) {
        await repository.selectWorkspace(selectedWorkspace.id);
      }
      setWorkspaces(available);
      setWorkspaceId(selectedWorkspace?.id ?? "");
      setRefreshToken((token) => token + 1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The restored local workspace could not be loaded. Try again.",
      );
      throw cause;
    }
  }, []);

  const selectWorkspace = useCallback(async (id: string) => {
    await repository.selectWorkspace(id);
    setWorkspaceId(id);
    setRefreshToken((token) => token + 1);
  }, []);

  const createWorkspace = useCallback(async (name: string) => {
    const created = await repository.createWorkspace(name);
    setWorkspaces(await repository.workspaces());
    setWorkspaceId(created.id);
    setRefreshToken((token) => token + 1);
  }, []);

  const workspace = workspaces.find((item) => item.id === workspaceId);
  const value = useMemo(
    () => ({
      repository,
      workspaces,
      workspaceId,
      workspace: workspace ?? {
        id: workspaceId,
        name: "Loading workspace",
        currency: "INR",
      },
      loading,
      error,
      retry,
      selectWorkspace,
      createWorkspace,
      refreshToken,
      refresh: () => setRefreshToken((token) => token + 1),
      reload,
    }),
    [
      createWorkspace,
      error,
      loading,
      refreshToken,
      reload,
      retry,
      selectWorkspace,
      workspace,
      workspaceId,
      workspaces,
    ],
  );
  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const context = useContext(FinanceContext);
  if (!context)
    throw new Error("useFinance must be used inside FinanceProvider");
  return context;
}
