import type { UserProfile } from './api'

const localProfile: UserProfile = {
  uid: 'default_user',
  display_name: 'Local profile',
  email: '',
}

export const useAuth = () => ({ user: localProfile, isLoading: false, mode: 'local' })
export const useRedirectIfNotAuth = () => localProfile
