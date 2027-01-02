import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import styles from "./ItemView.module.css";
import { SUPPORT_LABELS, type ItemRead } from "@types";
import { coverUrl } from "@services";
import { ItemBarcodes } from "./ItemBarcodes";
import { editionRows } from "./editionRows";
import { detailRows } from "./details";
import { OwnedCopies } from "@components/OwnedCopies/OwnedCopies";
import { editionItem } from "@components/editionItem";
import { EditionSelect } from "@components/EditionSelect";
import { Fragment, useState, type ReactNode } from "react";
import { AuthoredBlock } from "../AuthoredBlock";
import { DEFAULT_SECTIONS, type ItemLayoutRead, type SectionName } from "@config/pageLayouts";
import { ExplorerLink } from "../../ExplorerLink";
import { groupByRole, isEmpty, type Row } from "./rows";

interface Props {
  item: ItemRead;
  layout?: ItemLayoutRead | null;
  barcodeActions?: ReactNode | ((id: number) => ReactNode);
}

function ItemView({ item: parentItem, layout = parentItem.page_layout, barcodeActions }: Props) {
  const [editionId, setEditionId] = useState<number>();
  const item = editionItem(parentItem, editionId);
  const cover = coverUrl(item.cover_image_path);
  const title = item.display_title;

  // Languages with ui/text/voice flags are only meaningful for some items
  // (games mostly). If any flag is set, show a table; otherwise a plain list.
  const hasLanguageFlags = item.languages.some(
    (l) => l.ui != null || l.text != null || l.voice != null,
  );

  const infoRows: Row[] = [
    ...groupByRole(item.author_credits, (c) => c.author.name),
    ...groupByRole(item.company_credits, (c) => c.company.name),
    { label: "Release date", value: item.release_date },
    { label: "Format", value: item.format?.name },
    ...editionRows(item),
    ...detailRows(item.details), // subtype-specific, see ./details
    {
      label: "Platform compatibility",
      value: item.platform_support?.map((line) => <div key={line.id}>
        <strong>{line.platform.name}</strong> ({line.role}) — {SUPPORT_LABELS[line.support]}
        {line.restrictions && <div>{line.restrictions}</div>}
        <div><small>Source — {line.source_method}{line.source_locator && ` · ${line.source_locator}`}</small></div>
      </div>),
    },
    { label: "Language", value: item.selected_language?.name },
    { label: "Genres", value: item.genres.map((g) => g.name).join(", ") },
    {
      label: "Franchises",
      value: item.franchises.map(({ id, name }, index) => <Fragment key={id}>
        {index > 0 && ", "}<ExplorerLink to={{ page: "franchise", id }}>{name}</ExplorerLink>
      </Fragment>),
    },
  ].filter((row) => !isEmpty(row.value));

  const sections: Record<SectionName, ReactNode> = {
    info: infoRows.length > 0 ? <><h2>Info</h2><table><tbody>
      {infoRows.map((row) => <Fragment key={row.label}>
        {row.heading && <tr><th colSpan={2} className={styles.infoHeading}>{row.heading}</th></tr>}
        <tr><td><CatalogLabel label={row.label} />:</td><td>{row.value}</td></tr>
      </Fragment>)}
    </tbody></table></> : null,
    description: item.description ? <><h2>Description</h2><div className={styles.prose}>{item.description}</div></> : null,
    copies: <OwnedCopies item={item} />,
    cover: <><h2>Cover</h2>{cover ? <img src={cover} alt={title} className={styles.cover} />
      : <div className={styles.coverPlaceholder} />}</>,
    languages: item.languages.length > 0 ? <><h2>Languages</h2>{hasLanguageFlags ? <table>
      <thead><tr><th></th><th>Interface</th><th>Text</th><th>Voice</th></tr></thead><tbody>
        {item.languages.map(({ language, ui, text, voice }) => <tr key={language.id}>
          <td>{language.name}</td><td>{ui ? "✓" : ""}</td><td>{text ? "✓" : ""}</td><td>{voice ? "✓" : ""}</td>
        </tr>)}
      </tbody></table> : <ul>{item.languages.map(({ language }) => <li key={language.id}>{language.name}</li>)}</ul>}</> : null,
    barcodes: item.barcodes.length > 0 ? <ItemBarcodes barcodes={item.barcodes} actions={typeof barcodeActions === "function" ? barcodeActions(item.id) : barcodeActions} /> : null,
  };
  const blocks: ItemLayoutRead["blocks"] = layout?.blocks ?? DEFAULT_SECTIONS.map((section, index) => ({
    id: section, kind: "section", section, column: index < 3 ? "main" : "sidebar",
  }));
  function renderColumn(column: "main" | "sidebar") {
    return blocks.filter((block) => block.column === column).map((block) => {
      if (block.kind === "section" && !sections[block.section]) return null;
      return <div key={block.id} className={styles.section} data-page-block={block.kind === "section" ? block.section : block.id}>
        {block.kind === "section" ? sections[block.section] : <AuthoredBlock block={block} />}
      </div>;
    });
  }
  return <div className={styles.view} data-page-theme={layout?.theme ?? "classic"}>
    <h1>{title}</h1>
    <EditionSelect parentItem={parentItem} selected={item.id} onSelect={setEditionId} />
    {item.tags.length > 0 && <ul className={styles.tags}>{item.tags.map((tag) =>
      <li key={tag.id} className={styles.tag} title={tag.description ?? undefined}>{tag.name}</li>)}</ul>}
    <hr />
    <div className={styles.container}>
      <div className={styles.left_column}>{renderColumn("main")}</div>
      <div className={styles.right_column}>{renderColumn("sidebar")}</div>
    </div>
  </div>;
}

export default ItemView;
