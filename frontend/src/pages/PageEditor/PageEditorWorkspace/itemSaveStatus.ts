export type SaveStatus = "idle" | "creating" | "updating" | "uploading" | "saved";

interface EditorStatus {
  status: SaveStatus;
  isEditing: boolean;
  hasCheckpoint: boolean;
  hasSavedImages: boolean;
  hasPendingImages: boolean;
  hasImageError: boolean;
  isLoadingReferences: boolean;
  isAddingReference: boolean;
  uploadKind: "cover" | "icon";
  generateIconFromCover: boolean;
}

function formatSaveLabel(state: EditorStatus) {
  switch (state.status) {
    case "creating": return "Creating...";
    case "updating": return "Saving...";
    case "uploading":
      if (state.uploadKind === "icon" && state.generateIconFromCover) return "Generating icon...";
      return `Uploading ${state.uploadKind}...`;
    case "idle":
      if (state.hasCheckpoint) return state.hasPendingImages ? "Retry image save" : "Finish";
  }
  return state.isEditing ? "Save" : "Create";
}

function formatStatusText(state: EditorStatus, saveLabel: string) {
  if (state.status === "saved") {
    if (state.hasSavedImages) return "Item and images saved.";
    return state.isEditing ? "Item updated." : "Item created.";
  }
  if (state.isLoadingReferences) return "Loading selection lists…";
  if (state.isAddingReference) return "Adding entry…";
  if (state.status !== "idle") return saveLabel;
  return state.hasImageError ? "Check the file selection on the Images tab." : "Ready";
}

export function formatEditorStatus(state: EditorStatus) {
  const saveLabel = formatSaveLabel(state);
  const statusText = formatStatusText(state, saveLabel);
  return { saveLabel, statusText };
}

export function formatSaveError(options: {
  message: string;
  isEditing: boolean;
  hasCheckpoint: boolean;
  isUnconfirmed: boolean;
}) {
  const { message, isEditing, hasCheckpoint, isUnconfirmed } = options;
  if (hasCheckpoint) {
    const action = isEditing ? "updated" : "created";
    return `Item ${action}, but an image could not be saved. Choose another image or retry. ${message}`;
  }
  if (isUnconfirmed) return `${message} The save may have succeeded. Check the collection before retrying.`;
  return message;
}
