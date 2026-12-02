export class DistributedPreview {
  constructor(data) {
    Object.assign(this, data);
    this.candidates = data.candidates ?? [];
    this.issues = data.issues ?? [];
  }
}
