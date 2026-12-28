import { create } from "zustand"

export type SyncPhase = "idle" | "syncing" | "synced" | "offline" | "error"

export type SyncStatusState = {
  phase: SyncPhase
  pending: number
  error: string
  realtime: boolean
  updatedAt: number
}

export const useSyncStatus = create<SyncStatusState>(() => ({
  phase: "idle",
  pending: 0,
  error: "",
  realtime: false,
  updatedAt: 0,
}))

export function setSyncStatus(partial: Partial<SyncStatusState>) {
  useSyncStatus.setState({ ...partial, updatedAt: Date.now() })
}
