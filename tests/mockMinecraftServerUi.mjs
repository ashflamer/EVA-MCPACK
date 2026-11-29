// Strict @minecraft/server-ui 2.3.0 mock runtime (validates 2.x option-object contracts!)
export const __uiMock = {
  shownForms: [],
  nextSelection: 0,
  nextFormValues: null,
  reset() {
    this.shownForms = [];
    this.nextSelection = 0;
    this.nextFormValues = null;
  }
};

export class ActionFormData {
  constructor() {
    this._title = "";
    this._body = "";
    this._buttons = [];
  }
  title(t) {
    if (typeof t !== "string") throw new TypeError("ActionFormData.title expects string");
    this._title = t;
    return this;
  }
  body(b) {
    if (typeof b !== "string") throw new TypeError("ActionFormData.body expects string");
    this._body = b;
    return this;
  }
  button(label, iconPath) {
    if (typeof label !== "string") throw new TypeError("ActionFormData.button expects string label");
    this._buttons.push({ label, iconPath: iconPath || null });
    return this;
  }
  async show(player) {
    if (!player) throw new TypeError("ActionFormData.show expects player");
    __uiMock.shownForms.push({
      kind: "ActionFormData",
      title: this._title,
      body: this._body,
      buttons: [...this._buttons],
      player: player.name
    });
    return { canceled: false, selection: __uiMock.nextSelection };
  }
}

export class ModalFormData {
  constructor() {
    this._title = "";
    this._toggles = [];
  }
  title(t) {
    if (typeof t !== "string") throw new TypeError("ModalFormData.title expects string");
    this._title = t;
    return this;
  }
  toggle(label, options) {
    if (typeof label !== "string") throw new TypeError("ModalFormData.toggle expects string label");
    if (options !== undefined && (typeof options !== "object" || options === null)) {
      throw new TypeError("@minecraft/server-ui 2.3.0 ModalFormData.toggle requires options object { defaultValue } — raw boolean throws in Bedrock 1.26!");
    }
    this._toggles.push({ label, defaultValue: Boolean(options?.defaultValue) });
    return this;
  }
  async show(player) {
    if (!player) throw new TypeError("ModalFormData.show expects player");
    __uiMock.shownForms.push({
      kind: "ModalFormData",
      title: this._title,
      toggles: [...this._toggles],
      player: player.name
    });
    const vals = __uiMock.nextFormValues || this._toggles.map(t => t.defaultValue);
    return { canceled: false, formValues: vals };
  }
}
