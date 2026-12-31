import type { CopyWithPhotosWrite, OwnedCopyRead } from "@types";

export function startDigitalCopy(copy?: OwnedCopyRead) {
  const access = copy?.digital_entitlement;
  const evidence = copy?.digital_evidence;
  return {
    license: access?.license ?? "",
    expiry: access?.expiry ?? "",
    access_start: access?.access_start ?? "",
    redemption: access?.redemption ?? null,
    obtained: evidence?.acquisition?.date ?? "",
    installed_version: evidence?.game_build?.installed_version ?? "",
    update_version: evidence?.game_build?.update_version ?? "",
    checks: evidence?.file_report?.checks ?? "",
    digest_scheme: evidence?.file_report?.digest_scheme ?? "",
    digest: evidence?.file_report?.digest ?? "",
  };
}

export type DigitalCopyDraft = ReturnType<typeof startDigitalCopy>;

export function digitalCopyChanged(draft: DigitalCopyDraft, initial: DigitalCopyDraft) {
  return Object.keys(draft).some((key) => draft[key as keyof DigitalCopyDraft] !== initial[key as keyof DigitalCopyDraft]);
}

export function buildDigitalCopy({ draft, initial }: { draft: DigitalCopyDraft; initial: DigitalCopyDraft }):
  Pick<CopyWithPhotosWrite, "digital_entitlement" | "digital_evidence"> {
  function changed<Key extends keyof DigitalCopyDraft>(key: Key): DigitalCopyDraft[Key] | null | undefined {
    if (draft[key] === initial[key]) return undefined;
    return draft[key]?.trim() ? draft[key] : null;
  }

  // Keep field omission distinct from an explicit clear, including within each evidence group.
  const digital_entitlement = {
    license: changed("license"), expiry: changed("expiry"),
    access_start: changed("access_start"), redemption: changed("redemption"),
  };
  const acquisition = { date: changed("obtained") };
  const game_build = { installed_version: changed("installed_version"), update_version: changed("update_version") };
  const file_report = { checks: changed("checks"), digest_scheme: changed("digest_scheme"), digest: changed("digest") };
  const hasChanges = (group: Record<string, unknown>) => Object.values(group).some((value) => value !== undefined);
  const digital_evidence = {
    ...(hasChanges(acquisition) && { acquisition }),
    ...(hasChanges(game_build) && { game_build }),
    ...(hasChanges(file_report) && { file_report }),
  };
  return {
    ...(hasChanges(digital_entitlement) && { digital_entitlement }),
    ...(hasChanges(digital_evidence) && { digital_evidence }),
  };
}
