
import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { auth as localAuth } from '@/integrations/comotie-auth/client'

// Lichte typen voor de sessie. Voorheen kwamen die van supabase-js.
export interface User {
  id: string
  email?: string
  user_metadata?: Record<string, any>
  /** Of het e-mailadres van het account bevestigd is. */
  email_bevestigd?: boolean
}
export interface Session {
  access_token: string
  user: User
  expires_at?: number
}
import { supabase } from '@/integrations/comotie-api/client'
import { toast } from 'sonner'
import { RoleId, ensureProfileRole, getRoleLabel } from '@/constants/roles'
import {
  ensureAccountType,
  hasWarnedAboutAccountType,
  markWarnedAboutAccountType,
} from '@/lib/ensureAccountType'
import { normalizeNotificationPreferences } from '@/lib/notificationPreferences'

// De rollenlijst is canoniek in src/constants/roles.ts.
export type UserRole = RoleId

export interface UserProfile {
  id: string
  username?: string
  full_name?: string
  display_name?: string
  user_role: UserRole
  gemeente?: string
  party_name?: string
  is_admin: boolean
  avatar_url?: string
  phone_number?: string
  phone_verified?: boolean
  date_of_birth?: string
  profile_completed?: boolean
  terms_accepted?: boolean
  motion_submissions_this_month?: number
  privacy_settings?: any
  verification_status?: string
  account_status?: 'active' | 'blocked'
  profile_slug?: string
  bio?: string
  bluesky_handle?: string
  mastodon_handle?: string
  twitter_handle?: string
  linkedin_handle?: string
  firstName?: string
  lastName?: string
  blocked_reason?: string
  notification_preferences?: {
    comment_likes: { email: boolean; browser: boolean }
    comment_replies: { email: boolean; browser: boolean }
    motion_comments: { email: boolean; browser: boolean }
    motion_votes: { email: boolean; browser: boolean }
    raads_motion_comments: { email: boolean; browser: boolean }
    deadline_reminders: { email: boolean; browser: boolean }
    motion_status_updates: { email: boolean; browser: boolean }
    new_gemeente_motions: { email: boolean; browser: boolean }
    community_comments: { email: boolean; browser: boolean }
    weekly_digest: { email: boolean; browser: boolean }
    onboarding: { email: boolean; browser: boolean }
  }
  created_at: string
  updated_at: string
}

export interface AuthContextType {
  user: User | null
  session: Session | null
  userProfile: UserProfile | null
  userRole: string | null
  userGemeente: string | null
  loading: boolean
  isAdmin: boolean
  isBlocked: boolean
  /** Of het e-mailadres van het account bevestigd is. */
  emailBevestigd: boolean
  /** Vraagt de bevestigingsmail opnieuw aan. */
  resendConfirmationEmail: () => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateProfile: (profileData: Partial<UserProfile>) => Promise<void>
  canVote: () => boolean
  canCommentOrSubmitMotion: () => boolean
  /** Mag de gebruiker reageren, liken en stemmen? Vraagt een bevestigd e-mailadres. */
  canParticipate: () => boolean
  /** Idem voor de community-module: daar volstaat een bevestigd e-mailadres. */
  canParticipateCommunity: () => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  // Zorgt dat de rol-uitrol per gebruiker maar één keer wordt nagegaan.
  const roleSyncAttempted = useRef<string | null>(null)

  const isAdmin = userProfile?.is_admin || false
  const isBlocked = userProfile?.account_status === 'blocked'
  const userGemeente = userProfile?.gemeente || null
  // Een account zonder bevestigd e-mailadres mag wel inloggen, maar
  // geen burgermotie indienen. De server dwingt dat ook af.
  const emailBevestigd = user?.email_bevestigd !== false

  const fetchProfileData = async (userId: string) => {
    try {
      console.log('🔍 Fetching profile for user:', userId)
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('❌ Error fetching profile:', error)
        setUserProfile(null)
        setUserRole(null)
        return
      }

      const userProfile: UserProfile = {
        ...profile,
        notification_preferences: normalizeNotificationPreferences(
          profile.notification_preferences,
        ) as UserProfile['notification_preferences']
      }
      
      console.log('✅ Profile fetched successfully:', userProfile)
      setUserProfile(userProfile)
      setUserRole(profile.user_role)

      // Reconcileer het accounttype: wat de gebruiker bij het aanmelden
      // koos moet ook in het profiel staan (dus ook 'griffier').
      await syncAccountType(userId, profile.user_role)
    } catch (error) {
      console.error('💥 Unexpected error fetching profile:', error)
      setUserProfile(null)
      setUserRole(null)
    }
  }

  /**
   * Zet het accounttype van het profiel gelijk aan de gekozen accounttype.
   *
   * De keuze staat in de signup-metadata van de Supabase-user. De server
   * (ensureProfile in de API) kan die rol terugzetten naar 'burger'. Dan
   * proberen we hier de gekozen rol alsnog toe te passen. Weigert de server
   * dat, dan melden we dat - de rol wordt nooit stilzwijgend vervangen.
   */
  const syncAccountType = async (userId: string, currentRole: string | null) => {
    if (roleSyncAttempted.current === userId) return
    roleSyncAttempted.current = userId

    try {
      const { data: authData } = await supabase.auth.getUser()
      const metadata = authData?.user?.user_metadata
      const result = await ensureAccountType(userId, metadata, currentRole)

      if (result.status === 'rejected') {
        console.warn(
          `Accounttype '${getRoleLabel(result.desired)}' niet toegepast door de API:`,
          result.serverMessage
        )
        // Eén melding per gebruiker: het accounttype wordt bij elke login
        // opnieuw geprobeerd, maar de gebruiker wordt niet elke keer
        // lastiggevald.
        if (!hasWarnedAboutAccountType(userId)) {
          markWarnedAboutAccountType(userId)
          toast.error(
            result.message ||
              `Je accounttype '${getRoleLabel(result.desired)}' kon niet automatisch worden toegepast. ` +
                'Een beheerder kan dit voor je toewijzen.'
          )
        }
        return
      }

      if (result.status === 'in_sync' && result.current !== currentRole) {
        // De rol is nu gezet: haal het profiel opnieuw op.
        await fetchProfileData(userId)
      }
    } catch (error) {
      console.error('Accounttype niet gereconcilieerd:', error)
    }
  }

  const canVote = () => {
    if (!userProfile) return false
    const requiredFields = ['full_name', 'date_of_birth', 'gemeente']
    return requiredFields.every(field => !!userProfile[field as keyof UserProfile]) && userProfile.terms_accepted === true
  }

  const canCommentOrSubmitMotion = () => {
    if (!userProfile) return false
    const requiredFields = ['full_name', 'date_of_birth', 'gemeente']
    return requiredFields.every(field => !!userProfile[field as keyof UserProfile]) && userProfile.terms_accepted === true
  }

  /**
   * Mag deze gebruiker meedoen aan het gesprek: reageren, liken, stemmen?
   *
   * Dat vraagt een compleet profiel én een bevestigd e-mailadres. De
   * server dwingt dat ook af, dus dit is de nette vooraankondiging.
   *
   * Let op: dit is iets anders dan `canCommentOrSubmitMotion`, dat
   * alleen naar het profiel kijkt. Daarmee kan een raadslid zonder
   * bevestigd adres nog steeds een raadsmotie indienen.
   */
  const canParticipate = () => {
    if (!canCommentOrSubmitMotion()) return false
    return emailBevestigd
  }

  /**
   * Mag de gebruiker meedoen in de community-module: een idee indienen,
   * stemmen, reageren of liken?
   *
   * Anders dan bij de moties is een volledig profiel hier niet nodig:
   * daar vraagt alleen de bevestiging van het e-mailadres om. De
   * server dwingt dat ook af.
   */
  const canParticipateCommunity = () => {
    if (isAdmin) return true
    if (userProfile?.user_role === 'moderator') return true
    return emailBevestigd
  }

  /**
   * Vraagt de bevestigingsmail opnieuw aan.
   *
   * De mail gaat naar het adres van het eigen account; de server negeert
   * elk ander adres dat de client meestuurt.
   */
  const resendConfirmationEmail = async () => {
    try {
      const { error } = await supabase.auth.resendConfirmationEmail()
      if (error) {
        toast.error(error.message || 'De bevestigingsmail kon niet worden verstuurd.')
        return
      }
      toast.success('We hebben je een nieuwe bevestigingsmail gestuurd.')
      await refreshProfile()
    } catch (error: any) {
      console.error('Bevestigingsmail opnieuw mislukt:', error)
      toast.error(error.message || 'De bevestigingsmail kon niet worden verstuurd.')
    }
  }

  const signUp = async (email: string, password: string) => {
    try {
      setLoading(true)
      const redirectUrl = `${window.location.origin}/`
      
      console.log('📝 Starting signup process for:', email.trim())
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: '',
            username: '',
            // Standaardrol; de aanmeld-pagina stuurt de gekozen rol mee.
            user_role: ensureProfileRole('burger')
          }
        }
      })

      if (error) {
        console.error('❌ Error signing up:', error)
        throw error
      }

      console.log('✅ Sign up successful:', data)
      toast.success('Registratie succesvol! Controleer je e-mail om je account te verifiëren.')
    } catch (error) {
      console.error('💥 Unexpected error during sign up:', error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true)
      console.log('🔐 Attempting to sign in with email:', email.trim())
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password
      })

      if (error) {
        console.error('❌ Error signing in:', error)
        throw error
      }

      console.log('✅ Sign in successful:', data)
      toast.success('Inloggen succesvol!')
    } catch (error) {
      console.error('💥 Unexpected error during sign in:', error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    // Prevent multiple simultaneous signout attempts
    if (isSigningOut) {
      console.log('🔄 SignOut already in progress, skipping...')
      return
    }

    try {
      console.log('🔓 Starting sign out process...')
      setIsSigningOut(true)
      
      // Clear state immediately to prevent UI issues
      setUser(null)
      setSession(null)
      setUserProfile(null)
      setUserRole(null)
      
      // Call Supabase signOut
      const { error } = await supabase.auth.signOut()
      
      if (error) {
        console.error('❌ Error during sign out:', error)
        // Don't toast error or throw - the state is already cleared
      } else {
        console.log('✅ Successfully signed out')
        toast.success('Je bent succesvol uitgelogd')
      }
      
      // Navigate to home page
      setTimeout(() => {
        window.location.href = '/'
      }, 100)
      
    } catch (error) {
      console.error('💥 Unexpected error during sign out:', error)
      // Don't show error toast - user state is already cleared
    } finally {
      setIsSigningOut(false)
    }
  }

  const refreshProfile = async () => {
    if (user && !isSigningOut) {
      console.log('🔄 Refreshing profile for user:', user.id)
      await fetchProfileData(user.id)
    }
  }

  const updateProfile = async (profileData: Partial<UserProfile>) => {
    if (!user) {
      toast.error('Geen gebruiker ingelogd')
      return
    }

    try {
      console.log('📝 Updating profile for user:', user.id)
      const { data, error } = await supabase
        .from('profiles')
        .update(profileData)
        .eq('id', user.id)
        .select('*')
        .single()

      if (error) {
        console.error('❌ Error updating profile:', error)
        toast.error('Fout bij het bijwerken van profiel')
        return
      }

      const updatedProfile: UserProfile = {
        ...data,
        notification_preferences: normalizeNotificationPreferences(
          data.notification_preferences,
        ) as UserProfile['notification_preferences']
      }
      
      setUserProfile(updatedProfile)
      toast.success('Profiel succesvol bijgewerkt')
    } catch (error) {
      console.error('💥 Unexpected error during profile update:', error)
      toast.error('Fout bij het bijwerken van profiel')
    }
  }

  useEffect(() => {
    console.log('🚀 Setting up auth state listener...')
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('🔄 Auth state changed:', event, 'User ID:', session?.user?.id)
      
      // Don't process auth changes during signout
      if (isSigningOut) {
        console.log('🚫 Skipping auth state change during signout')
        return
      }
      
      setSession(session)
      setUser(session?.user ?? null)
      
      if (session?.user) {
        console.log('👤 User authenticated, fetching profile...')
        // Use timeout to prevent deadlock in onAuthStateChange
        setTimeout(() => {
          fetchProfileData(session.user.id)
        }, 0)
      } else {
        console.log('👻 User not authenticated, clearing profile data')
        setUserProfile(null)
        setUserRole(null)
      }
      
      setLoading(false)
    })

    // Check for existing session
    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) {
          console.error('❌ Error getting session:', error)
          setLoading(false)
          return
        }
        
        console.log('🔍 Initial session check:', session?.user?.id || 'No session')
        
        if (session && !isSigningOut) {
          setSession(session)
          setUser(session.user)
          // Use timeout to prevent race conditions
          setTimeout(() => {
            fetchProfileData(session.user.id)
          }, 0)
        }
        
        setLoading(false)
      } catch (error) {
        console.error('💥 Error initializing auth:', error)
        setLoading(false)
      }
    }

    initializeAuth()

    return () => {
      console.log('🧹 Cleaning up auth subscription')
      subscription.unsubscribe()
    }
  }, [isSigningOut])

  // Debug logging for context state changes
  useEffect(() => {
    console.log('📊 AuthContext State Update:', {
      hasUser: !!user,
      hasSession: !!session,
      hasProfile: !!userProfile,
      userRole,
      userGemeente,
      isAdmin,
      loading,
      isSigningOut
    })
  }, [user, session, userProfile, userRole, userGemeente, isAdmin, loading, isSigningOut])

  const value: AuthContextType = {
    user,
    session,
    userProfile,
    userRole,
    userGemeente,
    loading,
    isAdmin,
    isBlocked,
    emailBevestigd,
    resendConfirmationEmail,
    signUp,
    signIn,
    signOut,
    refreshProfile,
    updateProfile,
    canVote,
    canCommentOrSubmitMotion,
    canParticipate,
    canParticipateCommunity
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
