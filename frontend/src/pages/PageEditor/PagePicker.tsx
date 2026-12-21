import { Button, Fieldset } from "@react95/core";
import { FilePen } from "@react95/icons";
import { useNavigate } from "react-router-dom";
import { pageEditorPath, type RecordPage } from "@components/Explorer/locations";
import { articleService } from "@services/articleService";
import { customPageService } from "@services/customPageService";
import { franchisePageService } from "@services/franchisePageService";
import { ArticleItemPicker } from "./ArticleItemPicker";
import { PageTypeChoices } from "./PageEditorWizard/PageEditorWizardSteps";
import { PageEditorWindow } from "./PageEditorWindow";
import { PageTitlePicker } from "./PageTitlePicker";
import styles from "./PageEditor.module.css";

const authoredPages = {
  article: { label: "Search articles", loadPages: articleService.list },
  franchise: { label: "Search franchise pages", loadPages: franchisePageService.list },
  custom: { label: "Search custom pages", loadPages: customPageService.list },
};

export function PagePicker({ kind, onChange }: { kind: RecordPage; onChange: (kind: RecordPage) => void }) {
  const navigate = useNavigate();
  const open = (path: string) => navigate(path, { state: { fromPagePicker: true } });

  function editPage({ id }: { id: number }) {
    const path = pageEditorPath({ page: kind, id });
    if (path) open(path);
  }

  return <PageEditorWindow editing>
    <div className={styles.pickerHeader}>
      <Button className={styles.launch} onClick={() => open(`/page-editor?new=${kind}`)}>
        <FilePen variant="16x16_4" aria-hidden="true" />New page…
      </Button>
      <span>Start the New Page Wizard</span>
    </div>
    <Fieldset legend="Edit an existing page" className={styles.picker}>
      <PageTypeChoices kind={kind} onChange={onChange} />
      {kind === "item" ? <ArticleItemPicker onChoose={editPage} />
        : <PageTitlePicker key={kind} {...authoredPages[kind]} onChoose={editPage} />}
    </Fieldset>
  </PageEditorWindow>;
}
