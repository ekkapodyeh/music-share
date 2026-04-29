// Auth was removed — every visitor is treated as the host. The OAuth
// flow still uses a state cookie to bind the authorize-callback round
// trip; that's the only cookie this module manages now.

export const OAUTH_STATE_COOKIE = "sr_oauth_state";
