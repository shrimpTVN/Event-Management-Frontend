import { Navigate, useParams } from 'react-router-dom'

// Older links return to the event; registration is performed directly on its card.
export const RegistrationPage = () => {
  const { id } = useParams<{ id: string }>()
  return <Navigate to={id ? `/events/${id}` : '/events'} replace />
}
