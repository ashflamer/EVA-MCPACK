// In-memory mock of @minecraft/server-ui 2.3.0
export class ActionFormData {
  title() { return this; }
  body() { return this; }
  button() { return this; }
  async show() { return { canceled: false, selection: 0 }; }
}

export class ModalFormData {
  title() { return this; }
  toggle() { return this; }
  async show() { return { canceled: false, formValues: [true, true, true, true, false, true] }; }
}
