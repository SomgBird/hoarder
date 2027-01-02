import type { ReactNode } from "react";
import type { HelpTopicId } from "@config/help";

export const helpArticles: Record<HelpTopicId, { introduction: string; content: ReactNode; related: HelpTopicId[] }> = {
  welcome: {
    introduction: "Hoarder keeps your collection and its item pages together in one place.",
    content: <>
      <h2>Getting started</h2>
      <ol>
        <li>Open <strong>Collection → Collection Manager</strong>. On Explorer’s home page, choose <strong>Create an item page…</strong>.</li>
        <li>In the wizard, choose <strong>Item page</strong>, enter a title and choose its type. Select <strong>Finish</strong> to open Page Editor, then <strong>Create</strong> to save.</li>
        <li>Return to Collection Manager. Double-click the title or select it and press Enter. Explorer shows the saved page.</li>
        <li>To record a physical copy, choose <strong>Copies → Add copy</strong>. Enter its condition, add photos if you have them, and choose <strong>Save copy</strong>.</li>
      </ol>
      <h2>Using Help</h2>
      <p>Select a folder in the tree on the left to see its topics, then open a topic from the list or the tree. Use the + and − controls to expand or collapse folders.</p>
      <p>Back and Forward revisit folders and topics. Up opens the containing folder. The address path also links to parent folders. Print prints the current page.</p>
      <p>The question mark in a window opens its relevant topic in a separate Help window. Your current work stays open.</p>
      <p>Choose <strong>Contents</strong> to hide the topic tree when you need more reading space. Choose it again to bring the tree back.</p>
    </>,
    related: ["new-item", "collection", "copies", "settings"],
  },
  collection: {
    introduction: "Collection Manager lists the items in your collection. Explorer displays the item page you open.",
    content: <>
      <h2>Opening an item</h2>
      <p>Click an item once to select it. Double-click it, or select it and press Enter, to open its page in Explorer.</p>
      <h2>Choosing a view</h2>
      <p>Use <strong>View</strong> to choose Table, List, Icons, or Mini pages. Mini pages include a cover icon and a short summary. Categories shows folders for the supported item types; double-click a folder or press Enter to open it.</p>
      <p>Table and Mini pages show how many physical copies you have recorded. A dash (<code>-</code>) means there are zero recorded copies, even if you checked Owned on the item.</p>
      <p>Choose <strong>View → Table columns…</strong>, select the columns you want, and click <strong>Apply</strong>. Collection Manager remembers the selection in this browser.</p>
      <h2>Ordering and paging</h2>
      <p>Use <strong>Order</strong> to sort by title, release date, or date added, in ascending or descending order. Use Previous and Next to move through the results.</p>
      <p>Changing the selection does not change the page currently open in Explorer.</p>
    </>, related: ["filters", "explorer", "new-item"],
  },
  tracker: {
    introduction: "Keep a wanted list and check marketplace searches for an item, even when you already own a copy.",
    content: <>
      <h2>Track an edition</h2>
      <p>Choose <strong>Add wanted item…</strong>. Find an existing title, select its catalog number and choose <strong>Add to wanted</strong>.
        Select the title in your wanted list to open its item page.</p>
      <p>Filter wanted items by title, number, type or saved search name. Choose <strong>Clear</strong> to see every item.
        Use <strong>Searches</strong> to fold or unfold one list. <strong>Collapse all</strong> and
        <strong> Expand all</strong> apply to the visible items.</p>
      <p>Choose <strong>Add search</strong>. Give the search a name and paste the full HTTP or HTTPS address
        from your browser. Leave out passwords and private details. Full and database backups include these links.</p>
      <h2>Check a search</h2>
      <p><strong>Open search</strong> opens a new tab. After reviewing the results, choose <strong>Mark checked</strong>.
        Times appear in local time. Unchecked searches come first, then the oldest checks for each item.</p>
      <p>Expand the site name to see the full address. Use <strong>More</strong> to edit or delete a search and <strong>Item options</strong> to remove a wanted item. Editing the address clears the check time after confirmation. Removing an item from wanted deletes its searches.
        Your catalog record and copies stay in place.</p>
    </>, related: ["collection", "shopping", "copies", "backup"],
  },
  shopping: {
    introduction: "Open the marketplace searches you saved in Tracker.",
    content: <>
      <h2>Open saved searches</h2>
      <p>Compare the edition, platform and format beside the title. Expand a site name to see its full address. Choose <strong>Unchecked</strong> to see only searches you have never checked. Group opening applies to the visible searches. Select the title to open its item page.
        Choose <strong>Open search</strong> for one search or <strong>Open all searches</strong> for that item's full set.</p>
      <p>If your browser blocks a tab, use the <strong>Open in new tab</strong> link beside that search.
        If a saved search changed or could not be verified, choose <strong>Refresh</strong> and review the current address.</p>
      <h2>Record a check</h2>
      <p>Return to Shopping List after reviewing the results and choose <strong>Mark checked</strong> for each search
        you reviewed. Opening a tab leaves <strong>Last checked</strong> as it was.
        Check times appear in local time and are shared with Tracker.</p>
    </>, related: ["tracker", "collection"],
  },
  backup: {
    introduction: "Use Collection → Backup and restore to move your collection or recover an earlier copy.",
    content: <>
      <h2>Download a backup</h2>
      <p>Choose <strong>Full collection</strong> for all records, layouts, page themes and managed photos.
        <strong> Database only</strong> saves records and photo references. <strong>Media only</strong> saves files.
        Browser wallpaper, desktop colors and table columns stay on this computer.</p>
      <p>Choose <strong>Download backup</strong> and check your browser’s downloads for the ZIP.
        Keep it private. Backups are unencrypted. The default limit is 1 GiB and 10,000 files.
        Only original, uncompressed Hoarder v1 ZIPs are supported. Leave the archive intact.</p>
      <h2>Restore a collection</h2>
      <ol>
        <li>Save edits in all tabs, then download a full backup of the current collection.</li>
        <li>Choose a trusted backup file and select <strong>Preview backup</strong>.
          Check the date, scope and media differences. Schema 1 backups have no wanted list.
          Schema 2 and later database backups restore the saved searches and check times in the backup.
          Cancel leaves your collection unchanged.</li>
        <li>Full restore replaces the database and media together. Database only keeps current media.
          Media only replaces all files and keeps current records. It cannot create items.
          Missing or different photos can leave broken links or show the wrong picture.</li>
        <li>Review the warning, then choose <strong>Restore</strong> to replace the listed data.
          Reload other tabs before making changes.</li>
      </ol>
      <h2>After an interruption</h2>
      <p>Keep this tab open. Return to Backup and restore in the same tab to see the result.
        If the server is busy or offline, wait until it is available and choose <strong>Check restore status</strong>.
        Checking never repeats the restore.</p>
      <p>If recovery needs a restart, close files open in other programs and restart the Hoarder server.
        A rolled-back restore means Hoarder recovered the previous collection. Preview the ZIP again to retry.
        If there is no matching result, inspect your items and photos before dismissing the message.</p>
      <p>Previews expire after 15 minutes or when replaced. Preview again if the collection changed.
        For a busy collection, wait for saving to finish and retry. For a damaged file, try a different backup.</p>
    </>, related: ["collection", "media", "settings"],
  },
  filters: {
    introduction: "Search and filters narrow the items shown in Collection Manager.",
    content: <>
      <h2>Searching</h2>
      <ol><li>Click <strong>Search</strong> in the Collection Manager toolbar.</li><li>Enter part of a title, translated title or short title and choose <strong>Find</strong>.</li><li>Choose <strong>Clear search</strong> to see the other items again. Your filters still apply.</li></ol>
      <h2>Filtering</h2>
      <p>Click <strong>Filter</strong> to choose a category, ownership state, and release or added date ranges. Blank values leave that condition unrestricted. The end date must be on or after the start date.</p>
      <p>Apply updates the list. Cancel closes the dialog without changing the filters. Reset filters clears the filter conditions and category.</p>
      <p>Choose <strong>Owned</strong> to find items with a recorded copy or a checked Owned box. After you remove the last copy, the filter uses the item’s Owned box again. A clear or unset box then places it under <strong>Not owned</strong>.</p>
      <p>Search and filter conditions work together. If no items match, clear the search or loosen the filters.</p>
    </>, related: ["collection", "explorer"],
  },
  explorer: {
    introduction: "Explorer shows an item’s titles, description, images, credits, and type-specific details.",
    content: <>
      <h2>Navigating</h2>
      <p>Use Back and Forward to revisit pages opened in Explorer. Home returns to the collection welcome page. Refresh reloads the current page and collection list.</p>
      <p>Copy the address shown while an item is open, for example <code>collection://item/42</code>. To revisit it, paste it into Explorer’s <strong>Address</strong> field and press Enter. Renaming the item keeps its address.</p>
      <p>Choose <strong>Authored pages</strong> on Home or enter <code>collection://pages</code> to browse saved articles, franchise pages and custom pages.</p>
      <p>On an item page, select a franchise name to open its page with the introduction and current member list. Select a member to open its item page, then choose Back to return.</p>
      <p>If Explorer says <strong>Cannot find page</strong>, check the address format. If it says <strong>Item not found</strong>, check the number or search Collection Manager by title. <strong>Home</strong> opens the collection welcome page, also available at <code>collection://home</code>.</p>
      <h2>Working with a page</h2>
      <p>Use <strong>File → New page…</strong> to start a new item. When an item is open, <strong>Edit → Edit page…</strong> opens its editor and <strong>File → Delete item…</strong> asks for confirmation before deleting it.</p>
      <p>Explorer’s Help menu and toolbar open this topic. About Hoarder opens the application information page.</p>
      <h2>Barcodes</h2>
      <p>Barcodes appear below Languages in the default layout. Inspect the saved value and type under each symbol.
        Hoarder draws EAN-13, EAN-8, UPC-A and ISBN-13. An unsupported type or invalid number appears as text with
        an explanation. To change a barcode, open <strong>Edition → Barcodes</strong>.</p>
      <p>Choose <strong>Print barcodes…</strong> in the item's Barcodes section. Leave <strong>Include</strong> checked
        beside each entry you want. For multiple codes, use <strong>Select all</strong> or <strong>Clear selection</strong> to start over. Then choose <strong>Print selected…</strong> to open the browser's print preview.
        The sheet includes the item title and the selected codes. Text-only entries include the saved value and explanation.</p>
      <h2>Owned copies</h2>
      <p>The item page shows the grade and notes for each recorded copy. To make changes, use <strong>Edit → Edit copies…</strong> or the <strong>Copies</strong> toolbar button. Both open Copy Editor for the item shown in Explorer.</p>
    </>, related: ["copies", "collection", "filters", "edit-item", "delete-item"],
  },
  copies: {
    introduction: "Use Copy Editor to record and maintain the individual copies of a catalog item.",
    content: <>
      <h2>Choose an item</h2>
      <p>Open <strong>Collection → Copy Editor</strong>. Collection Manager stays beside the editor while you work. Select a row and choose <strong>Open copies</strong>, double-click the row, or press Enter to open that item. From Explorer, the <strong>Copies</strong> toolbar button opens the same layout with the current item ready to edit.</p>
      <p>Select a copy in the upper table to see its details below. Each pane scrolls independently. Use the arrow keys to move between copies, Home or End to jump to the first or last copy, and Enter to edit. Expand a saved history row to read the full entry.</p>
      <h2>Record a copy</h2>
      <p>Select <strong>Add copy</strong>. Set <strong>Condition grade</strong> for physical condition and <strong>Completeness</strong> for whether the copy has all its parts. Leave either unknown if you haven’t checked it. Use Condition notes for details about wear and Copy notes for other details. Choose <strong>Save copy</strong> to return to the list or <strong>Apply</strong> to save all tabs and keep editing. Cancel discards changes made since the last save.</p>
      <p>On General, enter the <strong>Installed firmware</strong> shown by this hardware unit. Copies shows the version for each unit separately. Leave it blank if unknown or clear it and save to remove the current version.</p>
      <p>For items with multiple editions, choose <strong>Edition</strong> in the list or at the top of a blank Add copy form.
        Each edition has its own copies, expected contents and tests. Finish or cancel an edit to switch editions.</p>
      <p>For games, expand <strong>Digital access</strong> on General to enter the entitlement, redemption status, access start or expiry. Under <strong>Digital evidence</strong>, record the date obtained, installed build, applied update or a local report. To record a file digest, paste it from your file tool and enter the algorithm. Keep passwords, activation codes and private paths out of the catalog.</p>
      <p>Choose <strong>Record offline test…</strong> under Digital evidence to start a dated test on the Service &amp; tests tab. Describe what you tried and the conditions in Notes, such as launching single-player after signing in once. Choose a result and save to keep the check in the copy’s test history.</p>
      <p>To record a game disc’s pressing, open <strong>Inventory</strong>, choose Present, Substituted or Partial when available for the disc and expand <strong>Disc pressing</strong>. Enter the label code, side or known layer count. Add a separate ring marking for each matrix, mastering or mould code. Include its location when known, for example Side A, layer 0.</p>
      <p>In the same group, record the <strong>Volume ID</strong> reported by your disc reader and the <strong>On-disc build</strong> you verified on that disc. Leave either field blank if unknown. The intended build for the edition belongs in Page Editor.</p>
      <p>Use <strong>Track layout</strong> to transcribe the track order and types reported by your disc reader, such as 01 Data (Mode 1), 02–05 Audio. Leave it blank if unknown. Clear the field and save to remove that reading.</p>
      <p>If firmware versions disagree, compare their sources and choose <strong>Version to keep</strong> on General. Save or Apply keeps matching sources and marks the alternatives as disputed. Expand Firmware evidence to review them. Leave unresolved lets you edit other fields without choosing.</p>
      <p>For hardware, enter the <strong>Private serial number</strong> on General exactly as printed. Clear the field and save to remove it. Reopen Edit copy to see it. Lists, searches and printouts omit serials. Full and database backups contain them, so keep those files private.</p>
      <h2>Check the contents</h2>
      <p>Open <strong>Inventory</strong> to compare this copy with the expected parts from Page Editor’s Edition tab. The checked count includes missing parts and excludes extras. Leave unverified parts <strong>Unchecked</strong>. Choose <strong>Missing</strong> for zero, <strong>Partial</strong> for a short count or <strong>Substituted</strong> for a replacement. Leave <strong>Quantity</strong> blank if you know a part is present but haven’t counted it.</p>
      <p>Changing a game’s format keeps its inventory. If the primary platform or part type changes,
        saved GBA readings remain available for review and may become read-only.</p>
      <p>For Game Boy Advance, choose the primary platform on Edition in Page Editor and select
        <strong> Cartridge</strong> in Expected contents. Older Game parts also work. In Copy Editor, choose Present,
        Substituted or Partial when applicable and open <strong>GBA cartridge details</strong>. Enter the physical <strong>Case stamp</strong> exactly as printed, including leading zeros. Leave it blank if unknown. Clearing the stamp keeps the header and service history.</p>
      <p>Expand <strong>Expected cartridge details</strong> on the inventory row to see what the edition specifies.
        Edit these details in Page Editor under Edition → Expected contents → Cartridge details.
        Use GBA cartridge details to enter the supported readings from this copy. Record other differences in Part notes.</p>
      <p>Use <strong>Label product code</strong> for the text on this cartridge’s front label, such as AGB-AXVE-USA. Copies highlights a difference from the expected printed code. Clear the field if the transcription should be removed. Edit the expected code in Page Editor and enter the cartridge’s software header separately.</p>
      <p>Use <strong>PCB revision</strong> for the marking on this cartridge’s printed circuit board, such as AGB-E05-01. Leave it blank if you have not inspected the board or a clear photo. Clearing the field keeps the case stamp and software revision.</p>
      <p>Use <strong>Panel position</strong> for the position marked on this board, such as I-5. Copy the letters, numbers and punctuation as printed. Leave it blank if unknown. You can edit or clear it independently of the PCB revision.</p>
      <p>Copy the text printed on the game ROM into <strong>ROM marking</strong> and the text on the flash memory chip into <strong>Flash marking</strong>. Use <strong>RTC marking</strong> for the text on the real-time clock chip. Leave unidentified chips blank. Clearing one marking keeps the others. The marking alone does not establish how the clock is powered. Record the game code from the header report separately.</p>
      <p>Enter the reader’s result in <strong>Reported save memory type</strong>, for example Flash, SRAM or EEPROM. Use <strong>Save memory source</strong> for the reader name, version or report reference. Leave both fields blank if you have no report. Clear both fields to remove the report from Copies. Record printed chip markings and save tests in their own fields.</p>
      <p>Use <strong>Battery cell marking</strong> for text printed on the battery, such as CR1616. Leave it blank if you cannot read the cell. Record any observed battery purpose in Part notes. Record dated battery work under Service.</p>
      <p>Enter the four-byte <strong>GBA game code</strong> and <strong>Software revision</strong> (0 to 255) from its header report. Leave unknown fields blank. Record unusual markings in Part notes. Clear both fields to remove the current reading without deleting the part.</p>
      <p>Expand the row’s <strong>Notes, photos and options</strong> to add photos, clear an observation or remove an extra. Use <strong>Part notes</strong> for markings and other observations. Choose <strong>Add extra</strong> for an insert found only in this copy. <strong>Clear observation</strong> removes the part’s status, notes, service history and test history when you save. Compare saved inventories under Copies in Explorer or Layout preview.</p>
      <p>Use <strong>Add photos…</strong> on an inventory row for photos of that part or extra. Click a thumbnail to open Image Viewer. Save the copy to keep the attachments. Clearing an observation or removing an extra moves its saved photos to the copy’s general photos. Use <strong>Remove photo</strong> in Photos or the remove button beside a row thumbnail to delete a photo when saving.</p>
      <h2>Record dated service</h2>
      <p>In <strong>Service &amp; tests</strong>, choose <strong>Add service event</strong>. Set the date and choose <strong>Whole copy</strong> or a part recorded in Inventory. Describe the work and add the pre-service condition, results or notes as needed. Add a separate event for each repair, then choose <strong>Save copy</strong>. Use <strong>Cancel</strong> to discard the draft.</p>
      <p>Open a row in <strong>Saved history</strong> to see the full entry. Repairs and tests appear together, newest first. You can also read service history in copy details, Explorer or Layout preview.</p>
      <h2>Record dated test results</h2>
      <p>In <strong>Service &amp; tests</strong>, choose <strong>Add test result</strong>. Enter the test date and the function checked, such as Save retention. Choose <strong>Whole copy</strong> or a part recorded in Inventory, then pick a result. Use <strong>Notes</strong> for the setup, device, symptoms or follow-up. Add a separate entry each time you repeat the test. Saved results appear under <strong>Test history</strong> in copy details, Explorer and Layout preview.</p>
      <h2>Photos and edits</h2>
      <p>On the <strong>Photos</strong> tab, choose <strong>Add photos…</strong> to attach images and give each an optional description. Select <strong>Save copy</strong> to keep them. Open a saved thumbnail to see the original, or find it by filename and copy number in Media Viewer.</p>
      <p>Select a copy in the list to read its notes and see its photos. Choose <strong>Edit copy</strong>, double-click the row, or press Enter to change it. Cancel discards your edits. If a save fails, your entries stay in the form so you can retry. <strong>Remove copy</strong> asks you to confirm the copy number and grade.</p>
      <p>To change a saved photo’s caption or remove the attachment, open the copy for editing and use the <strong>Photos</strong> tab. <strong>Save copy</strong> applies the changes. <strong>Cancel</strong> keeps the saved photos and captions.</p>
      <p>If you open another item or close Copy Editor with its × button while a copy has unsaved changes, choose <strong>Keep editing</strong> to return to the draft or <strong>Discard changes</strong> to leave it.</p>
      <p>Choose <strong>View in Explorer</strong> to read the saved item page. Find the item again in Collection Manager under <strong>Filter → Ownership → Owned</strong>.</p>
    </>, related: ["explorer", "filters"],
  },
  "new-item": {
    introduction: "The New Page Wizard opens Page Editor for an item, article, franchise page or custom page.",
    content: <>
      <h2>Creating a page</h2>
      <ol><li>Open <strong>Page Editor</strong> and select <strong>New page…</strong>, or choose <strong>File → New page…</strong> in Explorer.</li><li>Choose Item page.</li><li>Enter a title and select an item type. Both are required.</li><li>Review the details and click Finish.</li><li>Complete the editor and click Create to save the item.</li></ol>
      <p>To write an article, choose <strong>Article</strong>, enter its title and finish the wizard. Write in the Text field and choose <strong>Save article</strong>. Explorer shows the saved article. Bookmark the browser page or enter its <code>collection://article/</code> address with the article number in Explorer to reopen it.</p>
      <p>To link a catalog item after the text, choose <strong>Add item link…</strong>, search by title and select the item. The number beside each result distinguishes items with the same title. The saved link displays the item’s current title.</p>
      <p>To write a franchise introduction, choose <strong>Franchise page</strong> and select an existing franchise by name. Choose <strong>Finish</strong>, write the introduction, and select <strong>Save franchise page</strong>. To assign items to the franchise, use their <strong>Catalog</strong> tab in Page Editor.</p>
      <p>To curate an exhibit, choose <strong>Custom page</strong>, enter a title and finish the wizard. Use <strong>Add text</strong>, <strong>Add gallery</strong> and <strong>Add link</strong> as many times as needed. For each link, choose a catalog item, article or franchise by title. Choose <strong>Save custom page</strong> to open the exhibit in Explorer. Find it again in <strong>Authored pages</strong> or at its <code>collection://custom/</code> address.</p>
      <p>Finish opens the editor; it does not save an item by itself. Back returns to an earlier wizard step. Cancel asks before discarding the wizard’s entered data.</p>
      <h2>Adding details</h2>
      <p>Hover over a dotted label or use Tab to focus it for a hint.</p>
      <p>On <strong>Edition</strong>, enter details that apply to every copy. Use <strong>Release as printed</strong>
        for wording such as March 2003. Open <strong>Additional edition details</strong> to choose Month
        under <strong>Date detail</strong>. Enter the exact date on Edition. Open <strong>Expected contents</strong> first.
        Choose <strong>Add part</strong> for each expected part, enter its name, choose a type or Custom…, and leave the quantity blank
        when unknown. Mark optional parts separately. Use <strong>Printed code</strong> for the code on each cartridge,
        box or manual. For a cartridge, enter the product code expected on its label, such as AGB-AXVE-USA.
        Record the code on your own cartridge in Copy Editor under Inventory. Leave the field blank if unknown. Save to show these details in Info.</p>
      <p>Choose <strong>Hardware</strong> for a model. Enter the device type, such as handheld or adapter, on Edition.
        Under <strong>Edition → Platform compatibility</strong>, choose <strong>Add platform</strong> for each relationship. For an adapter, record its host
        and the platform it accepts separately. Choose Unknown when compatibility is unverified.
        Add each physical unit as a copy. Compatibility leaves game ownership unchanged.</p>
      <p>Use <strong>General</strong> for the title, description and item details. <strong>Catalog</strong> holds classifications. Select <strong>Edition → Add edition</strong> for another release or variant of any item. Each edition has its own format, dates, barcodes, supported languages and contents. The other tabs contain languages and alternative titles, credits, and images. You can switch tabs while editing and save them together.</p>
    </>, related: ["edit-item", "images", "collection"],
  },
  "edit-item": {
    introduction: "Use Page Editor to find an item, article, franchise page or custom page to edit.",
    content: <>
      <h2>Choosing a page</h2>
      <p>Open <strong>Page Editor</strong> and choose a page type. Browse the list or type part of a title. Select a result to edit it. The numbers distinguish pages with the same title. <strong>Cancel</strong> returns to the list without saving.</p>
      <p>For a new page, choose <strong>New page…</strong> to start the wizard. Use this option to write a franchise’s first introduction.</p>
      <p>If the page is already open in Explorer, choose <strong>Edit → Edit page…</strong> or click Edit in the toolbar. Cancel returns to Explorer.</p>
      <h2>Saving changes</h2>
      <p>Update the item’s title, description, references, credits, languages, barcodes, or other details. Click <strong>Save</strong> to view the changes in Explorer.</p>
      <p>On <strong>Edition</strong>, the first three fields depend on the item type.
        Open <strong>Additional edition details</strong> for the other fields. Numbers beside headings count
        filled fields or expected parts. Closing a group keeps your edits. In <strong>Expected contents</strong>,
        select a part to edit it. Choose Move up or Move down,
        or press Alt+Up or Alt+Down in the list. Reordering preserves copy records. Restore a removed part
        before saving to undo its removal. A part used by a copy must stay until its inventory is reviewed.
        Clear <strong>Printed code</strong> to remove the code from that expected part. Use Copy Editor for the
        software header read from a particular cartridge. Layout preview shows the saved edition.</p>
      <p>Choose an item in Page Editor and open <strong>Edition</strong>. Select a release in the list
        or choose <strong>Add edition</strong>. Edit its name, release date, supported languages and barcodes below.
        Switch rows to compare drafts. Save writes all editions together. The item shares titles, description,
        genres, franchises, tags, credits and layout.</p>
      <p>For example, add a hardcover to a paperback and give each its own page count. Use another edition
        for a longer film cut or a hardware revision. Choose the edition in Copy Editor before adding copies.</p>
      <p>Expected contents follows each edition. A print book needs a volume, a printed journal needs an issue,
        a disc film needs a disc and VHS needs a tape. Boxed board games start with a box.
        Figures, hardware and LEGO sets start with a figure, device or piece row. The set’s piece count fills
        the quantity until you edit that row. Digital, audiobook and Print &amp; Play formats assume no physical parts.
        Use Set up required on older editions with missing parts. Add part starts optional.
        Clear Optional part for anything else essential to that edition.</p>
      <p>For games, choose <strong>Primary platform</strong> and <strong>Format</strong>
        independently. You can leave either blank. Choosing Cartridge or Optical Disc sets up a required
        part in Edition → Expected contents. A matching optional part becomes required if needed.
        Changing format removes an untouched suggestion. Saved or edited parts stay in the list.
        Add another required part of the same type or change Format to unlock the last required part.</p>
      <p>Use separate editions for a cartridge and a download sold separately. For a cartridge that
        includes a download, use one edition with Cartridge and fill in Digital release on Edition.
        Use additional platforms for compatibility with the same release.</p>
      <p>For a game with optical discs, choose Disc under <strong>Part type</strong> and open <strong>Disc details</strong>.
        For example, name the part Play disc and enter DVD under Material or format. Choose Custom… for an unlisted type.
        Changing type keeps existing details. Copy readings may become read-only.
        Enter its <strong>Disc family</strong> and <strong>Disc region</strong> as advertised, and leave either field
        blank if unknown. Use <strong>Disc catalog ID</strong> for the publisher’s identifier and
        <strong> Printed code</strong> for the marking on the part. Record the advertised <strong>Intended build</strong>.
        Choose whether an additional download is required, or choose <strong>Unknown</strong>. List any accessories
        needed to use the disc under <strong>Required accessories</strong>. Enter <strong>None</strong> if confirmed
        or leave the field blank if unknown. Give install, play and bonus discs separate rows so you can describe
        and reorder them individually.</p>
      <p>To record the track layout read from a particular disc, open <strong>Copy Editor → Inventory</strong> and expand <strong>Disc pressing</strong> on that disc.</p>
      <p>Choose <strong>Cartridge</strong> under Part type, then open <strong>Cartridge details</strong>.
        Choose or type the family supplied with the edition, such as Nintendo DS Game Card. Enter the advertised
        <strong> Territory code</strong>, such as USA, separately from the product code in <strong>Printed code</strong>.
        Enter the printed revision and documented board, save technology, real-time clock, sensors and link features.
        Choose Absent for a confirmed lack of a clock. Leave unverified values unknown.
        A reader’s software revision and the observed PCB marking belong in Copy Editor.
        Changing the part type keeps the saved details.
        Choose Cartridge to edit them again or use the clear button beside the field to remove it.</p>
      <p>For games, <strong>Digital release</strong> opens automatically with the Digital format.
        Open it manually for a physical edition with a download. Use the store or publisher’s public details.
        Choose Base game, DLC or Bundle under <strong>Release type</strong>. Choose Unknown to clear it.
        Pick a <strong>Storefront</strong> and <strong>Access model</strong> or type your own values.
        Enter the public listing’s <strong>Product ID</strong> and <strong>Version</strong> when known.</p>
      <ul>
        <li><strong>Compatibility &amp; requirements</strong> covers operating systems, architecture,
          runtime, system and network requirements, and offline support.</li>
        <li><strong>Download &amp; distribution</strong> covers delivery method, package format and
          download size with units, such as “Up to 3.5 GB”. Use <strong>Published package size (bytes)</strong>
          only for an exact byte count.</li>
        <li><strong>Technical identifiers</strong> holds the public <strong>Package ID</strong> and
          <strong> Build</strong>. Leave unknown details blank. Keep personal license keys out of Edition.</li>
      </ul>
      <p>Open <strong>Edition → Platform compatibility</strong> for hardware and games.
        Use a separate relationship for each connection. Remove a row to clear that claim. The primary platform belongs to that release.</p>
      <p>The item keeps its type and Explorer address. Save applies the fields you changed. When you edit a list such as alternative titles or credits, Save replaces that list with the rows shown in the editor.</p>
      <p>For an article, edit the title or text, or choose <strong>Change linked item…</strong> to select a different target. <strong>Save article</strong> reopens the revised page at its original address. <strong>Cancel</strong> discards the draft.</p>
      <p>Under <strong>Gallery</strong>, choose <strong>Add images…</strong>, select photos from your collection, and choose <strong>Add selected</strong>. Give each image its own caption. Use <strong>Move up</strong>, <strong>Move down</strong>, or <strong>Remove</strong> to arrange the gallery before saving.</p>
      <p>For a franchise page, edit the <strong>Introduction</strong> and choose <strong>Save franchise page</strong>. The member list follows the franchise assignments on the items.</p>
      <p>For a custom page, edit each text, gallery or link independently. Use <strong>Move up</strong> and <strong>Move down</strong> to arrange blocks. With a block's controls focused, <strong>Alt+Up</strong> and <strong>Alt+Down</strong> also move it. <strong>Remove block</strong> removes it from the page and keeps linked records and photos used elsewhere. Save keeps the new order at the original address; <strong>Cancel</strong> discards pending content, reorder and removal changes.</p>
      <h2>Barcodes</h2>
      <p>Enter the complete barcode in <strong>Edition → Barcodes</strong>, including leading zeroes and the check digit.
        Choose its printed type. Spaces and hyphens in the saved value stay visible. After saving, open
        <strong> Layout → Preview</strong> to see the same barcode symbols and text as in Explorer.</p>
      <h2>Arranging an item page</h2>
      <p>Open the item's <strong>Layout</strong> tab. The main and side columns contain its live catalog sections. Move <strong>Owned copies</strong> above <strong>Description</strong> with <strong>Move up</strong>, or focus the block's controls and press <strong>Alt+Up</strong>. A section can also move to the other column. Each built-in section stays on the page once; its contents follow the catalog and newly recorded copies.</p>
      <p>Use <strong>Add text</strong>, <strong>Add gallery</strong> or <strong>Add link</strong> in either column to insert your own content. Move it between sections or remove it without changing the catalog fields. Choose a <strong>Page theme</strong> and scroll to <strong>Preview</strong> to inspect your draft. The preview uses saved catalog details; its links keep you in the editor. New items show their catalog preview after creation.</p>
      <p><strong>Save</strong> keeps the item's layout and theme in the collection. Another item keeps its own appearance, separately from desktop Settings. <strong>Cancel</strong> discards pending layout and theme changes. Items without a saved layout keep the original section order and appearance.</p>
      <p>Select a saved gallery image to open its original in Image Viewer. Removing a gallery entry keeps the copy's photo; removing a copy attachment keeps the file while a gallery uses it. <strong>Cancel</strong> discards the article's pending gallery changes.</p>
      <h2>If saving fails</h2>
      <p>The editor keeps your entered values so you can correct an error and retry. If the item saved but an image failed, retrying continues the image save without creating another item or repeating the completed item update.</p>
    </>, related: ["images", "explorer"],
  },
  images: {
    introduction: "Covers illustrate an item page. Icons identify it in collection views.",
    content: <>
      <h2>Adding images</h2>
      <p>Open the <strong>Images</strong> tab in Page Editor. Choose a JPEG, PNG or WebP file up to 5 MB under Cover or Icon and check its preview. Images are uploaded when the item is saved. Use Copy Editor’s <strong>Photos</strong> tab for images of an individual copy, such as a signed title page.</p>
      <h2>Generating an icon</h2>
      <p><strong>Generate icon from cover</strong> creates 16×16, 32×32, and 64×64 icon sizes from the cover. It replaces the existing icon when saving. A cover must be available.</p>
      <p>Generation is enabled by default for a new item when a cover is selected. When editing an existing item, enable it explicitly to replace the icon. Disable generation if you want to upload an icon yourself.</p>
      <p>If an upload or generation fails, keep the editor open and retry, or choose another image.</p>
    </>, related: ["new-item", "edit-item", "copies", "media"],
  },
  "delete-item": {
    introduction: "Deleting an item permanently removes it and its page from your collection.",
    content: <>
      <h2>Deleting a page</h2>
      <ol><li>Open the item in Explorer.</li><li>Choose <strong>File → Delete item…</strong>.</li><li>Check the item’s title in the confirmation dialog.</li><li>Click Delete item to confirm, or Cancel to keep it.</li></ol>
      <p>Deletion cannot be undone. Cancel is focused when the confirmation opens. Escape also cancels before deletion begins.</p>
      <p>While deletion is in progress, wait for it to finish. If the request fails, the dialog stays open so you can retry. After a successful deletion, the collection refreshes and Explorer returns home.</p>
    </>, related: ["explorer", "collection"],
  },
  media: {
    introduction: "Media Viewer displays the uploaded image files available to Hoarder.",
    content: <>
      <h2>Browsing images</h2>
      <p>Open <strong>Collection → Media Viewer</strong>. Each file appears with a thumbnail and its name. Click to select it, then double-click or press Enter to open the original image.</p>
      <p>Photos uploaded in Copy Editor also show their copy number and description.</p>
      <p>Refresh reloads the file list. If loading fails, use Retry. An empty list means there are no media files to display.</p>
    </>, related: ["image-viewer", "images"],
  },
  "image-viewer": {
    introduction: "The image window displays an original image at its full size.",
    content: <>
      <p>Scroll inside the image viewport when the image is larger than the window. If an image cannot load, choose <strong>Retry</strong>.</p>
      <p>Close the image with the titlebar’s × button or press Escape. You return to the window where you opened it, which can be Media Viewer, Explorer or Copy Editor.</p>
    </>, related: ["media", "images"],
  },
  settings: {
    introduction: "Display Properties changes the desktop wallpaper, background color, and React95 color scheme.",
    content: <>
      <h2>Changing the appearance</h2>
      <ol><li>Open Settings from the main menu.</li><li>On Background, click the color button to choose a desktop color.</li><li>On Appearance, select a built-in React95 scheme.</li><li>Check the monitor preview, then click Apply to save or OK to save and close.</li></ol>
      <p>Cancel and the titlebar’s × button discard changes made since the last Apply. The preview updates before the application’s colors change.</p>
      <h2>Choosing wallpaper</h2>
      <p>On Background, click Browse… and choose a PNG, JPEG, WebP, GIF, BMP, or AVIF image up to 2 MB. The monitor previews it before you apply it.</p>
      <p>Center places the image at its original size in the middle of the desktop. Tile repeats it across the desktop. Stretch resizes it to fill the screen. The desktop color shows wherever the image does not cover the screen, including transparent areas.</p>
      <p>Fit horizontally scales the image to the desktop width while keeping its proportions. It stays centered vertically; tall images may extend beyond the top and bottom of the screen.</p>
      <p>Select (None) to remove the wallpaper. Wallpapers are saved in this browser along with your other appearance preferences.</p>
      <h2>Collection table columns</h2>
      <p>On the <strong>Collection</strong> tab, choose which columns appear in Collection Manager’s Table view and click Apply. Reset to default on this tab selects all columns.</p>
      <h2>Restoring the defaults</h2>
      <p>On the Background or Appearance tab, click Reset to default, then Apply or OK. This restores the Brick scheme, the teal background <code>#008080</code>, and no wallpaper.</p>
      <p>Appearance preferences are saved in this browser. If browser storage is unavailable, changes work for the current session.</p>
    </>, related: ["color-picker"],
  },
  "color-picker": {
    introduction: "The Color dialog provides basic colors, custom colors, and precise color controls.",
    content: <>
      <h2>Choosing a color</h2>
      <p>Click a basic color or drag in the spectrum to set hue and saturation. The vertical slider changes luminance. The sample shows the resulting color.</p>
      <p>You can also enter Hue, Sat, Lum, Red, Green, Blue, or a six-digit hex color such as <code>#008080</code>. Hue ranges from 0 to 239, saturation and luminance from 0 to 240, and RGB channels from 0 to 255.</p>
      <h2>Custom colors</h2>
      <p>Click Add to Custom Colors to store the current color in one of the 16 slots. Further additions advance to the next slot. Select a slot before adding to replace that slot. Saved custom colors are available the next time you open this dialog in the same browser.</p>
      <h2>Keyboard controls</h2>
      <p>Use arrow keys to move between palette swatches. In the spectrum, Left and Right adjust hue, Up and Down adjust saturation, and Shift makes larger changes. Tab moves between controls; Escape cancels.</p>
      <p>OK accepts the color for the settings preview. Apply or OK in Display Properties saves it as the desktop background. Cancel closes the color dialog without accepting its edits.</p>
    </>, related: ["settings"],
  },
  confirmations: {
    introduction: "Confirmation dialogs let you review an action before it is performed.",
    content: <>
      <p>Read the message and choose the action button to proceed, or the cancel button to keep your current state. Escape dismisses a confirmation when the action has not begun.</p>
      <p>While an action is in progress, its controls may be unavailable until it finishes. Help opens separately and does not confirm or cancel the action.</p>
    </>, related: ["delete-item", "new-item"],
  },
  about: {
    introduction: "Hoarder is a personal catalog for games, books, journals, collectibles, and other items.",
    content: <>
      <p>The About page shows the application version, author, and links to the project’s source code. Open it from the main menu or Explorer’s Help menu.</p>
      <p>Use Collection Manager for your catalog, Page Editor to create or edit items, Media Viewer for uploaded images, and Settings for display preferences.</p>
    </>, related: ["welcome", "collection", "backup", "settings"],
  },
};
