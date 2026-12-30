-- Gegenereerd door tools/generate_schema.py -- niet met de hand wijzigen.
-- Idempotent: veilig uitvoeren bij elke start.
--
-- De dao_*-tabellen zijn de community-owned DAO-module. Ze hebben
-- UNIQUE-beperkingen en foreign keys, en staan daarom apart in de
-- generator (DAO_TABLES).

CREATE TABLE IF NOT EXISTS comment_downvotes (
  comment_id TEXT,  created_at TEXT,  id TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS comment_upvotes (
  comment_id TEXT,  created_at TEXT,  id TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motion_attachments (
  file_size REAL,  file_type TEXT,  file_url TEXT,  filename TEXT,  id TEXT,  motion_id TEXT,  uploaded_at TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motion_comments (
  comment_text TEXT,  created_at TEXT,  downvotes REAL,  id TEXT,  motion_id TEXT,  parent_comment_id TEXT,  updated_at TEXT,  upvotes REAL,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motion_signatures (
  created_at TEXT,  id TEXT,  motion_id TEXT,  requires_physical_validation INTEGER,  signature_valid INTEGER,  signed_at TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motion_votes (
  created_at TEXT,  id TEXT,  motion_id TEXT,  user_id TEXT,  vote_type TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motions (
  author TEXT,  category TEXT,  council_member_name TEXT,  created_at TEXT,  days_remaining REAL,  deadline_date TEXT,  full_description TEXT,  gemeente TEXT,  id TEXT,  is_draft INTEGER,  participant_count REAL,  party_name TEXT,  reaction_count REAL,  required_signatures REAL,  short_description TEXT,  simplified_description TEXT,  slug TEXT,  status TEXT,  submission_date TEXT,  submitter_name TEXT,  title TEXT,  type TEXT,  updated_at TEXT,  video_type TEXT,  video_url TEXT,  voting_enabled INTEGER,  policy_fields TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS notifications (
  created_at TEXT,  id TEXT,  message TEXT,  metadata TEXT,  read_status INTEGER,  related_comment_id TEXT,  related_motion_id TEXT,  related_user_id TEXT,  title TEXT,  type TEXT,  updated_at TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS profiles (
  account_status TEXT,  account_type_description TEXT,  address_sharing_consent INTEGER,  avatar_url TEXT,  bio TEXT,  bio_updated_at TEXT,  blocked_at TEXT,  blocked_reason TEXT,  bluesky_handle TEXT,  city TEXT,  created_at TEXT,  date_of_birth TEXT,  display_name TEXT,  display_name_updated_at TEXT,  full_name TEXT,  gemeente TEXT,  gemeente_changed_at TEXT,  id TEXT,  is_admin INTEGER,  last_motion_submission_reset TEXT,  linkedin_handle TEXT,  linkedin_profile_url TEXT,  linkedin_verified INTEGER,  mastodon_handle TEXT,  motion_submissions_this_month REAL,  nickname TEXT,  notification_preferences TEXT,  party_name TEXT,  phone_number TEXT,  phone_verified INTEGER,  postal_code TEXT,  privacy_settings TEXT,  profile_completed INTEGER,  profile_slug TEXT,  street_address TEXT,  terms_accepted INTEGER,  twitter_handle TEXT,  updated_at TEXT,  user_role TEXT,  username TEXT,  verification_document_url TEXT,  verification_email_sent_at TEXT,  verification_status TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS site_images (
  created_at TEXT,  display_name TEXT,  file_path TEXT,  file_size REAL,  id TEXT,  image_type TEXT,  is_active INTEGER,  mime_type TEXT,  name TEXT,  updated_at TEXT,  uploaded_at TEXT,  uploaded_by TEXT
);

CREATE TABLE IF NOT EXISTS user_activities (
  activity_description TEXT,  activity_type TEXT,  created_at TEXT,  id TEXT,  metadata TEXT,  related_comment_id TEXT,  related_motion_id TEXT,  user_id TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS motion_takeups (
  id TEXT,  motion_id TEXT,  user_id TEXT,  party_name TEXT,  council_member_name TEXT,  created_at TEXT,  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS gemeente_moties (
  notubiz_id TEXT,  gemeente_slug TEXT,  gemeente TEXT,  title TEXT,  motion_date TEXT,  motion_type TEXT,  status TEXT,  indiener TEXT,  medeondertekenaars TEXT,  portefeuillehouder TEXT,  beleidsveld TEXT,  toelichting TEXT,  nummer TEXT,  partij TEXT,  commissie TEXT,  main_document_url TEXT,  main_document_name TEXT,  answer_document_url TEXT,  bron TEXT,  stem_voor REAL,  stem_tegen REAL,  stem_onthouden REAL,  aantal_stemmen REAL,  document_text TEXT,  document_text_status TEXT,  simple_description TEXT,  simple_status TEXT,  tekst_venster TEXT,  motion_datum TEXT,  policy_field TEXT,  status_bron TEXT,  raadsvergaderingsdatum TEXT,  PRIMARY KEY (notubiz_id, gemeente_slug)
);

CREATE TABLE IF NOT EXISTS gemeenten (
  slug TEXT,  gemeente TEXT,  aantal REAL,  org_id REAL,  laatste_crawl TEXT,  PRIMARY KEY (slug)
);

CREATE TABLE IF NOT EXISTS dao_comment_votes (
  comment_id TEXT NOT NULL REFERENCES dao_comments (id) ON DELETE CASCADE,  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  richting TEXT NOT NULL,  user_id TEXT NOT NULL,  UNIQUE (comment_id, user_id)
);

CREATE TABLE IF NOT EXISTS dao_comments (
  body TEXT NOT NULL,  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT NOT NULL REFERENCES dao_ideeen (id) ON DELETE CASCADE,  parent_comment_id TEXT REFERENCES dao_comments (id) ON DELETE CASCADE,  role TEXT NOT NULL DEFAULT 'gebruiker',  user_id TEXT
);

CREATE TABLE IF NOT EXISTS dao_events (
  actor_id TEXT,  created_at TEXT NOT NULL,  data TEXT,  id TEXT PRIMARY KEY,  idee_id TEXT REFERENCES dao_ideeen (id) ON DELETE CASCADE,  type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dao_idee_votes (
  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT NOT NULL REFERENCES dao_ideeen (id) ON DELETE CASCADE,  keuze TEXT NOT NULL,  user_id TEXT NOT NULL,  UNIQUE (idee_id, user_id)
);

CREATE TABLE IF NOT EXISTS dao_ideeen (
  aantal_onthouden INTEGER NOT NULL DEFAULT 0,  aantal_tegen INTEGER NOT NULL DEFAULT 0,  aantal_voor INTEGER NOT NULL DEFAULT 0,  agent_taak_id TEXT,  body TEXT,  created_at TEXT NOT NULL,  deadline TEXT,  drempel_pct INTEGER NOT NULL DEFAULT 50,  gesloten_op TEXT,  id TEXT PRIMARY KEY,  implementatie_url TEXT,  quorum INTEGER NOT NULL DEFAULT 10,  status TEXT NOT NULL DEFAULT 'open',  titel TEXT NOT NULL,  user_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dao_taken (
  afgerond_op TEXT,  assignee TEXT NOT NULL DEFAULT 'agent',  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT REFERENCES dao_ideeen (id) ON DELETE CASCADE,  live_url TEXT,  omschrijving TEXT,  status TEXT NOT NULL DEFAULT 'open',  titel TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_motions_slug ON motions (slug);
CREATE INDEX IF NOT EXISTS idx_motions_status ON motions (status);
CREATE INDEX IF NOT EXISTS idx_motions_type ON motions (type);
CREATE INDEX IF NOT EXISTS idx_motions_gemeente ON motions (gemeente);
CREATE INDEX IF NOT EXISTS idx_motions_submission_date ON motions (submission_date);
CREATE INDEX IF NOT EXISTS idx_motions_created_at ON motions (created_at);
CREATE INDEX IF NOT EXISTS idx_motion_votes_motion_id ON motion_votes (motion_id);
CREATE INDEX IF NOT EXISTS idx_motion_votes_user_id ON motion_votes (user_id);
CREATE INDEX IF NOT EXISTS idx_motion_comments_motion_id ON motion_comments (motion_id);
CREATE INDEX IF NOT EXISTS idx_motion_comments_user_id ON motion_comments (user_id);
CREATE INDEX IF NOT EXISTS idx_motion_comments_parent_comment_id ON motion_comments (parent_comment_id);
CREATE INDEX IF NOT EXISTS idx_motion_signatures_motion_id ON motion_signatures (motion_id);
CREATE INDEX IF NOT EXISTS idx_motion_signatures_user_id ON motion_signatures (user_id);
CREATE INDEX IF NOT EXISTS idx_motion_attachments_motion_id ON motion_attachments (motion_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read_status ON notifications (read_status);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles (username);
CREATE INDEX IF NOT EXISTS idx_profiles_gemeente ON profiles (gemeente);
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON profiles (is_admin);
CREATE INDEX IF NOT EXISTS idx_comment_upvotes_comment_id ON comment_upvotes (comment_id);
CREATE INDEX IF NOT EXISTS idx_comment_upvotes_user_id ON comment_upvotes (user_id);
CREATE INDEX IF NOT EXISTS idx_comment_downvotes_comment_id ON comment_downvotes (comment_id);
CREATE INDEX IF NOT EXISTS idx_comment_downvotes_user_id ON comment_downvotes (user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities (user_id);
CREATE INDEX IF NOT EXISTS idx_motion_takeups_motion_id ON motion_takeups (motion_id);
CREATE INDEX IF NOT EXISTS idx_motion_takeups_user_id ON motion_takeups (user_id);

CREATE INDEX IF NOT EXISTS idx_gemeente_moties_gemeente_slug ON gemeente_moties (gemeente_slug);
CREATE INDEX IF NOT EXISTS idx_gemeente_moties_motion_date ON gemeente_moties (motion_date);
CREATE INDEX IF NOT EXISTS idx_gemeente_moties_status ON gemeente_moties (status);
CREATE INDEX IF NOT EXISTS idx_gemeente_moties_motion_type ON gemeente_moties (motion_type);
CREATE INDEX IF NOT EXISTS idx_gemeente_moties_motion_datum ON gemeente_moties (motion_datum);
CREATE INDEX IF NOT EXISTS idx_gemeente_moties_policy_field ON gemeente_moties (policy_field);

CREATE INDEX IF NOT EXISTS idx_dao_ideeen_status ON dao_ideeen (status);
CREATE INDEX IF NOT EXISTS idx_dao_ideeen_user_id ON dao_ideeen (user_id);
CREATE INDEX IF NOT EXISTS idx_dao_ideeen_created_at ON dao_ideeen (created_at);
CREATE INDEX IF NOT EXISTS idx_dao_idee_votes_idee_id ON dao_idee_votes (idee_id);
CREATE INDEX IF NOT EXISTS idx_dao_idee_votes_user_id ON dao_idee_votes (user_id);
CREATE INDEX IF NOT EXISTS idx_dao_comments_idee_id ON dao_comments (idee_id);
CREATE INDEX IF NOT EXISTS idx_dao_comments_parent_comment_id ON dao_comments (parent_comment_id);
CREATE INDEX IF NOT EXISTS idx_dao_comment_votes_comment_id ON dao_comment_votes (comment_id);
CREATE INDEX IF NOT EXISTS idx_dao_comment_votes_user_id ON dao_comment_votes (user_id);
CREATE INDEX IF NOT EXISTS idx_dao_taken_idee_id ON dao_taken (idee_id);
CREATE INDEX IF NOT EXISTS idx_dao_taken_status ON dao_taken (status);
CREATE INDEX IF NOT EXISTS idx_dao_events_idee_id ON dao_events (idee_id);
CREATE INDEX IF NOT EXISTS idx_dao_events_created_at ON dao_events (created_at);
