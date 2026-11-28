import { useEffect, useState } from 'react'

export function useDeadline(deadline: number | undefined): boolean {
  const [observedAt, setObservedAt] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline || !Number.isFinite(deadline)) return
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      const remaining = deadline - Date.now()
      if (remaining <= 0) setObservedAt(Date.now())
      else timer = setTimeout(check, Math.min(remaining, 2_147_483_647))
    }
    check()
    return () => clearTimeout(timer)
  }, [deadline])
  return !!deadline && observedAt >= deadline
}
