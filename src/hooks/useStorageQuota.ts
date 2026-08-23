// src/hooks/useStorageQuota.ts — Storage metrics, quota reporting, and persistence hook

import { useState, useEffect, useCallback } from 'react'

export interface StorageQuotaInfo {
  usage: number        // bytes
  quota: number        // bytes
  usedMB: number
  quotaMB: number
  percentage: number   // 0-100 formatted
  isPersisted: boolean
  isHealthy: boolean   // true if < 80% used
  isLoading: boolean
  requestPersistence: () => Promise<boolean>
  refresh: () => Promise<void>
}

export function useStorageQuota(): StorageQuotaInfo {
  const [usage, setUsage] = useState(0)
  const [quota, setQuota] = useState(0)
  const [isPersisted, setIsPersisted] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate()
        setUsage(estimate.usage ?? 0)
        setQuota(estimate.quota ?? 0)
      }

      if (navigator.storage?.persisted) {
        const persisted = await navigator.storage.persisted()
        setIsPersisted(persisted)
      }
    } catch {
      // Storage API not supported or threw an error
    } finally {
      setIsLoading(false)
    }
  }, [])

  const requestPersistence = useCallback(async (): Promise<boolean> => {
    try {
      if (navigator.storage?.persist) {
        const persisted = await navigator.storage.persist()
        setIsPersisted(persisted)
        return persisted
      }
    } catch {
      // Not supported
    }
    return false
  }, [])

  useEffect(() => {
    void refresh()
    const interval = setInterval(() => { void refresh() }, 30_000)
    return () => clearInterval(interval)
  }, [refresh])

  const percentage = quota > 0 ? Math.min(100, Math.round((usage / quota) * 10000) / 100) : 0
  const usedMB = Math.round((usage / (1024 * 1024)) * 100) / 100
  const quotaMB = Math.round((quota / (1024 * 1024)) * 10) / 10
  const isHealthy = percentage < 80

  return {
    usage,
    quota,
    usedMB,
    quotaMB,
    percentage,
    isPersisted,
    isHealthy,
    isLoading,
    requestPersistence,
    refresh,
  }
}
