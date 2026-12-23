// Whether the browser has promised not to clear Kanso's data when disk space runs low

import { useEffect, useState } from 'react'

/** 'unknown' while asking the browser, and where it cannot say. */
export type StoragePersistence = 'unknown' | 'persistent' | 'best-effort'

export function usePersistentStorage() {
  const [persistence, setPersistence] = useState<StoragePersistence>('unknown')

  useEffect(() => {
    let isCurrent = true
    void ask(() => navigator.storage.persisted()).then((result) => {
      if (isCurrent) setPersistence(result)
    })
    return () => {
      isCurrent = false
    }
  }, [])

  const request = async (): Promise<StoragePersistence> => {
    const result = await ask(() => navigator.storage.persist())
    setPersistence(result)
    return result
  }

  return { persistence, request }
}

async function ask(question: () => Promise<boolean>): Promise<StoragePersistence> {
  try {
    return (await question()) ? 'persistent' : 'best-effort'
  } catch {
    // The API is missing, for example on a page without HTTPS.
    return 'unknown'
  }
}
