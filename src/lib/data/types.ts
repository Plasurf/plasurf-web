// Domain types for the client layer, named after plasurf-docs policy terms.
// They do not come from an API contract: the API is still undecided, and a
// real adapter will map whatever it returns onto these.

/** How a profile is shown wherever another profile is referenced. */
export type ProfileRef = {
  id: string;
  username: string;
  nickname: string | null;
  photo: { id: string; url: string } | null;
};

/** The current profile's follow state toward another profile. */
export type FollowState = "none" | "requested" | "following";

/** Everything the current profile has set up toward another profile. */
export type Relationship = {
  follow: FollowState;
  /** The pending request this profile sent, while `follow` is "requested". */
  requestId: string | null;
  /** Designated as a close friend (only while following). */
  closeFriend: boolean;
  /** Either side blocked the other: only basic profile information is shown. */
  blocked: boolean;
};

export type FollowRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type FollowRequest = {
  id: string;
  from: ProfileRef;
  to: ProfileRef;
  status: FollowRequestStatus;
  createdAt: string;
};

/** Profiles, posts and representative reviews can be reported (policy). */
export type ReportTarget =
  | { kind: "profile"; profileId: string }
  | { kind: "post"; postId: string }
  | { kind: "review"; reviewId: string };

/**
 * The content version the reporter saw. A report is tied to it: the same
 * profile reporting the same version again gets the existing report, and an
 * edited target can be reported anew.
 */
export type ReportSnapshot = { version: string };

export type ReportReason = "spam" | "harassment" | "hate" | "sexualContent" | "impersonation" | "other";

export type ReportReceipt = {
  id: string;
  createdAt: string;
  /** The same profile already reported this target: the existing report is returned. */
  alreadyReported: boolean;
};
