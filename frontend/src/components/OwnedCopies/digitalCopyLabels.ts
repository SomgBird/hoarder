import type { OwnedCopyRead } from "@types";

type Redemption = NonNullable<NonNullable<OwnedCopyRead["digital_entitlement"]>["redemption"]>;

export const redemptionLabels = {
  redeemed: "Redeemed", unredeemed: "Unredeemed", not_applicable: "Not applicable",
} satisfies Record<Redemption, string>;

export const digitalCopyLabels = {
  license: "Acquired entitlement", expiry: "Access expiry", access_start: "Access start",
  redemption: "Redemption status", obtained: "Date obtained", installed_version: "Installed build",
  update_version: "Applied update", checks: "Local report", digest_scheme: "Digest algorithm", digest: "File digest",
};
