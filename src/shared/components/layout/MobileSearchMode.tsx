import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

const MobileSearchContext = createContext({
  editing: false,
  setEditing: (() => {}) as (editing: boolean) => void,
})

export function MobileSearchProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!['/events', '/events/search', '/search'].includes(pathname.replace(/\/+$/, '')))
      setEditing(false)
  }, [pathname])
  return (
    <MobileSearchContext.Provider value={{ editing, setEditing }}>
      {children}
    </MobileSearchContext.Provider>
  )
}

export const useMobileSearchMode = () => useContext(MobileSearchContext)
