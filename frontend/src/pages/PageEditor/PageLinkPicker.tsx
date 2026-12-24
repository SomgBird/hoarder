import { useState } from "react";
import { SelectField } from "@components/SelectField/SelectField";
import { articleService } from "@services/articleService";
import { referenceService } from "@services/referenceService";
import type { PageLink } from "@services/customPageService";
import { ArticleItemPicker } from "./ArticleItemPicker";
import { PageTitlePicker } from "./PageTitlePicker";

async function listFranchises(signal: AbortSignal) {
  const rows = await referenceService.list("franchises", undefined, signal);
  return rows.map(({ id, name }) => ({ id, title: name }));
}

export type PageTarget = { kind: PageLink["target_kind"]; id: number; title: string | null };

export function PageLinkPicker({ onChoose, onCancel }: {
  onChoose: (target: PageTarget) => void; onCancel: () => void;
}) {
  const [kind, setKind] = useState<PageTarget["kind"]>("item");
  return <div>
    <label htmlFor="page-link-kind">Link to</label>
    <SelectField id="page-link-kind" value={kind} onChange={(event) => setKind(event.target.value as PageTarget["kind"])}>
      <option value="item">Catalog item</option><option value="article">Article</option><option value="franchise">Franchise page</option>
    </SelectField>
    {kind === "item" ? <ArticleItemPicker onChoose={(target) => onChoose({ ...target, kind })} onCancel={onCancel} />
      : <PageTitlePicker key={kind} label={kind === "article" ? "Search articles" : "Search franchises"}
        loadPages={kind === "article" ? articleService.list : listFranchises}
        onChoose={(target) => onChoose({ ...target, kind })} onCancel={onCancel} />}
  </div>;
}
