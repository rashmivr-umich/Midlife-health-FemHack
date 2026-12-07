// Shape of "Your circle": people she shares with, and what they notice.
// The engineer's docs/partner-api.md doesn't cover most of this yet (see CLAUDE.md, Open questions).

/** "dashboard": her trends in words, plus support ideas. "overview": one short line, plus support ideas. */
export type ShareLevel = 'dashboard' | 'overview';

/** How Sol reaches them: they open their link, or Sol also texts them weekly. */
export type SupporterChannel = 'link' | 'sms';

export type Supporter = {
  id: string;
  name: string; // first name only, made up
  relationship: string; // e.g. "Partner", "Sister"
  level: ShareLevel;
  /** partner-api uses "pending" for an invite that hasn't been accepted yet. */
  status: 'pending' | 'connected' | 'removed';
  channel: SupporterChannel;
  /** Can they send her things they notice? */
  can_report: boolean;
  paused: boolean;
  invited_at: string; // YYYY-MM-DD
  connected_at: string | null;
};

/** Something a supporter noticed. Labeled as theirs; enters her record only if she approves. */
export type SupporterReport = {
  id: string;
  supporter_id: string;
  text: string; // their words, never edited
  received_at: string; // YYYY-MM-DD
  via: SupporterChannel;
  status: 'pending' | 'approved' | 'dismissed';
  reviewed_at: string | null;
};

export type CircleState = {
  schema_version: string;
  supporters: Supporter[];
  reports: SupporterReport[];
};
