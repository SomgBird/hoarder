import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import type { OwnedCopyRead } from "@types";

export function CopyEntitlementFacts({ entitlement }: { entitlement: OwnedCopyRead["digital_entitlement"] }) {
  return <>
    {entitlement?.license && <div>
      <dt><CatalogLabel label="Acquired entitlement" /></dt>
      <dd>{entitlement.license}</dd>
    </div>}
    {entitlement?.expiry && <div>
      <dt><CatalogLabel label="Access expiry" /></dt>
      <dd><time dateTime={entitlement.expiry}>{entitlement.expiry}</time></dd>
    </div>}
  </>;
}
