export interface PanelSettings {
	/** Folder that 新建面板 drops new files into. */
	folder: string;
	/** Vault path of the panel to open on startup; empty disables it. */
	startupPanel: string;
}

export const DEFAULT_SETTINGS: PanelSettings = {
	folder: "panels",
	startupPanel: "",
};
