
export interface ProfileFormData {
  username: string
  full_name: string
  display_name: string
  bio: string
  gemeente: string
  phone_number: string
  date_of_birth: string
  terms_accepted: boolean
  profile_slug: string
  bluesky_handle: string
  mastodon_handle: string
  twitter_handle: string
  linkedin_handle: string
}

/**
 * Per soort melding kiest de gebruiker het kanaal: e-mail, browser, of beide.
 * De voorkeuren staan in `profiles.notification_preferences`.
 */
export interface NotificationPreferences {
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
